'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { webApiClient } from '@/lib/api';

export function Navbar() {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const { user, logout } = useAuthStore();

  const { data: cartData } = useQuery({
    queryKey: ['cart', user?._id],
    queryFn: async () => (await webApiClient.commerce.getCart()).data,
    enabled: Boolean(user),
  });

  const { data: wishlistData } = useQuery({
    queryKey: ['wishlist', user?._id],
    queryFn: async () => (await webApiClient.commerce.getWishlist()).data,
    enabled: Boolean(user),
  });

  const cartCount = cartData?.items?.reduce((acc, item) => acc + item.quantity, 0) ?? 0;
  const wishlistCount = wishlistData?.length ?? 0;

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/about', label: 'About' },
    { href: '/breed', label: 'Our Services' },
    { href: '/products', label: 'Products' },
    { href: '/contact', label: 'Contact' },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:h-20">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Holstein - Feed The Future">
            <img
              src="https://hihello-iota.vercel.app/hlf.png"
              alt="Holstein - Feed The Future"
              className="h-11 w-auto object-contain sm:h-12"
            />
          </Link>

          <nav className="hidden items-center gap-7 lg:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-semibold text-gray-700 transition hover:text-[#A37835]"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search products"
              className="rounded-full p-2 text-gray-700 transition hover:bg-[#FAF6ED] hover:text-[#A37835]"
            >
              <Search className="h-5 w-5" />
            </button>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="relative rounded-full p-2 text-gray-700 transition hover:bg-[#FAF6ED] hover:text-rose-600"
            >
              <Heart className="h-5 w-5" />
              {wishlistCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              aria-label="Shopping Cart"
              className="relative rounded-full p-2 text-gray-700 transition hover:bg-[#FAF6ED] hover:text-[#A37835]"
            >
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#A37835] px-1 text-[11px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <div className="hidden items-center gap-2 lg:flex">
                <Link
                  href="/orders"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8D7B8] px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-[#FAF6ED]"
                >
                  <Package className="h-4 w-4 text-[#A37835]" />
                  Orders
                </Link>
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#A37835] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#7A561E]"
                >
                  <User className="h-4 w-4" />
                  My Account
                </Link>
                <button
                  type="button"
                  onClick={() => logout()}
                  aria-label="Logout"
                  className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="hidden rounded-xl bg-[#A37835] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#7A561E] lg:inline-flex"
              >
                Get Started
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="rounded-lg p-2 text-gray-700 lg:hidden"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-gray-100 bg-[#FAF6ED] px-4 py-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchOpen(false);
                router.push(`/products${searchTerm ? `?search=${encodeURIComponent(searchTerm)}` : ''}`);
              }}
              className="mx-auto flex max-w-2xl gap-2"
            >
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search cattle feeds, calf starter, Xtra Milk 8000..."
                className="flex-1 rounded-xl border border-[#E8D7B8] bg-white px-4 py-2 text-sm outline-none focus:border-[#A37835]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#A37835] px-5 py-2 text-xs font-bold text-white hover:bg-[#7A561E]"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {mobileOpen && (
          <div className="border-t border-[#E8D7B8] bg-white px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-3">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-semibold text-gray-800"
                >
                  {link.label}
                </Link>
              ))}
              <hr className="border-[#E8D7B8]" />
              {user ? (
                <>
                  <Link href="/orders" onClick={() => setMobileOpen(false)} className="text-sm font-medium">
                    My Orders
                  </Link>
                  <Link href="/profile" onClick={() => setMobileOpen(false)} className="text-sm font-medium">
                    My Account ({user.name})
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="text-left text-sm font-medium text-red-600"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#A37835] py-2.5 text-center text-sm font-bold text-white"
                >
                  Get Started
                </Link>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
