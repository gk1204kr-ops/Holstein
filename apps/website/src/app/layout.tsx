import React from 'react';
import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { SocialToggleButton } from '@/components/SocialToggleButton';
import { PromoPopupModal } from '@/components/PromoPopupModal';

export const metadata: Metadata = {
  title: 'Holstein Nutrition | Enterprise Dairy Feed & Herd Nutrition',
  description:
    'Scientifically formulated cattle & buffalo feeds by Holstein Nutrition Private Limited. Order dairy feeds online with GST invoicing.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col overflow-x-hidden">
        <Providers>
          <Navbar />
          <main className="flex-1 overflow-x-hidden">{children}</main>
          <Footer />
          <SocialToggleButton />
          <PromoPopupModal />
        </Providers>
      </body>
    </html>
  );
}
