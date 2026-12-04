<#
.SYNOPSIS
  Connplex Vista POS -> ConnCloud Daily Revenue Sync Agent
  Runs on any Windows Vista POS server, reads exact daily Box Office, Admissions,
  Capacity, and F&B directly from the local Vista SQL Server, and pushes to ConnCloud.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\cinema_pos_sync.ps1 -CinemaId "CN42" -LicenseCode "6445" -SqlServer "localhost" -Database "VISTADB"
#>

param(
  [Parameter(Mandatory = $true)]
  [string]$CinemaId,

  [Parameter(Mandatory = $true)]
  [string]$LicenseCode,

  [string]$SqlServer = "localhost",
  [string]$Database = "VISTADB",
  [string]$SqlUser = "",
  [string]$SqlPassword = "",
  [int]$LookbackDays = 7,
  [string]$ApiUrl = "https://www.theconnplex.com/api/v1/pos-sync/ingest",
  [string]$SyncKey = ""
)

$ErrorActionPreference = "Stop"

$toDate = (Get-Date).ToString("yyyy-MM-dd")
$fromDate = (Get-Date).AddDays(-$LookbackDays).ToString("yyyy-MM-dd")

$connStr = if ($SqlUser) {
  "Server=$SqlServer;Database=$Database;User Id=$SqlUser;Password=$SqlPassword;TrustServerCertificate=True;"
} else {
  "Server=$SqlServer;Database=$Database;Integrated Security=True;TrustServerCertificate=True;"
}

function Invoke-VistaSql {
  param([string]$Query)
  $conn = New-Object System.Data.SqlClient.SqlConnection($connStr)
  $conn.Open()
  try {
    $cmd = $conn.CreateCommand()
    $cmd.CommandText = $Query
    $cmd.CommandTimeout = 30
    $adapter = New-Object System.Data.SqlClient.SqlDataAdapter($cmd)
    $table = New-Object System.Data.DataTable
    [void]$adapter.Fill($table)
    return $table
  } finally {
    $conn.Close()
  }
}

$sessionSql = @"
SELECT
  CONVERT(VARCHAR(10), CAST(Session_dtmBusinessDate AS DATE), 120) AS Dt,
  COUNT(DISTINCT Session_lngSessionId) AS ShowsCount,
  SUM(Session_intSeatsSold) AS Admits,
  SUM(Session_intSeatsSold + Session_intSeatsAvail) AS Capacity
FROM tblSession WITH (NOLOCK)
WHERE CAST(Session_dtmBusinessDate AS DATE) BETWEEN '$fromDate' AND '$toDate'
GROUP BY CAST(Session_dtmBusinessDate AS DATE)
ORDER BY Dt ASC
"@

$ticketSql = @"
SELECT
  CONVERT(VARCHAR(10), CAST(s.Session_dtmBusinessDate AS DATE), 120) AS Dt,
  SUM(CASE WHEN t.TransT_strStatus != 'R' THEN t.TransT_curValueEach ELSE -t.TransT_curValueEach END) AS BoxCollection
FROM tblSession s WITH (NOLOCK)
INNER JOIN tblTrans_Ticket t WITH (NOLOCK) ON s.Session_lngSessionId = t.Session_lngSessionId
WHERE CAST(s.Session_dtmBusinessDate AS DATE) BETWEEN '$fromDate' AND '$toDate'
GROUP BY CAST(s.Session_dtmBusinessDate AS DATE)
"@

$cafeSql = @"
SELECT
  CONVERT(VARCHAR(10), CAST(DATEADD(hour, -6, i.TransI_dtmDateTime) AS DATE), 120) AS Dt,
  ROUND(SUM(CASE WHEN i.TransI_strType = 'S' AND I.Item_strReport <> 'Y' THEN
    CASE WHEN i.TransI_strStatus != 'R' THEN i.TransI_curValueEach * i.TransI_decNoOfItems ELSE -(i.TransI_curValueEach * i.TransI_decNoOfItems) END
  ELSE 0 END), 0) AS CafeCollection
FROM tblTrans_Inventory i WITH (NOLOCK)
INNER JOIN tblItem I WITH (NOLOCK) ON i.Item_strItemId = I.Item_strItemId
WHERE CAST(DATEADD(hour, -6, i.TransI_dtmDateTime) AS DATE) BETWEEN '$fromDate' AND '$toDate'
GROUP BY CAST(DATEADD(hour, -6, i.TransI_dtmDateTime) AS DATE)
"@

$sessionRows = Invoke-VistaSql -Query $sessionSql
$ticketRows = Invoke-VistaSql -Query $ticketSql
$cafeRows = Invoke-VistaSql -Query $cafeSql

$ticketMap = @{}
foreach ($row in $ticketRows.Rows) { $ticketMap[$row["Dt"]] = [double]$row["BoxCollection"] }

$cafeMap = @{}
foreach ($row in $cafeRows.Rows) { $cafeMap[$row["Dt"]] = [double]$row["CafeCollection"] }

$records = @()
foreach ($row in $sessionRows.Rows) {
  $dt = [string]$row["Dt"]
  $admits = [int]$row["Admits"]
  $cap = [int]$row["Capacity"]
  $shows = [int]$row["ShowsCount"]
  $box = if ($ticketMap.ContainsKey($dt)) { [Math]::Round($ticketMap[$dt], 0) } else { 0 }
  $fnb = if ($cafeMap.ContainsKey($dt)) { [Math]::Round($cafeMap[$dt], 0) } else { 0 }

  $records += @{
    businessDate = $dt
    ticketsSold = $admits
    capacity = $cap
    showsCount = $shows
    ticketRevenue = $box
    fnbRevenue = $fnb
    totalGrossRevenue = ($box + $fnb)
  }
}

$payload = @{
  cinemaId = $CinemaId
  licenseCode = $LicenseCode
  records = $records
} | ConvertTo-Json -Depth 4

$headers = @{ "Content-Type" = "application/json" }
if ($SyncKey) { $headers["x-pos-sync-key"] = $SyncKey }

$resp = Invoke-RestMethod -Uri $ApiUrl -Method Post -Headers $headers -Body $payload -TimeoutSec 20
Write-Host "[$CinemaId] Synced $($records.Count) day(s): $($resp.message)"
