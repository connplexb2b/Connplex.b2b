import { NextRequest } from 'next/server';
import { FranchiseDashboardService } from '@/services/FranchiseDashboardService';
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

    const data = await FranchiseDashboardService.getSyncStatus();
    return jsonResponse({
      status: 200,
      data,
    });
  } catch (err: any) {
    return jsonResponse({ status: 500, message: err.message }, 500);
  }
}
