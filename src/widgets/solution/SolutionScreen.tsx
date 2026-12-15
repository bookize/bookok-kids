import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, G, Line, Polyline, Rect } from "react-native-svg";
import { BrainCircuit, ChevronRight, Sparkles } from "lucide-react-native";
import { safeFetch } from "@shared/lib/api";
import { useAuth } from "@features/auth/AuthContext";
import { supabase, supabaseAnonKey, supabaseUrl } from "@shared/lib/supabase";
import { Book, LiteracyAssessment } from "@shared/types";
import { toBook } from "@shared/lib/book-mapper";
import { storage } from "@shared/lib/storage";
import { trackEvent } from "@shared/lib/analytics";
import BookRating from "@shared/ui/BookRating";
import OptimizedImage from "@shared/ui/OptimizedImage";
import Skeleton from "@shared/ui/Skeleton";
import Screen from "@shared/ui/Screen";
import AppHeader from "@widgets/layout/AppHeader";
import ReadingAnalysis from "./ReadingAnalysis";
import LiteracyDashboardWidget from "./LiteracyDashboardWidget";
import { CARD_SHADOW } from "./styles";

interface SupabaseReadBook {
  book_id: string;
  read_date: string;
  observation_data: Record<string, string> | null;
  books: Book | Book[] | null;
}

interface BookWithObservation extends Book {
  _observation?: Record<string, string> | null;
}

type GenreItem = { label: string; pct: string; pctNum: number; dot: string; color: string };
type MobileTab = "analysis" | "literacy";

const CONSULT_PREFILL_KEY = "bookok_consult_prefill";

const categoryGenreMap: Record<string, string> = {
  "자연 · 과학": "1137",
  "과학/자연": "1137",
  "창작 · 문학": "1108",
  그림책: "1108",
  "역사 · 사회": "1109",
  "역사/인물": "1109",
  "예술 · 체육": "1177",
  "예술/음악": "1177",
  "철학 · 인성": "1132",
  "수학 · 논리": "1175",
};

// 원본 분류 문자열을 표준 장르로 묶는다
const mapCategoryToGenre = (categoryStr: string) => {
  if (!categoryStr) return "기타";
  if (categoryStr.includes("과학") || categoryStr.includes("자연") || categoryStr.includes("실험")) return "과학/자연";
  if (categoryStr.includes("문학") || categoryStr.includes("동화") || categoryStr.includes("소설") || categoryStr.includes("그림책")) return "그림책";
  if (categoryStr.includes("역사") || categoryStr.includes("사회") || categoryStr.includes("인물") || categoryStr.includes("위인")) return "역사/인물";
  if (categoryStr.includes("철학") || categoryStr.includes("인성") || categoryStr.includes("종교")) return "철학 · 인성";
  if (categoryStr.includes("예술") || categoryStr.includes("체육") || categoryStr.includes("음악") || categoryStr.includes("미술")) return "예술/음악";
  if (categoryStr.includes("수학") || categoryStr.includes("논리") || categoryStr.includes("숫자")) return "수학 · 논리";
  return "기타";
};

const recommendationHeaders = {
  "Content-Type": "application/json",
  apikey: supabaseAnonKey,
  Authorization: `Bearer ${supabaseAnonKey}`,
};

// 제목으로 YES24 도서 한 권 찾기
const fetchBookByTitle = async (title: string): Promise<Book | null> => {
  try {
    const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations?query=${encodeURIComponent(title)}&apiType=ItemSearch`, {
      method: "GET",
      headers: recommendationHeaders,
    });
    if (!response.ok) return null;
    const data = await response.json();
    const item = data.item?.[0];
    if (!item) return null;
    return toBook(item);
  } catch (e) {
    console.error("Failed to fetch book for title:", title, e);
    return null;
  }
};

const DEFAULT_GENRES: GenreItem[] = [{ label: "그림책", pct: "100%", pctNum: 100, dot: "bg-[#7C4DFF]", color: "#7C4DFF" }];

/** 독서 분석 탭 (/solution?tab=analysis|literacy) — 기존 웹 모바일 화면 이식 */
export default function SolutionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string; fromLiteracy?: string }>();
  const tabParam = (typeof params.tab === "string" ? params.tab : null) as "analysis" | "literacy" | "solution" | null;
  const fromLiteracyParam = typeof params.fromLiteracy === "string" ? params.fromLiteracy : null;
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [mobileTab, setMobileTab] = useState<MobileTab>("analysis");

  useEffect(() => {
    // 독서 솔루션은 AI 사서(/chat)로 이동했다. 예전 링크는 그쪽으로 넘긴다.
    if (tabParam === "solution") {
      router.replace(fromLiteracyParam === "1" ? "/chat?mode=consult&fromLiteracy=1" : "/chat?mode=consult");
      return;
    }
    if (tabParam === "analysis" || tabParam === "literacy") {
      setMobileTab(tabParam);
    }
  }, [tabParam, fromLiteracyParam, router]);

  const handleTabChange = (newTab: MobileTab) => {
    setMobileTab(newTab);
    router.setParams({ tab: newTab });
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const [analysisBooks, setAnalysisBooks] = useState<Book[]>([]);
  const [userReadBooks, setUserReadBooks] = useState<BookWithObservation[]>([]);
  const [readingAnalysisResult, setReadingAnalysisResult] = useState("");
  const [readingAnalysisLoading, setReadingAnalysisLoading] = useState(false);

  // 처음에는 기본 추천 도서 3권을 YES24 에서 병렬로 불러온다
  useEffect(() => {
    let isCancelled = false;
    const loadInitialBooks = async () => {
      const bookTitles = ["진짜 일학년 책가방을 지켜라!", "하늘이 딱딱했대?", "왜 먼저 물어보지 않니?"];
      try {
        const results = await Promise.all(bookTitles.map((t) => fetchBookByTitle(t)));
        if (!isCancelled) {
          setAnalysisBooks(results.filter((b): b is Book => b !== null));
        }
      } catch (err) {
        console.warn("Initial analysis books load failed:", err);
      }
    };
    loadInitialBooks();
    return () => {
      isCancelled = true;
    };
  }, []);

  // 자녀 독서 통계
  const [thisMonthCount, setThisMonthCount] = useState(0);
  const [prevMonthDiffText, setPrevMonthDiffText] = useState("지난달과 동일");
  const [totalReadCount, setTotalReadCount] = useState(0);
  const [readingKingLevelText, setReadingKingLevelText] = useState("독서 초보 Lv.1");
  const [preferredGenres, setPreferredGenres] = useState<GenreItem[]>([]);
  const [monthlyVolumes, setMonthlyVolumes] = useState<{ label: string; count: number; y: number; height: number }[]>([]);

  // AI 독서코치 추천
  const [aiCoachCategory, setAiCoachCategory] = useState("자연 · 과학");
  const [aiCoachMent, setAiCoachMent] = useState("다양한 자연 현상과 과학에 흥미를 가질 만한 책을 함께 읽어보세요!");
  const [selectedCoachCategory, setSelectedCoachCategory] = useState<string | null>(null);

  const { user, children, userProfile, isInitialized, activeChild: contextActiveChild, selectChild } = useAuth();
  const activeChild = contextActiveChild || (children.length > 0 ? children[0] : null);

  const childName = activeChild ? activeChild.name : userProfile?.nickname ? `${userProfile.nickname} 부모님` : "부모님";

  // 장르별 추천 도서 불러오기
  const loadAnalysisBooks = async (categoryId: string = "1108", query: string = "추천도서") => {
    try {
      const age = activeChild?.age || 0;
      const childType = activeChild?.type || "";

      // 나이에 맞춰 분류·검색어 보정
      let effectiveCategoryId = categoryId;
      if (categoryId === "1108" && (age < 7 || childType === "유아")) {
        effectiveCategoryId = "13789"; // 유아 카테고리
      }

      let effectiveQuery = query;
      if (query === "추천도서" || query === "베스트셀러") {
        if (age < 7 || childType === "유아") {
          effectiveQuery = "유아 그림책";
        } else if (age <= 10 || childType === "초등저학년") {
          effectiveQuery = "초등 저학년 추천도서";
        } else {
          effectiveQuery = "초등 고학년 추천도서";
        }
      }

      const response = await safeFetch(
        `${supabaseUrl}/functions/v1/recommendations?query=${encodeURIComponent(effectiveQuery)}&categoryId=${effectiveCategoryId}&sort=SalesPoint&apiType=ItemSearch`,
        { method: "GET", headers: recommendationHeaders },
      );
      if (response.ok) {
        const data = await response.json();
        const items = data.item?.slice(0, 5) || [];
        const parsed = items.map(toBook);
        setAnalysisBooks(parsed);
      }
    } catch (e) {
      console.error("Failed to load curated books", e);
    }
  };

  // 실제 읽은 책으로 AI 독서코치 추천 분야 받기
  const fetchAICoachRecommendation = async (books: BookWithObservation[]) => {
    const age = activeChild?.age || 0;
    const childType = activeChild?.type || "";

    // 나이별 기본 추천 풀 (AI 실패 시 사용)
    const toddlerPool = [
      { cat: "그림책", ment: "다채로운 색감과 따뜻한 이야기가 담긴 그림책으로 상상력을 키워주세요!" },
      { cat: "과학/자연", ment: "주변 동식물과 자연 현상에 대한 호기심을 자극하는 자연관찰 책을 추천해요!" },
      { cat: "철학 · 인성", ment: "마음을 표현하고 친구와 사이좋게 지내는 따뜻한 생활동화를 읽어보세요!" },
      { cat: "예술/음악", ment: "리듬감 있는 말놀이와 음악·미술 감각을 깨우는 책을 함께 읽어보세요!" },
    ];

    const lowerElemPool = [
      { cat: "과학/자연", ment: "원리를 스스로 탐구하고 발견하는 재미를 느낄 수 있는 과학책을 추천해요!" },
      { cat: "창작 · 문학", ment: "스스로 긴 줄글을 읽는 성취감을 느낄 수 있는 저학년 창작동화를 시도해보세요!" },
      { cat: "역사/인물", ment: "멋진 인물들의 이야기와 역사의 흥미로운 장면을 들려주세요!" },
      { cat: "수학 · 논리", ment: "재미있는 이야기 속에 수학적 사고력이 쏙쏙 녹아있는 책을 추천해요!" },
    ];

    const upperElemPool = [
      { cat: "역사/인물", ment: "한국사와 세계사의 큰 흐름을 이해하고 통찰력을 기를 수 있는 인물책을 추천해요!" },
      { cat: "과학/자연", ment: "교과와 연계된 흥미진진한 과학 탐구 도서로 깊이 있는 지식을 넓혀주세요!" },
      { cat: "철학 · 인성", ment: "스스로 생각하는 힘과 올바른 가치관을 길러주는 어린이 인문철학 도서를 추천해요!" },
      { cat: "수학 · 논리", ment: "논리적 사고와 문제 해결력을 키워주는 스토리텔링 수학 도서를 추천해요!" },
    ];

    const pool = age < 7 || childType === "유아" ? toddlerPool : age <= 10 || childType === "초등저학년" ? lowerElemPool : upperElemPool;

    if (!books || books.length === 0) {
      const randomIndex = Math.floor(Math.random() * pool.length);
      const randomItem = pool[randomIndex] || pool[0];
      if (randomItem) {
        setAiCoachCategory(randomItem.cat);
        setAiCoachMent(randomItem.ment);
      }
      return;
    }

    try {
      const bookInfoText = books
        .slice(0, 5)
        .map((b) => `- ${b.title} (${b.category || "미분류"})`)
        .join("\n");
      const prompt = `
            자녀(${childName}, 만 ${age}세)가 최근에 읽은 다음 책 목록을 분석하여, 이 아이에게 딱 맞게 독서 편식을 방지하거나 흥미를 넓혀줄 수 있는 추천 '단 하나의 핵심 카테고리 분야'와 부모에게 격려를 보내는 코칭 메시지를 아래 JSON 포맷으로 작성해주세요.

            [최근 읽은 책 목록]
            ${bookInfoText}

            [선택할 수 있는 추천 카테고리 후보]
            - '그림책', '과학/자연', '역사/인물', '철학 · 인성', '예술/음악', '수학 · 논리', '창작 · 문학' 중 정확히 한 개만 선택해야 합니다.

            응답은 반드시 마크다운 코드 블록 없이 순수 JSON만 반환해야 합니다:
            {
              "recommendedCategory": "선택한 카테고리 명칭",
              "coachingMent": "부모님께 드리는 다정하고 구체적인 코칭 한 문장 (100자 이내)"
            }
            `;

      const response = await safeFetch(`${supabaseUrl}/functions/v1/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseAnonKey,
        },
        body: JSON.stringify({ prompt, mode: "expert" }),
      });

      if (response.ok) {
        const data = await response.json();
        const rawContent = data.result?.content || (typeof data.result === "string" ? data.result : "");
        if (rawContent) {
          const cleanJson = rawContent.replace(/```json/g, "").replace(/```/g, "").trim();
          const recommendation = JSON.parse(cleanJson);
          if (recommendation.recommendedCategory) {
            setAiCoachCategory(recommendation.recommendedCategory);
          }
          if (recommendation.coachingMent) {
            setAiCoachMent(recommendation.coachingMent);
          }
          return;
        }
      }
    } catch (e) {
      console.warn("Failed to fetch AI coach suggestions, using dynamic pool fallback", e);
    }

    // 실패 시 기본 풀에서 고른다
    const randomIndex = Math.floor(Math.random() * pool.length);
    const randomItem = pool[randomIndex] || pool[0];
    if (randomItem) {
      setAiCoachCategory(randomItem.cat);
      setAiCoachMent(randomItem.ment);
    }
  };

  const fetchUserReadBooks = async () => {
    if (!user) return;

    // 등록된 자녀가 없으면 기본 통계
    if (!activeChild) {
      setUserReadBooks([]);
      setThisMonthCount(0);
      setTotalReadCount(0);
      setPreferredGenres(DEFAULT_GENRES);
      return;
    }

    try {
      const { data: readBooksData, error } = await supabase
        .from("read_books")
        .select("book_id, read_date, observation_data, books(*)")
        .eq("child_id", activeChild.id)
        .order("read_date", { ascending: false });

      if (error) {
        console.error("Error fetching read books:", error);
        return;
      }

      if (readBooksData) {
        const rows = readBooksData as unknown as SupabaseReadBook[];
        // 책 정보에 해당 관찰 기록을 붙인다
        const booksWithObs = rows.map((r) => {
          const bookData = Array.isArray(r.books) ? r.books[0] : r.books;
          if (!bookData) {
            // books 조인이 비었을 때 대체 정보
            return {
              id: r.book_id,
              bookid: r.book_id,
              title: (r.observation_data as { book_title?: string } | null)?.book_title || "기록된 도서",
              author: "저자 미상",
              category: "기타",
              imgsrc: "",
              _observation: r.observation_data,
            } as BookWithObservation;
          }
          const mapped: BookWithObservation = { ...bookData, _observation: r.observation_data };
          return mapped;
        });

        // 중복 제거 (최근 기록 유지)
        const uniqueBooks = Array.from(new Map(booksWithObs.map((b) => [b.id, b])).values());
        setUserReadBooks(uniqueBooks);

        // 1. 이번 달 / 지난달 권수
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth();

        const thisMonthBooks = rows.filter((r) => {
          if (!r.read_date) return false;
          const d = new Date(r.read_date);
          return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
        });

        const lastMonthBooks = rows.filter((r) => {
          if (!r.read_date) return false;
          const d = new Date(r.read_date);
          let targetYear = currentYear;
          let targetMonth = currentMonth - 1;
          if (targetMonth < 0) {
            targetMonth = 11;
            targetYear -= 1;
          }
          return d.getFullYear() === targetYear && d.getMonth() === targetMonth;
        });

        const thisCount = thisMonthBooks.length;
        const lastCount = lastMonthBooks.length;
        const diff = thisCount - lastCount;

        setThisMonthCount(thisCount);
        setTotalReadCount(rows.length);

        if (diff > 0) {
          setPrevMonthDiffText(`▲ 지난달보다 +${diff}권`);
        } else if (diff < 0) {
          setPrevMonthDiffText(`▼ 지난달보다 ${diff}권`);
        } else {
          setPrevMonthDiffText("지난달과 동일");
        }

        // 2. 독서왕 레벨
        const totalCount = rows.length;
        if (totalCount <= 5) setReadingKingLevelText("독서 초보 Lv.1");
        else if (totalCount <= 15) setReadingKingLevelText("독서 새싹 Lv.2");
        else if (totalCount <= 30) setReadingKingLevelText("독서가 Lv.3");
        else if (totalCount <= 50) setReadingKingLevelText("독서왕 Lv.4");
        else setReadingKingLevelText("대독서가 Lv.5");

        // 3. 선호 장르
        const genreCounts: Record<string, number> = {};
        rows.forEach((r) => {
          const bookData = Array.isArray(r.books) ? r.books[0] : r.books;
          if (bookData) {
            const genre = mapCategoryToGenre(bookData.category);
            genreCounts[genre] = (genreCounts[genre] || 0) + 1;
          }
        });

        const totalBooksCount = Object.values(genreCounts).reduce((a, b) => a + b, 0);

        const genreDots: Record<string, { dot: string; color: string }> = {
          그림책: { dot: "bg-[#7C4DFF]", color: "#7C4DFF" },
          "과학/자연": { dot: "bg-[#00E5FF]", color: "#00E5FF" },
          "역사/인물": { dot: "bg-[#651FFF]", color: "#651FFF" },
          "철학 · 인성": { dot: "bg-[#00E676]", color: "#00E676" },
          "예술/음악": { dot: "bg-[#FF9100]", color: "#FF9100" },
          "수학 · 논리": { dot: "bg-[#E040FB]", color: "#E040FB" },
          기타: { dot: "bg-[#9E9E9E]", color: "#9E9E9E" },
        };

        const sortedGenres = Object.entries(genreCounts)
          .map(([label, value]) => {
            const pctVal = totalBooksCount > 0 ? (value / totalBooksCount) * 100 : 0;
            return {
              label,
              value,
              pct: `${Math.round(pctVal)}%`,
              pctNum: pctVal,
              dot: genreDots[label]?.dot || "bg-[#9E9E9E]",
              color: genreDots[label]?.color || "#9E9E9E",
            };
          })
          .sort((a, b) => b.value - a.value);

        setPreferredGenres(sortedGenres.length > 0 ? sortedGenres.slice(0, 4) : DEFAULT_GENRES);

        // 4. 최근 6개월 월별 독서량
        const monthsData: { year: number; month: number; label: string; count: number }[] = [];
        const dNow = new Date();
        for (let i = 5; i >= 0; i--) {
          const d = new Date(dNow.getFullYear(), dNow.getMonth() - i, 1);
          monthsData.push({ year: d.getFullYear(), month: d.getMonth(), label: `${d.getMonth() + 1}월`, count: 0 });
        }
        rows.forEach((r) => {
          if (!r.read_date) return;
          const d = new Date(r.read_date);
          const match = monthsData.find((item) => item.year === d.getFullYear() && item.month === d.getMonth());
          if (match) match.count += 1;
        });

        const maxCount = Math.max(...monthsData.map((m) => m.count), 1);
        setMonthlyVolumes(
          monthsData.map((m) => {
            const height = (m.count / maxCount) * 70;
            return { label: m.label, count: m.count, height, y: 80 - height };
          }),
        );

        // 5. AI 독서코치 추천 요청
        fetchAICoachRecommendation(uniqueBooks);

        // 6. 가장 많이 읽은 장르로 추천 도서 불러오기
        const topGenre = sortedGenres.length > 0 ? sortedGenres[0].label : "그림책";
        const topCatId = categoryGenreMap[topGenre] || "1108";
        loadAnalysisBooks(topCatId, topGenre);
      }
    } catch (err) {
      console.error("fetchUserReadBooks error:", err);
    }
  };

  // 사용자·선택 자녀가 바뀔 때만 읽은 책을 다시 불러온다
  useEffect(() => {
    if (isInitialized && user) {
      fetchUserReadBooks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized, user?.id, activeChild?.id]);

  // 코치 추천 분야를 고르면 추천 목록을 다시 불러온다
  useEffect(() => {
    if (selectedCoachCategory) {
      const catId = categoryGenreMap[selectedCoachCategory] || "1108";
      loadAnalysisBooks(catId, selectedCoachCategory);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCoachCategory]);

  const [aiKeywords, setAiKeywords] = useState<string[]>([]);

  const getReadingAnalysis = async (observations?: Record<string, string>) => {
    if (userReadBooks.length === 0) return;
    setReadingAnalysisLoading(true);
    setReadingAnalysisResult("");
    setAiKeywords([]);
    trackEvent("reading_analysis_run", {
      status: "start",
      read_book_count: userReadBooks.length,
      has_observations: Boolean(observations && Object.keys(observations).length > 0),
    });

    try {
      // 1단계: 최근 5권까지 상세 정보(줄거리·목차) 보강
      const recentBooks = userReadBooks.slice(0, 5);
      const enrichedBooks = await Promise.all(
        recentBooks.map(async (book: BookWithObservation) => {
          try {
            const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations?itemId=${book.bookid}&apiType=ItemLookUp`, {
              method: "GET",
              headers: recommendationHeaders,
            });
            if (!response.ok) return book;
            const details = await response.json();
            if (!details) return book;
            return { ...book, description: details.description, toc: details.toc };
          } catch {
            console.error("Failed to fetch details for", book.title);
            return book;
          }
        }),
      );

      const bookListText = enrichedBooks
        .map((book: BookWithObservation) => {
          let info = `- 제목: **${book.title}** (저자: ${book.author})`;

          // 책별 관찰 기록
          if (book._observation && Object.keys(book._observation).length > 0) {
            info += `\n   > **부모 관찰 기록**: `;
            const obs = book._observation;
            const parts = [];
            if (obs.fluency) parts.push(`유창성: ${obs.fluency}`);
            if (obs.independence) parts.push(`독립독서: ${obs.independence}`);
            if (obs.interest) parts.push(`흥미: ${obs.interest}`);
            if (obs.decoding) parts.push(`해독: ${obs.decoding}`);
            if (obs.critical) parts.push(`질문: ${obs.critical}`);
            info += parts.join(", ");
          }

          // 프롬프트 길이를 줄이려고 줄거리·목차는 앞부분만
          if (book.description && book.description.length > 20) {
            info += `\n   > 줄거리: ${book.description.substring(0, 100)}...`;
          }
          if (book.toc && book.toc.length > 20) {
            info += `\n   > 목차(일부): ${book.toc.substring(0, 100)}...`;
          }
          return info;
        })
        .join("\n\n");
      const age = activeChild?.age || 0;

      // 나이별 독서 발달 단계
      let phaseInfo = "";
      let focusPoint = "";

      if (age < 5) {
        phaseInfo = "발현기 전 독서 (Pre-reading)";
        focusPoint = "청각적 자극, 그림과 글자의 연결, 상호작용";
      } else if (age >= 5 && age < 7) {
        phaseInfo = "초기 독서 (Early Reading)";
        focusPoint = "해독(Decoding), 파닉스, 글자에 대한 흥미";
      } else if (age >= 7 && age < 9) {
        phaseInfo = "전환기 독서 (Transitional Reading)";
        focusPoint =
          "**가장 중요한 시기**입니다. '읽는 법을 배우는' 단계에서 '지식을 얻기 위해 읽는' 단계로 넘어가는 변곡점입니다. 읽기 유창성(Fluency)과 지구력이 핵심입니다.";
      } else if (age >= 9 && age < 12) {
        phaseInfo = "중간 독서 (Intermediate Reading)";
        focusPoint = "비판적 사고, 추론, 다양한 장르의 소화";
      } else {
        phaseInfo = "고등 독서 (Advanced Reading)";
        focusPoint = "분석적 사고, 복합 텍스트 이해, 자아 성찰";
      }

      // 관찰 기록 정리
      let observationText = "";
      if (observations && Object.keys(observations).length > 0) {
        observationText = `\n[부모님 관찰 기록 (중요)]\n`;
        if (observations.fluency) observationText += `- 읽기 유창성 관찰: "${observations.fluency}"\n`;
        if (observations.independence) observationText += `- 독립 독서 여부: "${observations.independence}"\n`;
        if (observations.decoding) observationText += `- 글자 해독 능력: "${observations.decoding}"\n`;
        if (observations.interest) observationText += `- 흥미 반응: "${observations.interest}"\n`;
        if (observations.critical) observationText += `- 비판적 질문: "${observations.critical}"\n`;
        for (const [key, val] of Object.entries(observations)) {
          if (!["fluency", "independence", "decoding", "interest", "critical"].includes(key)) {
            observationText += `- 기타 관찰(${key}): "${val}"\n`;
          }
        }
      }

      const prompt = `
        당신은 아동 발달 심리 및 독서 교육 최고 전문가입니다.
        현재 분석 대상 아동은 **만 ${age}세**이며, 독서 발달 단계상 **'${phaseInfo}'**에 해당합니다.
        이 시기의 핵심 발달 과업은 **'${focusPoint}'**입니다.

        **중요: 분석을 위한 데이터가 ${userReadBooks.length}권 제공되었습니다.**
        ${
          userReadBooks.length < 3
            ? `
        !!! 데이터 부족 경고 !!!
        제공된 책 데이터가 3권 미만으로 매우 부족합니다.
        이 경우, 무리하게 아이의 성향을 단정 짓거나 "상상력이 풍부하다"는 등의 구체적인 평가를 내리지 마세요.
        대신 "아직 읽은 책이 적어 정확한 성향을 파악하기 어렵습니다. 앞으로 꾸준히 기록을 남겨주시면 더 정확한 분석이 가능합니다."라는 톤으로 작성해주세요.
        `
            : ""
        }

        다음 정보를 종합하여 초개인화된 정밀 독서 성향을 분석해주세요. (SAV 알고리즘 기반)

        1. **최근 읽은 책 상세 분석 (최대 5권)**:
           *참고: 책의 줄거리와 목차, 그리고 [부모 관찰 기록]을 바탕으로 "이 아이가 이 책을 어떻게 소화했는지" 판단해주세요.*
        ${bookListText}

        2. **분석 요청 종합 의견**:
        ${observationText || "(부모님의 추가 관찰 기록이 없습니다. 책 제목과 내용만으로 분석해야 합니다.)"}

        ---
        **분석 가이드라인 (엄격 준수)**:
        1. **사실에 기반한 분석**: "아이가 재미있어했다", "집중했다" 등의 내용은 부모 관찰 기록에 명시된 경우에만 언급하세요. 기록이 없다면 추측하지 마세요.
        2. **데이터 부족 시 솔직함**: 데이터가 부족하면 "현재 기록된 책으로는 이 분야의 발달 정도를 알기 어렵습니다"라고 명시하세요. 지어내지 마세요.
        3. **SAV(적정 연령 가치) 진단**: 아이가 읽은 책의 난이도와 주제가 현재 나이(${age}세)에 적절한지 객관적으로 평가해주세요.
        4. **맞춤형 확장 독서 제안**: 현재 아이가 관심을 보이는 주제(과학, 창작 등)가 있다면, 그와 관련된 구체적인 다음 단계의 책을 추천해주세요.

        **중요:** 응답은 반드시 유효한 JSON 형식이어야 합니다. Markdown 코드 블록 없이 순수 JSON만 반환하세요.

        **summary 필드 작성 가이드**:
        - 따뜻하고 전문적인 어조("~해요", "~입니다")를 사용하되, **과도한 칭찬보다는 객관적인 코칭** 위주로 작성하세요.
        - 핵심 단어는 **굵게** 표시하세요.
        - 분석 내용은 글머리 기호 등을 사용하여 가독성 있게 구조화하세요.

        JSON 구조:
        {
          "summary": "마크다운 포맷의 상세 분석 리포트",
          "scores": [
             { "subject": "어휘력", "A": 수치(0-100), "fullMark": 100 },
             { "subject": "이해력", "A": 수치(0-100), "fullMark": 100 },
             { "subject": "상상력", "A": 수치(0-100), "fullMark": 100 },
             { "subject": "탐구심", "A": 수치(0-100), "fullMark": 100 },
             { "subject": "독서습관", "A": 수치(0-100), "fullMark": 100 }
          ],
          "recommendationKeywords": ["키워드1", "키워드2", "키워드3"]
        }
      `;

      const response = await safeFetch(`${supabaseUrl}/functions/v1/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseAnonKey,
        },
        body: JSON.stringify({ prompt, mode: "expert" }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      let resultData;
      try {
        const cleanJson = data.result.content.replace(/```json/g, "").replace(/```/g, "").trim();
        resultData = JSON.parse(cleanJson);
      } catch (e) {
        console.error("JSON Parse Error:", e);
        // 문자열이 아니면 화면에 그릴 수 없으므로 본문만 꺼낸다
        setReadingAnalysisResult(typeof data.result === "string" ? data.result : String(data.result?.content ?? ""));
        return;
      }

      setReadingAnalysisResult(resultData.summary);
      if (resultData.recommendationKeywords) setAiKeywords(resultData.recommendationKeywords);
      trackEvent("reading_analysis_run", {
        status: "complete",
        read_book_count: userReadBooks.length,
        has_observations: Boolean(observations && Object.keys(observations).length > 0),
      });
    } catch (error) {
      console.error(error);
      setReadingAnalysisResult("오류가 발생했습니다.");
      trackEvent("reading_analysis_run", {
        status: "error",
        read_book_count: userReadBooks.length,
        has_observations: Boolean(observations && Object.keys(observations).length > 0),
      });
    } finally {
      setReadingAnalysisLoading(false);
    }
  };

  const handleConsultWithAssessment = (assessment: LiteracyAssessment) => {
    const consultPrompt = `최근 문해력 진단(${assessment.grade_label || ""})에서 종합 ${assessment.total_bli_score}점(${assessment.bli_tier}, 읽기 속도 분당 ${assessment.effective_wpm}어절)이 나왔고, 특히 '${assessment.weakest_area_label || assessment.weakest_area}' 영역이 상대적으로 부족하다고 나왔어요. 가정에서 어떻게 독서 지도를 해주면 좋을까요?`;
    try {
      storage.setItem(CONSULT_PREFILL_KEY, consultPrompt);
    } catch {
      // 저장소를 쓸 수 없어도 AI 사서로는 이동한다
    }
    router.push("/chat?mode=consult");
  };

  // 차트 좌표 (웹과 같은 viewBox 0 0 288 80 기준)
  const barWidth = 16;
  const barGap = 32;
  const xStart = 20;
  const barX = (idx: number) => xStart + idx * (barWidth + barGap);

  const tabBar = (
    <View className="bg-white border-b border-gray-100 flex-row" accessibilityRole="tablist">
      {(
        [
          { key: "analysis", label: "성향 분석" },
          { key: "literacy", label: "문해력 점검" },
        ] as const
      ).map((t) => {
        const active = mobileTab === t.key;
        return (
          <Pressable
            key={t.key}
            onPress={() => handleTabChange(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className={`flex-1 py-3.5 items-center border-b-2 ${active ? "border-[#16A34A]" : "border-transparent"}`}
          >
            <Text className={`text-[14px] ${active ? `font-extrabold ${t.key === "literacy" ? "text-[#16A34A]" : "text-ink"}` : "font-bold text-gray-400"}`}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Screen
      header={
        <>
          <AppHeader hideSearch brand="Book,ok" />
          {tabBar}
        </>
      }
      scroll={false}
    >
      <ScrollView ref={scrollRef} className="flex-1 bg-[#F8F9FA]" contentContainerClassName="p-4 pb-28" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {mobileTab === "literacy" ? (
          /* ================= 문해력 점검 탭 ================= */
          <LiteracyDashboardWidget activeChild={activeChild} onConsultWithAssessment={handleConsultWithAssessment} />
        ) : (
          /* ================= 성향 분석 탭 ================= */
          <View className="gap-4">
            {/* 다자녀 선택 칩 */}
            {children.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pb-1">
                {children.map((c) => {
                  const active = activeChild?.id === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => selectChild(c)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={`px-3 py-1.5 min-h-9 justify-center rounded-full ${active ? "bg-[#2E5A44]" : "bg-white border border-gray-200 active:bg-gray-50"}`}
                    >
                      <Text className={`text-xs font-bold ${active ? "text-white" : "text-gray-600"}`}>
                        {c.name} ({c.age}세)
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {/* 문해력 점검 런처 배너 */}
            <Pressable onPress={() => handleTabChange("literacy")} accessibilityRole="button" className="active:opacity-95">
              <LinearGradient
                colors={["#2E5A44", "#1E3F2F"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{ borderRadius: 28, padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}
              >
                <View className="flex-row items-center gap-3 flex-1">
                  <View className="w-10 h-10 rounded-2xl bg-white/15 items-center justify-center">
                    <BrainCircuit size={20} color="#FACC15" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[10px] font-black text-emerald-200">문해력 점검</Text>
                    <Text className="text-[13px] font-extrabold text-white tracking-tight">3분 지문 읽기로 영역별 결과와 추천 도서 확인</Text>
                  </View>
                </View>
                <ChevronRight size={18} color="#A7F3D0" />
              </LinearGradient>
            </Pressable>

            {/* 읽은 책 통계 */}
            <View className="flex-row gap-3">
              {/* 이번 달 읽은 책 */}
              <View className="flex-1 bg-[#E8F5E9]/30 border border-green-100 rounded-[28px] p-5 justify-between h-[128px]">
                <Text className="text-[12px] font-bold text-gray-500">이번 달 읽은 책</Text>
                <View className="flex-row items-baseline gap-1 my-1">
                  <Text className="text-3xl font-black text-gray-900">{thisMonthCount}</Text>
                  <Text className="text-sm font-black text-gray-700">권</Text>
                </View>
                <Text className="text-[11px] font-extrabold text-[#16A34A]">{prevMonthDiffText}</Text>
              </View>

              {/* 누적 독서량 */}
              <View className="flex-1 bg-white border border-gray-100 rounded-[28px] p-5 justify-between h-[128px]" style={CARD_SHADOW}>
                <Text className="text-[12px] font-bold text-gray-500">누적 독서량</Text>
                <View className="flex-row items-baseline gap-1 my-1">
                  <Text className="text-3xl font-black text-gray-900">{totalReadCount}</Text>
                  <Text className="text-sm font-black text-gray-700">권</Text>
                </View>
                <View className="self-start bg-[#FACC15]/20 px-2.5 py-0.5 rounded-full">
                  <Text className="text-[#D97706] text-[10px] font-black">{readingKingLevelText}</Text>
                </View>
              </View>
            </View>

            {/* 선호 독서 주제 */}
            <View className="bg-white border border-gray-100 rounded-[32px] p-5" style={CARD_SHADOW}>
              <Text className="font-extrabold text-base mb-4 tracking-tight text-ink">선호 독서 주제</Text>
              <View className="flex-row items-center justify-between gap-4">
                <View className="gap-3.5 flex-1">
                  {preferredGenres.length > 0 ? (
                    preferredGenres.map((cat, idx) => (
                      <View key={idx} className="flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2">
                          <View className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                          <Text className="text-xs font-bold text-gray-400">{cat.label}</Text>
                        </View>
                        <Text className="text-xs font-black text-gray-900">{cat.pct}</Text>
                      </View>
                    ))
                  ) : (
                    <Text className="text-xs font-bold text-gray-400 py-4 text-center">선호 장르 분석을 위해 책을 더 읽어보세요!</Text>
                  )}
                </View>

                {/* 도넛 차트 */}
                <View className="w-[130px] h-[130px] items-center justify-center">
                  <Svg width={130} height={130} viewBox="0 0 100 100">
                    <G rotation={-90} originX={50} originY={50}>
                      {preferredGenres.length > 0 ? (
                        (() => {
                          let accumulatedPct = 0;
                          return preferredGenres.map((cat, idx) => {
                            const pctNum = cat.pctNum || 0;
                            const strokeDasharray = `${((pctNum / 100) * 251.2).toFixed(1)} 251.2`;
                            const strokeDashoffset = (-(accumulatedPct / 100) * 251.2).toFixed(1);
                            accumulatedPct += pctNum;
                            return (
                              <Circle
                                key={idx}
                                cx="50"
                                cy="50"
                                r="40"
                                fill="transparent"
                                stroke={cat.color}
                                strokeWidth="12"
                                strokeDasharray={strokeDasharray}
                                strokeDashoffset={strokeDashoffset}
                              />
                            );
                          });
                        })()
                      ) : (
                        <Circle cx="50" cy="50" r="40" fill="transparent" stroke="#E5E7EB" strokeWidth="12" strokeDasharray="251.2 251.2" strokeDashoffset="0" />
                      )}
                      <Circle cx="50" cy="50" r="28" fill="white" />
                    </G>
                  </Svg>
                  <View className="absolute inset-0 items-center justify-center">
                    <Text className="text-[12px] font-black text-[#16A34A] leading-tight">{new Date().getMonth() + 1}월</Text>
                    <Text className="text-[9px] font-bold text-gray-400 tracking-tighter">독서 리포트</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* 월별 독서량 */}
            <View className="bg-white border border-gray-100 rounded-[32px] p-5" style={CARD_SHADOW}>
              <Text className="font-extrabold text-base mb-4 tracking-tight text-ink">월별 독서량</Text>

              <View className="w-full h-[90px] mb-3">
                {monthlyVolumes.length > 0 ? (
                  <Svg width="100%" height={80} viewBox="0 0 288 80">
                    <Line x1="0" y1="79" x2="288" y2="79" stroke="#F3F4F6" strokeWidth="1" strokeDasharray="3 3" />
                    <Line x1="0" y1="40" x2="288" y2="40" stroke="#F3F4F6" strokeWidth="1" strokeDasharray="3 3" />
                    {monthlyVolumes.map((item, idx) => (
                      <Rect key={idx} x={barX(idx)} y={item.y} width={barWidth} height={item.height} rx="4" fill={idx === 5 ? "#16A34A" : "#374151"} />
                    ))}
                    <Polyline
                      fill="none"
                      stroke="#86EFAC"
                      strokeWidth="2.5"
                      points={monthlyVolumes.map((item, idx) => `${barX(idx) + barWidth / 2},${item.y}`).join(" ")}
                    />
                    {monthlyVolumes.map((item, idx) => (
                      <Circle key={idx} cx={barX(idx) + barWidth / 2} cy={item.y} r="3.5" fill="white" stroke={idx === 5 ? "#16A34A" : "#86EFAC"} strokeWidth="2.5" />
                    ))}
                  </Svg>
                ) : (
                  <View className="h-full items-center justify-center">
                    <Text className="text-xs font-bold text-gray-400">최근 독서 추이 데이터가 생성 중입니다.</Text>
                  </View>
                )}
              </View>

              <View className="flex-row justify-between items-center px-2">
                {monthlyVolumes.map((m, idx) => (
                  <Text key={idx} className={`text-[10px] ${idx === 5 ? "text-[#16A34A] font-black" : "font-bold text-gray-400"}`}>
                    {m.label}
                  </Text>
                ))}
              </View>
            </View>

            {/* AI 독서코치 배너 */}
            <Pressable
              onPress={() => setSelectedCoachCategory(aiCoachCategory)}
              accessibilityRole="button"
              className="bg-white border border-gray-100 rounded-[28px] p-4 flex-row items-center gap-3.5 active:bg-gray-50"
              style={CARD_SHADOW}
            >
              <View className="bg-[#16A34A]/10 w-10 h-10 rounded-full items-center justify-center">
                <Sparkles size={18} color="#16A34A" fill="#16A34A" />
              </View>
              <View className="flex-1">
                <Text className="text-[10px] font-black text-[#16A34A] tracking-wider uppercase">AI 독서코치</Text>
                <Text className="text-[13px] font-bold text-gray-800 mt-1 tracking-tight">&quot;{aiCoachCategory}&quot; 분야를 시도해보면 어떨까요?</Text>
                <Text className="text-[11px] text-gray-400 mt-0.5">{aiCoachMent}</Text>
              </View>
            </Pressable>

            {/* 추천 도서 */}
            <View className="pt-2">
              <View className="flex-row justify-between items-center mb-3 px-1 gap-2">
                <Text className="font-extrabold text-base tracking-tight text-ink flex-shrink">
                  {selectedCoachCategory ? (
                    <>
                      AI 독서코치의 <Text className="text-[#16A34A] font-black">{selectedCoachCategory}</Text> 추천책
                    </>
                  ) : (
                    <>
                      <Text className="text-[#16A34A] font-black">북콕</Text>이 추천하는 책
                    </>
                  )}
                </Text>
                {selectedCoachCategory ? (
                  <Pressable onPress={() => setSelectedCoachCategory(null)} accessibilityRole="button" hitSlop={10}>
                    <Text className="text-xs font-black text-[#16A34A]">기본 추천으로 〉</Text>
                  </Pressable>
                ) : (
                  <Pressable onPress={() => router.navigate("/")} accessibilityRole="button" hitSlop={10}>
                    <Text className="text-xs font-bold text-gray-400">더보기 &gt;</Text>
                  </Pressable>
                )}
              </View>

              {/* 가로 스크롤 도서 목록 */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4" contentContainerClassName="gap-4 py-2 px-4">
                {analysisBooks.length > 0
                  ? analysisBooks.map((book, idx) => (
                      <Pressable
                        key={idx}
                        onPress={() => router.push({ pathname: "/book", params: { id: book.id || book.bookid || "9788997984848" } })}
                        accessibilityRole="button"
                        accessibilityLabel={book.title}
                        className="bg-white rounded-[24px] p-2.5 border border-gray-100 w-[128px] active:opacity-90"
                        style={CARD_SHADOW}
                      >
                        <View className="w-full h-[140px] rounded-[16px] overflow-hidden mb-2 border border-gray-50">
                          <OptimizedImage src={book.coverUrl} alt={book.title} sizePreset="thumbnail" style={{ width: "100%", height: "100%" }} />
                        </View>
                        <Text className="font-extrabold text-[11px] text-gray-900 tracking-tight mb-0.5" numberOfLines={1}>
                          {book.title}
                        </Text>
                        <Text className="text-[8.5px] text-gray-400 font-bold tracking-tight mb-1" numberOfLines={1}>
                          {book.author} / {book.publisher}
                        </Text>
                        <BookRating rating={book.rating} iconSize={9} className="text-[10px]" />
                      </Pressable>
                    ))
                  : Array.from({ length: 3 }).map((_, i) => (
                      <View className="bg-white rounded-[24px] p-2.5 border border-gray-100 w-[128px]" key={i}>
                        <Skeleton className="w-full h-[140px] bg-gray-200 rounded-[16px] mb-2" />
                        <Skeleton className="h-3 bg-gray-200 rounded w-4/5 mb-1" />
                        <Skeleton className="h-2.5 bg-gray-200 rounded w-3/5" />
                      </View>
                    ))}
              </ScrollView>
            </View>

            {/* 심층 독서 성향 진단 및 맞춤 플랜 로드맵 */}
            <View className="pt-2">
              <ReadingAnalysis
                activeChild={activeChild}
                userReadBooks={userReadBooks}
                getReadingAnalysis={getReadingAnalysis}
                loading={readingAnalysisLoading}
                result={readingAnalysisResult}
                keywords={aiKeywords}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
