import { NextResponse } from 'next/server';
import { getDb, initDb, isCloudConfigured } from '@/lib/db';

export async function GET() {
  try {
    await initDb();
    const db = getDb();

    const uploadCountRes = await db.execute('SELECT COUNT(*) as count FROM uploads;');
    const recordCountRes = await db.execute('SELECT COUNT(*) as count FROM sheet_records;');

    const uploadCount = Number(uploadCountRes.rows[0]?.count || 0);
    const recordCount = Number(recordCountRes.rows[0]?.count || 0);

    const isCloud = isCloudConfigured();

    return NextResponse.json({
      success: true,
      mode: isCloud ? 'cloud' : 'local',
      message: isCloud
        ? 'Connected to Turso Cloud SQLite (24/7 Cloud Persistence active even if laptop is off)'
        : 'Running in Local SQLite mode (file:local.db). For Vercel, set TURSO_DATABASE_URL to keep it active 24/7.',
      stats: {
        totalUploads: uploadCount,
        totalRecords: recordCount,
      },
    });
  } catch (error: any) {
    console.error('Database connection error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to connect to database',
      },
      { status: 500 }
    );
  }
}
