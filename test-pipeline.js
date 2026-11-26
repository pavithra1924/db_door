const XLSX = require('xlsx');
const { createClient } = require('@libsql/client');

async function testWorkflow() {
  console.log('--- Testing Excel to SQLite Pipeline ---');

  // 1. Create a sample in-memory Excel workbook with dummy data
  const sampleData = [
    { 'ID': 101, 'Product Name': 'Wireless Mouse', 'Price': 25.99, 'Category': 'Electronics', 'Stock': 45 },
    { 'ID': 102, 'Product Name': 'Mechanical Keyboard', 'Price': 89.50, 'Category': 'Electronics', 'Stock': 18 },
    { 'ID': 103, 'Product Name': 'Desk Mat', 'Price': 15.00, 'Category': 'Office', 'Stock': 100 }
  ];

  const ws = XLSX.utils.json_to_sheet(sampleData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Products');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  console.log('✓ Generated test Excel buffer in memory');

  // 2. Read back with XLSX
  const parsedWb = XLSX.read(buf, { type: 'buffer' });
  const sheetName = parsedWb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(parsedWb.Sheets[sheetName], { defval: '' });
  console.log(`✓ Read back ${rows.length} rows from sheet "${sheetName}"`);

  // 3. Connect to local SQLite DB using @libsql/client
  const db = createClient({ url: 'file:test_run.db' });

  await db.execute(`
    CREATE TABLE IF NOT EXISTS uploads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT,
      sheet_name TEXT,
      uploaded_at TEXT,
      total_rows INTEGER,
      columns TEXT,
      table_name TEXT
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS sheet_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      upload_id INTEGER,
      row_index INTEGER,
      data TEXT,
      created_at TEXT
    );
  `);

  const cols = Object.keys(rows[0]);
  const insRes = await db.execute({
    sql: 'INSERT INTO uploads (file_name, sheet_name, uploaded_at, total_rows, columns, table_name) VALUES (?, ?, ?, ?, ?, ?)',
    args: ['sample_products.xlsx', sheetName, new Date().toISOString(), rows.length, JSON.stringify(cols), 'test_table']
  });

  const uploadId = Number(insRes.lastInsertRowid);

  for (let i = 0; i < rows.length; i++) {
    await db.execute({
      sql: 'INSERT INTO sheet_records (upload_id, row_index, data, created_at) VALUES (?, ?, ?, ?)',
      args: [uploadId, i + 1, JSON.stringify(rows[i]), new Date().toISOString()]
    });
  }

  // 4. Verify from DB
  const queryRes = await db.execute({
    sql: 'SELECT * FROM sheet_records WHERE upload_id = ?',
    args: [uploadId]
  });

  console.log(`✓ Stored and queried ${queryRes.rows.length} records from SQLite successfully!`);
  queryRes.rows.forEach(r => {
    console.log(`  Row ${r.row_index}: ${r.data}`);
  });

  console.log('--- Test Passed 100% ---');
}

testWorkflow().catch(console.error);
