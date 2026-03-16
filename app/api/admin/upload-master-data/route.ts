import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { db } from '@/lib/firebase-admin';

async function handler(req: NextRequest, user: User) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'INVALID_INPUT', message: 'No file provided' }, { status: 400 });
    }

    // Since this is a basic implementation of CSV upload, we'll parse the file text.
    // In production, libraries like 'csv-parse' or 'papaparse' should be used.
    const text = await file.text();
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    
    const headers = lines[0].split(',');
    
    const batch = db.batch();
    let count = 0;

    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].split(',');
      if (row.length !== headers.length) continue; // Skip malformed rows

      // Assume structure: branchId, branchName, positionId, title, type, targetCount
      const [branchId, branchName, positionId, title, type, targetCount] = row;

      // 1. Ensure branch exists
      const branchRef = db.collection('branches').doc(branchId);
      batch.set(branchRef, {
        branchId,
        branchName,
        region: 'Uploaded via Admin', // Default stub
        createdAt: Date.now(),
      }, { merge: true });

      // 2. Set Position
      const posRef = db.collection('positions').doc(positionId);
      batch.set(posRef, {
        positionId,
        branchId,
        title,
        type: type === 'teaching' ? 'teaching' : 'non-teaching',
        targetCount: parseInt(targetCount, 10) || 0,
      });

      count++;
    }

    await batch.commit();

    await db.collection('audit_logs').add({
      userId: user.userId,
      action: 'master_data_upload',
      targetType: 'system',
      targetId: 'master_data',
      timestamp: Date.now(),
      metadata: { rowsProcessed: count }
    });

    return NextResponse.json({ data: { message: `Successfully processed ${count} positions` } });
  } catch (error: any) {
    console.error('Master data upload error', error);
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

// Only admin roles can upload master data
export const POST = withRole(['super_admin', 'admin'], handler);
