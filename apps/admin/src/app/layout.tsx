import React from 'react';
import type { Metadata } from 'next';
import './globals.css';
import { AdminProviders } from '@/components/AdminProviders';
import { AdminShell } from '@/components/AdminShell';

export const metadata: Metadata = {
  title: 'Holstein Enterprise Admin | Dairy ERP & E-Commerce Control',
  description: 'Centralized ERP administration for Holstein Nutrition Private Limited.',
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AdminProviders>
          <AdminShell>{children}</AdminShell>
        </AdminProviders>
      </body>
    </html>
  );
}
