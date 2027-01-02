import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { Book } from "@shared/types";
import { ApiError, apiErrorMessage } from "@shared/lib/api";
import { pickObservation, createReadBook, listReadBooks } from "@shared/api/children";
import { addScrap, bookFromApi, createReview, getBookLibraries, isScrapped as fetchIsScrapped, listReviews, removeScrap } from "@shared/api/books";
import type { ReviewListResponse } from "@shared/api/schema";
import { haptic } from "@shared/lib/native";
import { trackEvent } from "@shared/lib/analytics";
import { useToast } from "@shared/ui/Toast";
import Skeleton from "@shared/ui/Skeleton";
import ConfirmDialog from "@shared/ui/ConfirmDialog";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import ChildSelectionModal from "@features/children/ChildSelectionModal";
import LibraryDetailModal from "@features/books/LibraryDetailModal";
import { fetchBookDetail } from "@features/books/bookSources";
import BookInfoHero from "@features/books/BookInfoHero";
import LibraryHoldingsSection from "@features/books/LibraryHoldingsSection";
import ReviewSection from "@features/books/ReviewSection";
import Yes24Attribution from "@features/books/Yes24Attribution";
import { summarizeLoanState, type LibraryStatusDetail } from "@features/books/libraryStatus";
import { libraryStatusFromApi, useLibraryRegion } from "@features/books/libraryRegion";

// 웹 sessionStorage 대체: 앱 실행 동안만 유지하는 도서관 소장 상태 캐시(책·동네별)
type LibraryResult = { status: "ok" | "none" | "unavailable"; baseDate: string; statuses: LibraryStatusDetail[] };
const libStatusCache = new Map<string, LibraryResult>();

type RecordData = { rating?: number; difficulty_rating?: "쉬움" | "적당" | "어려움"; reading_time_minutes?: number; observations?: Record<string, string> };

/** 도서 정보 화면(`/book?id=`): 표지·저장·읽었어요, 우리동네 도서관 소장 현황, 독자 리뷰 */
export default function BookDetailContent() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const bookId = (Array.isArray(params.id) ? params.id[0] : params.id) || "";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();

  const [book, setBook] = useState<Book | null>(null);
  const [reviews, setReviews] = useState<ReviewListResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const { user, children, activeChild: contextActiveChild } = useAuth();
  const [libraryRegion] = useLibraryRegion();

  // 도서관 소장 현황
  const [libraryStatus, setLibraryStatus] = useState<LibraryStatusDetail[]>([]);
  const [libraryResult, setLibraryResult] = useState<Omit<LibraryResult, "statuses"> | null>(null);
  const [libraryStatusLoading, setLibraryStatusLoading] = useState(false);
  const [selectedLibraryModal, setSelectedLibraryModal] = useState<LibraryStatusDetail | null>(null);
  const [showLibraryModal, setShowLibraryModal] = useState(false);

  const { openLoginModal } = useLoginModal();
  const userChildren = user ? children : [];
  const activeChild = contextActiveChild || (children.length > 0 ? children[0] : null);

  // 저장/읽음 상태
  const [isScrapped, setIsScrapped] = useState(false);
  const [isRead, setIsRead] = useState(false);
  const [showChildModal, setShowChildModal] = useState(false);
  const [showNoChildDialog, setShowNoChildDialog] = useState(false);
  const lastTrackedBookIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!book) return;
    const trackedId = String(book.bookid || book.id || bookId);
    if (!trackedId || lastTrackedBookIdRef.current === trackedId) return;
    lastTrackedBookIdRef.current = trackedId;
    trackEvent("book_view", {
      book_id: trackedId,
      book_category: book.category || "기타",
      has_purchase_link: Boolean(book.purchaseUrl),
    });
  }, [book, bookId]);

  /** 서평은 ISBN-13 기준. 로그인해야 볼 수 있다(키즈 API 는 모두 로그인 필요) */
  const fetchReviews = async (isbn13: string) => {
    if (!user || !/^\d{13}$/.test(isbn13)) {
      setReviews(null);
      return;
    }
    try {
      setReviews(await listReviews(isbn13, { limit: 50 }));
    } catch (err) {
      console.warn("Review fetch failed:", err instanceof ApiError ? `${err.status} ${err.code}` : err);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const fetchBook = async () => {
      if (!bookId || bookId === "placeholder") {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // 키즈 분류(어린이·유아·초등·청소년)가 아닌 책은 서버가 404 로 막는다.
        // 로그인 전이나 서버 장애 때는 공개 상세를 같은 분류 규칙으로 걸러 보여 준다
        const detail = await fetchBookDetail(bookId, !!user);
        if (cancelled) return;
        if (!detail) {
          setBook(null);
          return;
        }
        setBook(bookFromApi(detail));
        fetchReviews(detail.isbn13);
      } catch (err) {
        if (cancelled) return;
        if (!(err instanceof ApiError && err.isNotFound)) console.warn("Book fetch failed:", err instanceof ApiError ? `${err.status} ${err.code}` : err);
        setBook(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchBook();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, user]);

  const bookIsbn = book ? String(book.bookid || book.id) : "";

  // 저장/읽음 상태 확인
  useEffect(() => {
    if (!user || !book || !/^\d{13}$/.test(bookIsbn)) return;
    let cancelled = false;

    (async () => {
      // 1. 찜 여부
      try {
        const scrapped = await fetchIsScrapped(bookIsbn);
        if (!cancelled) setIsScrapped(scrapped);
      } catch (scrapErr) {
        console.warn("Error checking scrap status:", scrapErr instanceof ApiError ? `${scrapErr.status} ${scrapErr.code}` : scrapErr);
      }

      // 2. 읽음 여부(선택한 자녀 기준)
      if (!activeChild?.id) return;
      try {
        const read = await listReadBooks(activeChild.id, { isbn13: bookIsbn, limit: 1 });
        if (!cancelled) setIsRead(read.items.length > 0);
      } catch (readErr) {
        console.warn("Error checking read status:", readErr instanceof ApiError ? `${readErr.status} ${readErr.code}` : readErr);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, book, bookIsbn, activeChild?.id]);

  // 우리 동네 도서관 소장 현황(공개 API, 로그인 없이 동작)
  useEffect(() => {
    const regionCode = libraryRegion?.subRegionCode;
    if (!book || !regionCode || !/^\d{13}$/.test(bookIsbn)) {
      setLibraryStatus([]);
      setLibraryResult(null);
      setLibraryStatusLoading(false);
      return;
    }

    const cacheKey = `${bookIsbn}_${regionCode}`;
    const cached = libStatusCache.get(cacheKey);
    if (cached) {
      setLibraryStatus(cached.statuses);
      setLibraryResult({ status: cached.status, baseDate: cached.baseDate });
      setLibraryStatusLoading(false);
      return;
    }

    let cancelled = false;
    setLibraryStatusLoading(true);
    (async () => {
      try {
        const res = await getBookLibraries(bookIsbn, regionCode);
        const result: LibraryResult = { status: res.status, baseDate: res.baseDate, statuses: res.libraries.map(libraryStatusFromApi) };
        if (res.status !== "unavailable") libStatusCache.set(cacheKey, result);
        if (cancelled) return;
        setLibraryStatus(result.statuses);
        setLibraryResult({ status: result.status, baseDate: result.baseDate });
      } catch (err) {
        console.warn("Library holding fetch error:", err instanceof ApiError ? `${err.status} ${err.code}` : err);
        if (cancelled) return;
        setLibraryStatus([]);
        setLibraryResult({ status: "unavailable", baseDate: "" });
      } finally {
        if (!cancelled) setLibraryStatusLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [book, bookIsbn, libraryRegion?.subRegionCode]);

  const handleScrap = async () => {
    if (!user) return openLoginModal();
    if (!book) return;

    haptic("light");

    const isbn = bookIsbn;
    const nextScrap = !isScrapped;
    setIsScrapped(nextScrap);

    try {
      // 책 정보는 서버가 ISBN 으로 채운다(옛 ensure_book 불필요). 이미 그 상태여도 204
      if (nextScrap) {
        await addScrap(isbn);
        toast.success("책을 찜 목록에 저장했습니다!");
      } else {
        await removeScrap(isbn);
        toast.success("찜하기를 취소했습니다.");
      }
      trackEvent("book_scrap", {
        book_id: isbn,
        book_category: book.category || "기타",
        action: nextScrap ? "add" : "remove",
      });
    } catch (err) {
      setIsScrapped(!nextScrap);
      toast.error(apiErrorMessage(err, "찜하기 처리에 실패했습니다."));
    }
  };

  const handleMarkRead = async () => {
    if (!user) return openLoginModal();
    haptic("light");
    if (userChildren.length === 0) {
      // 웹의 토스트 액션 버튼 대신 확인 창으로 마이페이지 이동을 안내
      setShowNoChildDialog(true);
      return;
    }

    setShowChildModal(true);
  };

  const handleChildSelect = async (childId: string, recordData?: RecordData) => {
    if (!book || !user) return;

    haptic("medium");

    try {
      // 읽은 시각·책 정보(제목·표지)는 서버가 정하고 채운다
      await createReadBook(childId, {
        isbn13: bookIsbn,
        rating: recordData?.rating || null,
        difficultyRating: recordData?.difficulty_rating || null,
        readingTimeMinutes: recordData?.reading_time_minutes ?? null,
        observation: pickObservation(recordData?.observations) ?? null,
      });

      trackEvent("reading_log_create", {
        source: "book_detail",
        book_id: bookIsbn,
        book_category: book.category || "기타",
        has_rating: Boolean(recordData?.rating),
        difficulty_rating: recordData?.difficulty_rating || "none",
      });
      toast.success("읽은 책으로 기록되었습니다!");
      setIsRead(true);
      setShowChildModal(false);
    } catch (err) {
      // 같은 자녀·같은 책은 409 duplicate_record
      if (err instanceof ApiError && err.code === "duplicate_record") {
        toast.info("이미 이 아이의 읽은 책으로 기록되어 있어요.");
        setIsRead(true);
        setShowChildModal(false);
        return;
      }
      if (err instanceof ApiError && err.code === "book_not_found") {
        toast.error("예스24에서 이 책 정보를 찾지 못해 기록할 수 없어요.");
        return;
      }
      toast.error(apiErrorMessage(err, "저장 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요."));
    }
  };

  /** 리뷰 등록. 성공 여부를 반환합니다. */
  const submitReview = async (rating: number, text: string): Promise<boolean> => {
    if (!user) {
      openLoginModal();
      return false;
    }
    if (!rating || !text) return false;

    try {
      await createReview(bookIsbn, { rating, reviewText: text.slice(0, 1000) });
    } catch (err) {
      if (err instanceof ApiError && err.code === "already_reviewed") toast.info("이 책에는 이미 리뷰를 남기셨어요.");
      else toast.error("리뷰 작성 실패: " + apiErrorMessage(err));
      return false;
    }
    trackEvent("book_review_create", {
      book_id: bookIsbn,
      rating,
    });
    fetchReviews(bookIsbn);
    return true;
  };

  const loanState = useMemo(() => summarizeLoanState(libraryStatus), [libraryStatus]);

  const handleSelectLibrary = (status: LibraryStatusDetail) => {
    trackEvent("library_holding_click", {
      book_id: String(book?.bookid || book?.id || bookId),
      loan_status: status.hasBook === "N" ? "not_held" : status.loanAvailable === "Y" ? "loanable" : "checked_out",
    });
    setSelectedLibraryModal(status);
    setShowLibraryModal(true);
  };

  return (
    <View className="flex-1 bg-white">
      <View className="flex-row items-center justify-between border-b border-[#E6E6E6] bg-white px-5 pb-4" style={{ paddingTop: 16 + insets.top }}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          accessibilityRole="button"
          accessibilityLabel="뒤로가기"
          className="-ml-3 h-11 w-11 items-center justify-center active:scale-95"
        >
          <ChevronLeft size={24} color="#1A1A1A" />
        </Pressable>
        <Text className="text-[16px] font-bold text-ink">도서 정보</Text>
        <View className="w-8" />
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 40 + insets.bottom }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {loading && !book ? (
          <View className="px-5 pt-8" accessibilityState={{ busy: true }}>
            <View className="flex-row gap-5">
              <Skeleton className="h-[193px] w-[148px] rounded-[9px]" />
              <View className="flex-1 gap-3 pt-2">
                <View className="flex-row items-center justify-between">
                  <Skeleton className="h-7 w-20 rounded-full" />
                  <Skeleton className="h-7 w-16 rounded-full" />
                </View>
                <Skeleton className="h-12 w-full rounded-xl" />
                <Skeleton className="h-4 w-1/2 rounded-full" />
              </View>
            </View>
            <View className="mt-5 flex-row gap-2.5">
              <Skeleton className="h-12 flex-1 rounded-2xl" />
              <Skeleton className="h-12 rounded-2xl" style={{ flex: 1.4 }} />
            </View>
          </View>
        ) : book ? (
          <>
            <BookInfoHero book={book} loanState={loanState} isScrapped={isScrapped} isRead={isRead} onScrap={handleScrap} onMarkRead={handleMarkRead} />
            <LibraryHoldingsSection
              regionLabel={libraryRegion?.label ?? null}
              loading={libraryStatusLoading}
              resultStatus={libraryResult?.status ?? null}
              baseDate={libraryResult?.baseDate}
              statuses={libraryStatus}
              onRegisterRegion={() => router.push("/mypage")}
              onSelect={handleSelectLibrary}
            />
            <ReviewSection data={reviews} isLoggedIn={!!user} onLogin={openLoginModal} onSubmit={submitReview} />
            <Yes24Attribution className="pb-2" />
          </>
        ) : (
          <Text className="p-10 text-center font-bold text-gray-400">도서 정보를 찾을 수 없습니다.</Text>
        )}
      </ScrollView>

      <ChildSelectionModal isOpen={showChildModal} onClose={() => setShowChildModal(false)} childrenList={userChildren} onSelect={handleChildSelect} />

      <LibraryDetailModal
        isOpen={showLibraryModal}
        onClose={() => setShowLibraryModal(false)}
        bookTitle={book?.title || ""}
        bookAuthor={book?.author}
        bookIsbn={book?.bookid || book?.id}
        status={selectedLibraryModal}
      />

      <ConfirmDialog
        open={showNoChildDialog}
        title="먼저 자녀 프로필을 등록해주세요."
        confirmLabel="마이페이지 이동"
        onCancel={() => setShowNoChildDialog(false)}
        onConfirm={() => {
          setShowNoChildDialog(false);
          router.push("/mypage");
        }}
      />
    </View>
  );
}
