"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, RotateCcw } from "lucide-react";

export default function ConciergeHeader() {
  const pathname = usePathname();
  const isResultPage = Boolean(pathname?.startsWith("/recommend/result"));

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-gray-100 pt-[env(safe-area-inset-top,0px)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-15 lg:h-[68px] flex items-center justify-between gap-4">
        {/* Left: Book,ok Beta Brand */}
        <Link
          href="/recommend"
          className="flex items-center gap-2 no-underline group"
        >
          <div className="relative w-8 h-8 rounded-xl bg-white border border-gray-100 p-1 flex items-center justify-center shadow-sm">
            <div className="relative w-full h-full">
              <Image
                src="/images/logo_transparent_v2.png"
                alt="Book,ok"
                fill
                className="object-contain"
                sizes="32px"
              />
            </div>
          </div>
          <span className="text-[18px] lg:text-[20px] font-extrabold text-[#1A1A1A] tracking-tight">
            Book,ok
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#92400E] text-[11px] font-bold">
            Beta
          </span>
        </Link>

        {/* Right: Simple Adult Beta Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {isResultPage && (
            <Link
              href="/recommend"
              className="min-h-[36px] px-3 py-1.5 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[12px] font-bold text-[#1A1A1A] inline-flex items-center gap-1 no-underline transition-colors"
            >
              <RotateCcw size={13} className="text-[#2E5A44]" />
              <span>새로 추천받기</span>
            </Link>
          )}
          <Link
            href="/"
            className="min-h-[36px] px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#6B7280] hover:text-[#2E5A44] hover:bg-[#F9FAFB] inline-flex items-center gap-1 no-underline transition-colors"
          >
            <span>아이 도서 홈</span>
            <ArrowUpRight size={13} />
          </Link>
        </div>
      </div>
    </header>
  );
}
