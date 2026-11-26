import { NextRequest, NextResponse } from 'next/server';
import { getDb, initDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const uploadId = searchParams.get('uploadId');
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const search = searchParams.get('search') || '';

    if (!uploadId) {
      return NextResponse.json(
        { success: false, error: 'uploadId parameter is required' },
        { status: 400 }
      );
    }

    await initDb();
    const db = getDb();

    // Fetch upload metadata
    const uploadRes = await db.execute({
      sql: 'SELECT * FROM uploads WHERE id = ?;',
      args: [uploadId],
    });

    if (uploadRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Dataset not found' },
        { status: 404 }
      );
    }

    const upload = uploadRes.rows[0];
    const columns: string[] = JSON.parse(String(upload.columns || '[]'));

    // Count total rows matching search
    let totalRows = 0;
    let records: any[] = [];

    const offset = (page - 1) * limit;

    if (search.trim()) {
      const searchPattern = `%${search.trim().toLowerCase()}%`;
      const countRes = await db.execute({
        sql: `SELECT COUNT(*) as count FROM sheet_records 
              WHERE upload_id = ? AND LOWER(data) LIKE ?;`,
        args: [uploadId, searchPattern],
      });
      totalRows = Number(countRes.rows[0]?.count || 0);

      const recordsRes = await db.execute({
        sql: `SELECT id, row_index, data, created_at FROM sheet_records 
              WHERE upload_id = ? AND LOWER(data) LIKE ?
              ORDER BY row_index ASC 
              LIMIT ? OFFSET ?;`,
        args: [uploadId, searchPattern, limit, offset],
      });

      records = recordsRes.rows.map((r) => ({
        id: Number(r.id),
        rowIndex: Number(r.row_index),
        data: JSON.parse(String(r.data)),
        createdAt: String(r.created_at),
      }));
    } else {
      const countRes = await db.execute({
        sql: `SELECT COUNT(*) as count FROM sheet_records WHERE upload_id = ?;`,
        args: [uploadId],
      });
      totalRows = Number(countRes.rows[0]?.count || 0);

      const recordsRes = await db.execute({
        sql: `SELECT id, row_index, data, created_at FROM sheet_records 
              WHERE upload_id = ? 
              ORDER BY row_index ASC 
              LIMIT ? OFFSET ?;`,
        args: [uploadId, limit, offset],
      });

      records = recordsRes.rows.map((r) => ({
        id: Number(r.id),
        rowIndex: Number(r.row_index),
        data: JSON.parse(String(r.data)),
        createdAt: String(r.created_at),
      }));
    }

    return NextResponse.json({
      success: true,
      meta: {
        uploadId: Number(upload.id),
        fileName: String(upload.file_name),
        sheetName: String(upload.sheet_name),
        columns,
        tableName: String(upload.table_name),
        totalRows,
        page,
        limit,
        totalPages: Math.ceil(totalRows / limit) || 1,
      },
      records,
    });
  } catch (error: any) {
    console.error('Fetch records error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch records' },
      { status: 500 }
    );
  }
}
