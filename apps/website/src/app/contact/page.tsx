'use client';

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { webApiClient } from '@/lib/api';

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => webApiClient.erp.submitEnquiry({ ...form, type: 'GENERAL' }),
    onSuccess: () => {
      setDone(true);
      setError('');
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <div className="bg-white pb-16">
      <section className="border-b border-[#E8D7B8] bg-[#FAF6ED] py-10 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <span className="text-xs font-bold uppercase tracking-widest text-[#A37835]">
            Customer &amp; Farmer Advisory
          </span>
          <h1 className="mt-1.5 text-3xl font-extrabold text-[#111827] sm:text-4xl">
            Get in Touch with Holstein India
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-gray-600 sm:text-base">
            Connect with our Mohali Corporate Office, Kapurthala MMC Group Head Office, or toll-free dairy nutrition helpline.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E8D7B8] bg-[#FAF6ED] p-6 space-y-4 text-sm">
            <div className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#A37835]" />
              <div>
                <div className="font-bold text-[#111827]">Mohali Corporate Office</div>
                <div className="text-gray-600">
                  1803, 18th Floor, Omaxe India Trade Tower, New Chandigarh, Punjab – 140901
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#A37835]" />
              <div>
                <div className="font-bold text-[#111827]">Kapurthala MMC Group Head Office</div>
                <div className="text-gray-600">
                  S.C.O. No. 28, Jama Masjid Complex, Circular Road, Kapurthala, Punjab – 144601
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#A37835]" />
              <div>
                <div className="font-bold text-[#111827]">Helpline &amp; Direct Support</div>
                <div className="text-gray-600">
                  Toll-Free: 1800-296-5555 / 1800-296-5510 • Mobile: +91-7087416929
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#A37835]" />
              <div>
                <div className="font-bold text-[#111827]">Email Support</div>
                <div className="text-gray-600">info@holstein.in • support@holstein.in</div>
              </div>
            </div>

            <div className="flex gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#A37835]" />
              <div>
                <div className="font-bold text-[#111827]">Business Hours</div>
                <div className="text-gray-600">Mon – Sat: 9:00 AM – 6:00 PM IST</div>
              </div>
            </div>
          </div>

          <a
            href="https://maps.app.goo.gl/myLkVAPpfTKCECPp6"
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-2xl border border-[#E8D7B8] bg-white p-4 text-center text-xs font-bold text-[#A37835] hover:bg-[#FAF6ED]"
          >
            Open Holstein Office Location in Google Maps →
          </a>
        </div>

        <div>
          {done ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-green-800">
              Enquiry submitted! Our dairy support team will contact you shortly.
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                mutation.mutate();
              }}
              className="space-y-4 rounded-2xl border border-[#E8D7B8] bg-white p-6 shadow-sm"
            >
              <h2 className="text-lg font-bold text-[#111827]">Send an Enquiry</h2>
              {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
              <input
                required
                placeholder="Your Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-[#E8D7B8] px-3.5 py-2.5 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-[#E8D7B8] px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="10-digit Mobile Number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-[#E8D7B8] px-3.5 py-2.5 text-sm"
              />
              <textarea
                required
                rows={4}
                placeholder="How can we help your dairy farm?"
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full rounded-xl border border-[#E8D7B8] px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={mutation.isPending}
                className="w-full rounded-xl bg-[#A37835] py-3 text-sm font-bold text-white transition hover:bg-[#7A561E]"
              >
                {mutation.isPending ? 'Sending...' : 'Send Enquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
