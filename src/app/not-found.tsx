"use client";

import EarthComparison from "@/components/effect/planets/earthComparison";
import TV from "@/components/effect/customs/tv/tv";
import Link from "next/link";
import { Suspense } from "react";

export function NotFoundUI() {
  return (
    <div className="relative min-h-screen w-full bg-black text-white overflow-x-clip font-sans">
      <div className="absolute inset-0 bg-space bg-cover bg-center opacity-80 pointer-events-none" />

      <div className="relative z-10">
        <TV />
        <EarthComparison planetSize={46} />
      </div>

      <div className="relative z-10 flex flex-col items-center gap-3 pb-16 pt-4 text-center">
        <p className="title">Oh no!!</p>
        <p className="subtitle">
          You&rsquo;re either misspelling the URL <br />
          or requesting a page that&apos;s no longer here.
        </p>
        <Link href="/admin" className="btn-go-home">
          GO BACK HOME
        </Link>
      </div>
    </div>
  );
}

export default function NotFound() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <NotFoundUI />
    </Suspense>
  );
}
