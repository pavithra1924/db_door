import { NextRequest, NextResponse } from 'next/server';
import { getDb, initDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    await initDb();
    const db = getDb();

    const body = await req.json();

    // Support both flattened event objects and raw _dataset payloads
    let deviceId = body.deviceId || body["Device MAC"] || "Unknown";
    let doorStatus = body.doorStatus || body["Door Status"] || "UNKNOWN";
    let angle = Number(body.angle ?? body["Angle (deg)"] ?? 0.0);
    let maxAngle = Number(body.maxAngle ?? body["Max Angle (deg)"] ?? 0.0);
    let action = body.action || body["Action"] || "PULL";
    let rssi = body.rssi ?? body["WiFi RSSI (dBm)"] ?? null;
    let firmwareVersion = body.firmwareVersion || body["Firmware Version"] || "";
    let topic = body.topic || body["MQTT Topic"] || "Aone/Vone/ts/prod";
    let timestamp = body.timestamp || body["Timestamp"] || new Date().toISOString().replace('T', ' ').substring(0, 19);
    let rawPayload = body.raw || JSON.stringify(body);

    // If body contains _dataset format (directly from ESP32 or MQTT bridge)
    if (body._dataset) {
      const dataset = Array.isArray(body._dataset) ? body._dataset[0] : body._dataset;
      if (dataset) {
        deviceId = dataset.deviceId || deviceId;
        rssi = dataset.rssi ?? rssi;
        firmwareVersion = dataset.version || firmwareVersion;

        const dataArray = dataset.data;
        const meas = Array.isArray(dataArray) ? dataArray[0] : dataArray;
        if (meas) {
          const rv = Number(meas.RV ?? meas.YV ?? 0.0);
          doorStatus = rv >= 0.5 ? "OPEN" : "CLOSED";
          angle = Number(meas.BV ?? angle);
          maxAngle = Number(meas.RY ?? maxAngle);
          action = Number(meas.YB ?? 1.0) === 1.0 ? "PULL" : "PUSH";
          if (meas.time) {
            try {
              timestamp = new Date(Number(meas.time)).toISOString().replace('T', ' ').substring(0, 19);
            } catch (e) {}
          }
        }
      }
    }

    // Insert into Cloud SQLite
    const res = await db.execute({
      sql: `INSERT INTO door_events 
            (timestamp, device_id, door_status, angle, max_angle, action, rssi, firmware_version, topic, raw_payload)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      args: [
        timestamp,
        deviceId,
        doorStatus,
        angle,
        maxAngle,
        action,
        rssi !== null ? Number(rssi) : null,
        firmwareVersion,
        topic,
        typeof rawPayload === 'string' ? rawPayload : JSON.stringify(rawPayload)
      ]
    });

    return NextResponse.json({
      success: true,
      message: `Door event logged successfully for device ${deviceId}`,
      id: Number(res.lastInsertRowid),
      event: {
        timestamp,
        deviceId,
        doorStatus,
        angle,
        maxAngle,
        action,
        rssi
      }
    });

  } catch (error: any) {
    console.error('Door event error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to record door event' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    await initDb();
    const db = getDb();

    const { searchParams } = new URL(req.url);
    const deviceId = searchParams.get('deviceId') || '10:97:BD:31:C4:18';
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const offset = (page - 1) * limit;

    // Latest status
    const latestRes = await db.execute({
      sql: `SELECT * FROM door_events 
            WHERE device_id = ? 
            ORDER BY id DESC LIMIT 1;`,
      args: [deviceId]
    });

    const latest = latestRes.rows[0] ? {
      id: Number(latestRes.rows[0].id),
      timestamp: String(latestRes.rows[0].timestamp),
      deviceId: String(latestRes.rows[0].device_id),
      doorStatus: String(latestRes.rows[0].door_status),
      angle: Number(latestRes.rows[0].angle),
      maxAngle: Number(latestRes.rows[0].max_angle),
      action: String(latestRes.rows[0].action),
      rssi: latestRes.rows[0].rssi !== null ? Number(latestRes.rows[0].rssi) : null,
      firmwareVersion: String(latestRes.rows[0].firmware_version || '')
    } : null;

    // Count
    const countRes = await db.execute({
      sql: `SELECT COUNT(*) as count FROM door_events WHERE device_id = ?;`,
      args: [deviceId]
    });
    const totalCount = Number(countRes.rows[0]?.count || 0);

    // List
    const listRes = await db.execute({
      sql: `SELECT id, timestamp, device_id, door_status, angle, max_angle, action, rssi, firmware_version, topic 
            FROM door_events 
            WHERE device_id = ? 
            ORDER BY id DESC 
            LIMIT ? OFFSET ?;`,
      args: [deviceId, limit, offset]
    });

    const events = listRes.rows.map(r => ({
      id: Number(r.id),
      timestamp: String(r.timestamp),
      deviceId: String(r.device_id),
      doorStatus: String(r.door_status),
      angle: Number(r.angle),
      maxAngle: Number(r.max_angle),
      action: String(r.action),
      rssi: r.rssi !== null ? Number(r.rssi) : null,
      firmwareVersion: String(r.firmware_version || ''),
      topic: String(r.topic || '')
    }));

    return NextResponse.json({
      success: true,
      latest,
      totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit) || 1,
      events
    });

  } catch (error: any) {
    console.error('Fetch door events error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch door events' },
      { status: 500 }
    );
  }
}
