import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { BookX } from "lucide-react-native";
import type { Book } from "@shared/types";
import { toBook, type BookApiItem } from "@shared/lib/book-mapper";
import { RECOMMENDATION_TABS } from "@shared/lib/constants";
import { safeFetch } from "@shared/lib/api";
import { supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import EmptyState from "@shared/ui/EmptyState";
import SkeletonLoader from "@shared/ui/SkeletonLoader";
import BookGrid from "./BookGrid";
import Yes24Attribution from "./Yes24Attribution";

interface RecommendationSectionProps {
  title: string;
  subtitle?: string;
  query: string;
  categoryId?: string;
  backgroundColor?: string;
  limit?: number;
  apiType?: string;
  queryType?: string;
}

/** 추천 도서 전체 목록(홈 '더보기' 화면): 하위 탭, 최신/인기 정렬, 12권씩 더보기 */
export default function RecommendationSection({ title, subtitle, query, categoryId = "1108", backgroundColor = "bg-white", limit, apiType, queryType }: RecommendationSectionProps) {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // 제목이 RECOMMENDATION_TABS 의 키와 같으면 하위 탭을 쓴다
  const tabs = RECOMMENDATION_TABS[title] || [];
  const [activeTab, setActiveTab] = useState(tabs.length > 0 ? tabs[0].label : "전체");
  const [sortBy, setSortBy] = useState("SalesPoint"); // 결과가 잘 나오도록 기본은 판매량순

  // 실제 요청에 쓸 검색 조건
  const activeTabConfig = tabs.find((t) => t.label === activeTab);
  const isDefaultAllTab = activeTab === "전체" || activeTab === "전체 (맞춤)";
  const currentQuery = isDefaultAllTab && query ? query : activeTabConfig?.query || query;
  const currentCategoryId = isDefaultAllTab && categoryId ? categoryId : activeTabConfig?.categoryId || categoryId;
  const currentApiType = isDefaultAllTab && apiType ? apiType : activeTabConfig?.apiType || "ItemSearch";
  const currentQueryType = currentApiType === "ItemList" ? (sortBy === "PublishTime" ? "ItemNewAll" : "Bestseller") : activeTabConfig?.queryType || queryType || "Bestseller";

  const [displayCount, setDisplayCount] = useState(12);

  // 탭·정렬이 바뀌면 표시 개수 초기화
  useEffect(() => {
    setDisplayCount(12);
  }, [currentQuery, sortBy, currentCategoryId]);

  const handleShowMore = () => setDisplayCount((prev) => prev + 12);

  useEffect(() => {
    const fetchBooks = async () => {
      setLoading(true);
      try {
        const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: supabaseAnonKey,
          },
          body: JSON.stringify({
            query: currentQuery,
            categoryId: currentCategoryId,
            sort: sortBy,
            apiType: currentApiType,
            queryType: currentQueryType,
          }),
        });
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        if (data.item) {
          const items: BookApiItem[] = limit ? data.item.slice(0, limit) : data.item;
          setBooks(items.map(toBook));
        } else {
          setBooks([]);
        }
      } catch (err) {
        console.error(err);
        setBooks([]);
      } finally {
        setLoading(false);
      }
    };
    fetchBooks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuery, currentCategoryId, sortBy, limit, title, activeTab]);

  const goHome = () => {
    // 홈의 ?section= 상세 화면이면 파라미터만 지워 홈 목록으로
    if (pathname === "/") router.setParams({ section: undefined });
    else router.navigate("/");
  };

  if (!loading && books.length === 0) {
    return (
      <View className={`py-16 px-6 ${backgroundColor}`}>
        <EmptyState icon={BookX} title={title} description="추천 도서를 불러올 수 없거나, 조건에 맞는 책이 없습니다." actionLabel="홈으로 돌아가기" onAction={goHome} />
      </View>
    );
  }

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
