import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { BookX } from "lucide-react-native";
import type { Book } from "@shared/types";
import { RECOMMENDATION_TABS, type RecommendationTab } from "@shared/lib/constants";
import EmptyState from "@shared/ui/EmptyState";
import SkeletonLoader from "@shared/ui/SkeletonLoader";
import BookGrid from "./BookGrid";
import { fetchTabBooks } from "./bookSources";
import Yes24Attribution from "./Yes24Attribution";

interface RecommendationSectionProps {
  title: string;
  subtitle?: string;
  /** '전체' 탭(또는 탭이 없을 때)의 키즈 도서 검색어 */
  query?: string;
  /** '전체' 탭 대신 쓸 연령별 베스트셀러·신간 */
  rankingAge?: RecommendationTab["rankingAge"];
  backgroundColor?: string;
  limit?: number;
}

/** 추천 도서 전체 목록(홈 '더보기' 화면): 하위 탭, 최신/인기 정렬, 12권씩 더보기 */
export default function RecommendationSection({ title, subtitle, query, rankingAge, backgroundColor = "bg-white", limit }: RecommendationSectionProps) {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const router = useRouter();
  const pathname = usePathname();

  // 제목이 RECOMMENDATION_TABS 의 키와 같으면 하위 탭을 쓴다
  const tabs = RECOMMENDATION_TABS[title] || [];
  const [activeTab, setActiveTab] = useState(tabs.length > 0 ? tabs[0].label : "전체");
  const [sortBy, setSortBy] = useState("SalesPoint"); // 결과가 잘 나오도록 기본은 판매량순

  // 실제 요청에 쓸 조건: '전체' 탭은 화면이 준 검색어·연령을 우선한다
  const activeTabConfig = tabs.find((t) => t.label === activeTab);
  const isDefaultAllTab = activeTab === "전체" || activeTab === "전체 (맞춤)";
  const currentSource: RecommendationTab =
    isDefaultAllTab && (query || rankingAge) ? { label: activeTab, query, rankingAge } : activeTabConfig || { label: activeTab, query, rankingAge };
  const currentKey = `${currentSource.query ?? ""}|${currentSource.rankingAge ?? ""}`;

  const [displayCount, setDisplayCount] = useState(12);

  // 탭·정렬이 바뀌면 표시 개수 초기화
  useEffect(() => {
    setDisplayCount(12);
  }, [currentKey, sortBy]);

  const handleShowMore = () => setDisplayCount((prev) => prev + 12);

  useEffect(() => {
    let cancelled = false;
    const fetchBooks = async () => {
      setLoading(true);
      setFailed(false);
      try {
        const list = await fetchTabBooks(currentSource, sortBy === "PublishTime" ? "latest" : "popular");
        if (!cancelled) setBooks(limit ? list.slice(0, limit) : list);
      } catch (err) {
        if (cancelled) return;
        console.warn("Recommendation books error:", err);
        setFailed(true);
        setBooks([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchBooks();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey, sortBy, limit, title, activeTab, attempt]);

  const goHome = () => {
    // 홈의 ?section= 상세 화면이면 파라미터만 지워 홈 목록으로
    if (pathname === "/") router.setParams({ section: undefined });
    else router.navigate("/");
  };

  return (
    <View className="py-8">
      <View className="mb-8 gap-4">
        <View>
          <Text className="text-3xl font-black text-gray-900 mb-2">{title}</Text>
          {subtitle ? <Text className="text-gray-500">{subtitle}</Text> : null}
        </View>
      </View>

      {/* 하위 탭 & 정렬 */}
      <View className="gap-4 mb-8">
        {tabs.length > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {tabs.map((tab) => {
              const active = activeTab === tab.label;
              return (
                <Pressable
                  key={tab.label}
                  onPress={() => setActiveTab(tab.label)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  className={`px-4 py-2 rounded-full ${active ? "bg-gray-900" : "bg-white border border-gray-100"}`}
                >
                  <Text className={`text-sm font-bold ${active ? "text-white" : "text-gray-500"}`}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View className="self-end flex-row items-center gap-2 bg-white rounded-xl p-1 border border-gray-100" style={{ shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 }}>
          <Pressable
            onPress={() => setSortBy("PublishTime")}
            accessibilityRole="button"
            accessibilityState={{ selected: sortBy === "PublishTime" }}
            className={`px-3 py-1.5 rounded-lg ${sortBy === "PublishTime" ? "bg-green-100" : ""}`}
          >
            <Text className={`text-xs font-bold ${sortBy === "PublishTime" ? "text-green-700" : "text-gray-400"}`}>최신순</Text>
          </Pressable>
          <View className="w-px h-3 bg-gray-200" />
          <Pressable
            onPress={() => setSortBy("SalesPoint")}
            accessibilityRole="button"
            accessibilityState={{ selected: sortBy === "SalesPoint" }}
            className={`px-3 py-1.5 rounded-lg ${sortBy === "SalesPoint" ? "bg-green-100" : ""}`}
          >
            <Text className={`text-xs font-bold ${sortBy === "SalesPoint" ? "text-green-700" : "text-gray-400"}`}>인기순</Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <SkeletonLoader count={4} type="card" />
      ) : books.length === 0 ? (
        <View className={backgroundColor}>
          <EmptyState
            icon={BookX}
            title={failed ? "추천 도서를 불러오지 못했어요" : "조건에 맞는 책이 없어요"}
            description={failed ? "잠시 후 다시 시도해 주세요." : tabs.length > 0 ? "다른 분류를 선택해 보세요." : "다른 추천 도서를 둘러보세요."}
            actionLabel={failed ? "다시 시도" : "홈으로 돌아가기"}
            onAction={failed ? () => setAttempt((n) => n + 1) : goHome}
          />
        </View>
      ) : (
        <>
          <BookGrid books={books.slice(0, limit || displayCount)} onSelectBook={(book) => router.push({ pathname: "/book", params: { id: String(book.id) } })} size="small" />

          {/* 더보기 */}
          {!limit && books.length > displayCount ? (
            <View className="mt-10 items-center">
              <Pressable onPress={handleShowMore} accessibilityRole="button" className="px-8 py-3 bg-white border border-gray-200 rounded-full active:bg-gray-50">
                <Text className="text-gray-600 font-bold">
                  더보기 ({Math.min(displayCount, books.length)} / {books.length})
                </Text>
              </Pressable>
            </View>
          ) : null}
        </>
      )}
      <Yes24Attribution className="mt-6" />
    </View>
  );
}
