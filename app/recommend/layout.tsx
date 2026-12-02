import type { Metadata } from "next";
import { ConciergeProvider } from "@widgets/concierge/ConciergeContext";
import ConciergeHeader from "@widgets/concierge/ConciergeHeader";

export const metadata: Metadata = {
  title: "Book,ok | AI 북 컨시어지 · Beta",
  description:
    "지금의 고민과 상황을 알려 주시면, 목차까지 읽고 성인 맞춤 도서를 추천하고 주변 도서관 소장·대출 현황까지 확인해 드려요.",
};

export default function RecommendLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ConciergeProvider>
      <div className="min-h-screen bg-[#FDFDFD] text-[#1A1A1A]">
        <ConciergeHeader />
        <main>{children}</main>
      </div>
    </ConciergeProvider>
  );
}
