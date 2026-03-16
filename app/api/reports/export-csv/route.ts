import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { getFilteredReportData, ReportFilters } from '@/services/report-service';
import { stringify } from 'csv-stringify/sync';

async function handler(req: NextRequest, user: User) {
  try {
    const url = new URL(req.url);
    const filters: ReportFilters = {
      branchId: url.searchParams.get('branchId') || undefined,
      positionType: url.searchParams.get('positionType') as any || undefined,
      status: url.searchParams.get('status') || undefined,
      startDate: url.searchParams.get('startDate') ? parseInt(url.searchParams.get('startDate')!) : undefined,
      endDate: url.searchParams.get('endDate') ? parseInt(url.searchParams.get('endDate')!) : undefined,
    };

    // RBAC
    if (user.role === 'principal') {
      filters.branchId = user.branchId || undefined;
    }

    const data = await getFilteredReportData(filters);

    // Format for CSV
    const csvData = data.map(item => ({
      'Branch Name': item.branchName,
      'Position Title': item.positionTitle,
      'Position Type': item.positionType,
      'Status': item.status,
      'Created Date': new Date(item.createdAt || 0).toLocaleDateString(),
      'Notes': item.notes || ''
    }));

    const csvString = stringify(csvData, { header: true });

    return new NextResponse(csvString, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="recruittrack_report.csv"'
      }
    });

  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const GET = withRole(['super_admin', 'admin', 'agm', 'rnd', 'principal'], handler);
