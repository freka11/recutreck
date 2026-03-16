import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { getFilteredReportData, ReportFilters } from '@/services/report-service';
import PDFDocument from 'pdfkit';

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

    if (user.role === 'principal') {
      filters.branchId = user.branchId || undefined;
    }

    const data = await getFilteredReportData(filters);

    // Generate PDF Stream
    const pdfStream = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ margin: 30 });
      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      doc.fontSize(20).text('RecruitTrack Vacancy Report', { align: 'center' });
      doc.moveDown();

      doc.fontSize(12).text(`Generated on: ${new Date().toLocaleString()}`);
      doc.moveDown();

      data.forEach((item, i) => {
        doc.fontSize(10).text(
          `${i + 1}. [${item.branchName}] ${item.positionTitle} (${item.positionType}) - Status: ${item.status}`
        );
      });

      doc.end();
    });

    return new NextResponse(pdfStream as any, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="recruittrack_report.pdf"'
      }
    });

  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const GET = withRole(['super_admin', 'admin', 'agm', 'rnd', 'principal'], handler);
