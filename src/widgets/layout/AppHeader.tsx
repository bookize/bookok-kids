import { useState } from "react";
import { Image, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ChevronLeft, Search, X } from "lucide-react-native";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import { COLORS } from "@shared/lib/site";

export interface AppHeaderProps {
  /** 검색 화면에서 검색어를 입력창에 미리 채울 때 */
  defaultQuery?: string;
  /** true 면 로고 대신 뒤로가기(+title). 상세·보조 화면용 */
  back?: boolean;
  /** back 모드에서 가운데 제목 */
  title?: string;
  /** 검색 아이콘/입력창 숨김 */
  hideSearch?: boolean;
  /** 로고 옆 글자(기본 "Book,ok Kids"). 독서 분석 화면은 기존처럼 "Book,ok" */
  brand?: string;
}

/** 웹 Header 이식: 로고+워드마크, 검색 토글, 로그인/프로필 */
export default function AppHeader({ defaultQuery = "", back = false, title, hideSearch = false, brand = "Book,ok Kids" }: AppHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { openLoginModal } = useLoginModal();
  const [query, setQuery] = useState(defaultQuery);
  const [open, setOpen] = useState(false);

  const submit = () => {
    const q = query.trim();
    if (!q) return;
    setOpen(false);
    router.push({ pathname: "/search", params: { q } });
  };

  return (
    <View className="bg-white" style={{ paddingTop: insets.top, borderBottomWidth: 1, borderBottomColor: "rgba(0,0,0,0.06)" }}>
      <View className="w-full max-w-[640px] self-center h-16 px-4 flex-row items-center justify-between gap-4">
        {back ? (
          <View className="flex-row items-center gap-1 flex-1">
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
              accessibilityRole="button"
              accessibilityLabel="뒤로 가기"
              className="h-11 w-11 -ml-2 items-center justify-center"
            >
              <ChevronLeft size={26} color="#1F2937" />
            </Pressable>
            {title ? (
              <Text numberOfLines={1} className="flex-1 text-[17px] font-extrabold text-[#101828]">
                {title}
              </Text>
            ) : null}
          </View>
        ) : (
          <Pressable onPress={() => router.replace("/")} accessibilityRole="button" accessibilityLabel="홈으로" className="flex-row items-center gap-2 min-h-11">
            <View className="w-8 h-8 bg-white border border-gray-100 rounded-xl p-1.5 items-center justify-center shadow-sm">
              <Image source={require("../../../assets/images/logo_transparent_v2.png")} style={{ width: 20, height: 20 }} resizeMode="contain" accessibilityLabel="Book,ok Logo" />
            </View>
            <Text className={`${brand === "Book,ok" ? "text-[17px]" : "text-[19px]"} font-extrabold tracking-tight text-[#101828]`}>{brand}</Text>
          </Pressable>
        )}

        <View className="flex-row items-center gap-2">
          {hideSearch ? null : (
            <Pressable
              onPress={() => setOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={open ? "검색 닫기" : "검색 열기"}
              className="h-11 w-11 items-center justify-center"
            >
              {open ? <X size={24} color="#1F2937" /> : <Search size={24} color="#1F2937" />}
            </Pressable>
          )}
          {user ? (
            <Pressable
              onPress={() => router.push("/mypage")}
              accessibilityRole="button"
              accessibilityLabel="프로필"
              hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
              className="rounded-full px-3 py-1"
              style={{ backgroundColor: "rgba(22,163,74,0.1)", borderWidth: 1, borderColor: "rgba(22,163,74,0.2)" }}
            >
              <Text className="text-[11px] font-black tracking-tight text-cta">프로필</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={openLoginModal}
              accessibilityRole="button"
              accessibilityLabel="로그인"
              hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
              className="bg-black rounded-full px-3 py-1"
            >
              <Text className="text-[11px] font-black tracking-tight text-white">로그인</Text>
            </Pressable>
          )}
        </View>
      </View>

      {open && !hideSearch ? (
        <View className="border-t border-gray-100 bg-white">
          <View className="w-full max-w-[640px] self-center p-4">
            <View className="justify-center">
              <View className="absolute left-4 z-10">
                <Search size={20} color={COLORS.gray400} />
              </View>
              <TextInput
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={submit}
                returnKeyType="search"
                placeholder="읽은 책을 검색해보세요"
                placeholderTextColor={COLORS.gray400}
                accessibilityLabel="도서 검색"
                autoFocus
                className="w-full bg-gray-50 rounded-xl py-3 pl-12 pr-4 text-base font-medium text-ink"
              />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}
