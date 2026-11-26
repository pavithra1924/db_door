import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { getDb, initDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

function sanitizeIdentifier(name: string): string {
  // Replace non-alphanumeric characters with underscores
  const clean = name.trim().replace(/[^a-zA-Z0-9_]/g, '_');
  return clean.length > 0 ? clean : 'column';
}

export async function POST(req: NextRequest) {
  try {
    await initDb();
    const db = getDb();

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file uploaded' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Read the Excel / CSV workbook
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return NextResponse.json(
        { success: false, error: 'The uploaded file contains no sheets' },
        { status: 400 }
      );
    }

    const results = [];
    const nowIso = new Date().toISOString();

    // Process each sheet in the workbook
    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      // Convert sheet to JSON array of objects
      const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(worksheet, {
        defval: '',
        raw: false,
      });

      if (rawRows.length === 0) {
        continue;
      }

      // Collect all distinct column headers from the sheet
      const columnSet = new Set<string>();
      rawRows.forEach((row) => {
        Object.keys(row).forEach((col) => columnSet.add(col));
      });
      const columns = Array.from(columnSet);

      const timestamp = Date.now();
      const sanitizedSheetName = sanitizeIdentifier(sheetName);
      const tableName = `sheet_${sanitizedSheetName}_${timestamp}`;

      // Insert record into uploads metadata table
      const insertUploadResult = await db.execute({
        sql: `INSERT INTO uploads (file_name, sheet_name, uploaded_at, total_rows, columns, table_name)
              VALUES (?, ?, ?, ?, ?, ?);`,
        args: [
          file.name,
          sheetName,
          nowIso,
          rawRows.length,
          JSON.stringify(columns),
          tableName,
        ],
      });

      const uploadId = Number(insertUploadResult.lastInsertRowid);

      // Create a dynamic dedicated table for direct SQL queries
      const columnDefinitions = columns
        .map((col) => `"${sanitizeIdentifier(col)}" TEXT`)
        .join(', ');

      try {
        await db.execute(`
          CREATE TABLE IF NOT EXISTS "${tableName}" (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            upload_id INTEGER,
            row_index INTEGER,
            ${columnDefinitions}
          );
        `);
      } catch (tableErr) {
        console.warn('Could not create dynamic table, falling back to sheet_records table only:', tableErr);
      }

      // Batch insert rows into sheet_records (in chunks of 100 for safety and speed)
      const chunkSize = 100;
      for (let i = 0; i < rawRows.length; i += chunkSize) {
        const chunk = rawRows.slice(i, i + chunkSize);
        const batchStatements = chunk.map((row, idx) => ({
          sql: `INSERT INTO sheet_records (upload_id, row_index, data, created_at) VALUES (?, ?, ?, ?);`,
          args: [uploadId, i + idx + 1, JSON.stringify(row), nowIso],
        }));

        await db.batch(batchStatements);
      }

      results.push({
        uploadId,
        sheetName,
        totalRows: rawRows.length,
        columns,
        tableName,
      });
    }

    if (results.length === 0) {
      return NextResponse.json(
        { success: false, error: 'The uploaded sheet contained no data rows' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Successfully stored ${results.reduce((acc, r) => acc + r.totalRows, 0)} rows in SQLite!`,
      fileName: file.name,
      sheets: results,
    });
  } catch (error: any) {
    console.error('Upload error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to process Excel file',
      },
      { status: 500 }
    );
  }
}
