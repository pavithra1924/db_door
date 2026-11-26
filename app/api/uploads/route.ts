import { NextRequest, NextResponse } from 'next/server';
import { getDb, initDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await initDb();
    const db = getDb();

    const result = await db.execute(`
      SELECT 
        u.id, 
        u.file_name, 
        u.sheet_name, 
        u.uploaded_at, 
        u.total_rows, 
        u.columns,
        u.table_name
      FROM uploads u
      ORDER BY u.id DESC;
    `);

    const uploads = result.rows.map((row) => ({
      id: Number(row.id),
      fileName: String(row.file_name),
      sheetName: String(row.sheet_name),
      uploadedAt: String(row.uploaded_at),
      totalRows: Number(row.total_rows),
      columns: JSON.parse(String(row.columns || '[]')),
      tableName: String(row.table_name),
    }));

    return NextResponse.json({ success: true, uploads });
  } catch (error: any) {
    console.error('Fetch uploads error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch uploads' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Upload ID is required' },
        { status: 400 }
      );
    }

    await initDb();
    const db = getDb();

    // Find table name to clean up
    const uploadRes = await db.execute({
      sql: 'SELECT table_name FROM uploads WHERE id = ?;',
      args: [id],
    });

    if (uploadRes.rows.length > 0) {
      const tableName = uploadRes.rows[0].table_name;
      if (tableName) {
        try {
          await db.execute(`DROP TABLE IF EXISTS "${tableName}";`);
        } catch (e) {
          console.warn('Failed to drop dynamic table:', e);
        }
      }
    }

    // Delete records and upload metadata
    await db.execute({
      sql: 'DELETE FROM sheet_records WHERE upload_id = ?;',
      args: [id],
    });

    await db.execute({
      sql: 'DELETE FROM uploads WHERE id = ?;',
      args: [id],
    });

    return NextResponse.json({
      success: true,
      message: `Upload #${id} and associated rows deleted successfully`,
    });
  } catch (error: any) {
    console.error('Delete upload error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete upload' },
      { status: 500 }
    );
  }
}
