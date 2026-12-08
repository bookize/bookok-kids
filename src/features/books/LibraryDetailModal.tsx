"use client";

import React, { useState } from "react";
import { X, Building, MapPin, Phone, Clock, CalendarX, Copy, ExternalLink, Check, BookOpen } from "lucide-react";
import { toast } from "sonner";

import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { findSeoulLibrary, toSafeHttpUrl } from "@shared/lib/seoulLibraries";
import { trackEvent } from "@shared/lib/analytics";

export interface LibraryStatusDetail {
    libCode: string;
    libName: string;
    hasBook: string;
    loanAvailable: string;
    callNumber?: string;
    shelfLocName?: string;
    separateShelfName?: string;
    homepage?: string;
    operatingTime?: string;
    closed?: string;
    tel?: string;
    address?: string;
}

interface LibraryDetailModalProps {
    isOpen: boolean;
    onClose: () => void;
    bookTitle: string;
    bookAuthor?: string;
    bookIsbn?: string;
    status: LibraryStatusDetail | null;
}

export default function LibraryDetailModal({
    isOpen,
    onClose,
    bookTitle,
    bookAuthor,
    status
}: LibraryDetailModalProps) {
    const [copied, setCopied] = useState(false);

    if (!isOpen || !status) return null;

    const isNotHeld = status.hasBook === 'N';
    const isLoanable = status.hasBook === 'Y' && status.loanAvailable === 'Y';
    const isCheckedOut = status.hasBook === 'Y' && status.loanAvailable === 'N';

    const handleCopyCallNumber = async () => {
        if (!status.callNumber) {
            toast.error("복사할 청구기호 정보가 없습니다.");
            return;
        }

        const textToCopy = `[${status.libName}] 청구기호: ${status.callNumber} (${bookTitle})`;
        try {
            await navigator.clipboard.writeText(textToCopy);
            trackEvent("library_outbound_click", {
                action: "copy_call_number",
                loan_status: isNotHeld ? "not_held" : isLoanable ? "loanable" : "checked_out",
            });
            if (Capacitor.isNativePlatform()) {
                await Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
            }
            setCopied(true);
            toast.success("청구기호가 클립보드에 복사되었습니다!");
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("클립보드 복사에 실패했습니다.");
        }
    };

    const seoulLib = findSeoulLibrary(status.libName || '');

    const getTargetUrl = () => {
        // 1. 서울 열린데이터 광장 공식 홈페이지 데이터 최우선 매칭 (서울 공공도서관 공식 데이터 기반 이름 매칭)
        const seoulUrl = toSafeHttpUrl(seoulLib?.homepage);
        if (seoulUrl) {
            return seoulUrl;
        }

        const rawHomepage = status.homepage?.trim() || '';
        const name = status.libName || '';

        const apiUrl = toSafeHttpUrl(rawHomepage);
        if (apiUrl) {
            return apiUrl;
        }

        // 2. 주요 지자체 및 도서관 매퍼 Fallback
        if (name.includes('휘경') || name.includes('동대문') || name.includes('이문') || name.includes('답십리') || name.includes('장안') || name.includes('용두') || name.includes('청량리')) {
            return 'https://www.l4d.or.kr';
        }
        if (name.includes('강남')) return 'https://library.gangnam.go.kr';
        if (name.includes('서초')) return 'https://seocholib.or.kr';
        if (name.includes('송파')) return 'https://www.splib.or.kr';
        if (name.includes('마포')) return 'https://mplib.mapo.go.kr';
        if (name.includes('은평')) return 'https://www.eplib.or.kr';
        if (name.includes('노원')) return 'https://www.nowonlib.kr';
        if (name.includes('성북')) return 'https://www.sblib.seoul.kr';
        if (name.includes('중구')) return 'https://www.e-junggu.or.kr';
        if (name.includes('부천') || name.includes('상동')) return 'https://www.bcl.go.kr';
        if (name.includes('수원')) return 'https://www.suwonlib.go.kr';
        if (name.includes('성남')) return 'https://www.snlib.go.kr';
        if (name.includes('고양')) return 'https://www.goyanglib.or.kr';
        if (name.includes('용인')) return 'https://lib.yongin.go.kr';
        if (name.includes('대구')) return 'https://library.daegu.go.kr';
        if (name.includes('부산')) return 'https://home.pen.go.kr/siminlib';

        return `https://search.naver.com/search.naver?query=${encodeURIComponent(name + ' 공식 홈페이지')}`;
    };

    const targetUrl = getTargetUrl();

    const handleGoToHomepageClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        // await 이전에 동기적으로 기본 동작을 막아야 앱에서 이중 이동이 발생하지 않음
        const isNative = Capacitor.isNativePlatform();
        if (isNative) e.preventDefault();

        trackEvent("library_outbound_click", {
            action: "homepage",
            loan_status: isNotHeld ? "not_held" : isLoanable ? "loanable" : "checked_out",
        });

        if (status.callNumber) {
            navigator.clipboard
                ?.writeText(`청구기호: ${status.callNumber}`)
                .then(() => toast.info("청구기호가 복사되었습니다! 도서관 검색창에 활용해보세요.", { duration: 3500 }))
                .catch((err) => console.warn("Clipboard write failed:", err));
        }

        if (isNative) {
            void (async () => {
                await Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
                try {
                    await Browser.open({ url: targetUrl });
                } catch (err) {
                    console.error("Browser.open failed, fallback to window.open", err);
                    window.open(targetUrl, "_blank", "noopener,noreferrer");
                }
            })();
        }
    };
    const displayAddress = status.address || seoulLib?.address;
    const displayTel = status.tel || seoulLib?.tel;
    const displayOperatingTime = status.operatingTime || seoulLib?.opTime;
    const displayClosed = status.closed || seoulLib?.closeDate;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white w-full max-w-lg rounded-[2.5rem] p-6 sm:p-8 shadow-2xl border border-gray-100 relative overflow-hidden flex flex-col max-h-[90vh]">
                
                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-6 right-6 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-all"
                    aria-label="닫기"
                >
                    <X size={20} />
                </button>

                {/* Header Header */}
                <div className="flex items-center gap-3 mb-6 pr-8">
                    <div className="w-12 h-12 rounded-2xl bg-green-50 text-green-600 flex items-center justify-center shrink-0 font-bold">
                        <Building size={24} />
                    </div>
                    <div className="min-w-0">
                        <span className="text-xs font-bold text-green-600 bg-green-50 px-2.5 py-0.5 rounded-full inline-block mb-1">
                            도서관 현장 책 찾기 카드
                        </span>
                        <h2 className="text-lg sm:text-xl font-black text-gray-900 truncate">
                            {status.libName}
                        </h2>
                    </div>
                </div>

                {/* Main Scrollable Content */}
                <div className="overflow-y-auto space-y-5 pr-1 -mr-1">

                    {/* Book Information Header */}
                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                        <p className="text-xs font-bold text-gray-400 mb-1">도서 정보</p>
                        <p className="font-bold text-gray-900 text-sm line-clamp-1">{bookTitle}</p>
                        {bookAuthor && <p className="text-xs text-gray-500 mt-0.5">{bookAuthor}</p>}
                    </div>

                    {/* Status Banner */}
                    <div className="flex items-center justify-between p-4 rounded-2xl border bg-white shadow-sm">
                        <span className="text-xs font-bold text-gray-500">소장 / 대출 상태</span>
                        {isNotHeld && (
                            <span className="px-3 py-1.5 bg-red-50 text-red-600 text-xs font-black rounded-lg border border-red-100">
                                미소장 도서
                            </span>
                        )}
                        {isLoanable && (
                            <span className="px-3 py-1.5 bg-green-500 text-white text-xs font-black rounded-lg shadow-sm shadow-green-100 flex items-center gap-1.5">
                                <Check size={14} /> 대출 가능
                            </span>
                        )}
                        {isCheckedOut && (
                            <span className="px-3 py-1.5 bg-orange-100 text-orange-700 text-xs font-black rounded-lg border border-orange-200">
                                현재 대출 중
                            </span>
                        )}
                    </div>

                    {/* Call Number & Shelf Location Card (Crucial Feature) */}
                    {status.hasBook === 'Y' && (
                        <div className="p-5 bg-emerald-50/70 border border-emerald-200/80 rounded-3xl space-y-4 relative">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <BookOpen size={18} className="text-emerald-700" />
                                    <span className="font-black text-emerald-900 text-sm">청구기호 & 서가 위치</span>
                                </div>
                                {status.callNumber && (
                                    <button
                                        onClick={handleCopyCallNumber}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-emerald-100/60 text-emerald-700 rounded-full border border-emerald-200 text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                                    >
                                        {copied ? <Check size={13} /> : <Copy size={13} />}
                                        {copied ? "복사됨" : "청구기호 복사"}
                                    </button>
                                )}
                            </div>

                            <div className="bg-white p-4 rounded-2xl border border-emerald-100 space-y-2 shadow-sm">
                                <div>
                                    <span className="text-[11px] font-bold text-gray-400 block mb-0.5">청구기호</span>
                                    <p className="text-lg sm:text-xl font-black text-emerald-800 tracking-wide font-mono">
                                        {status.callNumber || "청구기호 정보 없음"}
                                    </p>
                                </div>

                                {(status.shelfLocName || status.separateShelfName) && (
                                    <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
                                        <MapPin size={15} className="text-emerald-600 shrink-0" />
                                        <span className="text-xs font-bold text-gray-700">
                                            {[status.separateShelfName, status.shelfLocName].filter(Boolean).join(" · ")}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Library Metadata Details */}
                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-3 text-xs text-gray-600">
                        {displayAddress && (
                            <div className="flex items-start gap-2.5">
                                <MapPin size={15} className="text-gray-400 shrink-0 mt-0.5" />
                                <span>{displayAddress}</span>
                            </div>
                        )}
                        {displayTel && (
                            <div className="flex items-center gap-2.5">
                                <Phone size={15} className="text-gray-400 shrink-0" />
                                <span>{displayTel}</span>
                            </div>
                        )}
                        {displayOperatingTime && (
                            <div className="flex items-start gap-2.5">
                                <Clock size={15} className="text-gray-400 shrink-0 mt-0.5" />
                                <span>운영시간: {displayOperatingTime}</span>
                            </div>
                        )}
                        {displayClosed && (
                            <div className="flex items-start gap-2.5">
                                <CalendarX size={15} className="text-red-400 shrink-0 mt-0.5" />
                                <span className="text-red-600 font-medium">휴관일: {displayClosed}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer Action Buttons */}
                <div className="mt-6 pt-4 border-t border-gray-100 flex gap-3 shrink-0">
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-sm rounded-2xl transition-all cursor-pointer"
                    >
                        닫기
                    </button>
                    <a
                        href={targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleGoToHomepageClick}
                        className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white font-bold text-sm rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-green-200 active:scale-95 cursor-pointer no-underline"
                    >
                        <span>도서관 홈페이지 이동</span>
                        <ExternalLink size={16} />
                    </a>
                </div>
            </div>
        </div>
    );
}
