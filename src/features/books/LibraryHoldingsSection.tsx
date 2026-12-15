import { Pressable, Text, View } from "react-native";
import { Building2, ExternalLink, MapPin } from "lucide-react-native";
import Skeleton from "@shared/ui/Skeleton";
import { getLoanState, LOAN_STATE_META, type LibraryStatusDetail } from "./libraryStatus";

interface LibraryHoldingsSectionProps {
  isLoggedIn: boolean;
  favoriteLibraryCount: number;
  loading: boolean;
  statuses: LibraryStatusDetail[];
  onLogin: () => void;
  onRegisterLibrary: () => void;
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

/** 우리동네 도서관 소장 현황. 카드를 누르면 도서관 상세(외부 홈페이지 포함)를 엽니다. */
export default function LibraryHoldingsSection({ isLoggedIn, favoriteLibraryCount, loading, statuses, onLogin, onRegisterLibrary, onSelect }: LibraryHoldingsSectionProps) {
  return (
    <View className="px-5 pt-6">
      <View className="mb-3.5 flex-row items-center gap-1.5">
        <View className="h-[30px] w-[30px] items-center justify-center rounded-full bg-green-50">
          <MapPin size={17} color="#00AD31" />
        </View>
        <Text className="text-[17px] font-semibold text-black">우리동네 도서관 소장 현황</Text>
      </View>

      {!isLoggedIn ? (
        <EmptyNotice title="로그인하고 소장 정보를 확인해 보세요" description="자주 가는 도서관을 등록하면 대출 가능 여부를 바로 알 수 있어요." action="로그인" onAction={onLogin} />
      ) : favoriteLibraryCount === 0 ? (
        <EmptyNotice title="등록된 도서관이 없어요" description="마이페이지에서 자주 가는 도서관을 등록해 주세요." action="등록하기" onAction={onRegisterLibrary} />
      ) : loading ? (
        <View className="gap-1.5">
          {Array.from({ length: Math.min(favoriteLibraryCount, 3) }).map((_, i) => (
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
      ) : (
        <Text className="py-4 text-center text-[13px] text-gray-400">소장 정보를 불러오지 못했어요.</Text>
      )}
    </View>
  );
}
