import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { BookOpen, Building, CalendarX, Check, Clock, Copy, ExternalLink, MapPin, Phone, X } from "lucide-react-native";
import { useToast } from "@shared/ui/Toast";
import { haptic, openExternal } from "@shared/lib/native";
import { findSeoulLibrary, toSafeHttpUrl } from "@shared/lib/seoulLibraries";
import { trackEvent } from "@shared/lib/analytics";
import type { LibraryStatusDetail } from "./libraryStatus";

export type { LibraryStatusDetail } from "./libraryStatus";

interface LibraryDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookTitle: string;
  bookAuthor?: string;
  bookIsbn?: string;
  status: LibraryStatusDetail | null;
}

/** 도서관 이름으로 공식 홈페이지 주소를 찾는다(서울 공식 데이터 → API 값 → 지자체 매핑 → 네이버 검색) */
function getTargetUrl(status: LibraryStatusDetail, seoulHomepage?: string | null): string {
  // 1. 서울 열린데이터 광장 공식 홈페이지 데이터 최우선 매칭
  const seoulUrl = toSafeHttpUrl(seoulHomepage);
  if (seoulUrl) return seoulUrl;

  const rawHomepage = status.homepage?.trim() || "";
  const name = status.libName || "";

  const apiUrl = toSafeHttpUrl(rawHomepage);
  if (apiUrl) return apiUrl;

  // 2. 주요 지자체 및 도서관 매퍼 Fallback
  if (name.includes("휘경") || name.includes("동대문") || name.includes("이문") || name.includes("답십리") || name.includes("장안") || name.includes("용두") || name.includes("청량리")) {
    return "https://www.l4d.or.kr";
  }
  if (name.includes("강남")) return "https://library.gangnam.go.kr";
  if (name.includes("서초")) return "https://seocholib.or.kr";
  if (name.includes("송파")) return "https://www.splib.or.kr";
  if (name.includes("마포")) return "https://mplib.mapo.go.kr";
  if (name.includes("은평")) return "https://www.eplib.or.kr";
  if (name.includes("노원")) return "https://www.nowonlib.kr";
  if (name.includes("성북")) return "https://www.sblib.seoul.kr";
  if (name.includes("중구")) return "https://www.e-junggu.or.kr";
  if (name.includes("부천") || name.includes("상동")) return "https://www.bcl.go.kr";
  if (name.includes("수원")) return "https://www.suwonlib.go.kr";
  if (name.includes("성남")) return "https://www.snlib.go.kr";
  if (name.includes("고양")) return "https://www.goyanglib.or.kr";
  if (name.includes("용인")) return "https://lib.yongin.go.kr";
  if (name.includes("대구")) return "https://library.daegu.go.kr";
  if (name.includes("부산")) return "https://home.pen.go.kr/siminlib";

  return `https://search.naver.com/search.naver?query=${encodeURIComponent(name + " 공식 홈페이지")}`;
}

/** 도서관 현장 책 찾기 카드: 소장/대출 상태, 청구기호·서가, 도서관 정보, 홈페이지 이동 */
export default function LibraryDetailModal({ isOpen, onClose, bookTitle, bookAuthor, status }: LibraryDetailModalProps) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  if (!isOpen || !status) return null;

  const isNotHeld = status.hasBook === "N";
  const isLoanable = status.hasBook === "Y" && status.loanAvailable === "Y";
  const isCheckedOut = status.hasBook === "Y" && status.loanAvailable === "N";
  const loanStatus = isNotHeld ? "not_held" : isLoanable ? "loanable" : "checked_out";

  const handleCopyCallNumber = async () => {
    if (!status.callNumber) {
      toast.error("복사할 청구기호 정보가 없습니다.");
      return;
    }
    const textToCopy = `[${status.libName}] 청구기호: ${status.callNumber} (${bookTitle})`;
    try {
      await Clipboard.setStringAsync(textToCopy);
      trackEvent("library_outbound_click", { action: "copy_call_number", loan_status: loanStatus });
      haptic("light");
      setCopied(true);
      toast.success("청구기호가 클립보드에 복사되었습니다!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("클립보드 복사에 실패했습니다.");
    }
  };

  const seoulLib = findSeoulLibrary(status.libName || "");
  const targetUrl = getTargetUrl(status, seoulLib?.homepage);

  const handleGoToHomepage = () => {
    trackEvent("library_outbound_click", { action: "homepage", loan_status: loanStatus });
    if (status.callNumber) {
      Clipboard.setStringAsync(`청구기호: ${status.callNumber}`)
        .then(() => toast.info("청구기호가 복사되었습니다! 도서관 검색창에 활용해보세요."))
        .catch((err) => console.warn("Clipboard write failed:", err));
    }
    haptic("medium");
    openExternal(targetUrl);
  };

  const displayAddress = status.address || seoulLib?.address;
  const displayTel = status.tel || seoulLib?.tel;
  const displayOperatingTime = status.operatingTime || seoulLib?.opTime;
  const displayClosed = status.closed || seoulLib?.closeDate;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 items-center justify-center p-4">
        <Pressable className="absolute inset-0 bg-black/60" onPress={onClose} accessibilityLabel="닫기" accessibilityRole="button" />
        <View
          accessibilityViewIsModal
          className="bg-white w-full max-w-lg rounded-[40px] p-6 border border-gray-100 overflow-hidden"
          style={{ maxHeight: "90%", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 24, elevation: 12 }}
        >
          {/* 닫기 */}
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" className="absolute top-4 right-4 h-11 w-11 items-center justify-center rounded-full z-10">
            <X size={20} color="#9CA3AF" />
          </Pressable>

          {/* 헤더 */}
          <View className="flex-row items-center gap-3 mb-6 pr-8">
            <View className="w-12 h-12 rounded-2xl bg-green-50 items-center justify-center">
              <Building size={24} color="#16A34A" />
            </View>
            <View className="min-w-0 flex-1 items-start">
              <View className="bg-green-50 px-2.5 py-0.5 rounded-full mb-1">
                <Text className="text-xs font-bold text-green-600">도서관 현장 책 찾기 카드</Text>
              </View>
              <Text numberOfLines={1} className="text-lg font-black text-gray-900">
                {status.libName}
              </Text>
            </View>
          </View>

          {/* 본문 */}
          <ScrollView className="shrink" contentContainerClassName="gap-5" showsVerticalScrollIndicator={false}>
            {/* 도서 정보 */}
            <View className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
              <Text className="text-xs font-bold text-gray-400 mb-1">도서 정보</Text>
              <Text numberOfLines={1} className="font-bold text-gray-900 text-sm">
                {bookTitle}
              </Text>
              {bookAuthor ? <Text className="text-xs text-gray-500 mt-0.5">{bookAuthor}</Text> : null}
            </View>

            {/* 상태 배너 */}
            <View className="flex-row items-center justify-between p-4 rounded-2xl border border-gray-200 bg-white">
              <Text className="text-xs font-bold text-gray-500">소장 / 대출 상태</Text>
              {isNotHeld ? (
                <View className="px-3 py-1.5 bg-red-50 rounded-lg border border-red-100">
                  <Text className="text-red-600 text-xs font-black">미소장 도서</Text>
                </View>
              ) : null}
              {isLoanable ? (
                <View className="px-3 py-1.5 bg-green-500 rounded-lg flex-row items-center gap-1.5">
                  <Check size={14} color="#FFFFFF" />
                  <Text className="text-white text-xs font-black">대출 가능</Text>
                </View>
              ) : null}
              {isCheckedOut ? (
                <View className="px-3 py-1.5 bg-orange-100 rounded-lg border border-orange-200">
                  <Text className="text-orange-700 text-xs font-black">현재 대출 중</Text>
                </View>
              ) : null}
            </View>

            {/* 청구기호 & 서가 위치 */}
            {status.hasBook === "Y" ? (
              <View className="p-5 bg-emerald-50/70 border border-emerald-200/80 rounded-3xl gap-4">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <BookOpen size={18} color="#047857" />
                    <Text className="font-black text-emerald-900 text-sm">청구기호 & 서가 위치</Text>
                  </View>
                  {status.callNumber ? (
                    <Pressable
                      onPress={handleCopyCallNumber}
                      accessibilityRole="button"
                      hitSlop={8}
                      className="flex-row items-center gap-1.5 px-3 py-1.5 bg-white rounded-full border border-emerald-200 active:scale-95"
                    >
                      {copied ? <Check size={13} color="#047857" /> : <Copy size={13} color="#047857" />}
                      <Text className="text-emerald-700 text-xs font-bold">{copied ? "복사됨" : "청구기호 복사"}</Text>
                    </Pressable>
                  ) : null}
                </View>

                <View className="bg-white p-4 rounded-2xl border border-emerald-100 gap-2">
                  <View>
                    <Text className="text-[11px] font-bold text-gray-400 mb-0.5">청구기호</Text>
                    <Text className="text-lg font-black text-emerald-800 tracking-wide" style={{ fontFamily: "monospace" }}>
                      {status.callNumber || "청구기호 정보 없음"}
                    </Text>
                  </View>
                  {status.shelfLocName || status.separateShelfName ? (
                    <View className="pt-2 border-t border-gray-100 flex-row items-center gap-2">
                      <MapPin size={15} color="#059669" />
                      <Text className="text-xs font-bold text-gray-700">{[status.separateShelfName, status.shelfLocName].filter(Boolean).join(" · ")}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}

            {/* 도서관 정보 */}
            <View className="p-4 bg-gray-50 rounded-2xl border border-gray-100 gap-3">
              {displayAddress ? (
                <View className="flex-row items-start gap-2.5">
                  <View className="mt-0.5">
                    <MapPin size={15} color="#9CA3AF" />
                  </View>
                  <Text className="flex-1 text-xs text-gray-600">{displayAddress}</Text>
                </View>
              ) : null}
              {displayTel ? (
                <View className="flex-row items-center gap-2.5">
                  <Phone size={15} color="#9CA3AF" />
                  <Text className="flex-1 text-xs text-gray-600">{displayTel}</Text>
                </View>
              ) : null}
              {displayOperatingTime ? (
                <View className="flex-row items-start gap-2.5">
                  <View className="mt-0.5">
                    <Clock size={15} color="#9CA3AF" />
                  </View>
                  <Text className="flex-1 text-xs text-gray-600">운영시간: {displayOperatingTime}</Text>
                </View>
              ) : null}
              {displayClosed ? (
                <View className="flex-row items-start gap-2.5">
                  <View className="mt-0.5">
                    <CalendarX size={15} color="#F87171" />
                  </View>
                  <Text className="flex-1 text-xs text-red-600 font-medium">휴관일: {displayClosed}</Text>
                </View>
              ) : null}
            </View>
          </ScrollView>

          {/* 하단 버튼 */}
          <View className="mt-6 pt-4 border-t border-gray-100 flex-row gap-3">
            <Pressable onPress={onClose} accessibilityRole="button" className="flex-1 py-3 min-h-11 bg-gray-100 rounded-2xl items-center justify-center active:bg-gray-200">
              <Text className="text-gray-700 font-bold text-sm">닫기</Text>
            </Pressable>
            <Pressable
              onPress={handleGoToHomepage}
              accessibilityRole="link"
              className="flex-1 py-3 min-h-11 bg-green-600 rounded-2xl flex-row items-center justify-center gap-2 active:scale-95"
              style={{ shadowColor: "#BBF7D0", shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }}
            >
              <Text className="text-white font-bold text-sm">도서관 홈페이지 이동</Text>
              <ExternalLink size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
