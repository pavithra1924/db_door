'use client';

import React, { useState, useEffect } from 'react';
import {
  Download,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Server,
  Cloud,
  FileSpreadsheet,
  Activity,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';

interface DoorEvent {
  id: number;
  timestamp: string;
  deviceId: string;
  doorStatus: string;
  angle: number;
  maxAngle: number;
  action: string;
  rssi: number | null;
  firmwareVersion: string;
  topic: string;
}

export default function Home() {
  const [targetDevice, setTargetDevice] = useState<string>('10:97:BD:31:C4:18');
  const [latestEvent, setLatestEvent] = useState<DoorEvent | null>(null);
  const [events, setEvents] = useState<DoorEvent[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  // DB Cloud / Local Status
  const [dbMode, setDbMode] = useState<'cloud' | 'local'>('local');

  useEffect(() => {
    fetchDbStatus();
    fetchDoorData();
  }, [targetDevice]);

  // Auto-refresh interval (every 3 seconds)
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchDoorData(false);
    }, 3000);
    return () => clearInterval(interval);
  }, [autoRefresh, targetDevice]);

  const fetchDbStatus = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      if (data.success) {
        setDbMode(data.mode);
      }
    } catch (e) {}
  };

  const fetchDoorData = async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    try {
      const res = await fetch(`/api/door-event?deviceId=${encodeURIComponent(targetDevice)}&limit=50`);
      const data = await res.json();
      if (data.success) {
        setLatestEvent(data.latest);
        setEvents(data.events || []);
        setTotalCount(data.totalCount || 0);
        setLastUpdated(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.error('Failed to fetch door data', err);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  };

  const isDoorOpen = latestEvent?.doorStatus === 'OPEN';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Top Header */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-md transition-colors ${
              isDoorOpen ? 'bg-rose-600 shadow-rose-500/20' : 'bg-emerald-600 shadow-emerald-500/20'
            }`}>
              <Activity className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                DoorSensor-IOT Live Monitor
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700">
                  Vercel Cloud
                </span>
              </h1>
              <p className="text-xs text-slate-500">
                Target Device: <code className="font-mono font-bold text-slate-800 bg-slate-100 px-1 py-0.5 rounded">{targetDevice}</code>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Cloud Persistence Badge */}
            <div className="flex items-center gap-2 text-xs bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
              {dbMode === 'cloud' ? (
                <>
                  <Cloud className="w-4 h-4 text-emerald-600" />
                  <span className="text-slate-700 font-medium">Turso Cloud SQLite (24/7 Online)</span>
                </>
              ) : (
                <>
                  <Server className="w-4 h-4 text-amber-500" />
                  <span className="text-slate-700 font-medium">Local SQLite Mode</span>
                </>
              )}
            </div>

            {/* Download Excel Button */}
            <a
              href={`/api/export-excel?deviceId=${encodeURIComponent(targetDevice)}`}
              download
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-all shadow-md shadow-emerald-600/20"
            >
              <Download className="w-4 h-4" />
              Download Excel (.xlsx)
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-6">
        {/* Live Status Hero Card */}
        <div className={`p-8 rounded-3xl border shadow-sm transition-all ${
          isDoorOpen 
            ? 'bg-rose-50/70 border-rose-200 shadow-rose-500/5' 
            : 'bg-emerald-50/70 border-emerald-200 shadow-emerald-500/5'
        }`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-5">
              <div className={`w-20 h-20 rounded-2xl flex items-center justify-center text-4xl shadow-inner ${
                isDoorOpen ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'
              }`}>
                {isDoorOpen ? '🚪🔴' : '🚪🟢'}
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Live Status</span>
                <div className="flex items-center gap-3 mt-1">
                  <h2 className={`text-3xl font-extrabold tracking-tight ${
                    isDoorOpen ? 'text-rose-700' : 'text-emerald-700'
                  }`}>
                    DOOR IS {latestEvent ? latestEvent.doorStatus : 'WAITING FOR DATA'}
                  </h2>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Last State Change: <strong className="text-slate-800">{latestEvent?.timestamp || 'No readings yet'}</strong>
                </p>
              </div>
            </div>

            {/* Sensor Telemetry Indicators */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white/80 backdrop-blur p-4 rounded-2xl border border-slate-200/80">
              <div className="text-center px-3 py-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Door Angle</span>
                <p className="text-lg font-bold text-slate-800">{latestEvent?.angle ?? 0.0}°</p>
              </div>
              <div className="text-center px-3 py-1 border-l border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400">Peak Swing</span>
                <p className="text-lg font-bold text-slate-800">{latestEvent?.maxAngle ?? 0.0}°</p>
              </div>
              <div className="text-center px-3 py-1 border-l border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400">Action</span>
                <p className="text-lg font-bold text-slate-800">{latestEvent?.action ?? 'PULL'}</p>
              </div>
              <div className="text-center px-3 py-1 border-l border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400">WiFi RSSI</span>
                <p className="text-lg font-bold text-slate-800">
                  {latestEvent?.rssi ? `${latestEvent.rssi} dBm` : '--'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls & Total Count */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-500">
              Total Logged Events: <strong className="text-slate-800">{totalCount}</strong>
            </span>
            <span className="text-slate-300">&bull;</span>
            <span className="text-xs text-slate-400">
              Updated at {lastUpdated || 'just now'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Auto-refresh (every 3s)
            </label>

            <button
              onClick={() => fetchDoorData(true)}
              disabled={isLoading}
              className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 transition-colors"
              title="Refresh now"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* Events Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Door Open &amp; Close Log History</h3>
              <p className="text-xs text-slate-500">
                Real-time records from DoorSensor-IOT device ({targetDevice})
              </p>
            </div>

            <a
              href={`/api/export-excel?deviceId=${encodeURIComponent(targetDevice)}`}
              download
              className="text-xs text-emerald-700 font-semibold hover:underline inline-flex items-center gap-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export All to Excel
            </a>
          </div>

          {isLoading && events.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-500" />
              Loading door records...
            </div>
          ) : events.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <Activity className="w-10 h-10 mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-medium text-slate-600">No events logged yet for {targetDevice}</p>
              <p className="text-xs text-slate-400 mt-1">
                Open or close your door to generate the first log event.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">#</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Timestamp</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Door Status</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Angle (deg)</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Max Angle</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Action</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">WiFi RSSI</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Firmware</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100 font-mono">
                  {events.map((ev, idx) => (
                    <tr key={ev.id} className="hover:bg-slate-50 font-sans">
                      <td className="px-3 py-2 text-slate-400 font-mono">{events.length - idx}</td>
                      <td className="px-3 py-2 text-slate-800 font-medium">{ev.timestamp}</td>
                      <td className="px-3 py-2">
                        {ev.doorStatus === 'OPEN' ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                            DOOR OPEN
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            DOOR CLOSED
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-slate-800 font-mono font-medium">{ev.angle}°</td>
                      <td className="px-3 py-2 text-slate-600 font-mono">{ev.maxAngle}°</td>
                      <td className="px-3 py-2 text-slate-600 font-mono">{ev.action}</td>
                      <td className="px-3 py-2 text-slate-600 font-mono">
                        {ev.rssi !== null ? `${ev.rssi} dBm` : '--'}
                      </td>
                      <td className="px-3 py-2 text-slate-400 text-[11px] font-mono">{ev.firmwareVersion || '--'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
