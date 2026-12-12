import React from 'react';
import { COMPANY_DEFAULTS } from '@holstein/constants';

export default function PoliciesPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Privacy Policy, Terms & Refund Policy</h1>
        <p className="mt-1 text-sm text-gray-500">{COMPANY_DEFAULTS.NAME}</p>
      </div>

      <section className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
        <h2 className="text-lg font-bold text-[#1E5B32]">1. Privacy Policy</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          We collect only the customer profile, delivery address, and farm information required to fulfill orders,
          issue GST-compliant invoices, and provide veterinary/nutrition support. Payment instruments are processed
          through PCI-DSS compliant Razorpay gateways; card and UPI credentials are never stored on Holstein servers.
        </p>
      </section>

      <section className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
        <h2 className="text-lg font-bold text-[#1E5B32]">2. Order Verification & Dispatch</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          All online payments are cryptographically verified by the centralized Holstein backend prior to admin review
          and warehouse dispatch. Orders remain subject to regional stock availability and physical batch inspection.
        </p>
      </section>

      <section className="rounded-2xl border border-[#E6DEC8] bg-white p-6">
        <h2 className="text-lg font-bold text-[#1E5B32]">3. Returns & Refunds</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          Damaged or tampered feed bags must be reported within 48 hours of delivery with batch photo evidence.
          Approved refunds are processed back to the original payment source within 5–7 business days.
        </p>
      </section>
    </div>
  );
}
