"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { supabase, supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import { Book, Review, Child, MainMenu } from "@shared/types";
import { Star, ChevronLeft, Bookmark, BookOpen, Check, Building, MapPin, ExternalLink } from "lucide-react";
import Header from "@widgets/layout/Header";
import Sidebar from "@widgets/layout/Sidebar";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import ChildSelectionModal from "@features/children/ChildSelectionModal";
import LibraryDetailModal, { LibraryStatusDetail } from "@features/books/LibraryDetailModal";
import BookInfoHero from "@features/books/BookInfoHero";
import LibraryHoldingsSection from "@features/books/LibraryHoldingsSection";
import ReviewSection from "@features/books/ReviewSection";
import Yes24PurchaseButton from "@features/books/Yes24PurchaseButton";
import Yes24Attribution from "@features/books/Yes24Attribution";
import { summarizeLoanState } from "@features/books/libraryStatus";
import { toast } from "sonner";
import { safeFetch } from "@shared/lib/api";
import { getOptimizedImageUrl } from "@shared/lib/image-utils";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Capacitor } from "@capacitor/core";
import { trackEvent } from "@shared/lib/analytics";

export default function BookDetailContent() {
    const params = useParams();
    const searchParams = useSearchParams();
    // Static export fallback: useSearchParams may be empty on initial hydration in Capacitor WebView
    const bookId = (params?.id || searchParams?.get('id') || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('id') : null)) as string;
    const router = useRouter();

    const [book, setBook] = useState<Book | null>(null);
    const [reviews, setReviews] = useState<Review[]>([]);
    const [loading, setLoading] = useState(true);

    // Auth & Sidebar state
    const { user, children, userProfile, activeChild: contextActiveChild, selectChild } = useAuth();
    const setActiveChild = (child: Child | null) => selectChild(child);
    
    // Library holding status state
    const [libraryStatus, setLibraryStatus] = useState<LibraryStatusDetail[]>([]);
    const [libraryStatusLoading, setLibraryStatusLoading] = useState(false);
    const [selectedLibraryModal, setSelectedLibraryModal] = useState<LibraryStatusDetail | null>(null);
    const [showLibraryModal, setShowLibraryModal] = useState(false);

    const { openLoginModal } = useLoginModal();
    const [userChildren, setUserChildren] = useState<Child[]>([]);
    const activeChild = contextActiveChild || (children.length > 0 ? children[0] : null);
    const [activeMenu, setActiveMenu] = useState<MainMenu>('rec');
    const [activeSubMenu, setActiveSubMenu] = useState('');

    // Additional Actions State
    const [isScrapped, setIsScrapped] = useState(false);
    const [isRead, setIsRead] = useState(false);
    const [showChildModal, setShowChildModal] = useState(false);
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

    // Sync userChildren with global children list
    useEffect(() => {
        setUserChildren(children);
    }, [children]);

    // Review form state
    const [newRating, setNewRating] = useState(0);
    const [newReviewText, setNewReviewText] = useState("");


    useEffect(() => {
        let cancelled = false;

        const fetchBook = async () => {
            if (!bookId || bookId === 'placeholder') {
                setLoading(false);
                return;
            }

            setLoading(true);
            let success = false;

            // 1. Primary: Fetch accurate & rich details from YES24 API via Edge Function
            try {
                const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': supabaseAnonKey
                    },
                    body: JSON.stringify({ itemId: bookId, apiType: 'ItemLookUp' })
                });

                if (response.ok) {
                    const data = await response.json();
                    if (data && data.item) {
                        const rawItem = data.item;
                        const formattedBook: Book = {
                            id: rawItem.isbn13 || rawItem.isbn || bookId,
                            bookid: rawItem.isbn13 || rawItem.isbn || bookId,
                            title: rawItem.title?.split(" - ")?.[0] || rawItem.title,
                            author: rawItem.author?.replace(/\s*\(지은이\)|\s*\(그림\)|\s*\(글\)/g, "")?.split(",")?.[0]?.trim() || rawItem.author || '저자 미상',
                            imgsrc: rawItem.cover,
                            category: rawItem.categoryName?.split('>')?.[1]?.trim() || rawItem.categoryName || '기타',
                            description: rawItem.description || data.description || '',
                            toc: rawItem.toc || data.toc || '',
                            pubDate: rawItem.pubDate || '',
                            publisher: rawItem.publisher || '',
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

            // 2. Fallback: Query Supabase DB if YES24 API is unavailable or returns no item
            if (!success) {
                try {
                    const { data: sbBookByIsbn, error: isbnError } = await supabase.from('books').select('*').eq('bookid', bookId).maybeSingle();
                    if (sbBookByIsbn && !isbnError) {
                        if (!cancelled) {
                            setBook(sbBookByIsbn);
                            setLoading(false);
                        }
                        success = true;
                    }

                    if (!success && /^\d+$/.test(bookId)) {
                        const { data: sbBookById, error: idError } = await supabase.from('books').select('*').eq('id', bookId).maybeSingle();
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

        // Fetch user children
        if (user && children.length > 0) {
            setUserChildren(children);
        } else if (!user) {
            setUserChildren([]);
        }
        return () => { cancelled = true; };
    }, [bookId, user]);

    // Check interaction status (Read/Scrap)
    useEffect(() => {
        if (!user || !book) return;

        const checkInteractions = async () => {
            const isbn = String(book.bookid || book.id || bookId);

            // 1. Check Scrap Status
            try {
                const { data: scrapData } = await supabase
                    .from('book_scraps')
                    .select('id')
                    .eq('user_id', user.id)
                    .eq('isbn', isbn)
                    .maybeSingle();

                if (scrapData) {
                    setIsScrapped(true);
                } else {
                    setIsScrapped(false);
                }
            } catch (scrapErr) {
                console.warn("Error checking scrap status:", scrapErr);
            }

            // 2. Check Read Status
            try {
                // Check if book exists in DB to get its integer id
                const { data: existingBook } = await supabase
                    .from('books')
                    .select('id')
                    .eq('bookid', isbn)
                    .maybeSingle();

                if (existingBook) {
                    let query = supabase
                        .from('read_books')
                        .select('id')
                        .eq('book_id', existingBook.id)
                        .eq('user_id', user.id);
                    if (activeChild?.id) {
                        query = query.eq('child_id', activeChild.id);
                    }
                    const { data: readData } = await query.limit(1);

                    if (readData && readData.length > 0) {
                        setIsRead(true);
                        return;
                    }
                }

                // Fallback check by observation_data isbn
                let metaQuery = supabase
                    .from('read_books')
                    .select('id')
                    .eq('user_id', user.id)
                    .contains('observation_data', { book_isbn: isbn });
                if (activeChild?.id) {
                    metaQuery = metaQuery.eq('child_id', activeChild.id);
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

    // Fetch holding status for favorite libraries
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
            const libCodes = favoriteLibs.map(l => l.libCode).join(',');
            const cacheKey = `book_lib_status_${isbn}_${libCodes}`;

            // Check cache first for instant rendering
            try {
                const cached = typeof window !== 'undefined' ? sessionStorage.getItem(cacheKey) : null;
                if (cached) {
                    const parsed = JSON.parse(cached);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        setLibraryStatus(parsed);
                        setLibraryStatusLoading(false);
                        return;
                    }
                }
            } catch {
                // Ignore cache read error
            }

            setLibraryStatusLoading(true);
            try {
                const response = await safeFetch(`${supabaseUrl}/functions/v1/library`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': supabaseAnonKey,
                        'Authorization': `Bearer ${supabaseAnonKey}`
                    },
                    body: JSON.stringify({ apiType: 'book-status', isbn: isbn, libCodes: libCodes })
                });
                
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const data = await response.json();
                
                // Map the results back to include library name
                const statusResults = (data.results || []).map((result: { libCode: string; hasBook?: string; loanAvailable?: string }) => {
                    const libInfo = favoriteLibs.find(l => String(l.libCode) === String(result.libCode));
                    return {
                        libCode: result.libCode,
                        libName: libInfo?.libName || "알 수 없는 도서관",
                        hasBook: result.hasBook || 'N',
                        loanAvailable: result.loanAvailable || 'N',
                    };
                });
                
                setLibraryStatus(statusResults);
                try {
                    sessionStorage.setItem(cacheKey, JSON.stringify(statusResults));
                } catch {
                    // Ignore cache write error
                }
            } catch (err) {
                console.error("Library holding fetch error:", err);
                // Fallback default status so UI never hangs in skeleton
                const fallbackResults = favoriteLibs.map(lib => ({
                    libCode: lib.libCode,
                    libName: lib.libName,
                    hasBook: 'N',
                    loanAvailable: 'N',
                }));
                setLibraryStatus(fallbackResults);
            } finally {
                setLibraryStatusLoading(false);
            }
        };

        checkLibraryHoldings();
    }, [userProfile, book, bookId]);

    const fetchReviews = async () => {
        const { data } = await supabase.from('reviews')
            .select('*, profiles(nickname)')
            .eq('book_id', bookId)
            .order('created_at', { ascending: false });

        if (data) setReviews(data as unknown as Review[]);
    };

    // Helper to ensure book exists in DB and return the integer ID
    const ensureBookInDB = async (): Promise<number | null> => {
        if (!book) return null;
        const bookIsbn = String(book.bookid || book.id || bookId);

        // 1. Check if already exists in books table by bookid (ISBN)
        const { data: existingBook } = await supabase
            .from('books')
            .select('id')
            .eq('bookid', bookIsbn)
            .maybeSingle();

        if (existingBook) {
            return Number(existingBook.id);
        }

        // 2. If bookId is a number, check by id
        if (/^\d+$/.test(bookIsbn)) {
            const { data: existingById } = await supabase
                .from('books')
                .select('id')
                .eq('id', Number(bookIsbn))
                .maybeSingle();
            if (existingById) return Number(existingById.id);
        }

        // 3. books 의 INSERT 는 관리자 전용 RLS 라 일반 사용자는 등록 함수(ensure_book)를 통해 등록한다
        const { data: newId, error: rpcError } = await supabase.rpc('ensure_book', {
            p_bookid: bookIsbn,
            p_title: book.title,
            p_author: book.author || '저자 미상',
            p_imgsrc: book.imgsrc || '',
            p_category: book.category || '기타',
            p_description: book.description || '',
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

        if (Capacitor.isNativePlatform()) {
            await Haptics.impact({ style: ImpactStyle.Light });
        }

        const isbn = String(book.bookid || book.id || bookId);
        const nextScrap = !isScrapped;
        setIsScrapped(nextScrap);

        try {
            if (nextScrap) {
                const dbBookId = await ensureBookInDB();
                const { error } = await supabase.from('book_scraps').upsert({
                    user_id: user.id,
                    book_id: dbBookId,
                    isbn: isbn,
                    title: book.title,
                    author: book.author || '',
                    imgsrc: book.imgsrc || '',
                    category: book.category || '기타'
                }, { onConflict: 'user_id,isbn' });

                if (error) throw error;
                toast.success("책을 찜 목록에 저장했습니다!");
            } else {
                const { error } = await supabase
                    .from('book_scraps')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('isbn', isbn);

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
        if (Capacitor.isNativePlatform()) {
            await Haptics.impact({ style: ImpactStyle.Light });
        }
        if (userChildren.length === 0) {
            toast.error("먼저 자녀 프로필을 등록해주세요.", {
                action: {
                    label: "마이페이지 이동",
                    onClick: () => router.push('/mypage')
                }
            });
            return;
        }

        // 책 정보가 books 에 없으면 독서 기록(book_id 필수)을 저장할 수 없으므로 미리 확인
        if ((await ensureBookInDB()) == null) {
            toast.error("책 정보를 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
            return;
        }
        setShowChildModal(true);
    };

    const handleChildSelect = async (childId: string, recordData?: { rating?: number; difficulty_rating?: '쉬움' | '적당' | '어려움'; reading_time_minutes?: number; observations?: Record<string, string> }) => {
        if (!book || !user) return;

        if (Capacitor.isNativePlatform()) {
            await Haptics.impact({ style: ImpactStyle.Medium });
        }

        try {
            const dbBookId = await ensureBookInDB();
            if (dbBookId == null) {
                toast.error("책 정보를 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
                return;
            }
            const bookIsbn = String(book.bookid || book.id || bookId);

            const { error } = await supabase.from('read_books').insert({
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
                    book_cover: book.imgsrc
                }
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
            if ((err as { code?: string })?.code === '23505') {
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

        await ensureBookInDB(); // Ensure book is saved first

        const { error } = await supabase.from('reviews').insert({
            book_id: bookId,
            user_id: user.id,
            rating,
            review_text: text,
            profile_id: user.id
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

    const handleSubmitReview = async () => {
        if (await submitReview(newRating, newReviewText)) {
            setNewRating(0);
            setNewReviewText("");
        }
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

    const dummySetView = () => { };

    return (
        <>
        {/* Mobile (Figma: 도서정보_to be) */}
        <div className="lg:hidden min-h-screen bg-white pb-28 text-gray-900">
            <header className="sticky top-0 z-40 flex items-center justify-between border-b border-[#E6E6E6] bg-white px-5 pb-4 pt-[calc(1rem+env(safe-area-inset-top,0px))]">
                <button type="button" onClick={() => router.back()} aria-label="뒤로가기" className="-ml-1 p-1 text-[#1A1A1A] active:scale-95">
                    <ChevronLeft size={24} />
                </button>
                <h1 className="text-[16px] font-bold text-[#1A1A1A]">도서 정보</h1>
                <span className="w-6" aria-hidden />
            </header>

            {loading && !book ? (
                <div className="px-5 pt-8" aria-busy>
                    <div className="flex gap-5">
                        <div className="h-[193px] w-[148px] shrink-0 animate-pulse rounded-[9px] bg-gray-100" />
                        <div className="flex-1 space-y-3 pt-2">
                            <div className="flex items-center justify-between">
                                <div className="h-7 w-20 animate-pulse rounded-full bg-gray-100" />
                                <div className="h-7 w-16 animate-pulse rounded-full bg-gray-100" />
                            </div>
                            <div className="h-12 w-full animate-pulse rounded-xl bg-gray-100" />
                            <div className="h-4 w-1/2 animate-pulse rounded-full bg-gray-100" />
                        </div>
                    </div>
                    <div className="mt-5 flex gap-2.5">
                        <div className="h-12 flex-1 animate-pulse rounded-2xl bg-gray-100" />
                        <div className="h-12 flex-[1.4] animate-pulse rounded-2xl bg-gray-100" />
                    </div>
                </div>
            ) : book ? (
                <>
                    <BookInfoHero
                        book={book}
                        loanState={loanState}
                        isScrapped={isScrapped}
                        isRead={isRead}
                        onScrap={handleScrap}
                        onMarkRead={handleMarkRead}
                    />
                    <LibraryHoldingsSection
                        isLoggedIn={!!user}
                        favoriteLibraryCount={favoriteLibraryCount}
                        loading={libraryStatusLoading}
                        statuses={libraryStatus}
                        onLogin={openLoginModal}
                        onRegisterLibrary={() => router.push('/mypage')}
                        onSelect={handleSelectLibrary}
                    />
                    <ReviewSection reviews={reviews} isLoggedIn={!!user} onLogin={openLoginModal} onSubmit={submitReview} />
                    <Yes24Attribution className="pb-2" />
                </>
            ) : (
                <p className="p-10 text-center font-bold text-gray-400">도서 정보를 찾을 수 없습니다.</p>
            )}
        </div>

        {/* Desktop */}
        <div className="hidden lg:block min-h-screen bg-[#FDFDFD] text-gray-900 font-sans">
            <Header
                view="main"
                setView={dummySetView}
                activeMenu={activeMenu}
                setActiveMenu={setActiveMenu}
                setActiveSubMenu={setActiveSubMenu}
                searchQuery=""
                setSearchQuery={() => { }}
                handleSearch={() => { }}
            />

            <div className="max-w-7xl mx-auto px-6 py-8 lg:py-12 flex flex-col lg:flex-row gap-8 lg:gap-12">
                <div className="hidden lg:block">
                    <Sidebar
                        activeChild={activeChild}
                        activeMenu={activeMenu}
                        activeSubMenu={activeSubMenu}
                        setActiveSubMenu={setActiveSubMenu}
                        setActiveChild={setActiveChild}
                    />
                </div>

                <main className="flex-1 min-h-[600px]">
                    <button onClick={() => router.back()} className="mb-6 flex items-center gap-2 text-gray-500 hover:text-gray-900 font-bold">
                        <ChevronLeft size={20} /> 목록으로 돌아가기
                    </button>

                    <div className="bg-white rounded-[2.5rem] p-6 lg:p-10 shadow-sm border border-gray-100 flex flex-col md:flex-row gap-8 mb-10 transition-all">
                        {loading && !book ? (
                            // Inline Loading Skeleton
                            <>
                                <div className="w-40 md:w-48 h-56 md:h-64 bg-gray-100 rounded-xl animate-pulse mx-auto md:mx-0" />
                                <div className="flex-1 space-y-4 pt-4">
                                    <div className="h-6 w-20 bg-gray-100 rounded-full animate-pulse" />
                                    <div className="h-10 w-3/4 bg-gray-100 rounded-xl animate-pulse" />
                                    <div className="h-4 w-1/2 bg-gray-100 rounded-full animate-pulse" />
                                    <div className="h-24 w-full bg-gray-100 rounded-xl animate-pulse" />
                                </div>
                            </>
                        ) : book ? (
                            <>
                                <div className="flex justify-center md:block">
                                    <img src={getOptimizedImageUrl(book.imgsrc, 'detail')} alt={book.title} className="w-40 md:w-48 h-56 md:h-64 object-cover rounded-xl shadow-md" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                                        <span className="inline-block px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-black self-start">{book.category}</span>
                                        {book.purchaseUrl && (
                                            <Yes24PurchaseButton url={book.purchaseUrl} variant="compact" bookId={String(book.bookid || book.id)} />
                                        )}
                                    </div>
                                    <h1 className="text-xl md:text-2xl lg:text-3xl font-black text-gray-900 mb-2">{book.title}</h1>
                                    <p className="text-gray-500 font-medium mb-6">{book.author} | {book.pubDate}</p>
                                    {book.description && <p className="text-gray-600 leading-relaxed mb-6 text-sm whitespace-pre-line">{book.description}</p>}
                                    {book.toc && (
                                        <div className="mt-6 pt-5 border-t border-gray-100">
                                            <h4 className="text-xs font-black tracking-wider text-gray-400 uppercase mb-3">도서 목차</h4>
                                            <div className="text-xs text-gray-600 leading-relaxed whitespace-pre-line max-h-48 overflow-y-auto bg-gray-50 p-4 rounded-2xl border border-gray-100">
                                                {book.toc.replace(/<[^>]*>?/gm, '')}
                                            </div>
                                        </div>
                                    )}

                                    {/* 데스크톱 메인 액션 버튼 (저장 & 읽었어요) */}
                                    <div className="mt-8 pt-6 border-t border-gray-100 flex items-center gap-3 max-w-md">
                                        <button
                                            type="button"
                                            onClick={handleScrap}
                                            aria-label={isScrapped ? "저장 취소" : "저장하기"}
                                            aria-pressed={isScrapped}
                                            className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border text-sm font-bold transition-all active:scale-[0.98] cursor-pointer ${
                                                isScrapped
                                                    ? 'border-amber-300 bg-amber-50 text-amber-700 shadow-xs'
                                                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-xs'
                                            }`}
                                        >
                                            <Bookmark size={18} fill={isScrapped ? "currentColor" : "none"} className={isScrapped ? "text-amber-500" : "text-gray-400"} />
                                            <span>{isScrapped ? "저장됨" : "저장"}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleMarkRead}
                                            aria-label={isRead ? "읽은 책" : "읽었어요"}
                                            aria-pressed={isRead}
                                            className={`flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-2xl text-sm font-bold transition-all active:scale-[0.98] shadow-xs cursor-pointer ${
                                                isRead
                                                    ? 'border border-green-500 bg-green-50 text-green-700'
                                                    : 'bg-[#16A34A] text-white hover:bg-[#15803D]'
                                            }`}
                                        >
                                            {isRead ? <Check size={18} className="stroke-[2.5]" /> : <BookOpen size={18} />}
                                            <span>{isRead ? "읽은 책" : "읽었어요"}</span>
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="p-10 text-center text-gray-400 font-bold w-full">도서 정보를 찾을 수 없습니다.</div>
                        )}
                    </div>

                    {/* 우리 동네 도서관 소장 현황 */}
                    <div className="bg-white rounded-[2.5rem] p-6 lg:p-10 shadow-sm border border-gray-100 mb-10 animate-in fade-in duration-500">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-2.5 bg-green-50 text-green-600 rounded-xl">
                                <MapPin size={20} />
                            </div>
                            <h3 className="text-lg font-bold text-gray-900">우리 동네 도서관 소장 현황</h3>
                        </div>

                        {!user ? (
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-gray-50 rounded-3xl border border-transparent">
                                <div>
                                    <p className="font-bold text-sm text-gray-800">로그인하고 소장 정보를 확인해 보세요!</p>
                                    <p className="text-xs text-gray-400 mt-1 leading-relaxed">자주가는 도서관을 등록하면 검색한 책의 대출 가능 여부를 실시간으로 알 수 있습니다.</p>
                                </div>
                                <button
                                    onClick={openLoginModal}
                                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold text-xs rounded-full transition-all shrink-0 cursor-pointer"
                                >
                                    로그인하기
                                </button>
                            </div>
                        ) : !userProfile?.favorite_libraries || userProfile.favorite_libraries.length === 0 ? (
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 bg-gray-50 rounded-3xl border border-transparent">
                                <div>
                                    <p className="font-bold text-sm text-gray-800">등록된 자주가는 도서관이 없습니다.</p>
                                    <p className="text-xs text-gray-400 mt-1 leading-relaxed">마이페이지에서 자주가는 도서관을 등록하면 소장 현황을 보여드릴게요!</p>
                                </div>
                                <button
                                    onClick={() => router.push('/mypage')}
                                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold text-xs rounded-full transition-all shrink-0 cursor-pointer"
                                >
                                    도서관 등록하러 가기
                                </button>
                            </div>
                        ) : libraryStatusLoading ? (
                            <div className="flex flex-col gap-3">
                                {[1, 2, 3].slice(0, userProfile.favorite_libraries.length).map((_, i) => (
                                    <div key={i} className="h-16 bg-gray-50 rounded-2xl animate-pulse" />
                                ))}
                            </div>
                        ) : libraryStatus.length > 0 ? (
                            <div className="space-y-3">
                                {libraryStatus.map(status => {
                                    const isNotHeld = status.hasBook === 'N';
                                    const isLoanable = status.hasBook === 'Y' && status.loanAvailable === 'Y';
                                    const isCheckedOut = status.hasBook === 'Y' && status.loanAvailable === 'N';

                                    return (
                                        <div
                                            key={status.libCode}
                                            onClick={() => handleSelectLibrary(status)}
                                            className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-transparent hover:border-gray-200 hover:bg-gray-100/70 transition-all cursor-pointer group"
                                            title="도서관 상세 정보 및 공식 홈페이지 보기"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-10 h-10 rounded-full bg-white text-green-600 flex items-center justify-center font-black shadow-sm shrink-0 group-hover:bg-green-50 transition-colors">
                                                    <Building size={18} />
                                                </div>
                                                <div className="text-left min-w-0">
                                                    <div className="font-bold text-sm text-gray-900 truncate">{status.libName}</div>
                                                </div>
                                            </div>

                                            <div className="shrink-0 ml-3 flex items-center gap-2">
                                                {isNotHeld && (
                                                    <span className="px-3 py-1.5 bg-red-50 text-red-600 text-xs font-black rounded-lg border border-red-100">
                                                        미소장
                                                    </span>
                                                )}
                                                {isLoanable && (
                                                    <span className="px-3 py-1.5 bg-green-500 hover:bg-green-600 text-white text-xs font-black rounded-lg shadow-sm shadow-green-100 flex items-center gap-1 transition-colors">
                                                        <span>대출 가능</span>
                                                        <ExternalLink size={12} />
                                                    </span>
                                                )}
                                                {isCheckedOut && (
                                                    <span className="px-3 py-1.5 bg-orange-100 hover:bg-orange-200 text-orange-700 text-xs font-black rounded-lg border border-orange-200 flex items-center gap-1 transition-colors">
                                                        <span>대출중</span>
                                                        <ExternalLink size={12} />
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-sm text-gray-400 text-center py-4">소장 정보를 불러오지 못했습니다.</p>
                        )}
                    </div>


                    {/* Reviews */}
                    <div className="mb-20">
                        <h3 className="text-xl font-black mb-6">리뷰 ({reviews.length})</h3>

                        {user ? (
                            <div className="bg-gray-50 p-6 rounded-2xl mb-8">
                                <div className="flex gap-2 mb-4">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button key={star} onClick={() => setNewRating(star)} className={`${newRating >= star ? 'text-yellow-400' : 'text-gray-300'}`}>
                                            <Star size={24} fill={newRating >= star ? "currentColor" : "none"} />
                                        </button>
                                    ))}
                                </div>
                                <textarea
                                    className="w-full p-4 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-green-200 mb-3"
                                    placeholder="이 책에 대한 평을 남겨주세요..."
                                    value={newReviewText}
                                    onChange={(e) => setNewReviewText(e.target.value)}
                                />
                                <button onClick={handleSubmitReview} className="bg-green-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-green-700">리뷰 등록</button>
                            </div>
                        ) : (
                            <div className="bg-gray-50 p-6 rounded-2xl mb-8 text-center text-gray-500 font-bold">
                                리뷰를 작성하려면 로그인이 필요합니다.
                            </div>
                        )}

                        <div className="space-y-4">
                            {reviews.map(review => (
                                <div key={review.id} className="bg-white p-6 rounded-2xl border border-gray-100">
                                    <div className="flex justify-between mb-2">
                                        <span className="font-bold">{review.profiles?.nickname || '사용자'}</span>
                                        <div className="flex text-yellow-400">
                                            {[...Array(review.rating)].map((_, i) => <Star key={i} size={14} fill="currentColor" />)}
                                        </div>
                                    </div>
                                    <p className="text-gray-600">{review.review_text}</p>
                                </div>
                            ))}
                            {reviews.length === 0 && <p className="text-gray-400 font-medium text-center py-8">아직 작성된 리뷰가 없습니다. 첫 리뷰를 남겨주세요!</p>}
                        </div>
                    </div>
                    <Yes24Attribution className="pb-6 text-left" />
                </main>
            </div>

        </div>

        <ChildSelectionModal
            isOpen={showChildModal}
            onClose={() => setShowChildModal(false)}
            childrenList={userChildren}
            onSelect={handleChildSelect}
        />

        <LibraryDetailModal
            isOpen={showLibraryModal}
            onClose={() => setShowLibraryModal(false)}
            bookTitle={book?.title || ''}
            bookAuthor={book?.author}
            bookIsbn={book?.bookid || book?.id}
            status={selectedLibraryModal}
        />
        </>
    );
}
