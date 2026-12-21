import crypto from "crypto";
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import Franchise from "../models/Franchise.js";
import DailyFranchiseRevenue from "../models/DailyFranchiseRevenue.js";
import SyncStatus from "../models/SyncStatus.js";
import ReconciliationAudit from "../models/ReconciliationAudit.js";
import { getIndianBusinessDate, resolveDatePreset } from "../services/dateUtils.js";

const router = express.Router();

const BCRYPT_COST = 12;
const DEFAULT_SESSION_HOURS = 12;
const SESSION_EXPIRED_MSG = "Admin session expired. Sign in again.";
const INVALID_CREDS_MSG = "Invalid admin credentials.";
const MISSING_FIELDS_MSG = "Enter the admin username and password.";
const RATE_LIMIT_MSG = "Too many attempts. Try again later.";

// Precomputed dummy hash (cost 12) generated from random bytes so bcrypt.compare
// always executes in constant cost even when the username does not exist.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  crypto.randomBytes(32).toString("hex"),
  BCRYPT_COST
);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function getJwtSecret() {
  const secret = process.env.ADMIN_JWT_SECRET;
  return typeof secret === "string" && secret.trim().length > 0 ? secret.trim() : null;
}

function getSessionExpiresInSeconds() {
  const raw = Number(process.env.ADMIN_SESSION_HOURS);
  const hours = Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_SESSION_HOURS;
  return Math.round(hours * 3600);
}

function isValidBcryptHash(hash) {
  return typeof hash === "string" && /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash);
}

function safeEqualStrings(a, b) {
  const digestA = crypto.createHash("sha256").update(String(a)).digest();
  const digestB = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

function requireDbConnection(res) {
  if (!isDbConnected()) {
    res.status(503).json({
      success: false,
      message: "Database is currently unavailable.",
    });
    return false;
  }
  return true;
}

function getDateRangeFromQuery(query, defaultPreset = "Month-to-Date") {
  const from = typeof query?.fromDate === "string" ? query.fromDate.trim() : "";
  const to = typeof query?.toDate === "string" ? query.toDate.trim() : "";
  if (ISO_DATE_RE.test(from) && ISO_DATE_RE.test(to) && from <= to) {
    return { startDate: from, endDate: to };
  }
  return resolveDatePreset(defaultPreset);
}

function buildDateSequence(startDate, endDate) {
  const dates = [];
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const cursor = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));

  while (cursor <= end) {
    const y = cursor.getUTCFullYear();
    const m = String(cursor.getUTCMonth() + 1).padStart(2, "0");
    const d = String(cursor.getUTCDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${d}`);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

// Rate limiter: 10 attempts per 15 minutes per IP on POST /api/admin/auth
const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: RATE_LIMIT_MSG,
    });
  },
});

/**
 * Reusable middleware that verifies an Admin Bearer JWT (HS256)
 * and rejects missing, invalid, expired, or non-admin tokens with 401.
 */
export function requireAdmin(req, res, next) {
  const authHeader = req.headers?.authorization || "";
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: SESSION_EXPIRED_MSG,
    });
  }

  const token = authHeader.slice(7).trim();
  const secret = getJwtSecret();
  if (!token || !secret) {
    return res.status(401).json({
      success: false,
      message: SESSION_EXPIRED_MSG,
    });
  }

  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (
      !payload ||
      typeof payload !== "object" ||
      payload.role !== "admin" ||
      typeof payload.sub !== "string" ||
      payload.sub.trim().length === 0
    ) {
      return res.status(401).json({
        success: false,
        message: SESSION_EXPIRED_MSG,
      });
    }

    req.admin = {
      username: payload.sub,
      role: "admin",
    };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: SESSION_EXPIRED_MSG,
    });
  }
}

/**
 * POST /api/admin/auth
 * Authenticates against the MongoDB Admin collection, or falls back to
 * ADMIN_USERNAME + ADMIN_PASSWORD_HASH only when the Admin collection is empty.
 */
router.post("/auth", adminAuthLimiter, async (req, res) => {
  try {
    const rawUsername = req.body?.username;
    const rawPassword = req.body?.password;

    if (
      typeof rawUsername !== "string" ||
      typeof rawPassword !== "string" ||
      rawUsername.trim().length === 0 ||
      rawPassword.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: MISSING_FIELDS_MSG,
      });
    }

    const secret = getJwtSecret();
    if (!secret) {
      return res.status(500).json({
        success: false,
        message: "Admin authentication is not configured on the server.",
      });
    }

    const normalizedUsername = rawUsername.trim().toLowerCase();
    const candidatePassword = rawPassword;

    let hashToCompare = DUMMY_PASSWORD_HASH;
    let usernameMatches = false;
    let matchedAdminDoc = null;
    let matchedUsername = normalizedUsername;

    let useEnvFallback = true;

    if (isDbConnected()) {
      const adminCount = await Admin.countDocuments();
      if (adminCount > 0) {
        useEnvFallback = false;
        const dbAdmin = await Admin.findOne({
          username: normalizedUsername,
          active: true,
          role: "admin",
        });

        if (dbAdmin && isValidBcryptHash(dbAdmin.passwordHash)) {
          hashToCompare = dbAdmin.passwordHash;
          usernameMatches = true;
          matchedAdminDoc = dbAdmin;
          matchedUsername = dbAdmin.username;
        }
      }
    }

    if (useEnvFallback) {
      const envUsername = (process.env.ADMIN_USERNAME || "").trim().toLowerCase();
      const envHash = (process.env.ADMIN_PASSWORD_HASH || "").trim();

      if (envUsername && isValidBcryptHash(envHash)) {
        const isUserMatch = safeEqualStrings(normalizedUsername, envUsername);
        hashToCompare = envHash;
        usernameMatches = isUserMatch;
        matchedUsername = envUsername;
      }
    }

    // Always run bcrypt.compare to prevent username enumeration via timing
    const passwordMatches = await bcrypt.compare(candidatePassword, hashToCompare);

    if (!usernameMatches || !passwordMatches) {
      return res.status(401).json({
        success: false,
        message: INVALID_CREDS_MSG,
      });
    }

    if (matchedAdminDoc) {
      matchedAdminDoc.lastLoginAt = new Date();
      await matchedAdminDoc.save().catch(() => {});
    }

    const expiresIn = getSessionExpiresInSeconds();
    const user = {
      username: matchedUsername,
      role: "admin",
    };

    const token = jwt.sign(
      { sub: user.username, role: "admin" },
      secret,
      { algorithm: "HS256", expiresIn }
    );

    return res.status(200).json({
      success: true,
      token,
      expiresIn,
      user,
    });
  } catch (err) {
    console.error(`[Admin Auth Error] ${err.message}`);
    return res.status(500).json({
      success: false,
      message: "Authentication error. Please try again later.",
    });
  }
});

/**
 * GET /api/admin/me
 */
router.get("/me", requireAdmin, (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.admin,
  });
});

/**
 * GET /api/admin/overview
 * Strictly read-only aggregation from Franchise, DailyFranchiseRevenue, and SyncStatus.
 * No synthetic or hardcoded fallback metrics.
 */
router.get("/overview", requireAdmin, async (req, res) => {
  if (!requireDbConnection(res)) return;

  try {
    const requestedDate =
      typeof req.query?.date === "string" && ISO_DATE_RE.test(req.query.date.trim())
        ? req.query.date.trim()
        : getIndianBusinessDate();

    const [y, m] = requestedDate.split("-").map(Number);
    const mtdStart = `${y}-${String(m).padStart(2, "0")}-01`;
    const last7Range = resolveDatePreset("Last 7 Days");
    const last7Dates = buildDateSequence(last7Range.startDate, last7Range.endDate);

    const [franchises, mtdRecords, todayRecords, last7Records, latestSync] =
      await Promise.all([
        Franchise.find({ status: "ACTIVE" }).lean(),
        DailyFranchiseRevenue.find({
          businessDate: { $gte: mtdStart, $lte: requestedDate },
        }).lean(),
        DailyFranchiseRevenue.find({ businessDate: requestedDate }).lean(),
        DailyFranchiseRevenue.find({
          businessDate: { $gte: last7Range.startDate, $lte: last7Range.endDate },
        }).lean(),
        SyncStatus.findOne({ syncType: "REVENUE_10MIN" }).sort({ startedAt: -1 }).lean(),
      ]);

    const configuredScreens = franchises.reduce(
      (sum, f) => sum + (Number(f.screenCount) || 0),
      0
    );

    // MTD aggregates
    const hasMtdData = mtdRecords.length > 0;
    let networkGrossMtd = 0;
    let ticketRevenueMtd = 0;
    let fnbRevenueMtd = 0;
    let ticketsSoldMtd = 0;
    let availableSeatsMtd = 0;
    const byFranchiseMtd = new Map();

    for (const r of mtdRecords) {
      const gross = Number(r.totalGrossRevenue) || 0;
      const ticket = Number(r.ticketRevenue) || 0;
      const fnb = Number(r.fnbRevenue) || 0;
      const tickets = Number(r.ticketsSold) || 0;
      const seats = Number(r.availableSeats) || 0;

      networkGrossMtd += gross;
      ticketRevenueMtd += ticket;
      fnbRevenueMtd += fnb;
      ticketsSoldMtd += tickets;
      availableSeatsMtd += seats;

      const cur = byFranchiseMtd.get(r.franchiseCode) || {
        grossRevenue: 0,
        ticketRevenue: 0,
        fnbRevenue: 0,
        ticketsSold: 0,
        availableSeats: 0,
      };
      cur.grossRevenue += gross;
      cur.ticketRevenue += ticket;
      cur.fnbRevenue += fnb;
      cur.ticketsSold += tickets;
      cur.availableSeats += seats;
      byFranchiseMtd.set(r.franchiseCode, cur);
    }

    const avgOccupancy =
      availableSeatsMtd > 0 ? round1((ticketsSoldMtd / availableSeatsMtd) * 100) : null;

    // Today's aggregates
    const hasTodayData = todayRecords.length > 0;
    const ticketsSoldToday = hasTodayData
      ? todayRecords.reduce((sum, r) => sum + (Number(r.ticketsSold) || 0), 0)
      : null;
    const showsReportedToday = hasTodayData
      ? todayRecords.reduce((sum, r) => sum + (Number(r.showsCount) || 0), 0)
      : null;

    // Last 7 days revenue split: box office (ticketRevenue) vs cafe (fnbRevenue)
    const dailyMap = new Map();
    for (const r of last7Records) {
      const cur = dailyMap.get(r.businessDate) || {
        boxOfficeRevenue: 0,
        cafeRevenue: 0,
        totalGrossRevenue: 0,
        ticketsSold: 0,
        hasData: false,
      };
      cur.boxOfficeRevenue += Number(r.ticketRevenue) || 0;
      cur.cafeRevenue += Number(r.fnbRevenue) || 0;
      cur.totalGrossRevenue += Number(r.totalGrossRevenue) || 0;
      cur.ticketsSold += Number(r.ticketsSold) || 0;
      cur.hasData = true;
      dailyMap.set(r.businessDate, cur);
    }

    const last7DaysRevenueSplit = last7Dates.map((date) => {
      const d = dailyMap.get(date);
      return {
        date,
        boxOfficeRevenue: d ? round2(d.boxOfficeRevenue) : 0,
        cafeRevenue: d ? round2(d.cafeRevenue) : 0,
        totalGrossRevenue: d ? round2(d.totalGrossRevenue) : 0,
        ticketsSold: d ? d.ticketsSold : 0,
        hasData: Boolean(d?.hasData),
      };
    });

    // Top theatres (ranked by MTD gross revenue)
    const franchiseByCode = new Map(franchises.map((f) => [f.franchiseCode, f]));
    const topTheatres = Array.from(byFranchiseMtd.entries())
      .map(([franchiseCode, agg]) => {
        const meta = franchiseByCode.get(franchiseCode);
        return {
          franchiseCode,
          vistaCinemaId: meta?.vistaCinemaId || null,
          name: meta?.name || franchiseCode,
          city: meta?.city || null,
          state: meta?.state || null,
          screenCount: meta?.screenCount ?? null,
          mtdGrossRevenue: round2(agg.grossRevenue),
          mtdBoxOfficeRevenue: round2(agg.ticketRevenue),
          mtdCafeRevenue: round2(agg.fnbRevenue),
          mtdTicketsSold: agg.ticketsSold,
          occupancyPercent:
            agg.availableSeats > 0
              ? round1((agg.ticketsSold / agg.availableSeats) * 100)
              : null,
        };
      })
      .sort((a, b) => b.mtdGrossRevenue - a.mtdGrossRevenue)
      .slice(0, 5);

    return res.status(200).json({
      success: true,
      dateRange: {
        mtdStart,
        asOfDate: requestedDate,
        last7DaysStart: last7Range.startDate,
        last7DaysEnd: last7Range.endDate,
      },
      kpis: {
        networkGrossMtd: hasMtdData ? round2(networkGrossMtd) : null,
        ticketRevenueMtd: hasMtdData ? round2(ticketRevenueMtd) : null,
        fnbRevenueMtd: hasMtdData ? round2(fnbRevenueMtd) : null,
        ticketsSoldMtd: hasMtdData ? ticketsSoldMtd : null,
        avgOccupancy,
        liveScreens: null,
        configuredScreens: franchises.length > 0 ? configuredScreens : null,
        showsReportedToday,
        bookingsToday: null,
        ticketsSoldToday,
        refunds: null,
        activeCinemasCount: franchises.length,
      },
      last7DaysRevenueSplit,
      topTheatres,
      lastSync: latestSync
        ? {
            syncType: latestSync.syncType,
            status: latestSync.status,
            startedAt: latestSync.startedAt,
            completedAt: latestSync.completedAt || null,
            recordsProcessed: latestSync.recordsProcessed ?? 0,
            failedCinemas: latestSync.failedCinemas || [],
          }
        : null,
      unavailableFields: {
        liveScreens:
          "No real-time screen status collection exists in MongoDB; configuredScreens (Franchise.screenCount) and showsReportedToday (DailyFranchiseRevenue.showsCount) are provided instead.",
        bookingsToday:
          "No cinema ticket-booking transaction collection exists in MongoDB (ConsultantBooking is for website inquiries); ticketsSoldToday (DailyFranchiseRevenue.ticketsSold) is provided instead.",
        refunds:
          "No refunds collection or refund fields exist in DailyFranchiseRevenue or any other backend MongoDB model.",
      },
    });
  } catch (err) {
    console.error(`[Admin Overview Error] ${err.message}`);
    return res.status(500).json({
      success: false,
      message: "Failed to load overview data.",
    });
  }
});

/**
 * GET /api/admin/cinemas
 * Lists Franchise documents joined with MTD and latest-day revenue from DailyFranchiseRevenue.
 */
router.get("/cinemas", requireAdmin, async (req, res) => {
  if (!requireDbConnection(res)) return;

  try {
    const today = getIndianBusinessDate();
    const [y, m] = today.split("-").map(Number);
    const mtdStart = `${y}-${String(m).padStart(2, "0")}-01`;

    const [franchises, mtdAgg, latestAgg] = await Promise.all([
      Franchise.find({}).sort({ name: 1 }).lean(),
      DailyFranchiseRevenue.aggregate([
        { $match: { businessDate: { $gte: mtdStart, $lte: today } } },
        {
          $group: {
            _id: "$franchiseCode",
            mtdGrossRevenue: { $sum: "$totalGrossRevenue" },
            mtdBoxOfficeRevenue: { $sum: "$ticketRevenue" },
            mtdCafeRevenue: { $sum: "$fnbRevenue" },
            mtdTicketsSold: { $sum: "$ticketsSold" },
            mtdAvailableSeats: { $sum: "$availableSeats" },
            daysReported: { $sum: 1 },
          },
        },
      ]),
      DailyFranchiseRevenue.aggregate([
        { $sort: { businessDate: -1 } },
        {
          $group: {
            _id: "$franchiseCode",
            businessDate: { $first: "$businessDate" },
            totalGrossRevenue: { $first: "$totalGrossRevenue" },
            ticketRevenue: { $first: "$ticketRevenue" },
            fnbRevenue: { $first: "$fnbRevenue" },
            ticketsSold: { $first: "$ticketsSold" },
            occupancyPercentage: { $first: "$occupancyPercentage" },
            lastSyncedAt: { $first: "$lastSyncedAt" },
          },
        },
      ]),
    ]);

    const mtdMap = new Map(mtdAgg.map((row) => [row._id, row]));
    const latestMap = new Map(latestAgg.map((row) => [row._id, row]));

    const cinemas = franchises.map((f) => {
      const mtd = mtdMap.get(f.franchiseCode);
      const latest = latestMap.get(f.franchiseCode);
      return {
        franchiseCode: f.franchiseCode,
        vistaCinemaId: f.vistaCinemaId,
        name: f.name,
        city: f.city,
        state: f.state,
        status: f.status,
        screenCount: f.screenCount,
        totalSeatCapacity: f.totalSeatCapacity,
        ownerName: f.ownerName,
        contactEmail: f.contactEmail,
        contactPhone: f.contactPhone,
        mtd: mtd
          ? {
              grossRevenue: round2(mtd.mtdGrossRevenue),
              boxOfficeRevenue: round2(mtd.mtdBoxOfficeRevenue),
              cafeRevenue: round2(mtd.mtdCafeRevenue),
              ticketsSold: mtd.mtdTicketsSold,
              occupancyPercent:
                mtd.mtdAvailableSeats > 0
                  ? round1((mtd.mtdTicketsSold / mtd.mtdAvailableSeats) * 100)
                  : null,
              daysReported: mtd.daysReported,
            }
          : null,
        latestDay: latest
          ? {
              businessDate: latest.businessDate,
              grossRevenue: round2(latest.totalGrossRevenue),
              boxOfficeRevenue: round2(latest.ticketRevenue),
              cafeRevenue: round2(latest.fnbRevenue),
              ticketsSold: latest.ticketsSold,
              occupancyPercent: latest.occupancyPercentage,
              lastSyncedAt: latest.lastSyncedAt || null,
            }
          : null,
      };
    });

    return res.status(200).json({
      success: true,
      dateRange: { mtdStart, asOfDate: today },
      count: cinemas.length,
      cinemas,
      dataAvailability: {
        source: "MongoDB (Franchise, DailyFranchiseRevenue)",
        hasFranchiseRecords: franchises.length > 0,
        hasMtdRevenueRecords: mtdAgg.length > 0,
        unavailableFields: {
          liveScreenStatus: "No real-time screen health/session collection exists in MongoDB.",
        },
      },
    });
  } catch (err) {
    console.error(`[Admin Cinemas Error] ${err.message}`);
    return res.status(500).json({
      success: false,
      message: "Failed to load cinemas data.",
    });
  }
});

/**
 * GET /api/admin/movies
 * Strictly read-only aggregation of embedded movies[] arrays inside DailyFranchiseRevenue.
 */
router.get("/movies", requireAdmin, async (req, res) => {
  if (!requireDbConnection(res)) return;

  try {
    const range = getDateRangeFromQuery(req.query, "Month-to-Date");
    const franchiseCode =
      typeof req.query?.franchiseCode === "string" ? req.query.franchiseCode.trim() : "";

    const match = {
      businessDate: { $gte: range.startDate, $lte: range.endDate },
    };
    if (franchiseCode) {
      match.franchiseCode = franchiseCode;
    }

    const rows = await DailyFranchiseRevenue.aggregate([
      { $match: match },
      { $unwind: "$movies" },
      {
        $group: {
          _id: {
            title: "$movies.title",
            filmCode: "$movies.filmCode",
          },
          shows: { $sum: "$movies.shows" },
          ticketsSold: { $sum: "$movies.ticketsSold" },
          ticketRevenue: { $sum: "$movies.ticketRevenue" },
          fnbRevenue: { $sum: "$movies.fnbRevenue" },
          totalRevenue: { $sum: "$movies.totalRevenue" },
          avgOccupancy: { $avg: "$movies.occupancy" },
          cinemasCount: { $addToSet: "$franchiseCode" },
        },
      },
      { $sort: { totalRevenue: -1, ticketsSold: -1 } },
    ]);

    const movies = rows.map((row) => ({
      title: row._id.title,
      filmCode: row._id.filmCode || null,
      shows: row.shows || 0,
      ticketsSold: row.ticketsSold || 0,
      ticketRevenue: round2(row.ticketRevenue || 0),
      fnbRevenue: round2(row.fnbRevenue || 0),
      totalRevenue: round2(row.totalRevenue || 0),
      avgOccupancyPercent:
        row.avgOccupancy !== null && row.avgOccupancy !== undefined
          ? round1(row.avgOccupancy)
          : null,
      cinemasReported: Array.isArray(row.cinemasCount) ? row.cinemasCount.length : 0,
    }));

    return res.status(200).json({
      success: true,
      dateRange: range,
      franchiseCode: franchiseCode || null,
      count: movies.length,
      movies,
      dataAvailability: {
        source: "MongoDB (DailyFranchiseRevenue.movies embedded subdocuments)",
        hasMovieRecords: movies.length > 0,
        unavailableFields: {
          movieCatalog:
            "No standalone Movie catalog collection exists in MongoDB (no language, genre, censor, duration, or poster metadata).",
          liveSessions:
            "No live showtime/session collection exists in MongoDB; Vista live sessions are queried directly by the separate Next.js ConnCloud API.",
        },
      },
    });
  } catch (err) {
    console.error(`[Admin Movies Error] ${err.message}`);
    return res.status(500).json({
      success: false,
      message: "Failed to load movies data.",
    });
  }
});

/**
 * GET /api/admin/finance
 * Strictly read-only aggregation from DailyFranchiseRevenue, ReconciliationAudit,
 * and (if present in the shared DB) franchise_expenses.
 */
router.get("/finance", requireAdmin, async (req, res) => {
  if (!requireDbConnection(res)) return;

  try {
    const range = getDateRangeFromQuery(req.query, "Month-to-Date");
    const franchiseCode =
      typeof req.query?.franchiseCode === "string" ? req.query.franchiseCode.trim() : "";

    const revMatch = {
      businessDate: { $gte: range.startDate, $lte: range.endDate },
    };
    const auditMatch = {
      auditDate: { $gte: range.startDate, $lte: range.endDate },
    };
    if (franchiseCode) {
      revMatch.franchiseCode = franchiseCode;
      auditMatch.franchiseCode = franchiseCode;
    }

    const expenseQuery = {
      date: { $gte: range.startDate, $lte: range.endDate },
    };
    if (franchiseCode) {
      expenseQuery.cinemaId = franchiseCode;
    }

    const [dailyRecords, audits, expensesCollectionExists] = await Promise.all([
      DailyFranchiseRevenue.find(revMatch).sort({ businessDate: 1 }).lean(),
      ReconciliationAudit.find(auditMatch).sort({ auditDate: -1 }).lean(),
      mongoose.connection.db
        .listCollections({ name: "franchise_expenses" })
        .hasNext(),
    ]);

    const expenses = expensesCollectionExists
      ? await mongoose.connection.db
          .collection("franchise_expenses")
          .find(expenseQuery)
          .sort({ date: -1 })
          .toArray()
      : [];

    let totalGrossRevenue = 0;
    let ticketRevenue = 0;
    let fnbRevenue = 0;
    let counterRevenue = 0;
    let bookMyShowRevenue = 0;
    let websiteRevenue = 0;
    let otherRevenue = 0;
    let ticketsSold = 0;
    let totalVarianceAmount = 0;

    const ledgerMap = new Map();
    for (const r of dailyRecords) {
      const gross = Number(r.totalGrossRevenue) || 0;
      const ticket = Number(r.ticketRevenue) || 0;
      const fnb = Number(r.fnbRevenue) || 0;
      const counter = Number(r.counterRevenue) || 0;
      const bms = Number(r.bookMyShowRevenue) || 0;
      const web = Number(r.websiteRevenue) || 0;
      const other = Number(r.otherRevenue) || 0;
      const tickets = Number(r.ticketsSold) || 0;
      const variance = Number(r.varianceAmount) || 0;

      totalGrossRevenue += gross;
      ticketRevenue += ticket;
      fnbRevenue += fnb;
      counterRevenue += counter;
      bookMyShowRevenue += bms;
      websiteRevenue += web;
      otherRevenue += other;
      ticketsSold += tickets;
      totalVarianceAmount += variance;

      const cur = ledgerMap.get(r.businessDate) || {
        businessDate: r.businessDate,
        totalGrossRevenue: 0,
        ticketRevenue: 0,
        fnbRevenue: 0,
        counterRevenue: 0,
        bookMyShowRevenue: 0,
        websiteRevenue: 0,
        otherRevenue: 0,
        ticketsSold: 0,
      };
      cur.totalGrossRevenue += gross;
      cur.ticketRevenue += ticket;
      cur.fnbRevenue += fnb;
      cur.counterRevenue += counter;
      cur.bookMyShowRevenue += bms;
      cur.websiteRevenue += web;
      cur.otherRevenue += other;
      cur.ticketsSold += tickets;
      ledgerMap.set(r.businessDate, cur);
    }

    const dailyLedger = Array.from(ledgerMap.values()).map((d) => ({
      businessDate: d.businessDate,
      totalGrossRevenue: round2(d.totalGrossRevenue),
      ticketRevenue: round2(d.ticketRevenue),
      fnbRevenue: round2(d.fnbRevenue),
      counterRevenue: round2(d.counterRevenue),
      bookMyShowRevenue: round2(d.bookMyShowRevenue),
      websiteRevenue: round2(d.websiteRevenue),
      otherRevenue: round2(d.otherRevenue),
      ticketsSold: d.ticketsSold,
    }));

    const hasRevenue = dailyRecords.length > 0;
    const hasExpenses = expenses.length > 0;
    const approvedExpenses = expenses
      .filter((e) => e.status === "Approved" || e.status === "Paid")
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const pendingExpenses = expenses
      .filter((e) => e.status === "Pending")
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const taxPaidOnExpenses = expenses.reduce(
      (sum, e) => sum + (Number(e.tax) || 0),
      0
    );

    return res.status(200).json({
      success: true,
      dateRange: range,
      franchiseCode: franchiseCode || null,
      summary: {
        totalGrossRevenue: hasRevenue ? round2(totalGrossRevenue) : null,
        boxOfficeRevenue: hasRevenue ? round2(ticketRevenue) : null,
        cafeRevenue: hasRevenue ? round2(fnbRevenue) : null,
        ticketsSold: hasRevenue ? ticketsSold : null,
        reconciliationVarianceTotal: hasRevenue ? round2(totalVarianceAmount) : null,
        approvedExpenses: expensesCollectionExists ? round2(approvedExpenses) : null,
        pendingExpenses: expensesCollectionExists ? round2(pendingExpenses) : null,
        taxPaidOnExpenses: expensesCollectionExists ? round2(taxPaidOnExpenses) : null,
        refunds: null,
      },
      channels: hasRevenue
        ? {
            note: "BookMyShow, Counter, Website, and Other are non-additive channel attributions of boxOfficeRevenue.",
            bookMyShowRevenue: round2(bookMyShowRevenue),
            counterRevenue: round2(counterRevenue),
            websiteRevenue: round2(websiteRevenue),
            otherRevenue: round2(otherRevenue),
          }
        : null,
      dailyLedger,
      reconciliationAudits: audits,
      expenses,
      dataAvailability: {
        sources: {
          revenue: "MongoDB (DailyFranchiseRevenue)",
          reconciliationAudits: "MongoDB (ReconciliationAudit)",
          expenses: expensesCollectionExists
            ? "MongoDB (franchise_expenses)"
            : "Not present in this database",
        },
        hasRevenueRecords: hasRevenue,
        hasAuditRecords: audits.length > 0,
        hasExpenseRecords: hasExpenses,
        unavailableFields: {
          refunds: "No refunds collection or refund fields exist in MongoDB.",
          settlements:
            "No settlements/payouts collection exists in MongoDB (no hardcoded estimates returned).",
          budgetLimits:
            "No departmental budgetLimits collection exists in MongoDB (no hardcoded estimates returned).",
        },
      },
    });
  } catch (err) {
    console.error(`[Admin Finance Error] ${err.message}`);
    return res.status(500).json({
      success: false,
      message: "Failed to load finance data.",
    });
  }
});

export default router;
