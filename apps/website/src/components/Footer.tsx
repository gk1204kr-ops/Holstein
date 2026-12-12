import React from 'react';
import Link from 'next/link';

export function Footer({
  address = '1803, 18th Floor, Omaxe India Trade Tower, New Chandigarh, Punjab – 140901',
  email = 'info@holstein.in',
  phone = '1800-296-5555 / +91-7087416929',
}: {
  address?: string;
  email?: string;
  phone?: string;
}) {
  return (
    <footer id="site-footer" className="border-t border-white/15 bg-[#1C1C1C] text-[#E5E7EB]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <img
              src="https://hihello-iota.vercel.app/hl2.png"
              alt="Holstein - Feed The Future"
              className="h-12 w-auto object-contain"
            />
          </div>
          <p className="text-xs leading-relaxed text-gray-300">
            Holstein Nutrition is a premier animal nutrition and dairy solutions enterprise under the
            MMC Group (Mahajan Molasses Company, est. 2001). Empowering dairy farmers with
            scientifically formulated feeds, advanced genetics, and sustainable productivity.
          </p>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="text-xs font-bold text-[#E2B86B]">MMC Group Sister Concern</div>
            <div className="mt-0.5 text-[11px] text-gray-300">
              Manufacturing high-yield cattle feeds, calf starters, and bypass nutrition solutions.
            </div>
          </div>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-[#E2B86B]">
            Products &amp; Solutions
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/products" className="hover:text-white">All Products</Link></li>
            <li><Link href="/products?search=Xtra" className="hover:text-white">Dairy &amp; Cattle Feed</Link></li>
            <li><Link href="/products?search=Calf" className="hover:text-white">Calf &amp; Heifer Growth</Link></li>
            <li><Link href="/products?search=Transition" className="hover:text-white">Transition Wellness</Link></li>
            <li><Link href="/products?search=Mineral" className="hover:text-white">Nutritional Supplements</Link></li>
            <li><Link href="/breed" className="hover:text-white">Farm &amp; Dairy Solutions</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-[#E2B86B]">
            Company
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/about" className="hover:text-white">About Us</Link></li>
            <li><Link href="/breed" className="hover:text-white">Holstein Breed &amp; Genetics</Link></li>
            <li><Link href="/dealer-enquiry" className="hover:text-white">Distributorship Enquiries</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
            <li><Link href="/orders" className="hover:text-white">My Orders</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-[#E2B86B]">
            Corporate Office &amp; Connect With Us
          </h4>
          <p className="text-xs leading-relaxed text-gray-300">{address}</p>
          <p className="mt-2.5 text-xs text-gray-300">
            Helpline: <span className="font-semibold text-white">{phone}</span>
          </p>
          <p className="mt-1 text-xs text-gray-300">
            Email: <span className="font-semibold text-white">{email}</span>
          </p>

          {/* Exact 5 social logos: Instagram, Facebook, X, YouTube, WhatsApp */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <a
              href="https://www.instagram.com/holsteinfeeds/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white transition hover:scale-105"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm9.1 1.45a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3ZM12 6.85a5.15 5.15 0 1 1 0 10.3 5.15 5.15 0 0 1 0-10.3Zm0 1.8a3.35 3.35 0 1 0 0 6.7 3.35 3.35 0 0 0 0-6.7Z" /></svg>
            </a>
            <a
              href="https://www.facebook.com/holsteinfeeds/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1877F2] text-white transition hover:scale-105"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14c-.29-.04-1.3-.14-2.48-.14-2.45 0-4.13 1.5-4.13 4.24v2.36H7.4v3.2h2.78V22h3.32Z" /></svg>
            </a>
            <a
              href="https://x.com/HolsteinFeeds"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="X"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-white ring-1 ring-white/20 transition hover:scale-105"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" /></svg>
            </a>
            <a
              href="https://www.youtube.com/@holsteinfeeds"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF0000] text-white transition hover:scale-105"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.54 12 3.54 12 3.54s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.19C0 8.08 0 12 0 12s0 3.92.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14c.5-1.89.5-5.81.5-5.81s0-3.92-.5-5.81ZM9.6 15.6V8.4l6.25 3.6-6.25 3.6Z" /></svg>
            </a>
            <a
              href="https://wa.me/917087416929"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#25D366] text-white transition hover:scale-105"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M12.04 2C6.53 2 2.05 6.48 2.05 11.99c0 1.76.46 3.48 1.33 4.99L2 22l5.14-1.35a9.95 9.95 0 0 0 4.9 1.28h.01c5.51 0 9.99-4.48 9.99-9.99A9.93 9.93 0 0 0 12.04 2Zm5.82 14.17c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.79-4.2-4.94-4.4-.14-.19-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36.19 0 .39.01.56.01.18 0 .42-.07.66.5.24.58.82 2.01.89 2.16.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.58.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" /></svg>
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-white/15 py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-gray-400 sm:flex-row sm:px-6">
          <span>© 2026 Holstein Nutrition Private Limited. All rights reserved.</span>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/policies" className="hover:text-white">Privacy Policy</Link>
            <Link href="/policies" className="hover:text-white">Terms &amp; Conditions</Link>
            <Link href="/policies" className="hover:text-white">Shipping &amp; Delivery Policy</Link>
            <Link href="/policies" className="hover:text-white">Return &amp; Refund Policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
