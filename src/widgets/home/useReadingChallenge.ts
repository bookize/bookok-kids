import { useEffect, useState } from "react";
import type { AuthUser } from "@shared/lib/firebase";
import type { Child } from "@shared/types";
import { ApiError, apiErrorMessage } from "@shared/lib/api";
import { createReadBook, getReadBookSummary, listReadBooks, readBookTitle } from "@shared/api/children";
import { listScraps } from "@shared/api/books";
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
          const scraps = await listScraps({ limit: 6 });
          scraps.items.forEach((s) => s.book.title && titles.add(s.book.title));

          if (activeChild) {
            const readData = await listReadBooks(activeChild.id, { limit: 6 });
            readData.items.forEach((r) => {
              const t = readBookTitle(r);
              if (t) titles.add(t);
            });
          }
        } catch (e) {
          console.warn("Failed to fetch quick pick books:", e instanceof ApiError ? `${e.status} ${e.code}` : e);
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
        // 요약의 readDates: 최근 90일 동안 기록이 있는 한국 날짜(YYYY-MM-DD)
        const summary = await getReadBookSummary(activeChild.id);

        if (summary.totalCount === 0) {
          setHasReadBooks(false);
          resetAll();
          return;
        }

        setHasReadBooks(true);
        const localDates = Array.from(new Set(summary.readDates)).sort((a, b) => b.localeCompare(a));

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
          const recent = await listReadBooks(activeChild.id, { limit: 10 });
          const todayRecord = recent.items.find((r) => getLocalDateString(new Date(r.readDate)) === todayStr);
          if (todayRecord) {
            setChallengeBookTitle(readBookTitle(todayRecord) || "오늘 읽은 책");
            setChallengeReview(todayRecord.challengeReview || "독서 기록이 완료되었습니다.");
          } else {
            setChallengeBookTitle("오늘 읽은 책");
            setChallengeReview("독서 기록이 완료되었습니다.");
          }
        } else {
          setChallengeBookTitle("");
          setChallengeReview("");
        }
      } catch (err) {
        console.warn("Error fetching challenge data:", err instanceof ApiError ? `${err.status} ${err.code}` : err);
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
      // 1. 오늘의 챌린지 기록(책 없이 제목·감상만, 자녀마다 한국 날짜로 하루 한 번). 읽은 시각은 서버가 정한다
      if (user && activeChild) {
        await createReadBook(activeChild.id, { challenge: { title: challengeBookTitle.trim().slice(0, 300), review: challengeReview.trim().slice(0, 500) } });
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "challenge_already_done") {
        setHasReadToday(true);
        toast.info("오늘의 독서 챌린지는 이미 기록했어요.");
        return;
      }
      // 저장에 실패했는데 완료로 보이면 기록이 사라지므로, 상태를 바꾸지 않고 안내한다
      toast.error(apiErrorMessage(e, "독서 기록을 저장하지 못했어요. 잠시 후 다시 시도해주세요."));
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
