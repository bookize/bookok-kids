"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { Child, MainMenu } from "@shared/types";
import Header from "@widgets/layout/Header";
import { useAuth } from "@features/auth/AuthContext";
import { useLoginModal } from "@features/auth/LoginModalContext";
import { useRouter, useSearchParams } from "next/navigation";
import HeroSection from "@widgets/hero/HeroSection";
import RecommendationSection from "@features/books/RecommendationSection";
import { ChevronLeft, ChevronRight, Bell, Search, SlidersHorizontal, X, Check, Award, Plus, Sparkles } from "lucide-react";
import MainPopup from "@shared/ui/MainPopup";
import Image from "next/image";
import OptimizedImage from "@shared/ui/OptimizedImage";
import { toast } from "sonner";
import { supabase, supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import { safeFetch } from "@shared/lib/api";
import ChildOnboardingModal from "@features/children/ChildOnboardingModal";
import { toBook, type BookApiItem } from "@shared/lib/book-mapper";
import type { Book } from "@shared/types";
import BookRating from "@shared/ui/BookRating";
import { getChildRecommendationParams } from "@features/books/recommendationEngine";
import { getInterestTopic, parseInterestIds } from "@features/books/interestTopics";
import { fetchInterestPicks, type InterestPick } from "@features/books/interestPicks";
import InterestSheet from "@features/children/InterestSheet";
import InterestPromptCard from "@features/children/InterestPromptCard";
import Yes24Attribution from "@features/books/Yes24Attribution";
import { trackEvent } from "@shared/lib/analytics";


// Premium Icon Wrappers to match the new design system
const CustomIcon = ({ children, colorClass }: { children: React.ReactNode, colorClass: string }) => (
    <div className={`w-14 h-14 ${colorClass} rounded-2xl flex items-center justify-center mb-6 shadow-sm transform group-hover:scale-110 group-hover:rotate-3 transition-all duration-500`}>
        {children}
    </div>
);

const BookIcon = () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    </svg>
);

const UserIcon = () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
);

const TrophyIcon = () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
        <path d="M14 14.66V17c0 .55.45.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
);

/** '독서왕' 뱃지 획득에 필요한 연속 독서 일수 */
const READING_KING_DAYS = 5;

function HomeContentInner() {
    const [activeMenu, setActiveMenu] = useState<MainMenu>('rec');
    const [activeSubMenu, setActiveSubMenu] = useState('');
    const [searchQuery, setSearchQuery] = useState("");
    const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

    const router = useRouter();
    const searchParams = useSearchParams();
    const sectionParam = searchParams?.get('section');
    const onboardingParam = searchParams?.get('onboarding');

    const handleSearch = () => {
        if (searchQuery.trim()) {
            router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
        }
    };

    const [activeChild, setActiveChild] = useState<Child | null>(null);
    const { user, children, userProfile, isOnboardingModalOpen, closeOnboardingModal, openOnboardingModal } = useAuth();
    const { openLoginModal } = useLoginModal();

    const isChildOnboardingOpen = isOnboardingModalOpen || onboardingParam === 'child';

    // Curation states for YES24 & Data4Library books
    const [customBooks, setCustomBooks] = useState<Book[]>([]);
    const [customLoading, setCustomLoading] = useState(false);
    const [customSort, setCustomSort] = useState<'latest' | 'popular'>('popular');

    // 관심사 기반 추천 (관심사가 설정된 자녀 전용)
    const [interestSheetOpen, setInterestSheetOpen] = useState(false);
    const [interestPicks, setInterestPicks] = useState<InterestPick[]>([]);
    const [interestTab, setInterestTab] = useState('');
    const [promptDismissed, setPromptDismissed] = useState(false);

    const [librarianBooks, setLibrarianBooks] = useState<Book[]>([]);
    const [awardBooks, setAwardBooks] = useState<Book[]>([]);
    const [librarianLoading, setLibrarianLoading] = useState(false);
    const [awardLoading, setAwardLoading] = useState(false);
    const [librarianSort, setLibrarianSort] = useState<'latest' | 'popular'>('popular');
    const [awardSort, setAwardSort] = useState<'latest' | 'popular'>('popular');

    // Reading Challenge states
    const [isChallengeModalOpen, setIsChallengeModalOpen] = useState(false);
    const [consecutiveDays, setConsecutiveDays] = useState(0);
    const [hasReadToday, setHasReadToday] = useState(false);
    const [obtainedBadges, setObtainedBadges] = useState<string[]>([]);
    const [showCongrats, setShowCongrats] = useState(false);
    const [challengeBookTitle, setChallengeBookTitle] = useState("");
    const [challengeReview, setChallengeReview] = useState("");
    const [quickPickBooks, setQuickPickBooks] = useState<string[]>([]);

    const [hasReadBooks, setHasReadBooks] = useState<boolean>(false);

    // Sync sub-menus with URL params for seamless browser back/forward and native swipe back
    useEffect(() => {
        if (sectionParam === 'custom') {
            setActiveSubMenu('아이 맞춤 추천 도서');
        } else if (sectionParam === 'librarian') {
            setActiveSubMenu('사서 추천');
        } else if (sectionParam === 'age') {
            setActiveSubMenu('연령별 추천 도서');
        } else if (sectionParam === 'awards') {
            setActiveSubMenu('수상 도서작');
        } else if (!sectionParam) {
            setActiveSubMenu('');
        }
    }, [sectionParam]);

    const handleOpenSection = (menuName: string, sectionKey: string) => {
        setActiveSubMenu(menuName);
        router.push(`/?section=${sectionKey}`);
    };

    const handleCloseSection = () => {
        setActiveSubMenu('');
        router.push('/');
    };

    // Quick pick books for Challenge Modal (scraps + recent reads)
    useEffect(() => {
        if (isChallengeModalOpen && user) {
            const fetchQuickPick = async () => {
                const titles = new Set<string>();
                try {
                    const { data: scraps } = await supabase
                        .from('book_scraps')
                        .select('title')
                        .eq('user_id', user.id)
                        .limit(6);
                    if (scraps) scraps.forEach(s => s.title && titles.add(s.title));

                    if (activeChild) {
                        const { data: readData } = await supabase
                            .from('read_books')
                            .select('observation_data, books(title)')
                            .eq('child_id', activeChild.id)
                            .order('read_date', { ascending: false })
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

// checkReadBooks query integrated into fetchChallengeData below

    useEffect(() => {
        const fetchChallengeData = async () => {
            if (!user || !activeChild) {
                setConsecutiveDays(0);
                setHasReadToday(false);
                setChallengeBookTitle("");
                setChallengeReview("");
                setObtainedBadges([]);
                return;
            }

            try {
                const { data, error } = await supabase
                    .from('read_books')
                    .select('read_date, observation_data')
                    .eq('child_id', activeChild.id)
                    .order('read_date', { ascending: false });

                if (error) throw error;

                if (!data || data.length === 0) {
                    setHasReadBooks(false);
                    setConsecutiveDays(0);
                    setHasReadToday(false);
                    setChallengeBookTitle("");
                    setChallengeReview("");
                    setObtainedBadges([]);
                    return;
                }

                // Helper to get local date string YYYY-MM-DD
                setHasReadBooks(true);
                const getLocalDateString = (d: Date) => {
                    const y = d.getFullYear();
                    const m = String(d.getMonth() + 1).padStart(2, '0');
                    const day = String(d.getDate()).padStart(2, '0');
                    return `${y}-${m}-${day}`;
                };

                const localDates = Array.from(new Set(
                    data.map(r => getLocalDateString(new Date(r.read_date)))
                )).sort((a, b) => b.localeCompare(a));

                if (localDates.length === 0) {
                    setConsecutiveDays(0);
                    setHasReadToday(false);
                    setChallengeBookTitle("");
                    setChallengeReview("");
                    setObtainedBadges([]);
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
                    if (!readToday) {
                        expectedDate.setDate(expectedDate.getDate() - 1);
                    }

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

                const badges = [];
                if (streak >= 3) badges.push("새싹 독서가");
                if (streak >= READING_KING_DAYS) badges.push("독서왕");
                setObtainedBadges(badges);

                if (readToday) {
                    const todayRecord = data.find(r => getLocalDateString(new Date(r.read_date)) === todayStr);
                    if (todayRecord && todayRecord.observation_data) {
                        const obs = todayRecord.observation_data;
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

    useEffect(() => {
        if (children.length > 0) {
            const savedChildId = typeof window !== 'undefined' ? localStorage.getItem('bookok_active_child_id') : null;
            const matched = savedChildId ? children.find(c => String(c.id) === savedChildId) : null;
            
            if (matched) {
                setActiveChild(matched);
            } else if (!activeChild || !children.some(c => c.id === activeChild.id)) {
                setActiveChild(children[0]);
                if (typeof window !== 'undefined') {
                    localStorage.setItem('bookok_active_child_id', String(children[0].id));
                }
            }
        } else {
            setActiveChild(null);
        }
    }, [children, activeChild]);

    const interestIds = useMemo(() => parseInterestIds(activeChild?.preferred_topics), [activeChild?.preferred_topics]);
    const interestKey = interestIds.join(',');
    const activeInterestTab = interestIds.includes(interestTab) ? interestTab : interestIds[0] ?? '';
    const promptStorageKey = activeChild ? `bookok_interest_prompt_dismissed_${activeChild.id}` : '';

    useEffect(() => {
        try {
            setPromptDismissed(!!promptStorageKey && localStorage.getItem(promptStorageKey) === '1');
        } catch {
            setPromptDismissed(false);
        }
    }, [promptStorageKey]);

    const dismissInterestPrompt = () => {
        setPromptDismissed(true);
        try { localStorage.setItem(promptStorageKey, '1'); } catch { /* 저장 불가 환경에서는 세션 동안만 숨김 */ }
    };

    const handleSelectChild = (child: Child) => {
        setActiveChild(child);
        if (typeof window !== 'undefined') {
            localStorage.setItem('bookok_active_child_id', String(child.id));
        }
        toast.success(`${child.name}의 프로필로 전환되었습니다.`);
    };

    // Fetch Personalized Custom book recommendations for child
    useEffect(() => {
        if (interestKey) return; // 관심사가 있으면 아래 interest 추천이 대신 노출됨
        const fetchCustomPicks = async () => {
            setCustomLoading(true);
            try {
                const config = getChildRecommendationParams(activeChild, customSort);
                const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': supabaseAnonKey
                    },
                    body: JSON.stringify({ 
                        query: config.query, 
                        categoryId: config.categoryId, 
                        sort: config.sort, 
                        apiType: config.apiType 
                    })
                });

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                const data = await response.json();
                if (data) {
                    const items: BookApiItem[] = data.item?.slice(0, 8) || [];
                    const formatted = items.map(toBook);
                    setCustomBooks(formatted);
                }
            } catch (e) {
                console.error("Custom books fetch error:", e);
            } finally {
                setCustomLoading(false);
            }
        };

        fetchCustomPicks();
    }, [activeChild, customSort, interestKey]);

    // 관심사 기반 추천: 관심사/연령이 바뀔 때만 1회 호출하고, 탭 전환은 클라이언트에서 필터링
    useEffect(() => {
        if (!interestKey) {
            setInterestPicks([]);
            return;
        }
        let cancelled = false;
        setCustomLoading(true);
        fetchInterestPicks(interestKey.split(','), activeChild?.age ?? 6)
            .then(picks => { if (!cancelled) setInterestPicks(picks); })
            .catch(e => console.error("Interest picks fetch error:", e))
            .finally(() => { if (!cancelled) setCustomLoading(false); });
        return () => { cancelled = true; };
    }, [interestKey, activeChild?.age, activeChild?.type]);

    const customDisplayBooks = useMemo(
        () => interestKey
            ? interestPicks.filter(p => p.interestId === activeInterestTab).slice(0, 8).map(p => p.book)
            : customBooks,
        [interestKey, interestPicks, activeInterestTab, customBooks]
    );

    // Fetch librarian book recommendations for the mobile home view
    useEffect(() => {
        const fetchLibrarianPicks = async () => {
            setLibrarianLoading(true);
            try {
                const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': supabaseAnonKey
                    },
                    body: JSON.stringify({ apiType: 'ItemList', queryType: 'ItemEditorChoice', categoryId: '1108' })
                });
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const data = await response.json();
                if (data) {
                    const items = data.item || [];
                    
                    // Client-side sort to support popular vs latest
                    const sortedItems = [...items].sort((a: BookApiItem, b: BookApiItem) => {
                        if (librarianSort === 'popular') {
                            return (b.salesPoint || 0) - (a.salesPoint || 0);
                        } else {
                            const dateA = a.pubDate ? new Date(a.pubDate).getTime() : 0;
                            const dateB = b.pubDate ? new Date(b.pubDate).getTime() : 0;
                            return dateB - dateA;
                        }
                    });

                    const sliced = sortedItems.slice(0, 8);
                    const formatted = sliced.map(toBook);
                    setLibrarianBooks(formatted);
                }
            } catch (e) {
                console.error("Librarian books error:", e);
            } finally {
                setLibrarianLoading(false);
            }
        };

        fetchLibrarianPicks();
    }, [librarianSort]);

    useEffect(() => {
        const fetchAwardPicks = async () => {
            setAwardLoading(true);
            try {
                const sortType = awardSort === 'popular' ? 'SalesPoint' : 'PublishTime';
                const response = await safeFetch(`${supabaseUrl}/functions/v1/recommendations`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': supabaseAnonKey
                    },
                    body: JSON.stringify({ query: '문학상', apiType: 'ItemSearch', sort: sortType, categoryId: '1108' })
                });
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const data = await response.json();
                if (data) {
                    const items: BookApiItem[] = data.item?.slice(0, 8) || [];
                    const formatted = items.map(toBook);
                    setAwardBooks(formatted);
                }
            } catch (e) {
                console.error(e);
            } finally {
                setAwardLoading(false);
            }
        };

        fetchAwardPicks();
    }, [awardSort]);

    const dummySetView = () => { };

    return (
        <div className="min-h-screen bg-[#F8F9FA] text-gray-900 font-sans pb-24 lg:pb-0">
            {/* Desktop View (lg:block) */}
            <div className="hidden lg:block bg-[#FDFDFD]">
                <Header
                    view="main"
                    setView={dummySetView}
                    activeMenu={activeMenu}
                    setActiveMenu={setActiveMenu}
                    setActiveSubMenu={setActiveSubMenu}
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    handleSearch={handleSearch}
                    activeSubMenu={activeSubMenu}
                />

                <main className="pb-24 min-h-screen">
                    <div className="max-w-[1920px] mx-auto">
                        {activeSubMenu === '' ? (
                            <>
                                <HeroSection />
                                <div className="max-w-7xl mx-auto px-6 py-12">
                                    <div className="flex items-center justify-between mb-10">
                                        <h2 className="text-2xl font-black tracking-tight text-[#2E5A44]">오늘의 발견 <span className="text-gray-300 font-light mx-2">/</span> <span className="text-gray-400">컬렉션</span></h2>
                                        <span className="text-sm font-bold text-gray-300 uppercase tracking-widest animate-pulse">New Arrival</span>
                                    </div>
                                    <div className="grid md:grid-cols-4 gap-6">
                                        {/* Child Custom Recommendations */}
                                        <button
                                            onClick={() => handleOpenSection('아이 맞춤 추천 도서', 'custom')}
                                            className="bg-gradient-to-br from-green-50/80 via-emerald-50/50 to-teal-50/30 p-8 rounded-[40px] shadow-[0_4px_20px_rgba(46,90,68,0.06)] border border-green-200/80 hover:shadow-[0_20px_40px_rgba(46,90,68,0.15)] hover:border-[#2E5A44]/30 transition-all duration-500 text-left group overflow-hidden relative"
                                        >
                                            <div className="absolute top-0 right-0 w-32 h-32 bg-[#16A34A]/10 rounded-full -mr-16 -mt-16 opacity-50 group-hover:scale-150 transition-transform duration-700" />
                                            <CustomIcon colorClass="bg-white text-[#16A34A] shadow-sm">
                                                <Sparkles size={28} />
                                            </CustomIcon>
                                            <div className="inline-block text-[11px] font-black text-[#16A34A] bg-white px-2.5 py-0.5 rounded-full mb-2 border border-green-100">
                                                {activeChild ? `${activeChild.name} 맞춤` : '추천 큐레이션'}
                                            </div>
                                            <h3 className="text-xl font-black mb-2 group-hover:text-[#2E5A44] transition-colors relative z-10">아이 맞춤 도서</h3>
                                            <p className="text-gray-500 text-xs mb-6 leading-relaxed relative z-10">
                                                {activeChild?.preferred_topics && activeChild.preferred_topics.length > 0 
                                                    ? `${activeChild.preferred_topics.slice(0, 2).map(id => getInterestTopic(id)?.label || id).join(', ')} 선호 반영` 
                                                    : '연령과 도서관 대출 데이터 기반'}
                                            </p>
                                            <div className="flex items-center text-xs font-black text-[#16A34A] group-hover:text-[#2E5A44] transition-all duration-300 relative z-10">
                                                맞춤 도서 보기 <ChevronRight size={16} className="ml-1 group-hover:translate-x-1 transition-transform" />
                                            </div>
                                        </button>

                                        {/* Librarian Picks */}
                                        <button
                                            onClick={() => handleOpenSection('사서 추천', 'librarian')}
                                            className="bg-white p-8 rounded-[40px] shadow-[0_4px_20px_rgba(0,0,0,0.04)] border border-gray-100 hover:shadow-[0_20px_40px_rgba(46,90,68,0.1)] hover:border-[#2E5A44]/20 transition-all duration-500 text-left group overflow-hidden relative"
                                        >
                                            <div className="absolute top-0 right-0 w-32 h-32 bg-[#E8F5E9] rounded-full -mr-16 -mt-16 opacity-50 group-hover:scale-150 transition-transform duration-700" />
                                            <CustomIcon colorClass="bg-white text-[#2E5A44]">
                                                <BookIcon />
                                            </CustomIcon>
                                            <h3 className="text-xl font-black mb-2 group-hover:text-[#2E5A44] transition-colors relative z-10">사서 추천</h3>
                                            <p className="text-gray-400 text-xs mb-6 leading-relaxed relative z-10">전국 도서관 사서들이 엄선한<br />올해의 가장 풍요로운 필독서</p>
                                            <div className="flex items-center text-xs font-black text-gray-300 group-hover:text-[#2E5A44] transition-all duration-300 relative z-10">
                                                컬렉션 탐색 <ChevronRight size={16} className="ml-1 group-hover:translate-x-1 transition-transform" />
                                            </div>
                                        </button>

                                        {/* Age-based Recommendations */}
                                        <button
                                            onClick={() => handleOpenSection('연령별 추천 도서', 'age')}
                                            className="bg-gray-50 p-8 rounded-[40px] shadow-sm border border-transparent hover:bg-white hover:shadow-[0_20px_40px_rgba(46,90,68,0.1)] hover:border-[#2E5A44]/20 transition-all duration-500 text-left group overflow-hidden relative"
                                        >
                                            <div className="absolute bottom-0 right-0 w-24 h-24 bg-[#2E5A44]/5 rounded-full -mr-8 -mb-8 opacity-50 group-hover:scale-150 transition-transform duration-700" />
                                            <CustomIcon colorClass="bg-white text-gray-900">
                                                <UserIcon />
                                            </CustomIcon>
                                            <h3 className="text-xl font-black mb-2 group-hover:text-[#2E5A44] transition-colors relative z-10">단계별 매칭</h3>
                                            <p className="text-gray-400 text-xs mb-6 leading-relaxed relative z-10">우리 아이의 성장 속도에 맞춘<br />단계별 맞춤 도서 라이브러리</p>
                                            <div className="flex items-center text-xs font-black text-gray-300 group-hover:text-[#2E5A44] transition-all duration-300 relative z-10">
                                                모든 단계 보기 <ChevronRight size={16} className="ml-1 group-hover:translate-x-1 transition-transform" />
                                            </div>
                                        </button>

                                        {/* Award Winners */}
                                        <button
                                            onClick={() => handleOpenSection('수상 도서작', 'awards')}
                                            className="bg-white p-8 rounded-[40px] shadow-[0_4px_20px_rgba(0,0,0,0.04)] border border-gray-100 hover:shadow-[0_20px_40px_rgba(46,90,68,0.1)] hover:border-[#2E5A44]/20 transition-all duration-500 text-left group overflow-hidden relative"
                                        >
                                            <div className="absolute top-1/2 right-0 w-20 h-20 bg-yellow-400/10 rounded-full -mr-10 opacity-50 group-hover:scale-150 transition-transform duration-700" />
                                            <CustomIcon colorClass="bg-yellow-50 text-yellow-600">
                                                <TrophyIcon />
                                            </CustomIcon>
                                            <h3 className="text-xl font-black mb-2 group-hover:text-[#2E5A44] transition-colors relative z-10">마스터피스</h3>
                                            <p className="text-gray-400 text-xs mb-6 leading-relaxed relative z-10">검증된 문학상 수상작을 통해<br />사고의 깊이를 더하는 최고의 선택</p>
                                            <div className="flex items-center text-xs font-black text-gray-300 group-hover:text-[#2E5A44] transition-all duration-300 relative z-10">
                                                수상작 리스트 <ChevronRight size={16} className="ml-1 group-hover:translate-x-1 transition-transform" />
                                            </div>
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : (
                            /* Detail List View */
                            <div className="max-w-7xl mx-auto px-6 py-8">
                                <button
                                    onClick={handleCloseSection}
                                    className="mb-10 flex items-center gap-2 text-gray-400 hover:text-[#2E5A44] font-black transition-all group"
                                >
                                    <div className="p-2 rounded-full bg-gray-100 group-hover:bg-[#E8F5E9] transition-colors">
                                        <ChevronLeft size={20} />
                                    </div>
                                    홈으로 돌아가기
                                </button>

                                {activeSubMenu === '아이 맞춤 추천 도서' && (
                                    <RecommendationSection
                                        title="아이 맞춤 추천 도서"
                                        subtitle={activeChild ? `${activeChild.name}의 연령과 선호 주제를 바탕으로 구성한 추천 도서` : "우리 아이를 위한 맞춤 추천 도서"}
                                        query={getChildRecommendationParams(activeChild, 'popular').query}
                                        categoryId={getChildRecommendationParams(activeChild, 'popular').categoryId}
                                    />
                                )}
                                {activeSubMenu === '사서 추천' && (
                                    <RecommendationSection
                                        title="사서 추천"
                                        subtitle="전국 도서관 사서들이 엄선한 올해의 필독서"
                                        query="사서추천"
                                        categoryId="1108"
                                    />
                                )}
                                {activeSubMenu === '연령별 추천 도서' && (
                                    <RecommendationSection
                                        title="연령별 매칭 도서"
                                        subtitle="우리 아이 발달 단계에 맞춘 연령별 추천 도서"
                                        query="베스트셀러"
                                        categoryId="1108"
                                    />
                                )}
                                {activeSubMenu === '수상 도서작' && (
                                    <RecommendationSection
                                        title="수상 도서작"
                                        subtitle="문학상 수상으로 작품성을 인정받은 수작"
                                        query="수상작"
                                        categoryId="1108"
                                    />
                                )}
                            </div>
                        )}
                    </div>
                </main>
            </div>

            {/* ============================================================== */}
            {/* Mobile / Hybrid App View (lg:hidden) */}
            {/* ============================================================== */}
            <div className="lg:hidden flex flex-col min-h-screen bg-[#F8F9FA] pb-24">
                {activeSubMenu !== '' ? (
                    // Detail List View for Mobile
                    <div className="flex flex-col min-h-screen bg-[#FDFDFD]">
                        {/* Header */}
                        <header className="bg-white border-b border-gray-100 px-4 pb-3 flex items-center gap-3 sticky top-0 z-40 shrink-0 pt-[calc(0.75rem+env(safe-area-inset-top,0px))]">
                            <button
                                onClick={handleCloseSection}
                                className="p-1.5 hover:bg-gray-100 rounded-full transition-colors text-gray-700 active:scale-95"
                            >
                                <ChevronLeft size={22} />
                            </button>
                            <h1 className="text-[17px] font-black tracking-tight text-gray-900">{activeSubMenu}</h1>
                        </header>

                        {/* Content */}
                        <div className="flex-1 p-4">
                            {activeSubMenu === '아이 맞춤 추천 도서' && (
                                <RecommendationSection
                                    title="아이 맞춤 추천 도서"
                                    subtitle={activeChild ? `${activeChild.name}의 연령과 선호 주제를 바탕으로 구성한 추천 도서` : "우리 아이를 위한 맞춤 추천 도서"}
                                    query={getChildRecommendationParams(activeChild, 'popular').query}
                                    categoryId={getChildRecommendationParams(activeChild, 'popular').categoryId}
                                />
                            )}
                            {activeSubMenu === '사서 추천' && (
                                <RecommendationSection
                                    title="사서 추천"
                                    subtitle="전국 도서관 사서들이 엄선한 올해의 필독서"
                                    query="사서추천"
                                    categoryId="1108"
                                />
                            )}
                            {activeSubMenu === '연령별 추천 도서' && (
                                <RecommendationSection
                                    title="연령별 매칭 도서"
                                    subtitle="우리 아이 발달 단계에 맞춘 연령별 추천 도서"
                                    query="베스트셀러"
                                    categoryId="1108"
                                />
                            )}
                            {activeSubMenu === '수상 도서작' && (
                                <RecommendationSection
                                    title="수상 도서작"
                                    subtitle="문학상 수상으로 작품성을 인정받은 수작"
                                    query="수상작"
                                    categoryId="1108"
                                />
                            )}
                        </div>
                    </div>
                ) : (
                    // Dashboard Home for Mobile
                    <>
                        {/* Mobile Header */}
                        <header className="bg-white border-b border-gray-100 px-4 pb-3.5 flex items-center justify-between sticky top-0 z-40 shrink-0 pt-[calc(0.875rem+env(safe-area-inset-top,0px))]">
                            <div className="flex items-center gap-2 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                                <div className="relative w-8 h-8 bg-white border border-gray-100 rounded-xl p-1.5 flex items-center justify-center shadow-sm">
                                    <div className="relative w-full h-full">
                                        <Image
                                            src="/images/logo_transparent_v2.png"
                                            alt="Book,ok Logo"
                                            fill
                                            className="object-contain"
                                            sizes="28px"
                                        />
                                    </div>
                                </div>
                                <span className="text-[17px] font-extrabold tracking-tight text-[#101828]">Book,ok Kids</span>
                            </div>

                            <div className="flex items-center gap-3">
                                <button 
                                    onClick={() => setIsMobileSearchOpen(!isMobileSearchOpen)}
                                    className="text-gray-700 p-1 active:scale-95 transition-transform"
                                >
                                    {isMobileSearchOpen ? <X size={20} /> : <Search size={20} />}
                                </button>
                                <button className="text-gray-700 p-1 active:scale-95 transition-transform">
                                    <Bell size={20} />
                                </button>
                                {user && activeChild && (
                                    <button
                                        onClick={() => setInterestSheetOpen(true)}
                                        className="relative flex items-center gap-0.5 h-6 px-2 rounded-full border border-[#01C950] bg-[#EEFFF5] text-[#01C950] text-[12px] font-bold active:scale-95 transition-transform"
                                    >
                                        <SlidersHorizontal size={12} />
                                        <span>관심사</span>
                                        {interestIds.length > 0 && (
                                            <span className="absolute -top-2 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                                                {interestIds.length}
                                            </span>
                                        )}
                                    </button>
                                )}
                                {user ? (
                                    <button
                                        onClick={() => router.push('/mypage')}
                                        className="bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/20 rounded-full px-3 py-1 text-[11px] font-black tracking-tight hover:bg-[#16A34A]/20 active:scale-95 transition-all"
                                    >
                                        프로필
                                    </button>
                                ) : (
                                    <button 
                                        onClick={openLoginModal}
                                        className="bg-black text-white rounded-full px-3 py-1 text-[11px] font-black tracking-tight hover:bg-gray-800 active:scale-95 transition-all"
                                    >
                                        로그인
                                    </button>
                                )}
                            </div>
                        </header>

                        {/* Mobile Search Input Overlay */}
                        {isMobileSearchOpen && (
                            <div className="p-4 bg-white border-b border-gray-100 sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] z-30 animate-in slide-in-from-top-2">
                                <div className="relative">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                                    <input
                                        type="text"
                                        placeholder="도서 검색..."
                                        className="w-full bg-gray-50 rounded-xl py-2.5 pl-12 pr-4 outline-none focus:ring-2 focus:ring-green-500 font-medium text-sm text-gray-900"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && searchQuery.trim()) {
                                                router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
                                                setIsMobileSearchOpen(false);
                                            }
                                        }}
                                        autoFocus
                                    />
                                </div>
                            </div>
                        )}

                        {/* Welcome Message & Child Quick Switcher */}
                        <div className="p-5 bg-white border-b border-gray-50">
                            <div className="flex items-center justify-between mb-1.5">
                                <p className="text-xs font-bold text-gray-400">
                                    {user ? `안녕하세요 ${userProfile?.nickname || user?.user_metadata?.name || "학부모"}님!` : "안녕하세요! 반가워요."}
                                </p>
                                {user && children.length > 0 && (
                                    <span className="text-[10px] font-black text-[#16A34A] bg-green-50 border border-green-100 px-2.5 py-0.5 rounded-full">
                                        자녀 {children.length}명
                                    </span>
                                )}
                            </div>

                            {activeChild ? (
                                <h2 className="text-xl font-black leading-tight text-gray-900 tracking-tight">
                                    {activeChild.name}를 위한 오늘의 책,<br />
                                    <span className="text-gray-900">함께 골라볼까요?</span>
                                </h2>
                            ) : (
                                <div 
                                    className="bg-[#E8F5E9] p-4 rounded-[20px] border border-[#16A34A]/10 mt-1 cursor-pointer hover:bg-[#E8F5E9]/80 transition-colors"
                                    onClick={() => {
                                        if (user) {
                                            openOnboardingModal();
                                        } else {
                                            openLoginModal();
                                        }
                                    }}
                                >
                                    <h2 className="text-xs font-black leading-tight text-[#16A34A] tracking-tight">
                                        {user 
                                            ? `✨ ${userProfile?.nickname || user?.user_metadata?.name || "학부모"} 부모님, 자녀 프로필을 등록하고 맞춤 추천을 시작해보세요! 🚀` 
                                            : "✨ 로그인하고 자녀를 등록하여 맞춤 독서 관리를 시작해 보세요!"}
                                    </h2>
                                </div>
                            )}

                            {/* Quick Child Switcher Bar */}
                            {user && children.length > 0 && (
                                <div className="flex items-center gap-2 mt-3.5 overflow-x-auto scrollbar-hide py-1">
                                    {children.map((child) => {
                                        const isSelected = activeChild?.id === child.id;
                                        return (
                                            <button
                                                key={child.id}
                                                type="button"
                                                onClick={() => handleSelectChild(child)}
                                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black transition-all shrink-0 active:scale-95 ${
                                                    isSelected
                                                        ? 'bg-[#16A34A] text-white shadow-sm ring-2 ring-[#16A34A]/20'
                                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                                }`}
                                            >
                                                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black ${
                                                    isSelected ? 'bg-white text-[#16A34A]' : 'bg-gray-200 text-gray-700'
                                                }`}>
                                                    {child.name.charAt(0)}
                                                </span>
                                                <span>{child.name}</span>
                                                <span className={`text-[10px] font-bold ${isSelected ? 'text-green-100' : 'text-gray-400'}`}>
                                                    ({child.age}세)
                                                </span>
                                            </button>
                                        );
                                    })}
                                    <button
                                        type="button"
                                        onClick={() => openOnboardingModal()}
                                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold text-gray-500 bg-gray-50 border border-dashed border-gray-300 hover:text-[#16A34A] hover:border-green-300 transition-colors shrink-0 active:scale-95"
                                    >
                                        <Plus size={12} />
                                        <span>자녀 추가</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        {user && activeChild && interestIds.length === 0 && !promptDismissed && (
                            <InterestPromptCard
                                childName={activeChild.name}
                                onStart={() => setInterestSheetOpen(true)}
                                onLater={dismissInterestPrompt}
                            />
                        )}

                        {/* Challenge Banner Carousel */}
                        <div className="px-5 py-2">
                            <button
                                onClick={() => {
                                    if (!user) {
                                        openLoginModal();
                                    } else if (children.length === 0) {
                                        router.push('/mypage');
                                    } else {
                                        setIsChallengeModalOpen(true);
                                    }
                                }}
                                className="w-full text-left bg-[#E1F2FF] rounded-[10px] pl-[22px] relative overflow-hidden flex items-center h-[88px] active:scale-[0.99] transition-transform"
                            >
                                <div className="space-y-[5px] z-10 w-[142px] shrink-0">
                                    <div className="text-[10px] font-semibold text-[#17A1FF]">이번 주 독서 챌린지</div>
                                    <h3 className="text-base font-bold text-[#2A2A2A]">
                                        {!user 
                                            ? "독서 챌린지 도전하기 🔥" 
                                            : children.length === 0 
                                                ? "독서 챌린지 준비 완료! 🎁" 
                                                : !hasReadBooks 
                                                    ? "첫 책 읽기 도전! 📖" 
                                                    : `${consecutiveDays}일 연속 책 읽기 🔥`}
                                    </h3>
                                    <p className="text-[11px] font-medium text-[#6B6B66]">
                                        {!user 
                                            ? "로그인하고 아이와 함께 매일 책 읽기 챌린지를 시작해보세요!" 
                                            : children.length === 0 
                                                ? "아이 프로필을 등록하면 연령별 맞춤 챌린지 혜택을 드려요." 
                                                : !hasReadBooks 
                                                    ? "오늘 읽은 책을 서재에 등록하고 챌린지 불꽃을 피워보세요!" 
                                                    : (consecutiveDays >= READING_KING_DAYS 
                                                        ? "🎉 챌린지 성공! '독서왕' 뱃지 획득 완료!" 
                                                        : `${READING_KING_DAYS - consecutiveDays}일만 더 하면 '독서왕' 뱃지 획득!`)}
                                    </p>
                                </div>
                                
                                <div className="absolute right-[29px] top-[10px] w-[122px] rounded-[6px] bg-white p-[4px] shadow-[0_4px_9px_-2px_rgba(0,0,0,0.25)]">
                                    <div className="relative h-[85px] overflow-hidden rounded-[4px] bg-gradient-to-br from-[#DCFCE7] to-[#EFF6FF]">
                                        <Image
                                            src="/images/hero_child_reading_3d.png"
                                            alt="Child reading 3D"
                                            fill
                                            className="object-cover"
                                            sizes="114px"
                                        />
                                    </div>
                                </div>
                            </button>
                            {/* Carousel Indicators */}
                            <div className="flex justify-center items-center gap-1.5 mt-2" aria-hidden>
                                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                            </div>
                        </div>

                        {/* Section 1: Child Custom Personalized Recommended Books */}
                        <div className="py-4 space-y-3.5">
                            <div className="flex justify-between items-center px-5">
                                <div>
                                    <h3 className="font-black text-base text-gray-900 tracking-tight">
                                        {activeChild ? `${activeChild.name}를 위한 맞춤 추천` : "우리 아이 맞춤 추천도서"}
                                    </h3>
                                    {interestKey && <p className="mt-1 text-xs font-medium text-gray-500">관심사를 바탕으로 추천했어요</p>}
                                </div>
                                <span onClick={() => handleOpenSection('아이 맞춤 추천 도서', 'custom')} className="text-xs font-bold text-gray-400 cursor-pointer active:text-[#16A34A] transition-colors">더보기 &gt;</span>
                            </div>

                            {interestKey ? (
                                <div className="flex gap-1 px-5 overflow-x-auto scrollbar-hide">
                                    {interestIds.map(id => {
                                        const topic = getInterestTopic(id)!;
                                        const isActive = id === activeInterestTab;
                                        return (
                                            <button
                                                key={id}
                                                onClick={() => setInterestTab(id)}
                                                aria-pressed={isActive}
                                                className={`flex items-center gap-0.5 h-[25px] px-2.5 rounded-full border text-[11px] shrink-0 transition-colors ${
                                                    isActive ? 'bg-black border-black text-white font-bold' : 'bg-white border-[#F0F0F0] text-gray-400 font-semibold'
                                                }`}
                                            >
                                                <topic.Icon size={12} />
                                                <span>{topic.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="flex gap-2 px-5 text-xs font-bold">
                                    {(['popular', 'latest'] as const).map(type => (
                                        <button
                                            key={type}
                                            onClick={() => setCustomSort(type)}
                                            className={`px-3 py-1.5 rounded-full transition-all border ${
                                                customSort === type
                                                    ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-black'
                                                    : 'bg-white border-gray-150 text-gray-400'
                                            }`}
                                        >
                                            {type === 'popular' ? '인기순' : '최신순'}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Custom Books scroll view */}
                            <div className="flex overflow-x-auto gap-4 py-1 px-5 scrollbar-hide">
                                {customLoading ? (
                                    Array.from({ length: 4 }).map((_, i) => (
                                        <div key={i} className="bg-white rounded-[24px] p-3 border border-gray-100 w-[136px] shrink-0 animate-pulse">
                                            <div className="w-full h-[150px] bg-gray-150 rounded-[16px] mb-2" />
                                            <div className="h-3 bg-gray-150 rounded w-4/5 mb-1" />
                                            <div className="h-2.5 bg-gray-150 rounded w-3/5" />
                                        </div>
                                    ))
                                ) : (
                                    customDisplayBooks.map((book, idx) => (
                                        <div key={idx} onClick={() => {
                                            trackEvent("book_card_click", {
                                                source: "home_custom",
                                                book_id: String(book.id),
                                                position: idx + 1,
                                            });
                                            router.push(`/book/?id=${book.id}`);
                                        }} className="bg-white rounded-[24px] p-3 border border-green-100/40 shadow-[0_4px_12px_rgba(0,0,0,0.02)] w-[136px] shrink-0 cursor-pointer active:scale-[0.97] transition-all">
                                            <div className="relative w-full h-[150px] rounded-[16px] overflow-hidden mb-2.5 border border-gray-50">
                                                <OptimizedImage src={book.coverUrl} alt={book.title} fill className="object-cover" sizes="136px" sizePreset="thumbnail" />
                                            </div>
                                            <h4 className="font-extrabold text-xs text-gray-900 tracking-tight line-clamp-1 mb-0.5">{book.title}</h4>
                                            <p className="text-[10px] text-gray-400 font-bold tracking-tight mb-1 truncate">{book.author} / {book.publisher}</p>
                                            <BookRating rating={book.rating} iconSize={10} className="text-[11px]" />
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Section 2: Librarian Recommended Books */}
                        <div className="py-2 space-y-3.5">
                            <div className="flex justify-between items-center px-5">
                                <h3 className="font-black text-base text-gray-900 tracking-tight">사서가 추천하는 책</h3>
                                <span onClick={() => handleOpenSection('사서 추천', 'librarian')} className="text-xs font-bold text-gray-400 cursor-pointer active:text-[#16A34A] transition-colors">더보기 &gt;</span>
                            </div>

                            {/* Sort Filter Tabs */}
                            <div className="flex gap-2 px-5 text-xs font-bold">
                                <button
                                    onClick={() => setLibrarianSort('popular')}
                                    className={`px-3 py-1.5 rounded-full transition-all border ${
                                        librarianSort === 'popular'
                                            ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-black'
                                            : 'bg-white border-gray-150 text-gray-400'
                                    }`}
                                >
                                    인기순
                                </button>
                                <button
                                    onClick={() => setLibrarianSort('latest')}
                                    className={`px-3 py-1.5 rounded-full transition-all border ${
                                        librarianSort === 'latest'
                                            ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-black'
                                            : 'bg-white border-gray-150 text-gray-400'
                                    }`}
                                >
                                    최신순
                                </button>
                            </div>

                            {/* Librarian Books scroll view */}
                            <div className="flex overflow-x-auto gap-4 py-1 px-5 scrollbar-hide">
                                {librarianLoading ? (
                                    Array.from({ length: 4 }).map((_, i) => (
                                        <div key={i} className="bg-white rounded-[24px] p-3 border border-gray-100 w-[136px] shrink-0 animate-pulse">
                                            <div className="w-full h-[150px] bg-gray-150 rounded-[16px] mb-2" />
                                            <div className="h-3 bg-gray-150 rounded w-4/5 mb-1" />
                                            <div className="h-2.5 bg-gray-150 rounded w-3/5" />
                                        </div>
                                    ))
                                ) : (
                                    librarianBooks.map((book, idx) => (
                                        <div key={idx} onClick={() => {
                                            trackEvent("book_card_click", {
                                                source: "home_librarian",
                                                book_id: String(book.id),
                                                position: idx + 1,
                                            });
                                            router.push(`/book/?id=${book.id}`);
                                        }} className="bg-white rounded-[24px] p-3 border border-gray-100 shadow-[0_4px_12px_rgba(0,0,0,0.02)] w-[136px] shrink-0 cursor-pointer active:scale-[0.97] transition-all">
                                            <div className="relative w-full h-[150px] rounded-[16px] overflow-hidden mb-2.5 border border-gray-50">
                                                <OptimizedImage src={book.coverUrl} alt={book.title} fill className="object-cover" sizes="136px" sizePreset="thumbnail" />
                                            </div>
                                            <h4 className="font-extrabold text-xs text-gray-900 tracking-tight line-clamp-1 mb-0.5">{book.title}</h4>
                                            <p className="text-[10px] text-gray-400 font-bold tracking-tight mb-1 truncate">{book.author} / {book.publisher}</p>
                                            <BookRating rating={book.rating} iconSize={10} className="text-[11px]" />
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Section 3: Award Winner Books */}
                        <div className="py-2 space-y-3.5">
                            <div className="flex justify-between items-center px-5">
                                <h3 className="font-black text-base text-gray-900 tracking-tight">수상작 도서</h3>
                                <span onClick={() => handleOpenSection('수상 도서작', 'awards')} className="text-xs font-bold text-gray-400 cursor-pointer active:text-[#16A34A] transition-colors">더보기 &gt;</span>
                            </div>

                            {/* Sort Filter Tabs */}
                            <div className="flex gap-2 px-5 text-xs font-bold">
                                <button
                                    onClick={() => setAwardSort('popular')}
                                    className={`px-3 py-1.5 rounded-full transition-all border ${
                                        awardSort === 'popular'
                                            ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-black'
                                            : 'bg-white border-gray-150 text-gray-400'
                                    }`}
                                >
                                    인기순
                                </button>
                                <button
                                    onClick={() => setAwardSort('latest')}
                                    className={`px-3 py-1.5 rounded-full transition-all border ${
                                        awardSort === 'latest'
                                            ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white font-black'
                                            : 'bg-white border-gray-150 text-gray-400'
                                    }`}
                                >
                                    최신순
                                </button>
                            </div>

                            {/* Award Books scroll view */}
                            <div className="flex overflow-x-auto gap-4 py-1 px-5 scrollbar-hide">
                                {awardLoading ? (
                                    Array.from({ length: 4 }).map((_, i) => (
                                        <div key={i} className="bg-white rounded-[24px] p-3 border border-gray-100 w-[136px] shrink-0 animate-pulse">
                                            <div className="w-full h-[150px] bg-gray-150 rounded-[16px] mb-2" />
                                            <div className="h-3 bg-gray-150 rounded w-4/5 mb-1" />
                                            <div className="h-2.5 bg-gray-150 rounded w-3/5" />
                                        </div>
                                    ))
                                ) : (
                                    awardBooks.map((book, idx) => (
                                        <div key={idx} onClick={() => {
                                            trackEvent("book_card_click", {
                                                source: "home_award",
                                                book_id: String(book.id),
                                                position: idx + 1,
                                            });
                                            router.push(`/book/?id=${book.id}`);
                                        }} className="bg-white rounded-[24px] p-3 border border-gray-100 shadow-[0_4px_12px_rgba(0,0,0,0.02)] w-[136px] shrink-0 cursor-pointer active:scale-[0.97] transition-all">
                                            <div className="relative w-full h-[150px] rounded-[16px] overflow-hidden mb-2.5 border border-gray-50">
                                                <OptimizedImage src={book.coverUrl} alt={book.title} fill className="object-cover" sizes="136px" sizePreset="thumbnail" />
                                            </div>
                                            <h4 className="font-extrabold text-xs text-gray-900 tracking-tight line-clamp-1 mb-0.5">{book.title}</h4>
                                            <p className="text-[10px] text-gray-400 font-bold tracking-tight mb-1 truncate">{book.author} / {book.publisher}</p>
                                            <BookRating rating={book.rating} iconSize={10} className="text-[11px]" />
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                        <Yes24Attribution className="pb-6" />
                    </>
                )}
            </div>

            {/* Reading Challenge Modal */}
            {isChallengeModalOpen && (
                <div
                    className="fixed inset-0 z-70 flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
                    style={{ paddingTop: "calc(1rem + env(safe-area-inset-top, 0px))", paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
                >
                    <div className="bg-white rounded-[32px] w-full max-w-sm p-6 shadow-2xl relative animate-in zoom-in-95 duration-200 flex flex-col max-h-full overflow-y-auto overscroll-contain">
                        {/* Close Button */}
                        <button 
                            onClick={() => {
                                setIsChallengeModalOpen(false);
                                setShowCongrats(false);
                            }}
                            className="absolute top-4 right-4 p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-500 rounded-full transition-colors"
                        >
                            <X size={18} />
                        </button>

                        <div className="text-center mt-2 mb-4">
                            <span className="text-[10px] font-black text-[#16A34A] bg-green-50 border border-green-100 px-3 py-1 rounded-full uppercase tracking-wider">독서 챌린지</span>
                            <h3 className="text-lg font-black text-gray-900 mt-3">
                                {activeChild ? `${activeChild.name}의 독서 여정` : "자녀 독서 여정"}
                            </h3>
                            <p className="text-xs text-gray-400 font-bold mt-1">매일 독서하고 멋진 타이틀 뱃지를 수집해보세요!</p>
                        </div>

                        {/* Progress Board */}
                        <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 flex flex-col items-center mb-4 relative overflow-hidden">
                            <div className="text-3xl mb-1">🔥</div>
                            <div className="text-2xl font-black text-gray-900">
                                {consecutiveDays}일 연속
                            </div>
                            <p className="text-xs font-bold text-gray-400 mt-1">
                                {consecutiveDays >= READING_KING_DAYS ? "주간 목표를 달성했습니다!" : "꾸준히 책을 읽고 있어요!"}
                            </p>

                            {/* Progress bar */}
                            <div className="w-full bg-gray-200 h-2 rounded-full mt-3 overflow-hidden">
                                <div 
                                    className="bg-gradient-to-r from-green-500 to-emerald-400 h-full transition-all duration-500"
                                    style={{ width: `${Math.min((consecutiveDays / 7) * 100, 100)}%` }}
                                />
                            </div>
                            <div className="flex justify-between w-full text-[10px] text-gray-400 font-bold mt-1">
                                <span>0일</span>
                                <span>{READING_KING_DAYS}일 목표 (독서왕)</span>
                            </div>
                        </div>

                        {/* Badges Grid */}
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            {/* Badge 1: 새싹 독서가 */}
                            <div className={`p-3 rounded-2xl border flex flex-col items-center text-center transition-all ${
                                consecutiveDays >= 3 
                                    ? "bg-emerald-50/50 border-emerald-100 text-emerald-800" 
                                    : "bg-gray-50/50 border-gray-100 text-gray-300"
                            }`}>
                                <span className={`text-2xl mb-1.5 ${consecutiveDays >= 3 ? "" : "grayscale opacity-30"}`}>🌱</span>
                                <span className="text-[11px] font-black">새싹 독서가</span>
                                <span className="text-[9px] font-bold text-gray-400 mt-0.5">3일 연속 달성</span>
                            </div>

                            {/* Badge 2: 독서왕 */}
                            <div className={`p-3 rounded-2xl border flex flex-col items-center text-center transition-all relative overflow-hidden ${
                                consecutiveDays >= READING_KING_DAYS 
                                    ? "bg-amber-50/50 border-amber-100 text-amber-800 ring-2 ring-amber-400/20" 
                                    : "bg-gray-50/50 border-gray-100 text-gray-300"
                            }`}>
                                {consecutiveDays >= READING_KING_DAYS && (
                                    <span className="absolute top-1 right-1 flex h-2 w-2">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                                    </span>
                                )}
                                <span className={`text-2xl mb-1.5 ${consecutiveDays >= READING_KING_DAYS ? "" : "grayscale opacity-30"}`}>👑</span>
                                <span className="text-[11px] font-black">독서왕</span>
                                <span className="text-[9px] font-bold text-gray-400 mt-0.5">{READING_KING_DAYS}일 연속 달성</span>
                            </div>
                        </div>

                        {/* Rankings Leaderboard */}
                        {(() => {
                            const activeUserLabel = activeChild 
                                ? `${activeChild.name} (나)` 
                                : user 
                                    ? `${userProfile?.nickname || user?.user_metadata?.name || "학부모"} 부모님 (나)` 
                                    : "게스트 (나)";
                            const rankings = [
                                { name: "독서왕 민준이 👑", days: 12 },
                                { name: "책벌레 은서 🌱", days: 9 },
                                { name: activeUserLabel, days: consecutiveDays, isMe: true },
                                { name: "책사랑 민지 📚", days: 6 },
                                { name: "성실한 지율이 🔥", days: 4 }
                            ].sort((a, b) => b.days - a.days);

                            return (
                                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 mb-4">
                                    <h4 className="text-xs font-black text-gray-800 mb-3 flex items-center gap-1">
                                        <Award size={14} className="text-amber-500" />
                                        실시간 챌린지 랭킹 (참여일수 기준)
                                    </h4>
                                    <div className="space-y-1.5">
                                        {rankings.map((rank, index) => (
                                            <div 
                                                key={index} 
                                                className={`flex items-center justify-between text-xs p-1.5 rounded-xl transition-all ${
                                                    rank.isMe 
                                                        ? "bg-[#16A34A]/10 border border-[#16A34A]/20 font-black text-green-700 shadow-sm" 
                                                        : "text-gray-500"
                                                }`}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <span className={`w-4 text-center font-bold ${
                                                        index === 0 ? "text-amber-500 font-black" :
                                                        index === 1 ? "text-slate-400" :
                                                        index === 2 ? "text-amber-700" : "text-gray-400"
                                                    }`}>
                                                        {index + 1}
                                                    </span>
                                                    <span className="truncate max-w-[120px]">{rank.name}</span>
                                                </div>
                                                <span className="shrink-0 font-bold">{rank.days}일째</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })()}

                        {/* Reading Form inputs */}
                        {!hasReadToday ? (
                            <div className="space-y-3.5 mb-4">
                                <div>
                                    <label className="text-[10px] font-black text-gray-400 block mb-1">읽은 책 제목</label>
                                    <input 
                                        type="text" 
                                        placeholder="어떤 책을 함께 읽으셨나요?" 
                                        className="w-full bg-gray-50 border border-gray-100 rounded-xl py-2 px-3 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-green-200 transition-all font-bold text-gray-900"
                                        value={challengeBookTitle}
                                        onChange={(e) => setChallengeBookTitle(e.target.value)}
                                    />
                                    {/* Quick Pick from Scraps / Recent Reads */}
                                    {quickPickBooks.length > 0 && (
                                        <div className="mt-1.5">
                                            <span className="text-[9.5px] font-black text-gray-400 block mb-1">📌 내 서재/찜한 책에서 빠른 선택</span>
                                            <div className="flex gap-1.5 overflow-x-auto scrollbar-hide py-0.5">
                                                {quickPickBooks.map((title, i) => (
                                                    <button
                                                        key={i}
                                                        type="button"
                                                        onClick={() => setChallengeBookTitle(title)}
                                                        className="px-2.5 py-1 rounded-full bg-green-50/80 border border-green-200/60 text-[10px] font-bold text-green-800 whitespace-nowrap active:scale-95 hover:bg-green-100 transition-all"
                                                    >
                                                        {title}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="text-[10px] font-black text-gray-400 block mb-1">짧은 독서 소감</label>
                                    <textarea 
                                        rows={2}
                                        placeholder="아이가 책을 읽고 어떤 반응이나 소감을 보였나요?" 
                                        className="w-full bg-gray-50 border border-gray-100 rounded-xl py-2 px-3 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-green-200 transition-all font-medium text-gray-900"
                                        value={challengeReview}
                                        onChange={(e) => setChallengeReview(e.target.value)}
                                    />
                                    {/* Preset Review Chips */}
                                    <div className="mt-1.5">
                                        <span className="text-[9.5px] font-black text-gray-400 block mb-1">💬 자주 쓰는 소감</span>
                                        <div className="flex flex-wrap gap-1">
                                            {[
                                                "재미있게 완독했어요 ⭐",
                                                "아이가 또 읽어달래요 👍",
                                                "그림이 따뜻하고 예뻐요 🎨",
                                                "호기심과 질문이 많아졌어요 💡",
                                                "스스로 집중해서 읽었어요 📖"
                                            ].map((preset, i) => (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    onClick={() => setChallengeReview(preset)}
                                                    className="px-2 py-0.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[9.5px] font-bold text-gray-600 active:scale-95 transition-all"
                                                >
                                                    {preset}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-green-50 border border-green-100 rounded-2xl p-3.5 mb-4 flex flex-col gap-1">
                                <h4 className="text-xs font-black text-green-800 flex items-center gap-1.5">
                                    <Check size={14} className="stroke-[3]" /> 오늘 읽은 책 기록 완료!
                                </h4>
                                <p className="text-[11px] text-green-700 font-bold leading-relaxed">
                                    📖 <strong>{challengeBookTitle}</strong><br/>
                                    💬 &quot;{challengeReview}&quot;
                                </p>
                            </div>
                        )}

                        {/* Action Button */}
                        {showCongrats ? (
                            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-3 text-center mb-4 animate-in slide-in-from-bottom-2 duration-300">
                                <div className="text-xl">🎉</div>
                                <h4 className="text-xs font-black text-amber-900 mt-1">축하합니다!</h4>
                                <p className="text-[10px] text-amber-700 font-bold mt-0.5">
                                    {READING_KING_DAYS}일 연속 독서 달성으로 <strong>&apos;독서왕&apos;</strong> 뱃지를 잠금 해제했습니다!
                                </p>
                            </div>
                        ) : null}

                        <button
                            onClick={async () => {
                                if (hasReadToday) return;
                                if (!challengeBookTitle.trim() || !challengeReview.trim()) {
                                    toast.error("읽은 책 제목과 짧은 소감을 입력해주세요!");
                                    return;
                                }

                                try {
                                    // 1. Supabase read_books insert (책 마스터(books)와 연결되지 않는 직접 입력 기록이라 book_id는 null)
                                    if (user && activeChild) {
                                        const { error } = await supabase.from('read_books').insert({
                                            user_id: user.id,
                                            child_id: activeChild.id,
                                            book_id: null,
                                            read_date: new Date().toISOString(),
                                            observation_data: { 
                                                book_title: challengeBookTitle, 
                                                review: challengeReview, 
                                                is_challenge: true 
                                            }
                                        });
                                        if (error) throw error;
                                    }
                                } catch (e) {
                                    // 저장에 실패했는데 완료로 보이면 기록이 사라지므로, 상태를 바꾸지 않고 안내한다
                                    console.error("Challenge record save failed:", e);
                                    toast.error("독서 기록을 저장하지 못했어요. 잠시 후 다시 시도해주세요.");
                                    return;
                                }

                                // 2. State updates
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
                                    setObtainedBadges(prev => [...prev, "독서왕"]);
                                    setShowCongrats(true);
                                }
                            }}
                            disabled={hasReadToday}
                            className={`w-full py-3.5 rounded-2xl font-black text-sm transition-all flex items-center justify-center gap-1.5 ${
                                hasReadToday 
                                    ? "bg-gray-150 text-gray-400 cursor-not-allowed" 
                                    : "bg-[#16A34A] text-white hover:bg-green-700 active:scale-[0.98] shadow-md shadow-green-600/10"
                            }`}
                        >
                            {hasReadToday ? (
                                <span className="flex items-center gap-1.5 justify-center">
                                    <Check size={16} />
                                    오늘의 독서 기록 완료
                                </span>
                            ) : (
                                "오늘의 독서 완료하고 뱃지 채우기 📖"
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* Child Onboarding Modal (Triggered on Signup or when Onboarding is requested) */}
            {activeChild && (
                <InterestSheet open={interestSheetOpen} onClose={() => setInterestSheetOpen(false)} child={activeChild} />
            )}
            <ChildOnboardingModal
                isOpen={isChildOnboardingOpen}
                onClose={() => {
                    closeOnboardingModal();
                    if (onboardingParam) {
                        router.replace('/');
                    }
                }}
                onSuccess={(newChild) => {
                    setActiveChild(newChild);
                    if (typeof window !== 'undefined') {
                        localStorage.setItem('bookok_active_child_id', String(newChild.id));
                    }
                    if (onboardingParam) {
                        router.replace('/');
                    }
                }}
            />

            <MainPopup />
        </div>
    );
}

export default function HomeContent() {
    return (
        <Suspense fallback={null}>
            <HomeContentInner />
        </Suspense>
    );
}
