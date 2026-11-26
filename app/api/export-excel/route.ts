import { NextRequest, NextResponse } from 'next/server';
import { getDb, initDb } from '@/lib/db';
import * as XLSX from 'xlsx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await initDb();
    const db = getDb();

    const { searchParams } = new URL(req.url);
    const deviceId = searchParams.get('deviceId') || '10:97:BD:31:C4:18';

    // Fetch all events for the target device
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
              firmware_version as "Firmware Version",
              topic as "MQTT Topic"
            FROM door_events 
            WHERE device_id = ? 
            ORDER BY id ASC;`,
      args: [deviceId]
    });

    const rows = res.rows.map(r => ({
      "Log ID": Number(r["Log ID"]),
      "Timestamp": String(r["Timestamp"]),
      "Device MAC": String(r["Device MAC"]),
      "Door Status": String(r["Door Status"]),
      "Angle (deg)": Number(r["Angle (deg)"]),
      "Max Angle (deg)": Number(r["Max Angle (deg)"]),
      "Action": String(r["Action"]),
      "WiFi RSSI (dBm)": r["WiFi RSSI (dBm)"] !== null ? Number(r["WiFi RSSI (dBm)"]) : "",
      "Firmware Version": String(r["Firmware Version"] || ""),
      "MQTT Topic": String(r["MQTT Topic"] || "")
    }));

    // Create workbook
    const ws = XLSX.utils.json_to_sheet(rows);

    // Auto column widths
    const colWidths = [
      { wch: 10 }, // Log ID
      { wch: 22 }, // Timestamp
      { wch: 22 }, // Device MAC
      { wch: 16 }, // Door Status
      { wch: 14 }, // Angle (deg)
      { wch: 16 }, // Max Angle (deg)
      { wch: 12 }, // Action
      { wch: 18 }, // WiFi RSSI
      { wch: 18 }, // Firmware Version
      { wch: 22 }, // MQTT Topic
    ];
    ws['!cols'] = colWidths;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Door Open-Close Events");

    const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const safeDeviceName = deviceId.replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `door_sensor_log_${safeDeviceName}.xlsx`;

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
