'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MapPin, Plus, ShieldCheck, Tag, X } from 'lucide-react';
import { formatCurrency, generateIdempotencyKey } from '@holstein/shared-utils';
import { webApiClient } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'RAZORPAY' | 'OFFLINE'>('RAZORPAY');
  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [idemKey] = useState(() => generateIdempotencyKey('web_order'));

  const [newAddress, setNewAddress] = useState({
    label: 'Farm Address',
    recipientName: '',
    phone: '',
    line1: '',
    city: '',
    state: 'Punjab',
    pincode: '',
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && !document.getElementById('razorpay-checkout-js')) {
      const script = document.createElement('script');
      script.id = 'razorpay-checkout-js';
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  const { data: addresses } = useQuery({
    queryKey: ['addresses', user?._id],
    queryFn: async () => (await webApiClient.commerce.getAddresses()).data,
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (addresses && addresses.length > 0 && !selectedAddressId) {
      const def = addresses.find((a) => a.isDefault) || addresses[0];
      setSelectedAddressId(def._id);
    }
  }, [addresses, selectedAddressId]);

  const { data: quotation } = useQuery({
    queryKey: ['quotation', user?._id, selectedAddressId],
    queryFn: async () =>
      (await webApiClient.commerce.requestQuotation({ addressId: selectedAddressId || undefined })).data,
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (quotation?.couponCode && !couponInput) {
      setCouponInput(quotation.couponCode);
    }
  }, [quotation?.couponCode, couponInput]);

  const applyCouponMutation = useMutation({
    mutationFn: (code: string) => webApiClient.commerce.applyCoupon(code),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['quotation'] });
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      setCouponFeedback({
        type: 'success',
        text: `Coupon ${res.data.couponCode} applied! You save ${formatCurrency(res.data.discountAmount)}.`,
      });
    },
    onError: (err: Error) => {
      setCouponFeedback({ type: 'error', text: err.message || 'Coupon is not valid for this order.' });
    },
  });

  const removeCouponMutation = useMutation({
    mutationFn: () => webApiClient.commerce.removeCoupon(),
    onSuccess: () => {
      setCouponInput('');
      setCouponFeedback(null);
      queryClient.invalidateQueries({ queryKey: ['quotation'] });
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  const addAddressMutation = useMutation({
    mutationFn: () => webApiClient.commerce.createAddress({ ...newAddress, isDefault: true }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setSelectedAddressId(res.data._id);
      setShowAddAddress(false);
      setErrorMessage('');
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const placeOrderMutation = useMutation({
    mutationFn: () =>
      webApiClient.commerce.createOrder({
        addressId: selectedAddressId,
        couponCode: quotation?.couponCode || undefined,
        idempotencyKey: idemKey,
        orderSource: 'WEBSITE',
        paymentMethod,
      }),
    onSuccess: async (res) => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      const { order, razorpay } = res.data;

      if (paymentMethod === 'RAZORPAY' && razorpay?.mode === 'LIVE' && window.Razorpay) {
        const rp = new window.Razorpay({
          key: razorpay.keyId,
          amount: razorpay.amount,
          currency: razorpay.currency,
          name: 'Holstein Nutrition Private Limited',
          description: `Order ${order.orderNumber}`,
          order_id: razorpay.orderId,
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await webApiClient.commerce.verifyRazorpayPayment({
                orderId: order._id,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              router.push(`/orders/${order._id}`);
            } catch (err) {
              setErrorMessage(err instanceof Error ? err.message : 'Payment verification failed');
            }
          },
          prefill: { name: user?.name, email: user?.email, contact: user?.phone },
          theme: { color: '#1E5B32' },
        });
        rp.open();
        return;
      }

      if (paymentMethod === 'RAZORPAY' && razorpay?.mode === 'TEST_CONFIG_MISSING') {
        setStatusMessage(
          `Order ${order.orderNumber} created in PENDING_PAYMENT state. Razorpay credentials are not configured on the backend; payment was NOT fabricated.`,
        );
        setTimeout(() => router.push(`/orders/${order._id}`), 2200);
        return;
      }

      router.push(`/orders/${order._id}`);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-gray-700">Please login to proceed with checkout.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-gray-900">Secure Checkout</h1>
      <p className="mt-1 text-sm text-gray-600">
        All totals, GST, and inventory reservations are verified by the centralized Holstein backend.
      </p>

      {errorMessage && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}
      {statusMessage && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {statusMessage}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Delivery Address */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
                <MapPin className="h-5 w-5 text-[#1E5B32]" /> Delivery Address
              </h2>
              <button
                type="button"
                onClick={() => setShowAddAddress((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#E8F3EC] px-3 py-1.5 text-xs font-semibold text-[#1E5B32]"
              >
                <Plus className="h-4 w-4" /> Add New Address
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(addresses || []).map((addr) => (
                <button
                  key={addr._id}
                  type="button"
                  onClick={() => setSelectedAddressId(addr._id)}
                  className={`rounded-xl border p-4 text-left transition ${
                    selectedAddressId === addr._id
                      ? 'border-[#1E5B32] bg-[#E8F3EC]/50'
                      : 'border-[#E6DEC8] hover:bg-[#FAF8F3]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-[#A57C36]">{addr.label}</span>
                    {selectedAddressId === addr._id && <CheckCircle2 className="h-4 w-4 text-[#1E5B32]" />}
                  </div>
                  <div className="mt-1 font-semibold text-gray-900">{addr.recipientName}</div>
                  <div className="text-xs text-gray-600">
                    {addr.line1}, {addr.city}, {addr.state} - {addr.pincode}
                  </div>
                  <div className="mt-1 text-xs text-gray-500">Phone: {addr.phone}</div>
                </button>
              ))}
            </div>

            {showAddAddress && (
              <div className="mt-5 grid gap-3 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] p-4 sm:grid-cols-2">
                <input
                  placeholder="Recipient Name"
                  value={newAddress.recipientName}
                  onChange={(e) => setNewAddress({ ...newAddress, recipientName: e.target.value })}
                  className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                />
                <input
                  placeholder="10-digit Mobile"
                  value={newAddress.phone}
                  onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                  className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                />
                <input
                  placeholder="Address Line 1 (Village / Plot / Street)"
                  value={newAddress.line1}
                  onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })}
                  className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-2 text-sm sm:col-span-2"
                />
                <input
                  placeholder="City"
                  value={newAddress.city}
                  onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                  className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                />
                <input
                  placeholder="State"
                  value={newAddress.state}
                  onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                  className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                />
                <input
                  placeholder="6-digit Pincode"
                  value={newAddress.pincode}
                  onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value })}
                  className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => addAddressMutation.mutate()}
                  disabled={addAddressMutation.isPending}
                  className="rounded-lg bg-[#1E5B32] px-4 py-2 text-sm font-semibold text-white"
                >
                  Save Address
                </button>
              </div>
            )}
          </div>

          {/* Payment Method */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-gray-900">
              <ShieldCheck className="h-5 w-5 text-[#1E5B32]" /> Payment Method
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('RAZORPAY')}
                className={`rounded-xl border p-4 text-left ${
                  paymentMethod === 'RAZORPAY' ? 'border-[#1E5B32] bg-[#E8F3EC]/50' : 'border-[#E6DEC8]'
                }`}
              >
                <div className="font-bold text-gray-900">Razorpay Online Payment</div>
                <div className="text-xs text-gray-600">UPI, Cards, NetBanking with backend signature verification</div>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('OFFLINE')}
                className={`rounded-xl border p-4 text-left ${
                  paymentMethod === 'OFFLINE' ? 'border-[#1E5B32] bg-[#E8F3EC]/50' : 'border-[#E6DEC8]'
                }`}
              >
                <div className="font-bold text-gray-900">NEFT / Offline Admin Review</div>
                <div className="text-xs text-gray-600">Order queued for admin verification & payment reconciliation</div>
              </button>
            </div>
          </div>
        </div>

        {/* Quotation Summary */}
        <div className="h-fit rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900">Backend Quotation</h2>
          {!quotation || quotation.items.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">Your cart is empty.</p>
          ) : (
            <>
              <div className="mt-4 space-y-2 border-b border-[#EFE9D8] pb-4 text-sm">
                {quotation.items.map((i) => (
                  <div key={i.productId} className="flex justify-between">
                    <span className="text-gray-700">
                      {i.name} × {i.quantity}
                    </span>
                    <span className="font-medium">{formatCurrency(i.lineTotal)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-2 text-sm">
                {/* Offer & Coupon Validation Box */}
                <div className="mb-3 rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] p-3">
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                    Have a Coupon or Offer Code?
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-gray-400" />
                      <input
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="e.g. HOLSTEIN10"
                        className="w-full rounded-lg border border-[#E6DEC8] bg-white py-1.5 pl-8 pr-2 text-xs uppercase outline-none focus:border-[#1E5B32]"
                      />
                    </div>
                    {quotation.couponCode ? (
                      <button
                        type="button"
                        onClick={() => removeCouponMutation.mutate()}
                        disabled={removeCouponMutation.isPending}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700"
                      >
                        <X className="h-3 w-3" /> Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => couponInput.trim() && applyCouponMutation.mutate(couponInput.trim())}
                        disabled={!couponInput.trim() || applyCouponMutation.isPending}
                        className="rounded-lg bg-[#FDF3DB] px-3 py-1.5 text-xs font-bold text-[#8F6828] hover:bg-[#f6e3b3] disabled:opacity-50"
                      >
                        {applyCouponMutation.isPending ? 'Checking...' : 'Apply'}
                      </button>
                    )}
                  </div>
                  {couponFeedback && (
                    <p
                      className={`mt-1.5 text-[11px] font-semibold ${
                        couponFeedback.type === 'success' ? 'text-[#1E5B32]' : 'text-red-600'
                      }`}
                    >
                      {couponFeedback.text}
                    </p>
                  )}
                </div>

                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(quotation.subtotal)}</span>
                </div>
                {quotation.discountAmount > 0 && (
                  <div className="flex justify-between font-medium text-green-700">
                    <span>Discount ({quotation.couponCode})</span>
                    <span>-{formatCurrency(quotation.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600">
                  <span>GST</span>
                  <span>{formatCurrency(quotation.taxAmount)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Shipping</span>
                  <span>{quotation.shippingFee === 0 ? 'FREE' : formatCurrency(quotation.shippingFee)}</span>
                </div>
                <div className="flex justify-between border-t border-[#EFE9D8] pt-3 text-base font-bold text-gray-900">
                  <span>Payable Total</span>
                  <span className="text-[#1E5B32]">{formatCurrency(quotation.grandTotal)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={!selectedAddressId || placeOrderMutation.isPending}
                onClick={() => placeOrderMutation.mutate()}
                className="mt-6 w-full rounded-xl bg-[#1E5B32] py-3 text-sm font-bold text-white hover:bg-[#164626] disabled:bg-gray-300"
              >
                {placeOrderMutation.isPending ? 'Creating Order...' : 'Confirm & Place Order'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
