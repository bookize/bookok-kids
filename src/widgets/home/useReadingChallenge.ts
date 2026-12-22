import { useEffect, useState } from "react";
import type { AuthUser } from "@shared/lib/firebase";
import type { Child } from "@shared/types";
import { supabase } from "@shared/lib/supabase";
import { trackEvent } from "@shared/lib/analytics";
import { useToast } from "@shared/ui/Toast";

/** '독서왕' 뱃지 획득에 필요한 연속 독서 일수 */
export const READING_KING_DAYS = 5;

// 로컬 날짜 YYYY-MM-DD
const getLocalDateString = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/** 홈 독서 챌린지: 연속 독서일·뱃지 계산, 빠른 선택 도서, 오늘 기록 저장 (웹 HomeContent 로직 그대로) */
export function useReadingChallenge(user: AuthUser | null, activeChild: Child | null) {
  const toast = useToast();
  const [isChallengeModalOpen, setIsChallengeModalOpen] = useState(false);
  const [consecutiveDays, setConsecutiveDays] = useState(0);
  const [hasReadToday, setHasReadToday] = useState(false);
  const [obtainedBadges, setObtainedBadges] = useState<string[]>([]);
  const [showCongrats, setShowCongrats] = useState(false);
  const [challengeBookTitle, setChallengeBookTitle] = useState("");
  const [challengeReview, setChallengeReview] = useState("");
  const [quickPickBooks, setQuickPickBooks] = useState<string[]>([]);
  const [hasReadBooks, setHasReadBooks] = useState<boolean>(false);

  // 챌린지 모달용 빠른 선택 도서 (찜 + 최근 읽은 책)
  useEffect(() => {
    if (isChallengeModalOpen && user) {
      const fetchQuickPick = async () => {
        const titles = new Set<string>();
        try {
          const { data: scraps } = await supabase.from("book_scraps").select("title").eq("user_id", user.id).limit(6);
          if (scraps) scraps.forEach((s) => s.title && titles.add(s.title));

          if (activeChild) {
            const { data: readData } = await supabase
              .from("read_books")
              .select("observation_data, books(title)")
              .eq("child_id", activeChild.id)
              .order("read_date", { ascending: false })
              .limit(6);
            if (readData) {
              type QuickPickRow = {
                books?: { title?: string } | { title?: string }[] | null;
                observation_data?: { book_title?: string } | null;
              };
              (readData as QuickPickRow[]).forEach((r) => {
                const bookObj = Array.isArray(r.books) ? r.books[0] : r.books;
                const t = bookObj?.title || r.observation_data?.book_title;
                if (t) titles.add(t);
              });
            }
          }
        } catch (e) {
          console.warn("Failed to fetch quick pick books:", e);
        }
        setQuickPickBooks(Array.from(titles));
      };
      fetchQuickPick();
    }
  }, [isChallengeModalOpen, user, activeChild]);

  useEffect(() => {
    const resetAll = () => {
      setConsecutiveDays(0);
      setHasReadToday(false);
      setChallengeBookTitle("");
      setChallengeReview("");
      setObtainedBadges([]);
    };

    const fetchChallengeData = async () => {
      if (!user || !activeChild) {
        resetAll();
        return;
      }

      try {
        const { data, error } = await supabase.from("read_books").select("read_date, observation_data").eq("child_id", activeChild.id).order("read_date", { ascending: false });

        if (error) throw error;

        if (!data || data.length === 0) {
          setHasReadBooks(false);
          resetAll();
          return;
        }

        setHasReadBooks(true);
        const localDates = Array.from(new Set(data.map((r) => getLocalDateString(new Date(r.read_date))))).sort((a, b) => b.localeCompare(a));

        if (localDates.length === 0) {
          resetAll();
          return;
        }

        const todayStr = getLocalDateString(new Date());
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = getLocalDateString(yesterday);

        const newestDateStr = localDates[0];
        const readToday = newestDateStr === todayStr;
        const readYesterday = newestDateStr === yesterdayStr;

        let streak = 0;
        if (readToday || readYesterday) {
          const expectedDate = new Date();
          if (!readToday) expectedDate.setDate(expectedDate.getDate() - 1);

          for (const dateStr of localDates) {
            const currentExpectedStr = getLocalDateString(expectedDate);
            if (dateStr === currentExpectedStr) {
              streak++;
              expectedDate.setDate(expectedDate.getDate() - 1);
            } else if (dateStr < currentExpectedStr) {
              break;
            }
          }
        }

        setConsecutiveDays(streak);
        setHasReadToday(readToday);

        const badges: string[] = [];
        if (streak >= 3) badges.push("새싹 독서가");
        if (streak >= READING_KING_DAYS) badges.push("독서왕");
        setObtainedBadges(badges);

        if (readToday) {
          const todayRecord = data.find((r) => getLocalDateString(new Date(r.read_date)) === todayStr);
          if (todayRecord && todayRecord.observation_data) {
            const obs = todayRecord.observation_data as { book_title?: string; review?: string };
            setChallengeBookTitle(obs.book_title || "오늘 읽은 책");
            setChallengeReview(obs.review || "독서 기록이 완료되었습니다.");
          } else {
            setChallengeBookTitle("오늘 읽은 책");
            setChallengeReview("독서 기록이 완료되었습니다.");
          }
        } else {
          setChallengeBookTitle("");
          setChallengeReview("");
        }
      } catch (err) {
        console.error("Error fetching challenge data:", err);
      }
    };

    fetchChallengeData();
  }, [user, activeChild]);

  const closeChallengeModal = () => {
    setIsChallengeModalOpen(false);
    setShowCongrats(false);
  };

  /** 오늘의 독서 완료 기록 */
  const submitChallenge = async () => {
    if (hasReadToday) return;
    if (!challengeBookTitle.trim() || !challengeReview.trim()) {
      toast.error("읽은 책 제목과 짧은 소감을 입력해주세요!");
      return;
    }

    try {
      // 1. read_books 저장 (책 마스터(books)와 연결되지 않는 직접 입력 기록이라 book_id는 null)
      if (user && activeChild) {
        const { error } = await supabase.from("read_books").insert({
          user_id: user.id,
          child_id: activeChild.id,
          book_id: null,
          read_date: new Date().toISOString(),
          observation_data: {
            book_title: challengeBookTitle,
            review: challengeReview,
            is_challenge: true,
          },
        });
        if (error) throw error;
      }
    } catch (e) {
      // 저장에 실패했는데 완료로 보이면 기록이 사라지므로, 상태를 바꾸지 않고 안내한다
      console.error("Challenge record save failed:", e);
      toast.error("독서 기록을 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
      return;
    }

    // 2. 상태 갱신
    const nextDays = consecutiveDays + 1;
    trackEvent("reading_log_create", {
      source: "home_challenge",
      has_rating: false,
      streak_days: nextDays,
    });
    setConsecutiveDays(nextDays);
    setHasReadToday(true);
    setHasReadBooks(true);
    toast.success("오늘의 독서 챌린지 기록이 완료되었습니다!");

    if (nextDays >= READING_KING_DAYS && !obtainedBadges.includes("독서왕")) {
      setObtainedBadges((prev) => [...prev, "독서왕"]);
      setShowCongrats(true);
    }
  };

  return {
    isChallengeModalOpen,
    openChallengeModal: () => setIsChallengeModalOpen(true),
    closeChallengeModal,
    consecutiveDays,
    hasReadToday,
    hasReadBooks,
    showCongrats,
    challengeBookTitle,
    setChallengeBookTitle,
    challengeReview,
    setChallengeReview,
    quickPickBooks,
    submitChallenge,
  };
}

export type ReadingChallenge = ReturnType<typeof useReadingChallenge>;
