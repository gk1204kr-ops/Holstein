'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  Heart,
  ShoppingCart,
  Star,
  Truck,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { formatCurrency } from '@holstein/shared-utils';
import { webApiClient } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { ProductCard } from '@/components/ProductCard';
import { RichHtmlContent } from '@/components/RichHtmlContent';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [pinCode, setPinCode] = useState('');
  const [pinStatus, setPinStatus] = useState('');
  const [openAccordion, setOpenAccordion] = useState<number>(1);
  const [feedback, setFeedback] = useState('');

  const { data: product, isLoading, isError } = useQuery({
    queryKey: ['product', slug],
    queryFn: async () => (await webApiClient.catalog.getProductByIdOrSlug(slug)).data,
  });

  const { data: relatedRes } = useQuery({
    queryKey: ['related-products', product?.categoryId],
    queryFn: async () =>
      webApiClient.catalog.getProducts({ categoryId: product?.categoryId, limit: 5 }),
    enabled: Boolean(product?.categoryId),
  });

  const addToCart = useMutation({
    mutationFn: () => webApiClient.commerce.upsertCartItem(product!._id, quantity),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      setFeedback('Added to cart successfully.');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const buyNow = useMutation({
    mutationFn: () => webApiClient.commerce.upsertCartItem(product!._id, quantity),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      router.push('/checkout');
    },
    onError: (err: Error) => setFeedback(err.message),
  });

  const toggleWishlist = useMutation({
    mutationFn: () => webApiClient.commerce.toggleWishlist(product!._id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      setFeedback(res.data.wishlisted ? 'Saved to wishlist.' : 'Removed from wishlist.');
    },
  });

  const handleCheckPin = () => {
    if (!/^\d{6}$/.test(pinCode.trim())) {
      setPinStatus('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    setPinStatus(`Delivery available to ${pinCode.trim()} in 2–5 business days.`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-indigo-100 px-4 py-14 text-center text-sm text-gray-600">
        Loading product details...
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-indigo-100 px-4 py-14 text-center">
        <p className="text-red-600">Product not found or backend unavailable.</p>
        <Link href="/products" className="mt-4 inline-block text-sm font-bold text-indigo-600">
          ← Back to Products
        </Link>
      </div>
    );
  }

  const images =
    product.images && product.images.length > 0
      ? product.images
      : ['https://res.cloudinary.com/dcqeyhiu8/image/upload/v1770377625/wxtq0qibfdxx4h3ytzkd.webp'];
  const currentImg = images[activeImageIdx] || images[0];
  const discountPct =
    product.mrp > product.sellingPrice && product.mrp > 0
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;
  const availableStock = Math.max(0, product.stockQuantity - product.reservedQuantity);
  const relatedProducts = (relatedRes?.data || [])
    .filter((p) => p._id !== product._id)
    .slice(0, 4);

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-indigo-100 pb-16">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        {/* Breadcrumb */}
        <nav className="mb-6 flex items-center gap-2 text-xs text-gray-500">
          <Link href="/" className="hover:text-indigo-600">Home</Link>
          <span>/</span>
          <Link href="/products" className="hover:text-indigo-600">Products</Link>
          <span>/</span>
          <span className="font-semibold text-gray-900">{product.name}</span>
        </nav>

        {/* Main 2-Column Product Section */}
        <div className="grid gap-10 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm lg:grid-cols-2 lg:p-10">
          {/* Left Column: Main Image + Zoom Button + Thumbnail Strip */}
          <div className="space-y-4">
            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-gray-200 bg-white p-6">
              <span className="absolute left-4 top-4 rounded-lg bg-indigo-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                {product.animalTypes?.[0] || 'FEED'}
              </span>
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="Zoom product image"
                className="absolute right-4 top-4 rounded-full bg-gray-100 p-2.5 text-gray-700 shadow-sm transition hover:bg-indigo-50 hover:text-indigo-600"
              >
                <ZoomIn className="h-5 w-5" />
              </button>
              <img
                src={currentImg}
                alt={product.name}
                onClick={() => setZoomOpen(true)}
                className="h-full w-full cursor-zoom-in object-contain transition duration-300 hover:scale-105"
              />
            </div>

            {images.length > 1 && (
              <div className="flex flex-wrap gap-3">
                {images.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`h-20 w-20 overflow-hidden rounded-xl border-2 bg-white p-1.5 transition ${
                      activeImageIdx === idx
                        ? 'border-indigo-600 shadow-md'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} view ${idx + 1}`}
                      className="h-full w-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Title, Light-Gray Quick Info Card, Quantity, Add to Cart & Buy Now */}
          <div className="flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <h1 className="text-2xl font-extrabold text-gray-900 sm:text-3xl">
                {product.name}
              </h1>
              <p className="text-sm leading-relaxed text-gray-600">
                {product.shortDescription || product.description}
              </p>

              {/* Light-gray Rounded Quick Info Card */}
              <div className="space-y-4 rounded-2xl border border-gray-200 bg-gray-50 p-5">
                {product.sellingPrice > 0 ? (
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="text-3xl font-black text-gray-900">
                      {formatCurrency(product.sellingPrice)}
                    </span>
                    {product.mrp > product.sellingPrice && (
                      <span className="text-base text-gray-400 line-through">
                        {formatCurrency(product.mrp)}
                      </span>
                    )}
                    {discountPct > 0 && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        {discountPct}% OFF
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-lg font-bold text-indigo-600">
                    Bulk / Institutional Pricing — Submit Enquiry
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-y border-gray-200 py-2.5 text-xs">
                  <span className="font-semibold text-gray-700">
                    Availability:{' '}
                    <span className={availableStock > 0 ? 'text-emerald-600' : 'text-red-600'}>
                      {availableStock > 0 ? `In Stock (${availableStock} packs)` : 'Out of Stock'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-gray-600">
                    <Truck className="h-4 w-4 text-indigo-600" /> Delivery: 2–5 days
                  </span>
                </div>

                {/* CHECK DELIVERY */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    Check Delivery
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={pinCode}
                      onChange={(e) => setPinCode(e.target.value)}
                      placeholder="Enter PIN Code"
                      className="flex-1 rounded-full border border-gray-300 bg-white px-4 py-2 text-xs outline-none focus:border-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={handleCheckPin}
                      className="rounded-full bg-cyan-500 px-5 py-2 text-xs font-bold text-white transition hover:bg-cyan-600"
                    >
                      Check
                    </button>
                  </div>
                  {pinStatus && <p className="text-xs font-medium text-emerald-700">{pinStatus}</p>}
                </div>

                {/* Quick Info Key-Value List */}
                <div className="space-y-1.5 border-t border-gray-200 pt-3 text-xs">
                  <div className="font-bold uppercase tracking-wider text-gray-500">Quick Info</div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Net Weight</span>
                    <span className="font-semibold text-gray-900">
                      {product.packSize} {product.unit === 'KG' ? 'Kg' : product.unit}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Category</span>
                    <span className="font-semibold text-gray-900">
                      {product.categoryName || 'Dairy Feed'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Product</span>
                    <span className="font-semibold text-gray-900">{product.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">SKU / GST</span>
                    <span className="font-mono text-gray-700">
                      {product.sku} • {product.gstPercent}% GST
                    </span>
                  </div>
                </div>
              </div>

              {/* Quantity Stepper & Wishlist */}
              <div className="flex items-center gap-4">
                <div className="flex items-center rounded-full border border-gray-200 bg-gray-50">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-4 py-2 text-sm font-bold text-gray-700"
                  >
                    -
                  </button>
                  <span className="px-3 text-sm font-bold text-gray-900">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="px-4 py-2 text-sm font-bold text-gray-700"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!user) return router.push('/login');
                    toggleWishlist.mutate();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Heart className="h-4 w-4" /> Save to Wishlist
                </button>
              </div>

              {/* Add to Cart + Buy Now Rounded-Full Buttons */}
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={availableStock <= 0 || product.sellingPrice <= 0 || addToCart.isPending}
                  onClick={() => {
                    if (!user) return router.push('/login');
                    addToCart.mutate();
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  <ShoppingCart className="h-4 w-4" />
                  {addToCart.isPending ? 'Adding...' : 'Add to Cart'}
                </button>

                <button
                  type="button"
                  disabled={availableStock <= 0 || product.sellingPrice <= 0 || buyNow.isPending}
                  onClick={() => {
                    if (!user) return router.push('/login');
                    buyNow.mutate();
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-emerald-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  <Zap className="h-4 w-4" />
                  {buyNow.isPending ? 'Redirecting...' : 'Buy Now'}
                </button>
              </div>

              {feedback && (
                <p className="text-xs font-bold text-indigo-700">{feedback}</p>
              )}
            </div>
          </div>
        </div>

        {/* 3 Numbered Accordions matching holstein-ecommerce.vercel.app */}
        <div className="mt-10 space-y-3">
          {[
            {
              num: '01',
              title: 'Product Details',
              body: product.description,
              extra: (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {(product.nutritionInfo || []).length > 0 && (
                    <div className="rounded-xl bg-indigo-50/50 p-4">
                      <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-indigo-700">
                        Nutrition Profile
                      </h4>
                      <ul className="space-y-1 text-xs">
                        {product.nutritionInfo.map((n, i) => (
                          <li key={i} className="flex justify-between">
                            <span className="text-gray-600">{n.nutrient}</span>
                            <span className="font-bold text-gray-900">{n.value}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(product.feedingInstructions || []).length > 0 && (
                    <div className="rounded-xl bg-emerald-50/50 p-4">
                      <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Feeding Instructions
                      </h4>
                      <ul className="space-y-1 text-xs text-gray-700">
                        {product.feedingInstructions.map((line, i) => (
                          <li key={i}>• {line}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ),
            },
            {
              num: '02',
              title: 'Payment Methods',
              body: 'We support a variety of payment options including UPI (PhonePe, Google Pay, Paytm), Credit/Debit Cards, Net Banking via Razorpay, and Verified Offline/NEFT Admin Review for bulk farm & dealer orders.',
            },
            {
              num: '03',
              title: 'Good for the Planet',
              body: 'Holstein Nutrition is committed to sustainability. Our packaging is designed to be eco-friendly, and our production processes prioritize minimal environmental impact and pure natural ingredients.',
            },
          ].map((acc, idx) => {
            const index = idx + 1;
            const isOpen = openAccordion === index;
            return (
              <div
                key={acc.num}
                className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenAccordion(isOpen ? 0 : index)}
                  className="flex w-full items-center justify-between px-6 py-4 text-left"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-black text-indigo-600">{acc.num}</span>
                    <span className="text-base font-bold text-gray-900">{acc.title}</span>
                  </div>
                  <ChevronDown
                    className={`h-5 w-5 text-gray-500 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-gray-100 px-6 py-4 text-sm leading-relaxed text-gray-600">
                    <RichHtmlContent content={acc.body} />
                    {acc.extra}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Customer Reviews Summary */}
        <div className="mt-10 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Customer Reviews</h2>
              <div className="mt-1 flex items-center gap-2 text-sm text-gray-600">
                <span className="flex text-amber-400">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </span>
                <span className="font-semibold">5.0</span>
                <span>Verified Holstein Nutrition Quality</span>
              </div>
            </div>
            <Link
              href="/contact"
              className="rounded-full border border-gray-200 px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50"
            >
              Ask a Nutritionist
            </Link>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="mt-12">
            <h2 className="mb-6 text-2xl font-extrabold text-gray-900">Related Products</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
              {relatedProducts.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Image Zoom Lightbox */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute right-6 top-6 rounded-full bg-white p-2 text-gray-900"
            aria-label="Close zoom"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={currentImg}
            alt={product.name}
            className="max-h-[88vh] max-w-[90vw] rounded-2xl bg-white object-contain p-4"
          />
        </div>
      )}
    </div>
  );
}
