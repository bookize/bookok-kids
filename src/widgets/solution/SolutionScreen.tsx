import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, G, Line, Polyline, Rect } from "react-native-svg";
import { BrainCircuit, ChevronRight, Sparkles } from "lucide-react-native";
import { ApiError } from "@shared/lib/api";
import { useAuth } from "@features/auth/AuthContext";
import { Book, LiteracyAssessment } from "@shared/types";
import { bookFromApi, bookFromKidsBook, displayCategory, getKidsBook, searchKidsBooks } from "@shared/api/books";
import { getReadBookSummary, listAllReadBooks } from "@shared/api/children";
import { analyzeReading } from "@shared/api/librarian";
import type { KidsReadingAnalysis, ReadBookItem } from "@shared/api/schema";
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

interface BookWithObservation extends Book {
  _observation?: Record<string, string> | null;
}

type GenreItem = { label: string; pct: string; pctNum: number; dot: string; color: string };
type MobileTab = "analysis" | "literacy";

const CONSULT_PREFILL_KEY = "bookok_consult_prefill";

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

/** 장르·분류 이름을 검색어로 쓸 수 있게 다듬는다("과학/자연" → "과학 자연") */
const toSearchQuery = (label: string) => label.replace(/[/·]/g, " ").replace(/\s+/g, " ").trim();

/** 장르 통계를 위해 예스24 분류를 확인할 최근 도서 수(키즈 도서 조회는 회원당 분당 60회) */
const GENRE_LOOKUP_LIMIT = 12;

const logWarn = (label: string, e: unknown) => {
  if (e instanceof ApiError && e.status === 401) return;
  console.warn(label, e instanceof ApiError ? `${e.status} ${e.code}` : e);
};

// 제목으로 키즈 도서 한 권 찾기(키즈 분류만)
const fetchBookByTitle = async (title: string): Promise<Book | null> => {
  try {
    const res = await searchKidsBooks(title);
    const item = res.items[0];
    return item ? bookFromApi(item) : null;
  } catch (e) {
    logWarn("Failed to fetch book for title:", e);
    return null;
  }
};

/** 독서 기록 → 화면용 도서(책 기록은 예스24 정보, 챌린지는 입력한 제목) */
const bookFromRecord = (r: ReadBookItem): BookWithObservation => {
  if (r.book) return { ...bookFromKidsBook(r.book), _observation: r.observation };
  return { id: r.id, bookid: r.id, title: r.challengeTitle || "기록된 도서", author: "", category: "", imgsrc: "", _observation: null };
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
  // 서버 독서 성향 분석 결과(AI 코치 한마디와 함께 한 번에 받는다). 자녀가 바뀌면 지운다
  const [analysisCache, setAnalysisCache] = useState<{ childId: string; result: KidsReadingAnalysis } | null>(null);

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

  const { user, children, isInitialized, activeChild: contextActiveChild, selectChild } = useAuth();
  const activeChild = contextActiveChild || (children.length > 0 ? children[0] : null);

  // 장르별 추천 도서 불러오기(키즈 도서 검색, 서버가 어린이·유아·초등·청소년 분류만 내린다)
  const loadAnalysisBooks = async (query: string = "추천도서") => {
    try {
      const age = activeChild?.age || 0;
      const childType = activeChild?.type || "";
      const ageLabel = age < 7 || childType === "유아" || childType === "영아" ? "유아" : age <= 10 || childType === "초등저학년" ? "초등 저학년" : "초등 고학년";

      const effectiveQuery = query === "추천도서" || query === "베스트셀러" ? (ageLabel === "유아" ? "유아 그림책" : `${ageLabel} 추천도서`) : `${ageLabel} ${toSearchQuery(query)}`;

      const res = await searchKidsBooks(effectiveQuery);
      setAnalysisBooks(res.items.slice(0, 5).map(bookFromApi));
    } catch (e) {
      logWarn("Failed to load curated books", e);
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
      // 서버가 최근 기록 5권(예스24 정보·별점·난이도·관찰 기록)으로 분석해 코치 한마디를 함께 준다
      if (activeChild) {
        const result = await analyzeReading(activeChild.id);
        setAnalysisCache({ childId: String(activeChild.id), result });
        setAiCoachCategory(result.recommendedCategory);
        setAiCoachMent(result.coachingMessage);
        return;
      }
    } catch (e) {
      logWarn("Failed to fetch AI coach suggestions, using dynamic pool fallback", e);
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
    setAnalysisCache(null);

    // 등록된 자녀가 없으면 기본 통계
    if (!activeChild) {
      setUserReadBooks([]);
      setThisMonthCount(0);
      setTotalReadCount(0);
      setPreferredGenres(DEFAULT_GENRES);
      return;
    }

    try {
      const [summary, records] = await Promise.all([getReadBookSummary(activeChild.id), listAllReadBooks(activeChild.id, 300)]);

      // 책 정보에 해당 관찰 기록을 붙이고 중복 제거(최근 기록 유지)
      const uniqueMap = new Map<string, BookWithObservation>();
      for (const r of records) {
        const b = bookFromRecord(r);
        if (!uniqueMap.has(b.id)) uniqueMap.set(b.id, b);
      }
      let uniqueBooks = Array.from(uniqueMap.values());

      // 장르 통계용: 최근 책 몇 권만 예스24 분류를 확인한다(기록 응답에는 표준 카테고리만 있다)
      const isbnBooks = uniqueBooks.filter((b) => /^\d{13}$/.test(b.bookid)).slice(0, GENRE_LOOKUP_LIMIT);
      const details = await Promise.allSettled(isbnBooks.map((b) => getKidsBook(b.bookid)));
      const genreByIsbn = new Map<string, string>();
      details.forEach((d, i) => {
        if (d.status === "fulfilled") genreByIsbn.set(isbnBooks[i].bookid, displayCategory(d.value.sourceCategory, d.value.categoryCode));
      });
      uniqueBooks = uniqueBooks.map((b) => (genreByIsbn.has(b.bookid) ? { ...b, category: genreByIsbn.get(b.bookid) || b.category } : b));
      setUserReadBooks(uniqueBooks);

      // 1. 이번 달 / 지난달 권수(서버 요약, 한국 날짜 기준)
      const thisCount = summary.thisMonthCount;
      const diff = thisCount - summary.lastMonthCount;
      setThisMonthCount(thisCount);
      setTotalReadCount(summary.totalCount);

      if (diff > 0) {
        setPrevMonthDiffText(`▲ 지난달보다 +${diff}권`);
      } else if (diff < 0) {
        setPrevMonthDiffText(`▼ 지난달보다 ${diff}권`);
      } else {
        setPrevMonthDiffText("지난달과 동일");
      }

      // 2. 독서왕 레벨
      const totalCount = summary.totalCount;
      if (totalCount <= 5) setReadingKingLevelText("독서 초보 Lv.1");
      else if (totalCount <= 15) setReadingKingLevelText("독서 새싹 Lv.2");
      else if (totalCount <= 30) setReadingKingLevelText("독서가 Lv.3");
      else if (totalCount <= 50) setReadingKingLevelText("독서왕 Lv.4");
      else setReadingKingLevelText("대독서가 Lv.5");

      // 3. 선호 장르(분류를 확인한 최근 책 기준)
      const genreCounts: Record<string, number> = {};
      genreByIsbn.forEach((category) => {
        const genre = mapCategoryToGenre(category);
        genreCounts[genre] = (genreCounts[genre] || 0) + 1;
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
      records.forEach((r) => {
        if (!r.readDate) return;
        const d = new Date(r.readDate);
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

      // 5. AI 독서코치 추천 요청(기록이 있을 때만 서버 분석)
      fetchAICoachRecommendation(totalCount > 0 ? uniqueBooks : []);

      // 6. 가장 많이 읽은 장르로 추천 도서 불러오기
      const topGenre = sortedGenres.length > 0 ? sortedGenres[0].label : "그림책";
      loadAnalysisBooks(topGenre);
    } catch (err) {
      logWarn("fetchUserReadBooks error:", err);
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
      loadAnalysisBooks(selectedCoachCategory);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCoachCategory]);

  const [aiKeywords, setAiKeywords] = useState<string[]>([]);

  const getReadingAnalysis = async () => {
    if (userReadBooks.length === 0 || !activeChild) return;
    setReadingAnalysisLoading(true);
    setReadingAnalysisResult("");
    setAiKeywords([]);
    const trackBase = { read_book_count: userReadBooks.length, has_observations: userReadBooks.slice(0, 5).some((b) => b._observation && Object.keys(b._observation).length > 0) };
    trackEvent("reading_analysis_run", { status: "start", ...trackBase });

    try {
      // 화면을 열 때 받은 분석이 있으면 그대로 쓴다(서버는 결과를 저장하지 않고, 경로마다 회원당 10분 20회)
      const childKey = String(activeChild.id);
      const result = analysisCache?.childId === childKey ? analysisCache.result : await analyzeReading(activeChild.id);
      setAnalysisCache({ childId: childKey, result });
      setReadingAnalysisResult(result.summary);
      setAiKeywords(result.keywords);
      trackEvent("reading_analysis_run", { status: "complete", ...trackBase });
    } catch (error) {
      const message =
        error instanceof ApiError && error.code === "no_read_books"
          ? "아직 분석할 독서 기록이 없어요. 책을 읽고 기록을 남겨 주세요."
          : error instanceof ApiError && (error.status === 429 || error.status === 503)
            ? "분석 요청이 많거나 잠시 연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요."
            : "오류가 발생했습니다.";
      setReadingAnalysisResult(message);
      trackEvent("reading_analysis_run", { status: "error", ...trackBase });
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
