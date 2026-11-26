'use client';

import React, { useState, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  UploadCloud,
  Database,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Eye,
  RefreshCw,
  Search,
  ExternalLink,
  ShieldCheck,
  Server,
  Cloud,
} from 'lucide-react';

interface UploadItem {
  id: number;
  fileName: string;
  sheetName: string;
  uploadedAt: string;
  totalRows: number;
  columns: string[];
  tableName: string;
}

interface RecordItem {
  id: number;
  rowIndex: number;
  data: Record<string, any>;
  createdAt: string;
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<'upload' | 'datasets' | 'guide'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [previewRows, setPreviewRows] = useState<Record<string, any>[]>([]);
  const [previewColumns, setPreviewColumns] = useState<string[]>([]);
  const [previewSheetName, setPreviewSheetName] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  // Database status
  const [dbStatus, setDbStatus] = useState<{
    mode: 'local' | 'cloud';
    message: string;
    totalUploads: number;
    totalRecords: number;
  }>({
    mode: 'local',
    message: 'Checking database connection...',
    totalUploads: 0,
    totalRecords: 0,
  });

  // Datasets list
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [isLoadingUploads, setIsLoadingUploads] = useState<boolean>(false);

  // Selected dataset for viewing
  const [selectedUpload, setSelectedUpload] = useState<UploadItem | null>(null);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [recordsMeta, setRecordsMeta] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isLoadingRecords, setIsLoadingRecords] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Fetch DB status & uploads on load
  useEffect(() => {
    fetchDbStatus();
    fetchUploads();
  }, []);

  const fetchDbStatus = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      if (data.success) {
        setDbStatus({
          mode: data.mode,
          message: data.message,
          totalUploads: data.stats.totalUploads,
          totalRecords: data.stats.totalRecords,
        });
      }
    } catch (err) {
      console.error('Failed to get DB status', err);
    }
  };

  const fetchUploads = async () => {
    setIsLoadingUploads(true);
    try {
      const res = await fetch('/api/uploads');
      const data = await res.json();
      if (data.success) {
        setUploads(data.uploads);
      }
    } catch (err) {
      console.error('Failed to fetch datasets', err);
    } finally {
      setIsLoadingUploads(false);
    }
  };

  const handleFileSelect = (selectedFile: File) => {
    setFile(selectedFile);
    setUploadStatus({ type: null, message: '' });

    // Client-side quick preview using SheetJS
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        setPreviewSheetName(firstSheetName);

        const sheet = workbook.Sheets[firstSheetName];
        const json: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, {
          defval: '',
          raw: false,
        });

        if (json.length > 0) {
          const cols = Object.keys(json[0]);
          setPreviewColumns(cols);
          setPreviewRows(json.slice(0, 5)); // First 5 rows preview
        } else {
          setPreviewColumns([]);
          setPreviewRows([]);
        }
      } catch (err) {
        console.error('Preview error:', err);
      }
    };
    reader.readAsArrayBuffer(selectedFile);
  };

  const handleUploadSubmit = async () => {
    if (!file) return;

    setIsUploading(true);
    setUploadStatus({ type: null, message: '' });

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (data.success) {
        setUploadStatus({
          type: 'success',
          message: data.message || 'File parsed and stored in SQLite successfully!',
        });
        setFile(null);
        setPreviewRows([]);
        setPreviewColumns([]);
        if (fileInputRef.current) fileInputRef.current.value = '';
        fetchUploads();
        fetchDbStatus();
      } else {
        setUploadStatus({
          type: 'error',
          message: data.error || 'Failed to upload and store data',
        });
      }
    } catch (err: any) {
      setUploadStatus({
        type: 'error',
        message: err.message || 'Network error during upload',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleViewRecords = async (upload: UploadItem, page = 1, search = '') => {
    setSelectedUpload(upload);
    setIsLoadingRecords(true);
    setCurrentPage(page);
    try {
      const queryParams = new URLSearchParams({
        uploadId: String(upload.id),
        page: String(page),
        limit: '25',
        search,
      });
      const res = await fetch(`/api/records?${queryParams.toString()}`);
      const data = await res.json();
      if (data.success) {
        setRecords(data.records);
        setRecordsMeta(data.meta);
      }
    } catch (err) {
      console.error('Failed to load records:', err);
    } finally {
      setIsLoadingRecords(false);
    }
  };

  const handleDeleteUpload = async (id: number) => {
    if (!confirm('Are you sure you want to delete this dataset from SQLite?')) return;

    try {
      const res = await fetch(`/api/uploads?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        if (selectedUpload?.id === id) {
          setSelectedUpload(null);
          setRecords([]);
        }
        fetchUploads();
        fetchDbStatus();
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  return (
    <div className="min-h-screen pb-16">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                Excel to SQLite Cloud
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                  Vercel Ready
                </span>
              </h1>
              <p className="text-xs text-slate-500">
                Upload Excel spreadsheets &amp; securely persist data in SQLite 24/7
              </p>
            </div>
          </div>

          {/* Cloud persistence banner */}
          <div className="flex items-center gap-2 text-xs bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
            {dbStatus.mode === 'cloud' ? (
              <>
                <Cloud className="w-4 h-4 text-emerald-600" />
                <span className="text-slate-700 font-medium">
                  Turso Cloud SQLite Active (Safe if laptop is off)
                </span>
              </>
            ) : (
              <>
                <Server className="w-4 h-4 text-amber-500" />
                <span className="text-slate-700 font-medium">
                  Local SQLite Mode (<code className="font-mono">file:local.db</code>)
                </span>
              </>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex gap-6 border-t border-slate-100 text-sm font-medium">
          <button
            onClick={() => setActiveTab('upload')}
            className={`py-3 flex items-center gap-2 border-b-2 transition-colors ${
              activeTab === 'upload'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <UploadCloud className="w-4 h-4" />
            Upload Excel
          </button>
          <button
            onClick={() => {
              setActiveTab('datasets');
              fetchUploads();
            }}
            className={`py-3 flex items-center gap-2 border-b-2 transition-colors ${
              activeTab === 'datasets'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Saved Datasets ({uploads.length})
          </button>
          <button
            onClick={() => setActiveTab('guide')}
            className={`py-3 flex items-center gap-2 border-b-2 transition-colors ${
              activeTab === 'guide'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Vercel &amp; 24/7 Cloud Guide
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {/* TAB 1: UPLOAD EXCEL */}
        {activeTab === 'upload' && (
          <div className="space-y-6">
            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <span className="text-xs font-semibold uppercase text-slate-400">Total Uploads</span>
                <p className="text-2xl font-bold text-slate-900 mt-1">{dbStatus.totalUploads}</p>
                <span className="text-xs text-slate-500">Excel files registered</span>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <span className="text-xs font-semibold uppercase text-slate-400">Total Rows Stored</span>
                <p className="text-2xl font-bold text-slate-900 mt-1">{dbStatus.totalRecords}</p>
                <span className="text-xs text-slate-500">Individual records in SQLite</span>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <span className="text-xs font-semibold uppercase text-slate-400">Persistence Status</span>
                <p className="text-sm font-semibold text-slate-800 mt-1 flex items-center gap-1.5">
                  {dbStatus.mode === 'cloud' ? (
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  ) : (
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-500" />
                  )}
                  {dbStatus.mode === 'cloud' ? 'Safe 24/7 in Cloud' : 'Active (Local SQLite)'}
                </p>
                <span className="text-xs text-slate-500">
                  {dbStatus.mode === 'cloud'
                    ? 'Persists even if laptop is powered off'
                    : 'Switch to Turso for Vercel 24/7 persistence'}
                </span>
              </div>
            </div>

            {/* Drop / Upload Zone */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
              <h2 className="text-lg font-bold text-slate-900 mb-2">Upload Excel Spreadsheet</h2>
              <p className="text-sm text-slate-500 mb-6">
                Supports <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">.xlsx</code>,{' '}
                <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">.xls</code>, and{' '}
                <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">.csv</code>. The system
                automatically detects columns and creates table records dynamically.
              </p>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    handleFileSelect(e.dataTransfer.files[0]);
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-10 text-center transition-all ${
                  file
                    ? 'border-blue-400 bg-blue-50/30'
                    : 'border-slate-300 hover:border-blue-500 bg-slate-50/50'
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".xlsx, .xls, .csv"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileSelect(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                  id="excel-file-input"
                />

                <label
                  htmlFor="excel-file-input"
                  className="cursor-pointer flex flex-col items-center justify-center"
                >
                  <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mb-4 shadow-sm">
                    <FileSpreadsheet className="w-8 h-8" />
                  </div>
                  <span className="text-base font-semibold text-slate-800">
                    {file ? file.name : 'Click to select or drag and drop your Excel file here'}
                  </span>
                  <span className="text-xs text-slate-500 mt-1">
                    {file
                      ? `${(file.size / 1024).toFixed(1)} KB`
                      : 'Any structure or column format is supported'}
                  </span>
                </label>
              </div>

              {/* Status Alert */}
              {uploadStatus.message && (
                <div
                  className={`mt-4 p-4 rounded-xl flex items-start gap-3 ${
                    uploadStatus.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border border-rose-200 text-rose-800'
                  }`}
                >
                  {uploadStatus.type === 'success' ? (
                    <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5 text-emerald-600" />
                  ) : (
                    <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-600" />
                  )}
                  <div className="text-sm">
                    <p className="font-semibold">
                      {uploadStatus.type === 'success' ? 'Success!' : 'Error'}
                    </p>
                    <p>{uploadStatus.message}</p>
                  </div>
                </div>
              )}

              {/* Preview Section if File Selected */}
              {previewRows.length > 0 && (
                <div className="mt-8 border-t border-slate-200 pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-bold text-slate-800">
                        File Preview ({previewSheetName})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Found {previewColumns.length} columns: {previewColumns.join(', ')}
                      </p>
                    </div>

                    <button
                      onClick={handleUploadSubmit}
                      disabled={isUploading}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition-all shadow-md shadow-blue-500/20 disabled:opacity-50"
                    >
                      {isUploading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Storing in SQLite...
                        </>
                      ) : (
                        <>
                          <Database className="w-4 h-4" />
                          Save to SQLite Database
                        </>
                      )}
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-slate-100">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">#</th>
                          {previewColumns.map((col) => (
                            <th
                              key={col}
                              className="px-3 py-2 text-left font-semibold text-slate-700 uppercase tracking-wider"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-100">
                        {previewRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="px-3 py-2 text-slate-400 font-mono">{idx + 1}</td>
                            {previewColumns.map((col) => (
                              <td key={col} className="px-3 py-2 text-slate-800">
                                {String(row[col] ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-slate-400 mt-2 text-right">
                    Showing first 5 preview rows
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: SAVED DATASETS */}
        {activeTab === 'datasets' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Stored Datasets in SQLite</h2>
                  <p className="text-xs text-slate-500">
                    All Excel sheets imported into the database
                  </p>
                </div>
                <button
                  onClick={fetchUploads}
                  className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600"
                  title="Refresh"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {isLoadingUploads ? (
                <div className="py-12 text-center text-slate-400">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
                  Loading stored datasets...
                </div>
              ) : uploads.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <FileSpreadsheet className="w-12 h-12 mx-auto mb-2 text-slate-300" />
                  <p className="text-sm font-medium text-slate-600">No datasets stored yet</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Upload an Excel file to see it listed here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {uploads.map((u) => (
                    <div
                      key={u.id}
                      className={`p-5 rounded-xl border transition-all ${
                        selectedUpload?.id === u.id
                          ? 'border-blue-500 bg-blue-50/20 shadow-sm'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                          <h3 className="font-semibold text-sm text-slate-900 truncate max-w-[180px]">
                            {u.fileName}
                          </h3>
                        </div>
                        <button
                          onClick={() => handleDeleteUpload(u.id)}
                          className="text-slate-400 hover:text-rose-600 p-1"
                          title="Delete Dataset"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="mt-3 text-xs text-slate-500 space-y-1">
                        <p>
                          <span className="font-medium text-slate-700">Sheet:</span> {u.sheetName}
                        </p>
                        <p>
                          <span className="font-medium text-slate-700">Rows:</span>{' '}
                          {u.totalRows.toLocaleString()}
                        </p>
                        <p>
                          <span className="font-medium text-slate-700">Columns ({u.columns.length}):</span>{' '}
                          <span className="truncate inline-block max-w-[180px] align-bottom">
                            {u.columns.join(', ')}
                          </span>
                        </p>
                        <p className="text-[10px] text-slate-400 mt-2">
                          {new Date(u.uploadedAt).toLocaleString()}
                        </p>
                      </div>

                      <button
                        onClick={() => handleViewRecords(u, 1, '')}
                        className="mt-4 w-full py-2 bg-slate-100 hover:bg-blue-600 hover:text-white rounded-lg text-xs font-semibold text-slate-700 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Table Records
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Records Table Viewer */}
            {selectedUpload && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <span>{selectedUpload.fileName}</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                        {selectedUpload.sheetName}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Total {recordsMeta?.totalRows ?? selectedUpload.totalRows} rows stored in SQLite
                    </p>
                  </div>

                  {/* Search box */}
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search rows..."
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        handleViewRecords(selectedUpload, 1, e.target.value);
                      }}
                      className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {isLoadingRecords ? (
                  <div className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
                    Loading rows...
                  </div>
                ) : records.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No matching records found
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="px-3 py-2 text-left font-semibold text-slate-500">#</th>
                            {selectedUpload.columns.map((col) => (
                              <th
                                key={col}
                                className="px-3 py-2 text-left font-semibold text-slate-700 uppercase tracking-wider"
                              >
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                          {records.map((r) => (
                            <tr key={r.id} className="hover:bg-slate-50">
                              <td className="px-3 py-2 text-slate-400 font-mono">{r.rowIndex}</td>
                              {selectedUpload.columns.map((col) => (
                                <td key={col} className="px-3 py-2 text-slate-800">
                                  {String(r.data[col] ?? '')}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination */}
                    {recordsMeta && recordsMeta.totalPages > 1 && (
                      <div className="flex items-center justify-between mt-4 text-xs">
                        <span className="text-slate-500">
                          Page {recordsMeta.page} of {recordsMeta.totalPages}
                        </span>
                        <div className="flex gap-2">
                          <button
                            disabled={recordsMeta.page <= 1}
                            onClick={() =>
                              handleViewRecords(selectedUpload, recordsMeta.page - 1, searchQuery)
                            }
                            className="px-3 py-1.5 border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-50"
                          >
                            Previous
                          </button>
                          <button
                            disabled={recordsMeta.page >= recordsMeta.totalPages}
                            onClick={() =>
                              handleViewRecords(selectedUpload, recordsMeta.page + 1, searchQuery)
                            }
                            className="px-3 py-1.5 border border-slate-200 rounded-lg disabled:opacity-40 hover:bg-slate-50"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: VERCEL & 24/7 CLOUD PERSISTENCE GUIDE */}
        {activeTab === 'guide' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                How 24/7 Cloud Persistence Works on Vercel
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                You asked: <em>&ldquo;if my lap shutdown means it can store also through that&rdquo;</em>.
                Here is exactly how this app accomplishes that!
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl bg-blue-50/60 border border-blue-200">
                <h3 className="font-bold text-blue-900 text-sm mb-2 flex items-center gap-2">
                  <Cloud className="w-5 h-5 text-blue-600" />
                  1. Why Cloud SQLite (Turso) is Used
                </h3>
                <p className="text-xs text-blue-800 leading-relaxed">
                  When you host this app on <strong>Vercel</strong>, it runs on Google/AWS cloud servers.
                  By connecting it to <strong>Turso</strong> (which is SQLite in the cloud), your database
                  lives permanently online.
                </p>
                <p className="text-xs text-blue-800 leading-relaxed mt-2 font-semibold">
                  &bull; Your laptop can be completely shut down, sleeping, or disconnected from Wi-Fi.
                  <br />
                  &bull; Anyone can still visit your Vercel URL, upload spreadsheets, and retrieve data 24/7.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                <h3 className="font-bold text-emerald-900 text-sm mb-2 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  2. 100% Free Forever
                </h3>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  Both <strong>Vercel</strong> and <strong>Turso Cloud SQLite</strong> offer free tiers:
                </p>
                <ul className="text-xs text-emerald-800 mt-2 space-y-1 list-disc list-inside">
                  <li>Up to 500 SQLite databases</li>
                  <li>9 GB of storage (millions of Excel rows)</li>
                  <li>1 Billion row reads per month</li>
                  <li>No credit card required</li>
                </ul>
              </div>
            </div>

            {/* Step-by-Step Vercel Deployment */}
            <div className="border-t border-slate-200 pt-6">
              <h3 className="font-bold text-slate-900 text-base mb-4">
                Step-by-Step: Deploying this app to Vercel in 3 Steps
              </h3>

              <div className="space-y-4 text-xs text-slate-700">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-bold text-slate-900 mb-1">
                    Step 1: Get free Cloud SQLite URL (takes 1 minute)
                  </p>
                  <p className="mb-2">
                    Go to{' '}
                    <a
                      href="https://turso.tech"
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 underline font-medium inline-flex items-center gap-1"
                    >
                      turso.tech <ExternalLink className="w-3 h-3" />
                    </a>{' '}
                    and sign up with GitHub or Google. Click &ldquo;Create Database&rdquo; (name it e.g.{' '}
                    <code>excel-db</code>).
                  </p>
                  <p>
                    Copy the <strong>Database URL</strong> (starts with <code>libsql://...</code>) and{' '}
                    <strong>Auth Token</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-bold text-slate-900 mb-1">Step 2: Push code to GitHub</p>
                  <p>Create a new GitHub repository and push this folder to your GitHub account.</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-bold text-slate-900 mb-1">Step 3: Import to Vercel</p>
                  <p className="mb-2">
                    Go to{' '}
                    <a
                      href="https://vercel.com"
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 underline font-medium inline-flex items-center gap-1"
                    >
                      vercel.com <ExternalLink className="w-3 h-3" />
                    </a>
                    , click &ldquo;Add New Project&rdquo;, and select your GitHub repo.
                  </p>
                  <p className="mb-2">
                    In the <strong>Environment Variables</strong> section on Vercel, add:
                  </p>
                  <div className="bg-slate-900 text-slate-100 p-3 rounded-lg font-mono text-[11px] space-y-1">
                    <div>TURSO_DATABASE_URL = libsql://your-db-name.turso.io</div>
                    <div>TURSO_AUTH_TOKEN = your_generated_auth_token_here</div>
                  </div>
                  <p className="mt-2 font-semibold text-emerald-600">
                    Click &ldquo;Deploy&rdquo; &mdash; and your site is live! Data will be stored in SQLite
                    24/7 forever, even when your laptop is turned off!
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
