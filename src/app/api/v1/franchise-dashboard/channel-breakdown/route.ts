import { NextRequest } from 'next/server';
import { FranchiseDashboardService } from '@/services/FranchiseDashboardService';
import { resolveDashboardAuth } from '@/lib/dashboardAuth';
import { maybeRequireConnCloudAuth } from '@/lib/conncloudAuth';
import { handleOptions, jsonResponse } from '../cors';

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedCinema = searchParams.get('franchiseCode') || searchParams.get('cinemaId');
    const authCheck = await maybeRequireConnCloudAuth(req, 'dashboard', 'read', requestedCinema);
    if (!authCheck.ok) return authCheck.response;

    const auth = resolveDashboardAuth(req);
    const scopedCode = authCheck.enforced
      ? authCheck.scope.isAll
        ? null
        : authCheck.scope.canonicalCinemaId
      : auth.effectiveFranchiseCode;
    const role = authCheck.enforced
      ? authCheck.user.isCorporate
        ? 'CORPORATE_ADMIN'
        : 'FRANCHISE_OWNER'
      : auth.role;

    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;

    const data = await FranchiseDashboardService.getChannelBreakdown(
      scopedCode,
      startDate,
      endDate
    );
    return jsonResponse({
      status: 200,
      userRole: role,
      scopedFranchise: scopedCode,
      data,
    });
  } catch (err: any) {
    return jsonResponse({ status: 500, message: err.message }, 500);
  }
}
