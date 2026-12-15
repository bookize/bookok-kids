"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LiteracyPrescribedBook } from "@shared/types";
import OptimizedImage from "@shared/ui/OptimizedImage";
import BookRating from "@shared/ui/BookRating";
import { trackEvent } from "@shared/lib/analytics";

interface LiteracyReportPrescribedBooksProps {
    books: LiteracyPrescribedBook[];
    childName: string;
    isBalanced: boolean;
    weakestLabel: string;
    weakestShortLabel: string;
}

/** 보완 영역 맞춤 처방 도서 카드 섹션 */
export default function LiteracyReportPrescribedBooks({
    books,
    childName,
    isBalanced,
    weakestLabel,
    weakestShortLabel,
}: LiteracyReportPrescribedBooksProps) {
    if (!books || books.length === 0) return null;

    return (
        <div className="bg-white rounded-[32px] border border-emerald-100 p-6 lg:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                    <span className="text-xs font-black text-[#16A34A] block">함께 읽어 볼 만한 책</span>
                    <h3 className="text-lg lg:text-xl font-black text-[#1A1A1A] tracking-tight mt-0.5">
                        {isBalanced ? (
                            <>{childName}와 함께 읽어 볼 책</>
                        ) : (
                            <>
                                {childName}의{" "}
                                <span className="text-[#16A34A] underline decoration-emerald-200 decoration-4 underline-offset-4">
                                    {weakestLabel}
                                </span>
                                을 키워 줄 책
                            </>
                        )}
                    </h3>
                </div>
                <span className="text-xs font-bold text-gray-500">
                    눌러서 상세 정보와 도서관 대출 현황 확인
                </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {books
                    .filter((book) => book.id || book.bookid)
                    .map((book, idx) => (
                        <Link
                            key={book.id || idx}
                            href={`/book/?id=${book.id || book.bookid}`}
                            onClick={() =>
                                trackEvent("book_card_click", {
                                    source: "literacy_report",
                                    book_id: String(book.id || book.bookid),
                                    position: idx + 1,
                                })
                            }
                            className="group bg-[#F9FAFB] hover:bg-white rounded-[24px] p-4 border border-gray-100 hover:border-[#16A34A]/40 transition-all duration-300 cursor-pointer flex sm:flex-col gap-4 hover:shadow-md"
                        >
                            <div className="relative w-24 sm:w-full h-32 sm:h-48 rounded-xl overflow-hidden bg-white border border-gray-100 shrink-0">
                                <OptimizedImage
                                    src={book.coverUrl || book.imgsrc}
                                    alt={book.title}
                                    fill
                                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                                    sizes="(max-width: 640px) 96px, 220px"
                                    sizePreset="thumbnail"
                                />
                                <span className="absolute top-2 left-2 bg-[#2E5A44] text-white text-xs font-extrabold px-2.5 py-0.5 rounded-full shadow-xs">
                                    {book.prescriptionArea || weakestShortLabel} 관련
                                </span>
                            </div>

                            <div className="flex-1 flex flex-col justify-between">
                                <div>
                                    <h4 className="font-extrabold text-sm text-[#1A1A1A] line-clamp-2 group-hover:text-[#16A34A] transition-colors">
                                        {book.title}
                                    </h4>
                                    <p className="text-xs text-gray-500 font-bold mt-1 truncate">
                                        {book.author} · {book.publisher}
                                    </p>
                                    <p className="text-xs text-gray-600 font-medium mt-2 line-clamp-2 leading-relaxed">
                                        {book.prescriptionKeyword
                                            ? `'${book.prescriptionKeyword}' 검색 결과에서 골랐어요.`
                                            : book.prescriptionReason}
                                    </p>
                                </div>

                                <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between">
                                    <BookRating rating={book.rating} iconSize={11} className="text-xs" />
                                    <span className="text-xs font-extrabold text-[#16A34A] inline-flex items-center gap-0.5">
                                        상세·도서관 확인 <ArrowUpRight size={13} />
                                    </span>
                                </div>
                            </div>
                        </Link>
                    ))}
            </div>
        </div>
    );
}
