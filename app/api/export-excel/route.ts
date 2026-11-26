import { NextRequest, NextResponse } from 'next/server';
import { getDb, initDb } from '@/lib/db';
import * as XLSX from 'xlsx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const deviceId = searchParams.get('deviceId') || '10:97:BD:31:C4:18';

    let rows: any[] = [];

    // Try Google Sheets first if configured
    const googleSheetUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
    if (googleSheetUrl) {
      try {
        const sheetRes = await fetch(googleSheetUrl, { cache: 'no-store' });
        const sheetData = await sheetRes.json();
        if (sheetData && sheetData.events && sheetData.events.length > 0) {
          rows = sheetData.events.map((e: any) => ({
            "Log ID": e.id,
            "Timestamp": e.timestamp,
            "Device MAC": e.deviceId,
            "Door Status": e.doorStatus,
            "Angle (deg)": e.angle,
            "Max Angle (deg)": e.maxAngle,
            "Action": e.action,
            "WiFi RSSI (dBm)": e.rssi !== null ? e.rssi : "",
            "Firmware Version": e.firmwareVersion || ""
          }));
        }
      } catch (err) {
        console.warn('Fallback to SQLite for Excel export:', err);
      }
    }

    // Fallback to SQLite if rows empty
    if (rows.length === 0) {
      await initDb();
      const db = getDb();
      const res = await db.execute({
        sql: `SELECT 
                id as "Log ID",
                timestamp as "Timestamp",
                device_id as "Device MAC",
                door_status as "Door Status",
                angle as "Angle (deg)",
                max_angle as "Max Angle (deg)",
                action as "Action",
                rssi as "WiFi RSSI (dBm)",
                firmware_version as "Firmware Version"
              FROM door_events 
              WHERE device_id = ? 
              ORDER BY id ASC;`,
        args: [deviceId]
      });

      rows = res.rows.map(r => ({
        "Log ID": Number(r["Log ID"]),
        "Timestamp": String(r["Timestamp"]),
        "Device MAC": String(r["Device MAC"]),
        "Door Status": String(r["Door Status"]),
        "Angle (deg)": Number(r["Angle (deg)"]),
        "Max Angle (deg)": Number(r["Max Angle (deg)"]),
        "Action": String(r["Action"]),
        "WiFi RSSI (dBm)": r["WiFi RSSI (dBm)"] !== null ? Number(r["WiFi RSSI (dBm)"]) : "",
        "Firmware Version": String(r["Firmware Version"] || "")
      }));
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const colWidths = [
      { wch: 10 },
      { wch: 22 },
      { wch: 22 },
      { wch: 16 },
      { wch: 14 },
      { wch: 16 },
      { wch: 12 },
      { wch: 18 },
      { wch: 18 }
    ];
    ws['!cols'] = colWidths;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Door Sensor Events");

    const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const filename = `door_sensor_log_${deviceId.replace(/[^a-zA-Z0-9]/g, '_')}.xlsx`;

    return new NextResponse(excelBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });

  } catch (error: any) {
    console.error('Excel Export error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to export Excel file' },
      { status: 500 }
    );
  }
}
