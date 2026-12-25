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
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(typeof navigator!=='undefined'&&'serviceWorker'in navigator){navigator.serviceWorker.getRegistrations().then(function(regs){var hadSw=regs&&regs.length>0;var p=hadSw?Promise.all(regs.map(function(r){return r.unregister();})):Promise.resolve();p.then(function(){if(!hadSw)return;if(typeof caches!=='undefined'){return caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k);}));});}}).then(function(){if(hadSw&&typeof sessionStorage!=='undefined'&&!sessionStorage.getItem('__holstein_sw_reset')){sessionStorage.setItem('__holstein_sw_reset','1');window.location.reload();}});});}}catch(e){}})();`,
          }}
        />
      </head>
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
