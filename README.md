# Excel to SQLite Cloud (Vercel Ready)

A modern Next.js web application that parses any Excel (`.xlsx`, `.xls`) or `.csv` spreadsheet and stores the records dynamically into SQLite.

---

## 🌟 Key Features

1. **24/7 Cloud Persistence (Laptop Shutdown Safe)**:
   - When deployed on **Vercel** with **Turso (Cloud SQLite)**, your database is permanently online.
   - Even if your laptop is completely powered off, the app remains live and all stored data is safe.
2. **Dynamic Schema & Column Detection**:
   - You don't need to know the columns beforehand!
   - Upload any sheet — the app reads the headers, creates metadata, and inserts all rows dynamically.
3. **Dual Mode (Local SQLite + Cloud SQLite)**:
   - Runs locally out-of-the-box using standard SQLite (`file:local.db`).
   - Seamlessly switches to 24/7 Cloud SQLite when deployed on Vercel.
4. **Interactive Dashboard**:
   - Preview sheets and first rows before saving.
   - Search, filter, and paginate through saved records.
   - Delete datasets when no longer needed.

---

## 🚀 Running Locally

1. Open a terminal in this folder:
   ```bash
   cd excel-sqlite-vercel
   npm install
   npm run dev
   ```
2. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## ☁️ Deploying to Vercel (24/7 Online)

### Step 1: Get free Cloud SQLite (Turso)
1. Visit [turso.tech](https://turso.tech) and sign up (free, no credit card required).
2. Click **Create Database** (e.g. `excel-db`).
3. Copy:
   - **Database URL** (`libsql://...`)
   - **Auth Token**

### Step 2: Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
# Push to your GitHub repo
```

### Step 3: Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) and click **"Add New Project"**.
2. Select your repository.
3. In **Environment Variables**, add:
   - `TURSO_DATABASE_URL` = your Turso database URL
   - `TURSO_AUTH_TOKEN` = your Turso token
4. Click **Deploy**!

Your app is now live with a public URL, saving Excel data directly into SQLite 24/7!
