import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import type { Book } from "@shared/types";
import { toBook } from "@shared/lib/book-mapper";
import { safeFetch } from "@shared/lib/api";
import { supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import { trackEvent } from "@shared/lib/analytics";
import BookList from "@features/books/BookList";
import Yes24Attribution from "@features/books/Yes24Attribution";
import AppHeader from "@widgets/layout/AppHeader";

/** 통합 도서 검색 결과(`/search?q=`), 10권씩 페이지 이동 */
export default function SearchContent() {
  const params = useLocalSearchParams<{ q?: string | string[] }>();
  const initialQuery = (Array.isArray(params.q) ? params.q[0] : params.q) || "";
  const router = useRouter();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const insets = useSafeAreaInsets();

  const [searchResults, setSearchResults] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  const handleSearch = async (page: number, query: string = initialQuery) => {
    if (!query.trim()) return;
    setLoading(true);
    setCurrentPage(page);
    try {
      const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseAnonKey,
        },
        body: JSON.stringify({ query: query, page: page, apiType: "Search" }),
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      trackEvent("book_search", {
        search_term: query.trim().slice(0, 60),
        result_count: data.totalResults || 0,
        page_num: page,
      });
      if (data.item) {
        setTotalResults(data.totalResults || 0);
        setSearchResults(data.item.map(toBook));
        // 맨 위로
        scrollRef.current?.scrollTo({ y: 0, animated: true });
      } else {
        setSearchResults([]);
        setTotalResults(0);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) handleSearch(1, initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const totalPages = Math.ceil(totalResults / 10);

  return (
    <View className="flex-1 bg-surface">
      <AppHeader key={initialQuery} defaultQuery={initialQuery} />
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="w-full max-w-[640px] self-center px-6 py-12"
        contentContainerStyle={{ paddingBottom: 48 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mb-8">
          <Text className="text-2xl font-black text-gray-900 mb-2">&apos;{initialQuery}&apos; 검색 결과</Text>
          <Text className="text-gray-500 text-sm">
            전체 {totalResults}권 중 {(currentPage - 1) * 10 + 1}-{Math.min(currentPage * 10, totalResults)}권 표시
          </Text>
        </View>

        {loading ? (
          <View className="items-center py-20">
            <ActivityIndicator size="large" color="#16A34A" />
          </View>
        ) : (
          <>
            <BookList books={searchResults} onSelectBook={(book) => router.push({ pathname: "/book", params: { id: String(book.id) } })} />

            {totalResults > 10 ? (
              <View className="mt-12 flex-row items-center justify-center gap-4">
                <Pressable
                  onPress={() => handleSearch(currentPage - 1)}
                  disabled={currentPage === 1}
                  accessibilityRole="button"
                  accessibilityLabel="이전 페이지"
                  accessibilityState={{ disabled: currentPage === 1 }}
                  className={`p-3 rounded-full border border-gray-200 bg-white ${currentPage === 1 ? "opacity-30" : "active:bg-gray-50"}`}
                >
                  <ChevronLeft size={24} color="#4B5563" />
                </Pressable>
                <Text className="font-bold text-gray-900 px-4">
                  {currentPage} / {totalPages}
                </Text>
                <Pressable
                  onPress={() => handleSearch(currentPage + 1)}
                  disabled={currentPage * 10 >= totalResults}
                  accessibilityRole="button"
                  accessibilityLabel="다음 페이지"
                  accessibilityState={{ disabled: currentPage * 10 >= totalResults }}
                  className={`p-3 rounded-full border border-gray-200 bg-white ${currentPage * 10 >= totalResults ? "opacity-30" : "active:bg-gray-50"}`}
                >
                  <ChevronRight size={24} color="#4B5563" />
                </Pressable>
              </View>
            ) : null}
          </>
        )}
        <Yes24Attribution className="mt-10" />
      </ScrollView>
    </View>
  );
}
