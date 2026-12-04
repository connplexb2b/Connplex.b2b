import { NextResponse } from 'next/server';
import { seedAllRegistryFranchises } from '@/lib/bulkSeedFranchises';

export async function POST() {
  try {
    const result = await seedAllRegistryFranchises();
    return NextResponse.json({
      success: true,
      message: `Synced ${result.total} cinemas (${result.created} created, ${result.updated} updated, ${result.usersCreated} logins provisioned).`,
      ...result,
    });
  } catch (error: any) {
    console.error('[POST /api/admin/franchises/bulk-seed] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Bulk seed failed' },
      { status: 500 }
    );
  }
}
