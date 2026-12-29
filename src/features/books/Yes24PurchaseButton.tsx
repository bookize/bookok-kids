import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ExternalLink } from "lucide-react-native";
import ParentalGateModal from "@shared/ui/ParentalGateModal";
import { openExternal } from "@shared/lib/native";
import { trackEvent } from "@shared/lib/analytics";

interface Yes24PurchaseButtonProps {
  /** 예스24 애드온 링크(`addOnLink`, 미신청 시 일반 상품 링크). 그대로 사용하며 가공하지 않습니다. */
  url?: string;
  className?: string;
  variant?: "compact" | "full";
  bookId?: string;
}

// 웹 sessionStorage 대체: 앱 실행 동안 한 번 통과하면 다시 묻지 않는다
let gatePassedThisSession = false;

/**
 * 예스24 상품 상세페이지로 이동하는 구매 버튼.
 * 앱(어린이 대상 스토어 정책)에서는 외부 쇼핑몰로 나가기 전에 보호자 확인을 한 번 거칩니다.
 */
export default function Yes24PurchaseButton({ url, className = "", variant = "compact", bookId }: Yes24PurchaseButtonProps) {
  const [gateOpen, setGateOpen] = useState(false);

  if (!url) return null;

  const openStore = () => {
    trackEvent("affiliate_purchase_click", {
      partner: "yes24",
      variant,
      ...(bookId ? { book_id: bookId } : {}),
    });
    openExternal(url);
  };

  const handleClick = () => {
    if (!gatePassedThisSession) {
      setGateOpen(true);
      return;
    }
    openStore();
  };

  const handleGateSuccess = () => {
    gatePassedThisSession = true;
    setGateOpen(false);
    openStore();
  };

  const gate = (
    <ParentalGateModal
      isOpen={gateOpen}
      onClose={() => setGateOpen(false)}
      onSuccess={handleGateSuccess}
      title="보호자(성인) 확인"
      description="외부 쇼핑몰(예스24)로 이동하기 위해 보호자(성인) 확인이 필요합니다."
    />
  );

  if (variant === "compact") {
    return (
      <View className={`shrink-0 ${className}`}>
        <Pressable
          onPress={handleClick}
          accessibilityRole="link"
          accessibilityLabel="예스24에서 구매하기"
          hitSlop={{ top: 9, bottom: 9, left: 4, right: 4 }}
          className="flex-row h-[27px] items-center gap-1 rounded-full border border-gray-200 bg-white/95 px-2.5 active:scale-95 active:border-cta"
        >
          <Text className="text-[11px] font-semibold text-[#454545]">구매하기</Text>
          <ExternalLink size={11} color="#9CA3AF" />
        </Pressable>
        {gate}
      </View>
    );
  }

  return (
    <View className={className}>
      <Pressable
        onPress={handleClick}
        accessibilityRole="link"
        accessibilityLabel="예스24에서 구매하기"
        className="flex-row h-12 w-full items-center justify-center gap-1.5 rounded-[8px] border border-[#00AD31] bg-white active:opacity-80"
      >
        <Text className="text-[14px] font-bold text-[#00AD31]">구매하기</Text>
        <ExternalLink size={14} color="#00AD31" />
      </Pressable>
      <Text className="mt-2 text-center text-[11px] leading-relaxed text-gray-400">
        예스24 제휴(애드온) 링크예요. 이 링크로 구매하시면 북콕이 소정의 수수료를 받을 수 있어요.
      </Text>
      {gate}
    </View>
  );
}
