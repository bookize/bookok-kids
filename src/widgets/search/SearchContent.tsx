import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import type { Book } from "@shared/types";
import { ApiError } from "@shared/lib/api";
import { bookFromApi, isKidsCategory, searchKidsBooks, searchPublicBooks } from "@shared/api/books";
import { trackEvent } from "@shared/lib/analytics";
import BookList from "@features/books/BookList";
import Yes24Attribution from "@features/books/Yes24Attribution";
import AppHeader from "@widgets/layout/AppHeader";
import { useAuth } from "@features/auth/AuthContext";

/** 키즈 검색은 쪽마다 최대 20쪽(예스24 50권 단위), 비로그인 공개 검색은 최대 100쪽(10권 단위) */
const KIDS_MAX_PAGE = 20;
const PUBLIC_MAX_PAGE = 100;

/**
 * 도서 검색 결과(`/search?q=`). 어린이·유아·초등·청소년 분류만 보인다.
 * 로그인하면 키즈 검색(GET /api/v1/kids/books), 로그인 전에는 공개 검색을 같은 분류 규칙으로 거른다.
 */
export default function SearchContent() {
  const params = useLocalSearchParams<{ q?: string | string[] }>();
  const initialQuery = (Array.isArray(params.q) ? params.q[0] : params.q) || "";
  const router = useRouter();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const insets = useSafeAreaInsets();

  const [searchResults, setSearchResults] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const { user } = useAuth();
  const isLoggedIn = !!user;

  const handleSearch = async (page: number, query: string = initialQuery) => {
    const q = query.trim().slice(0, 100);
    if (!q) return;
    setLoading(true);
    setCurrentPage(page);
    try {
      let books: Book[];
      let next: boolean;
      if (isLoggedIn) {
        const res = await searchKidsBooks(q, page);
        books = res.items.map(bookFromApi);
        next = res.hasNext && page < KIDS_MAX_PAGE;
      } else {
        const res = await searchPublicBooks(q, page);
        books = res.items.filter((b) => isKidsCategory(b.sourceCategory)).map(bookFromApi);
        next = page * res.pageSize < res.totalResults && page < PUBLIC_MAX_PAGE;
      }
      trackEvent("book_search", {
        search_term: q.slice(0, 60),
        result_count: books.length,
        page_num: page,
      });
      setSearchResults(books);
      setHasNext(next);
      // 맨 위로
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } catch (error) {
      console.warn("Book search failed:", error instanceof ApiError ? `${error.status} ${error.code}` : error);
      setSearchResults([]);
      setHasNext(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) handleSearch(1, initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery, isLoggedIn]);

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
            {currentPage}쪽 · 어린이·청소년 도서 {searchResults.length}권
          </Text>
        </View>

        {loading ? (
          <View className="items-center py-20">
            <ActivityIndicator size="large" color="#16A34A" />
          </View>
        ) : (
          <>
            <BookList books={searchResults} onSelectBook={(book) => router.push({ pathname: "/book", params: { id: String(book.id) } })} />

            {currentPage > 1 || hasNext ? (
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
                <Text className="font-bold text-gray-900 px-4">{currentPage}</Text>
                <Pressable
                  onPress={() => handleSearch(currentPage + 1)}
                  disabled={!hasNext}
                  accessibilityRole="button"
                  accessibilityLabel="다음 페이지"
                  accessibilityState={{ disabled: !hasNext }}
                  className={`p-3 rounded-full border border-gray-200 bg-white ${!hasNext ? "opacity-30" : "active:bg-gray-50"}`}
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
