import { Pressable, Text, View } from "react-native";
import { Building2, ExternalLink, MapPin } from "lucide-react-native";
import Skeleton from "@shared/ui/Skeleton";
import { getLoanState, LOAN_STATE_META, type LibraryStatusDetail } from "./libraryStatus";

interface LibraryHoldingsSectionProps {
  /** 설정한 동네("서울특별시 종로구"). 없으면 null */
  regionLabel: string | null;
  loading: boolean;
  /** 서버 결과: ok 소장 도서관 있음, none 이 동네에 없음, unavailable 정보나루 장애 */
  resultStatus: "ok" | "none" | "unavailable" | null;
  /** 대출 가능 여부 기준일(YYYY-MM-DD, 전날) */
  baseDate?: string | null;
  statuses: LibraryStatusDetail[];
  onRegisterRegion: () => void;
  onSelect: (status: LibraryStatusDetail) => void;
}

function EmptyNotice({ title, description, action, onAction }: { title: string; description: string; action: string; onAction: () => void }) {
  return (
    <View className="flex-row items-center justify-between gap-3 rounded-[8px] bg-[#F8FAFC] p-4">
      <View className="min-w-0 flex-1">
        <Text className="text-[14px] font-semibold text-[#1B1B1B]">{title}</Text>
        <Text className="mt-1 text-[12px] leading-relaxed text-gray-500">{description}</Text>
      </View>
      <Pressable onPress={onAction} accessibilityRole="button" hitSlop={6} className="rounded-full bg-[#00AD31] px-3.5 py-2 active:scale-95">
        <Text className="text-[12px] font-bold text-white">{action}</Text>
      </Pressable>
    </View>
  );
}

/** 우리동네 도서관 소장 현황(동네의 소장 도서관 최대 5곳). 카드를 누르면 도서관 상세(외부 홈페이지 포함)를 엽니다. */
export default function LibraryHoldingsSection({ regionLabel, loading, resultStatus, baseDate, statuses, onRegisterRegion, onSelect }: LibraryHoldingsSectionProps) {
  return (
    <View className="px-5 pt-6">
      <View className="mb-3.5 flex-row items-center gap-1.5">
        <View className="h-[30px] w-[30px] items-center justify-center rounded-full bg-green-50">
          <MapPin size={17} color="#00AD31" />
        </View>
        <Text className="text-[17px] font-semibold text-black">우리동네 도서관 소장 현황</Text>
      </View>
      {regionLabel ? (
        <Text className="-mt-2 mb-3 text-[12px] text-gray-500">
          {regionLabel}
          {baseDate ? ` · ${baseDate} 기준` : ""}
        </Text>
      ) : null}

      {!regionLabel ? (
        <EmptyNotice title="우리 동네를 설정해 주세요" description="마이페이지에서 동네를 설정하면 이 책을 가진 도서관과 대출 가능 여부를 알려 드려요." action="설정하기" onAction={onRegisterRegion} />
      ) : loading ? (
        <View className="gap-1.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[60px] rounded-[8px] bg-[#F8FAFC]" />
          ))}
        </View>
      ) : statuses.length > 0 ? (
        <View className="gap-1.5">
          {statuses.map((status) => {
            const meta = LOAN_STATE_META[getLoanState(status)];
            return (
              <Pressable
                key={status.libCode}
                onPress={() => onSelect(status)}
                accessibilityRole="button"
                accessibilityLabel={`${status.libName} ${meta.label}`}
                className="flex-row h-[60px] w-full items-center gap-3 rounded-[8px] bg-[#F8FAFC] px-3 active:scale-[0.99]"
              >
                <View className="h-8 w-8 items-center justify-center rounded-full bg-white border border-[#EEF0F2]">
                  <Building2 size={17} color="#868786" />
                </View>
                <Text numberOfLines={1} className="min-w-0 flex-1 text-[14px] font-semibold text-[#1B1B1B]">
                  {status.libName}
                </Text>
                <View className="flex-row items-center gap-1">
                  <View className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                  <Text className={`text-[12px] font-extrabold ${meta.text}`}>{meta.label}</Text>
                  <ExternalLink size={11} color="#868786" />
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : resultStatus === "none" ? (
        <Text className="py-4 text-center text-[13px] text-gray-400">이 동네 도서관에는 이 책이 없어요.</Text>
      ) : (
        <Text className="py-4 text-center text-[13px] text-gray-400">소장 정보를 불러오지 못했어요.</Text>
      )}
    </View>
  );
}
