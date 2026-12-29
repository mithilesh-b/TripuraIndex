"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useState } from "react";
import { ArrowRight, ChevronUp } from "lucide-react";
import type { Lang } from "@/lib/i18n";

export default function AdvertisingEnquiry({
  lang,
  className = "",
  arrowIcon,
  closeIcon,
}: {
  lang: Lang;
  className?: string;
  arrowIcon?: ReactNode;
  closeIcon?: ReactNode;
}) {
  const bn = lang === "bn";
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`rounded-md bg-slate-50 dark:bg-slate-800 ${className}`.trim()}
    >
      <div className="flex flex-col items-start gap-4 p-5 md:flex-row md:items-center">
        <div className="flex-1">
          <h2
            id="homepage-advertising"
            className="text-lg font-semibold tracking-tight"
          >
            {bn
              ? "ত্রিপুরা ইনডেক্সে বিজ্ঞাপন দিন"
              : "Advertise on Tripura Index"}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {bn
              ? "বিজ্ঞাপনের জায়গা ও খরচ সম্পর্কে আমাদের জিজ্ঞাসা করুন।"
              : "Ask about pricing and availability for your business or event."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="ad-enquiry-panel"
            onClick={() => setOpen(!open)}
            className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800"
          >
            {open
              ? bn
                ? "ফর্ম বন্ধ করুন"
                : "Close form"
              : bn
                ? "যোগাযোগ করুন"
                : "Contact our team"}
            {open
              ? (closeIcon ?? <ChevronUp aria-hidden="true" size={17} />)
              : (arrowIcon ?? <ArrowRight aria-hidden="true" size={17} />)}
          </button>
          <Link
            href="/advertisements"
            className="text-sm font-medium hover:underline"
          >
            {bn ? "সব স্থানীয় বিজ্ঞাপন দেখুন" : "Browse local ads"}
          </Link>
        </div>
      </div>
      <div
        id="ad-enquiry-panel"
        hidden={!open}
        className="border-t border-slate-200 p-5 dark:border-slate-700"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            {bn ? "আপনার নাম" : "Your name"}
            <input className="input mt-1" autoComplete="off" />
          </label>
          <label>
            {bn ? "ইমেল ঠিকানা" : "Email address"}
            <input className="input mt-1" type="email" autoComplete="off" />
          </label>
          <label className="sm:col-span-2">
            {bn
              ? "কিসের বিজ্ঞাপন দিতে চান?"
              : "What would you like to advertise?"}
            <textarea className="input mt-1" rows={3} />
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button
              type="button"
              disabled
              className="rounded-md bg-teal-700 px-4 py-2.5 text-sm font-medium text-white opacity-60"
            >
              {bn ? "বার্তা পাঠান" : "Send enquiry"}
            </button>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {bn
                ? "শুধু প্রিভিউ। বার্তা পাঠানো বা সংরক্ষণ করা হবে না।"
                : "Preview only. Messages won’t be sent or saved."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
