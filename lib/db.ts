import { createClient, Client } from '@libsql/client';

let clientInstance: Client | null = null;

export function getDb(): Client {
  if (clientInstance) {
    return clientInstance;
  }

  // If TURSO_DATABASE_URL is provided (e.g. on Vercel), connect to Turso Cloud SQLite.
  // Otherwise, use a local SQLite database file for local development.
  const url = process.env.TURSO_DATABASE_URL || 'file:local.db';
  const authToken = process.env.TURSO_AUTH_TOKEN;

  clientInstance = createClient({
    url,
    authToken,
  });

  return clientInstance;
}

/**
 * Initializes the main tables in SQLite if they don't already exist.
 */
export async function initDb() {
  const db = getDb();

  // Table to store DoorSensor-IOT events
  await db.execute(`
    CREATE TABLE IF NOT EXISTS door_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      device_id TEXT NOT NULL,
      door_status TEXT NOT NULL,
      angle REAL DEFAULT 0.0,
      max_angle REAL DEFAULT 0.0,
      action TEXT DEFAULT 'PULL',
      rssi INTEGER,
      firmware_version TEXT,
      topic TEXT,
      raw_payload TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Table to store metadata for each uploaded Excel sheet
  await db.execute(`
    CREATE TABLE IF NOT EXISTS uploads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT NOT NULL,
      sheet_name TEXT NOT NULL,
      uploaded_at TEXT NOT NULL,
      total_rows INTEGER NOT NULL,
      columns TEXT NOT NULL,
      table_name TEXT NOT NULL
    );
  `);

  // Table to store the individual row records (JSON payload)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS sheet_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      upload_id INTEGER NOT NULL,
      row_index INTEGER NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (upload_id) REFERENCES uploads(id) ON DELETE CASCADE
    );
  `);
}

export function isCloudConfigured(): boolean {
  return Boolean(process.env.TURSO_DATABASE_URL && process.env.TURSO_DATABASE_URL.startsWith('libsql://'));
}
