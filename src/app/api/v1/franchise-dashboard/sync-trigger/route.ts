import { NextRequest } from 'next/server';
import { FranchiseDashboardService } from '@/services/FranchiseDashboardService';
import { requirePosSyncSecret } from '@/lib/conncloudAuth';
import { handleOptions, jsonResponse } from '../cors';

export async function OPTIONS() {
  return handleOptions();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const syncAuth = requirePosSyncSecret(req, body.syncKey);
    if (!syncAuth.ok) {
      return syncAuth.response;
    }

    const data = await FranchiseDashboardService.triggerManualSync({
      franchiseCode: body.franchiseCode || undefined,
      startDate: body.startDate || undefined,
      endDate: body.endDate || undefined,
    });

    return jsonResponse({
      status: 200,
      data,
    });
  } catch (err: any) {
    return jsonResponse({ status: 500, message: err.message }, 500);
  }
}
