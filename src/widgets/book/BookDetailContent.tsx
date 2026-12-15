import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { Book, Review } from "@shared/types";
import { supabase, supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import { safeFetch } from "@shared/lib/api";
import { haptic } from "@shared/lib/native";
import { trackEvent } from "@shared/lib/analytics";
import { useToast } from "@shared/ui/Toast";
import Skeleton from "@shared/ui/Skeleton";
import ConfirmDialog from "@shared/ui/ConfirmDialog";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import ChildSelectionModal from "@features/children/ChildSelectionModal";
import LibraryDetailModal from "@features/books/LibraryDetailModal";
import BookInfoHero from "@features/books/BookInfoHero";
import LibraryHoldingsSection from "@features/books/LibraryHoldingsSection";
import ReviewSection from "@features/books/ReviewSection";
import Yes24Attribution from "@features/books/Yes24Attribution";
import { summarizeLoanState, type LibraryStatusDetail } from "@features/books/libraryStatus";

// 웹 sessionStorage 대체: 앱 실행 동안만 유지하는 도서관 소장 상태 캐시
const libStatusCache = new Map<string, LibraryStatusDetail[]>();

type RecordData = { rating?: number; difficulty_rating?: "쉬움" | "적당" | "어려움"; reading_time_minutes?: number; observations?: Record<string, string> };

/** 도서 정보 화면(`/book?id=`): 표지·저장·읽었어요, 우리동네 도서관 소장 현황, 독자 리뷰 */
export default function BookDetailContent() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const bookId = (Array.isArray(params.id) ? params.id[0] : params.id) || "";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();

  const [book, setBook] = useState<Book | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const { user, children, userProfile, activeChild: contextActiveChild } = useAuth();

  // 도서관 소장 현황
  const [libraryStatus, setLibraryStatus] = useState<LibraryStatusDetail[]>([]);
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

  const fetchReviews = async () => {
    const { data } = await supabase.from("reviews").select("*, profiles(nickname)").eq("book_id", bookId).order("created_at", { ascending: false });
    if (data) setReviews(data as unknown as Review[]);
  };

  useEffect(() => {
    let cancelled = false;

    const fetchBook = async () => {
      if (!bookId || bookId === "placeholder") {
        setLoading(false);
        return;
      }

      setLoading(true);
      let success = false;

      // 1. 우선: Edge Function 경유 YES24 상세 조회
      try {
        const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: supabaseAnonKey,
          },
          body: JSON.stringify({ itemId: bookId, apiType: "ItemLookUp" }),
        });

        if (response.ok) {
          const data = await response.json();
          if (data && data.item) {
            const rawItem = data.item;
            const formattedBook: Book = {
              id: rawItem.isbn13 || rawItem.isbn || bookId,
              bookid: rawItem.isbn13 || rawItem.isbn || bookId,
              title: rawItem.title?.split(" - ")?.[0] || rawItem.title,
              author:
                rawItem.author
                  ?.replace(/\s*\(지은이\)|\s*\(그림\)|\s*\(글\)/g, "")
                  ?.split(",")?.[0]
                  ?.trim() ||
                rawItem.author ||
                "저자 미상",
              imgsrc: rawItem.cover,
              category: rawItem.categoryName?.split(">")?.[1]?.trim() || rawItem.categoryName || "기타",
              description: rawItem.description || data.description || "",
              toc: rawItem.toc || data.toc || "",
              pubDate: rawItem.pubDate || "",
              publisher: rawItem.publisher || "",
              purchaseUrl: rawItem.buyLink || undefined,
            };

            if (!cancelled) {
              setBook(formattedBook);
              setLoading(false);
            }
            success = true;
          }
        }
      } catch (err) {
        console.warn("YES24 API fetch failed, trying Supabase fallback:", err);
      }

      // 2. 대체: YES24 조회 실패 시 Supabase books 조회
      if (!success) {
        try {
          const { data: sbBookByIsbn, error: isbnError } = await supabase.from("books").select("*").eq("bookid", bookId).maybeSingle();
          if (sbBookByIsbn && !isbnError) {
            if (!cancelled) {
              setBook(sbBookByIsbn);
              setLoading(false);
            }
            success = true;
          }

          if (!success && /^\d+$/.test(bookId)) {
            const { data: sbBookById, error: idError } = await supabase.from("books").select("*").eq("id", bookId).maybeSingle();
            if (sbBookById && !idError) {
              if (!cancelled) {
                setBook(sbBookById);
                setLoading(false);
              }
              success = true;
            }
          }
        } catch (dbErr) {
          console.error("Supabase fallback fetch book error:", dbErr);
        } finally {
          if (!cancelled) {
            if (!success) setBook(null);
            setLoading(false);
          }
        }
      }
    };

    fetchBook();
    fetchReviews();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, user]);

  // 저장/읽음 상태 확인
  useEffect(() => {
    if (!user || !book) return;

    const checkInteractions = async () => {
      const isbn = String(book.bookid || book.id || bookId);

      // 1. 찜 여부
      try {
        const { data: scrapData } = await supabase.from("book_scraps").select("id").eq("user_id", user.id).eq("isbn", isbn).maybeSingle();
        setIsScrapped(!!scrapData);
      } catch (scrapErr) {
        console.warn("Error checking scrap status:", scrapErr);
      }

      // 2. 읽음 여부
      try {
        // books 에 등록된 정수 id 확인
        const { data: existingBook } = await supabase.from("books").select("id").eq("bookid", isbn).maybeSingle();

        if (existingBook) {
          let query = supabase.from("read_books").select("id").eq("book_id", existingBook.id).eq("user_id", user.id);
          if (activeChild?.id) {
            query = query.eq("child_id", activeChild.id);
          }
          const { data: readData } = await query.limit(1);

          if (readData && readData.length > 0) {
            setIsRead(true);
            return;
          }
        }

        // observation_data 의 isbn 으로 한 번 더 확인
        let metaQuery = supabase.from("read_books").select("id").eq("user_id", user.id).contains("observation_data", { book_isbn: isbn });
        if (activeChild?.id) {
          metaQuery = metaQuery.eq("child_id", activeChild.id);
        }
        const { data: readByMeta } = await metaQuery.limit(1);

        if (readByMeta && readByMeta.length > 0) {
          setIsRead(true);
        }
      } catch (readErr) {
        console.warn("Error checking read status:", readErr);
      }
    };

    checkInteractions();
  }, [user, book, bookId, activeChild?.id]);

  // 자주 가는 도서관 소장 현황
  useEffect(() => {
    const checkLibraryHoldings = async () => {
      const rawLibs = userProfile?.favorite_libraries;
      const favoriteLibs = Array.isArray(rawLibs) ? rawLibs : [];

      if (!book || favoriteLibs.length === 0) {
        setLibraryStatus([]);
        setLibraryStatusLoading(false);
        return;
      }

      const isbn = book.id || book.bookid || bookId;
      const libCodes = favoriteLibs.map((l) => l.libCode).join(",");
      const cacheKey = `book_lib_status_${isbn}_${libCodes}`;

      // 캐시가 있으면 바로 표시
      const cached = libStatusCache.get(cacheKey);
      if (cached && cached.length > 0) {
        setLibraryStatus(cached);
        setLibraryStatusLoading(false);
        return;
      }

      setLibraryStatusLoading(true);
      try {
        const response = await safeFetch(`${supabaseUrl}/functions/v1/library`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${supabaseAnonKey}`,
          },
          body: JSON.stringify({ apiType: "book-status", isbn: isbn, libCodes: libCodes }),
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();

        // 결과에 도서관 이름을 붙인다
        const statusResults: LibraryStatusDetail[] = (data.results || []).map((result: { libCode: string; hasBook?: string; loanAvailable?: string }) => {
          const libInfo = favoriteLibs.find((l) => String(l.libCode) === String(result.libCode));
          return {
            libCode: result.libCode,
            libName: libInfo?.libName || "알 수 없는 도서관",
            hasBook: result.hasBook || "N",
            loanAvailable: result.loanAvailable || "N",
          };
        });

        setLibraryStatus(statusResults);
        libStatusCache.set(cacheKey, statusResults);
      } catch (err) {
        console.error("Library holding fetch error:", err);
        // 스켈레톤에 머물지 않도록 기본 상태로 대체
        const fallbackResults = favoriteLibs.map((lib) => ({
          libCode: lib.libCode,
          libName: lib.libName,
          hasBook: "N",
          loanAvailable: "N",
        }));
        setLibraryStatus(fallbackResults);
      } finally {
        setLibraryStatusLoading(false);
      }
    };

    checkLibraryHoldings();
  }, [userProfile, book, bookId]);

  // 책이 books 에 없으면 등록하고 정수 id 를 돌려준다
  const ensureBookInDB = async (): Promise<number | null> => {
    if (!book) return null;
    const bookIsbn = String(book.bookid || book.id || bookId);

    // 1. bookid(ISBN)로 확인
    const { data: existingBook } = await supabase.from("books").select("id").eq("bookid", bookIsbn).maybeSingle();
    if (existingBook) return Number(existingBook.id);

    // 2. 숫자 id 면 id 로 확인
    if (/^\d+$/.test(bookIsbn)) {
      const { data: existingById } = await supabase.from("books").select("id").eq("id", Number(bookIsbn)).maybeSingle();
      if (existingById) return Number(existingById.id);
    }

    // 3. books 의 INSERT 는 관리자 전용 RLS 라 일반 사용자는 등록 함수(ensure_book)를 통해 등록한다
    const { data: newId, error: rpcError } = await supabase.rpc("ensure_book", {
      p_bookid: bookIsbn,
      p_title: book.title,
      p_author: book.author || "저자 미상",
      p_imgsrc: book.imgsrc || "",
      p_category: book.category || "기타",
      p_description: book.description || "",
      p_pubdate: book.pubDate || null,
      p_publisher: book.publisher || null,
    });

    if (rpcError || newId == null) {
      console.warn("Failed to ensure book in DB:", rpcError);
      return null;
    }
    return Number(newId);
  };

  const handleScrap = async () => {
    if (!user) return openLoginModal();
    if (!book) return;

    haptic("light");

    const isbn = String(book.bookid || book.id || bookId);
    const nextScrap = !isScrapped;
    setIsScrapped(nextScrap);

    try {
      if (nextScrap) {
        const dbBookId = await ensureBookInDB();
        const { error } = await supabase.from("book_scraps").upsert(
          {
            user_id: user.id,
            book_id: dbBookId,
            isbn: isbn,
            title: book.title,
            author: book.author || "",
            imgsrc: book.imgsrc || "",
            category: book.category || "기타",
          },
          { onConflict: "user_id,isbn" },
        );
        if (error) throw error;
        toast.success("책을 찜 목록에 저장했습니다!");
      } else {
        const { error } = await supabase.from("book_scraps").delete().eq("user_id", user.id).eq("isbn", isbn);
        if (error) throw error;
        toast.success("찜하기를 취소했습니다.");
      }
      trackEvent("book_scrap", {
        book_id: isbn,
        book_category: book.category || "기타",
        action: nextScrap ? "add" : "remove",
      });
    } catch (err) {
      console.error("Scrap error:", err);
      setIsScrapped(!nextScrap);
      toast.error("찜하기 처리에 실패했습니다.");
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

    // 책 정보가 books 에 없으면 독서 기록(book_id 필수)을 저장할 수 없으므로 미리 확인
    if ((await ensureBookInDB()) == null) {
      toast.error("책 정보를 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
      return;
    }
    setShowChildModal(true);
  };

  const handleChildSelect = async (childId: string, recordData?: RecordData) => {
    if (!book || !user) return;

    haptic("medium");

    try {
      const dbBookId = await ensureBookInDB();
      if (dbBookId == null) {
        toast.error("책 정보를 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
        return;
      }
      const bookIsbn = String(book.bookid || book.id || bookId);

      const { error } = await supabase.from("read_books").insert({
        user_id: user.id,
        child_id: Number(childId),
        book_id: dbBookId,
        read_date: new Date().toISOString(),
        rating: recordData?.rating || null,
        difficulty_rating: recordData?.difficulty_rating || null,
        reading_time_minutes: recordData?.reading_time_minutes || null,
        observation_data: {
          ...(recordData?.observations || {}),
          book_title: book.title,
          book_author: book.author,
          book_isbn: bookIsbn,
          book_cover: book.imgsrc,
        },
      });

      if (error) throw error;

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
      console.error(err);
      // read_books 는 (child_id, book_id) 유니크: 같은 아이가 같은 책을 다시 기록하면 23505
      if ((err as { code?: string })?.code === "23505") {
        toast.info("이미 이 아이의 읽은 책으로 기록되어 있어요.");
        setIsRead(true);
        setShowChildModal(false);
        return;
      }
      toast.error("저장 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    }
  };

  /** 리뷰 등록. 성공 여부를 반환합니다. */
  const submitReview = async (rating: number, text: string): Promise<boolean> => {
    if (!user) {
      openLoginModal();
      return false;
    }
    if (!rating || !text) return false;

    await ensureBookInDB(); // 책을 먼저 등록

    const { error } = await supabase.from("reviews").insert({
      book_id: bookId,
      user_id: user.id,
      rating,
      review_text: text,
      profile_id: user.id,
    });

    if (error) {
      toast.error("리뷰 작성 실패: " + error.message);
      return false;
    }
    trackEvent("book_review_create", {
      book_id: String(bookId),
      rating,
    });
    fetchReviews();
    return true;
  };

  const loanState = useMemo(() => summarizeLoanState(libraryStatus), [libraryStatus]);
  const favoriteLibraryCount = userProfile?.favorite_libraries?.length ?? 0;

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
              isLoggedIn={!!user}
              favoriteLibraryCount={favoriteLibraryCount}
              loading={libraryStatusLoading}
              statuses={libraryStatus}
              onLogin={openLoginModal}
              onRegisterLibrary={() => router.push("/mypage")}
              onSelect={handleSelectLibrary}
            />
            <ReviewSection reviews={reviews} isLoggedIn={!!user} onLogin={openLoginModal} onSubmit={submitReview} />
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
