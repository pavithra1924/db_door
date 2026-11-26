import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Excel to SQLite Cloud - Vercel Ready',
  description: 'Upload Excel files and persist data securely in SQLite (Cloud & Local) on Vercel',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
