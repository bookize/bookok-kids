import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { AlertCircle, BarChart3, Sparkles, TrendingUp } from "lucide-react-native";
import { Book } from "@shared/types";
import { toBook } from "@shared/lib/book-mapper";
import BookGrid from "@features/books/BookGrid";
import { supabaseAnonKey, supabaseUrl } from "@shared/lib/supabase";
import { safeFetch } from "@shared/lib/api";
import Skeleton from "@shared/ui/Skeleton";
import { BUTTON_SHADOW, CARD_SHADOW } from "./styles";

interface AIRecommendationListProps {
  keywords: string[];
  readBooks?: Book[]; // 아이가 읽은 책 목록 (장르 분석용)
}

interface GenreDistribution {
  genre: string;
  count: number;
  percentage: number;
}

// 주요 장르 카테고리 매핑
const GENRE_CATEGORIES: Record<string, { keywords: string[]; label: string; categoryId: string }> = {
  창작동화: { keywords: ["창작동화", "동화", "문학"], label: "창작/문학", categoryId: "1108" },
  과학: { keywords: ["과학", "자연", "실험"], label: "과학/자연", categoryId: "1137" },
  역사: { keywords: ["역사", "인물", "위인"], label: "역사/인물", categoryId: "1109" },
  예술: { keywords: ["예술", "음악", "미술", "그림"], label: "예술/음악", categoryId: "1177" },
  사회: { keywords: ["사회", "직업", "경제"], label: "사회/경제", categoryId: "1181" },
  철학: { keywords: ["철학", "사고력", "인성"], label: "철학/인성", categoryId: "1132" },
  수학: { keywords: ["수학", "논리", "숫자"], label: "수학/논리", categoryId: "1175" },
  영어: { keywords: ["영어", "English", "외국어"], label: "영어/외국어", categoryId: "1186" },
};

// 모든 장르 목록
const ALL_GENRES = Object.keys(GENRE_CATEGORIES);

// 장르 분석 함수
const analyzeGenreDistribution = (books: Book[]): GenreDistribution[] => {
  const genreCount: Record<string, number> = {};

  books.forEach((book) => {
    const category = book.category || "";
    let matched = false;

    for (const [genre, config] of Object.entries(GENRE_CATEGORIES)) {
      if (config.keywords.some((kw) => category.includes(kw))) {
        genreCount[genre] = (genreCount[genre] || 0) + 1;
        matched = true;
        break;
      }
    }

    if (!matched && category) {
      genreCount["기타"] = (genreCount["기타"] || 0) + 1;
    }
  });

  const total = books.length || 1;
  return Object.entries(genreCount)
    .map(([genre, count]) => ({
      genre,
      count,
      percentage: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);
};

// 부족한 장르 찾기
const findMissingGenres = (distribution: GenreDistribution[]): string[] => {
  const readGenres = distribution.map((d) => d.genre);
  return ALL_GENRES.filter((g) => !readGenres.includes(g));
};

export default function AIRecommendationList({ keywords, readBooks = [] }: AIRecommendationListProps) {
  const router = useRouter();
  const [preferredBooks, setPreferredBooks] = useState<Book[]>([]);
  const [balancedBooks, setBalancedBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [genreDistribution, setGenreDistribution] = useState<GenreDistribution[]>([]);
  const [missingGenres, setMissingGenres] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"preferred" | "balanced">("preferred");

  useEffect(() => {
    let isMounted = true;
    const readBookIds = new Set(readBooks.flatMap((b) => [b.id, b.bookid].filter((v): v is string => !!v).map((v) => v.trim())));
    const readTitles = new Set(readBooks.map((b) => (b.title || "").split(" - ")[0].replace(/\s+/g, "").trim()).filter(Boolean));
    const filterUnread = (books: Book[]) =>
      books.filter((b) => {
        const keys = [b.id, b.bookid].filter((v): v is string => !!v).map((v) => v.trim());
        if (keys.some((k) => readBookIds.has(k))) return false;
        const normTitle = (b.title || "").split(" - ")[0].replace(/\s+/g, "").trim();
        return !normTitle || !readTitles.has(normTitle);
      });

    const fetchBooks = async () => {
      setLoading(true);

      try {
        // 1. 장르 분석
        const distribution = analyzeGenreDistribution(readBooks);
        if (!isMounted) return;
        setGenreDistribution(distribution);

        const missing = findMissingGenres(distribution);
        setMissingGenres(missing);

        // 2. 선호 장르 기반 추천 (기존 키워드 + 선호 장르, 읽은 책 제외)
        const query = keywords.slice(0, 2).join(" ");
        const preferredResponse = await safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: supabaseAnonKey,
          },
          body: JSON.stringify({ query: query, categoryId: "1108", sort: "SalesPoint", maxResults: 16 }),
        });
        let preferredData = null;
        let preferredError = null;
        if (!preferredResponse.ok) {
          preferredError = new Error(`HTTP error! status: ${preferredResponse.status}`);
        } else {
          preferredData = await preferredResponse.json();
        }

        if (!isMounted) return;
        if (!preferredError && preferredData) {
          if (preferredData.item) {
            const mapped: Book[] = filterUnread(preferredData.item.map(toBook));
            setPreferredBooks(mapped);
          }
        }

        // 3. 부족한 장르 기반 균형 추천 (읽은 책 제외)
        if (missing.length > 0) {
          const balancedBooksResult: Book[] = [];

          // 부족한 장르별로 2권씩 추천
          for (const genre of missing.slice(0, 3)) {
            const config = GENRE_CATEGORIES[genre];
            if (!config) continue;

            const balancedResponse = await safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                apikey: supabaseAnonKey,
              },
              body: JSON.stringify({ query: config.keywords[0], categoryId: config.categoryId, sort: "SalesPoint", maxResults: 8 }),
            });
            let balancedData = null;
            let balancedError = null;
            if (!balancedResponse.ok) {
              balancedError = new Error(`HTTP error! status: ${balancedResponse.status}`);
            } else {
              balancedData = await balancedResponse.json();
            }

            if (!isMounted) return;
            if (!balancedError && balancedData) {
              if (balancedData.item) {
                const mapped: Book[] = filterUnread(balancedData.item.map(toBook)).slice(0, 2);
                balancedBooksResult.push(...mapped);
              }
            }
          }

          setBalancedBooks(balancedBooksResult);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    if (keywords.length > 0) {
      fetchBooks();
    }
    return () => {
      isMounted = false;
    };
  }, [keywords, readBooks]);

  if (!loading && preferredBooks.length === 0 && balancedBooks.length === 0) return null;

  const isPreferred = activeTab === "preferred";

  return (
    <View className="mt-12 gap-6">
      {/* 장르 분석 요약 */}
      {genreDistribution.length > 0 && (
        <View className="bg-white rounded-2xl border border-gray-100 p-6">
          <View className="flex-row items-center gap-2 mb-4">
            <BarChart3 size={20} color="#3B82F6" />
            <Text className="font-bold text-gray-900">독서 장르 분포</Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {genreDistribution.slice(0, 5).map((item) => (
              <View key={item.genre} className="px-3 py-2 bg-blue-50 rounded-xl">
                <Text className="text-sm">
                  <Text className="font-bold text-blue-700">{item.genre}</Text>
                  <Text className="text-blue-500"> {item.percentage}%</Text>
                </Text>
              </View>
            ))}
          </View>
          {missingGenres.length > 0 && (
            <View className="mt-4 flex-row items-start gap-2">
              <AlertCircle size={16} color="#F97316" style={{ marginTop: 2 }} />
              <Text className="text-sm text-gray-600 flex-1">
                <Text className="font-bold text-orange-600">부족한 분야: </Text>
                {missingGenres
                  .slice(0, 4)
                  .map((g) => GENRE_CATEGORIES[g]?.label || g)
                  .join(", ")}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* 탭 전환 */}
      <View className="flex-row gap-2">
        <Pressable
          onPress={() => setActiveTab("preferred")}
          accessibilityRole="tab"
          accessibilityState={{ selected: isPreferred }}
          className={`flex-1 py-3 min-h-11 rounded-xl flex-row items-center justify-center gap-1 ${isPreferred ? "bg-green-600" : "bg-gray-100 active:bg-gray-200"}`}
          style={isPreferred ? BUTTON_SHADOW : undefined}
        >
          <Sparkles size={16} color={isPreferred ? "#fff" : "#4B5563"} />
          <Text className={`font-bold text-sm ${isPreferred ? "text-white" : "text-gray-600"}`}>선호 분야 추천</Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab("balanced")}
          disabled={balancedBooks.length === 0}
          accessibilityRole="tab"
          accessibilityState={{ selected: !isPreferred, disabled: balancedBooks.length === 0 }}
          className={`flex-1 py-3 min-h-11 rounded-xl flex-row items-center justify-center gap-1 ${!isPreferred ? "bg-orange-500" : "bg-gray-100 active:bg-gray-200"} ${
            balancedBooks.length === 0 ? "opacity-50" : ""
          }`}
          style={!isPreferred ? BUTTON_SHADOW : undefined}
        >
          <TrendingUp size={16} color={!isPreferred ? "#fff" : "#4B5563"} />
          <Text className={`font-bold text-sm ${!isPreferred ? "text-white" : "text-gray-600"}`}>균형 독서 추천</Text>
        </Pressable>
      </View>

      {/* 추천 도서 목록 */}
      <View className={`rounded-[40px] border p-6 ${isPreferred ? "bg-green-50 border-green-100" : "bg-orange-50 border-orange-100"}`}>
        <View className="flex-row items-center gap-3 mb-6">
          <View className="p-2.5 rounded-xl bg-white" style={CARD_SHADOW}>
            {isPreferred ? <Sparkles size={24} color="#16A34A" fill="#16A34A" /> : <TrendingUp size={24} color="#F97316" />}
          </View>
          <View className="flex-1">
            <Text className="text-2xl font-black text-gray-900">{isPreferred ? "AI 맞춤 추천 도서" : "균형 독서 추천"}</Text>
            <Text className={`text-sm font-bold ${isPreferred ? "text-green-600/80" : "text-orange-600/80"}`}>
              {isPreferred ? "분석된 성향을 바탕으로 엄선했습니다" : "부족한 분야를 보완하는 책들입니다"}
            </Text>
          </View>
        </View>

        {loading ? (
          <View className="flex-row flex-wrap" style={{ marginHorizontal: -8 }}>
            {[1, 2, 3, 4].map((i) => (
              <View key={i} style={{ width: "50%", padding: 8 }} className="gap-3">
                <Skeleton className="bg-white/50 rounded-2xl" style={{ aspectRatio: 1 / 1.4 }} />
                <Skeleton className="h-4 bg-white/50 rounded w-3/4" />
              </View>
            ))}
          </View>
        ) : (
          <>
            <BookGrid
              books={(isPreferred ? preferredBooks : balancedBooks).slice(0, 8)}
              onSelectBook={(book: Book) => router.push({ pathname: "/book", params: { id: book.id } })}
              size="small"
            />
            <Text className={`text-center text-xs font-bold mt-6 opacity-60 ${isPreferred ? "text-green-600" : "text-orange-600"}`}>* 도서 클릭 시 상세 페이지로 이동합니다</Text>
          </>
        )}
      </View>
    </View>
  );
}
