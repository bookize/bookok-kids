"use client";

import { useEffect, useState } from "react";
import Header from "@widgets/layout/Header";
import { useAuth } from "@features/auth/AuthContext";
import { supabase, supabaseUrl, supabaseAnonKey } from "@shared/lib/supabase";
import { Child, MainMenu, ReadBook, BookScrap } from "@shared/types";
import { User, Plus, X, BookOpen, Bookmark, BarChart2, ChevronRight, BookMarked, Star, AlertTriangle, Edit2, Check, MapPin, Building, Trash2, ShieldCheck, Lock } from "lucide-react";
import { REGIONS, SUB_REGIONS } from "@shared/lib/regions";
import { useRouter } from "next/navigation";
import Link from "next/link";
import EmptyState from "@shared/ui/EmptyState";
import { toast } from "sonner";
import { safeFetch } from "@shared/lib/api";
import MobileDrawer from "@shared/ui/MobileDrawer";
import SkeletonLoader from "@shared/ui/SkeletonLoader";
import ParentalGateModal from "@shared/ui/ParentalGateModal";
import KoreanDatePicker from "@shared/ui/KoreanDatePicker";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Capacitor } from "@capacitor/core";
import { trackEvent, mapChildAgeGroup } from "@shared/lib/analytics";


export default function MyPage() {
    const [activeMenu, setActiveMenu] = useState<MainMenu>('rec');
    const [, setActiveSubMenu] = useState('');
    const { user, userProfile, signOut, loading: authLoading, isInitialized, refreshChildren, children, refreshProfile, activeChild: contextActiveChild, selectChild } = useAuth();

    const [isEditingNickname, setIsEditingNickname] = useState(false);
    const [editedNickname, setEditedNickname] = useState("");
    const [isSavingNickname, setIsSavingNickname] = useState(false);

    const handleEditNicknameClick = () => {
        setEditedNickname(userProfile?.nickname || user?.email?.split('@')[0] || "");
        setIsEditingNickname(true);
    };

    const handleSaveNickname = async () => {
        if (!editedNickname.trim() || !user) return;
        setIsSavingNickname(true);
        try {
            const { error } = await supabase.from('profiles').update({ nickname: editedNickname.trim() }).eq('id', user.id);
            if (error) throw error;
            await refreshProfile();
            setIsEditingNickname(false);
            toast.success("닉네임이 변경되었습니다.");
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "알 수 없는 오류";
            toast.error("닉네임 변경 실패: " + errorMessage);
        } finally {
            setIsSavingNickname(false);
        }
    };
    // const [children, setChildren] = useState<Child[]>([]); // Removed: Using context children
    const router = useRouter();

    // Child creation state
    const [newChildNickname, setNewChildNickname] = useState('');
    const [newChildBirthdate, setNewChildBirthdate] = useState('');
    const [newChildType, setNewChildType] = useState('유아');
    const [isAddingChild, setIsAddingChild] = useState(false);

    // Active Child & Stats
    const [activeChild, setLocalActiveChild] = useState<Child | null>(null);
    const setActiveChild = (child: Child | null) => {
        setLocalActiveChild(child);
        selectChild(child);
    };

    useEffect(() => {
        if (contextActiveChild) {
            setLocalActiveChild(contextActiveChild);
        } else if (children.length > 0) {
            setLocalActiveChild(children[0]);
        }
    }, [contextActiveChild, children]);
    const [editingChild, setEditingChild] = useState<Child | null>(null);
    const [readBookCount, setReadBookCount] = useState(0);
    const [readBooks, setReadBooks] = useState<ReadBook[]>([]);
    const [showReadBooksModal, setShowReadBooksModal] = useState(false);

    // Scrapped books state
    const [scrapBooks, setScrapBooks] = useState<BookScrap[]>([]);
    const [isScrapLoading, setIsScrapLoading] = useState(false);
    const [showScrapBooksModal, setShowScrapBooksModal] = useState(false);

    // Library registration state & local optimistic state
    const [isAddingLibrary, setIsAddingLibrary] = useState(false);
    const [favoriteLibs, setFavoriteLibs] = useState<Array<{ libCode: string; libName: string }>>([]);
    const [selectedRegion, setSelectedRegion] = useState("");
    const [selectedSubRegion, setSelectedSubRegion] = useState("");
    const [foundLibraries, setFoundLibraries] = useState<Array<{ libCode: string; libName: string; address: string }>>([]);
    const [isSearchingLibraries, setIsSearchingLibraries] = useState(false);
    const [isSavingLibrary, setIsSavingLibrary] = useState(false);

    // Sync favoriteLibs with userProfile
    useEffect(() => {
        if (userProfile?.favorite_libraries && Array.isArray(userProfile.favorite_libraries)) {
            setFavoriteLibs(userProfile.favorite_libraries);
        } else {
            setFavoriteLibs([]);
        }
    }, [userProfile?.favorite_libraries]);

    // Parental Control State (Google Play Families Policy Compliance)
    const [isSocialEnabled, setIsSocialEnabled] = useState(true);
    const [showParentalGate, setShowParentalGate] = useState(false);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('bookok_parental_social_enabled');
            if (saved !== null) {
                setIsSocialEnabled(saved === 'true');
            }
        }
        if (user?.user_metadata) {
            if (user.user_metadata.parental_pin) {
                localStorage.setItem('bookok_parental_pin', user.user_metadata.parental_pin);
            }
            if (typeof user.user_metadata.is_social_enabled === 'boolean') {
                setIsSocialEnabled(user.user_metadata.is_social_enabled);
                localStorage.setItem('bookok_parental_social_enabled', String(user.user_metadata.is_social_enabled));
            }
        }
    }, [user]);

    const handleToggleSocialSetting = () => {
        setShowParentalGate(true);
    };

    const handleParentalGateSuccess = async () => {
        const nextValue = !isSocialEnabled;
        setIsSocialEnabled(nextValue);
        if (typeof window !== 'undefined') {
            localStorage.setItem('bookok_parental_social_enabled', String(nextValue));
        }
        if (user) {
            await supabase.auth.updateUser({
                data: { is_social_enabled: nextValue }
            }).catch(e => console.warn("Supabase user_metadata sync error:", e));
        }
        toast.success(nextValue ? "자녀의 커뮤니티 소셜 기능이 활성화되었습니다." : "자녀의 커뮤니티 소셜 기능이 제한(차단)되었습니다.");
    };

    const [showPinChangeModal, setShowPinChangeModal] = useState(false);
    const [newPinInput, setNewPinInput] = useState("");

    const handleSaveNewPin = async () => {
        if (!newPinInput.trim() || newPinInput.trim().length < 4) {
            toast.error("비밀번호는 최소 4자리 이상 입력해주세요.");
            return;
        }
        const pin = newPinInput.trim();
        if (typeof window !== 'undefined') {
            localStorage.setItem('bookok_parental_pin', pin);
        }
        if (user) {
            await supabase.auth.updateUser({
                data: { parental_pin: pin }
            }).catch(e => console.warn("Supabase user_metadata sync error:", e));
        }
        toast.success("보호자 비밀번호가 Supabase 계정에 저장되었습니다.");
        setShowPinChangeModal(false);
        setNewPinInput("");
    };

    useEffect(() => {
        const fetchLibraries = async () => {
            if (!selectedRegion || !selectedSubRegion) {
                setFoundLibraries([]);
                return;
            }
            setIsSearchingLibraries(true);
            try {
                const response = await safeFetch(`${supabaseUrl}/functions/v1/library`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': supabaseAnonKey,
                        'Authorization': `Bearer ${supabaseAnonKey}`
                    },
                    body: JSON.stringify({ apiType: 'search', region: selectedRegion, dtl_region: selectedSubRegion })
                });
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const data = await response.json();
                setFoundLibraries(data.libraries || []);
            } catch (err) {
                console.error(err);
                toast.error("도서관 목록을 불러오지 못했습니다.");
            } finally {
                setIsSearchingLibraries(false);
            }
        };
        fetchLibraries();
    }, [selectedRegion, selectedSubRegion]);

    const handleAddLibrary = async (lib: { libCode: string; libName: string }) => {
        if (!user) {
            toast.error("로그인이 필요합니다.");
            return;
        }

        if (Capacitor.isNativePlatform()) {
            await Haptics.impact({ style: ImpactStyle.Light });
        }

        const currentLibs = favoriteLibs.length > 0 ? favoriteLibs : (Array.isArray(userProfile?.favorite_libraries) ? userProfile.favorite_libraries : []);

        if (currentLibs.length >= 3) {
            toast.error("자주가는 도서관은 최대 3곳까지만 등록할 수 있습니다.");
            return;
        }
        if (currentLibs.some(l => String(l.libCode) === String(lib.libCode))) {
            toast.error("이미 등록된 도서관입니다.");
            return;
        }

        setIsSavingLibrary(true);
        const updatedLibs = [...currentLibs, { libCode: String(lib.libCode), libName: lib.libName }];
        // Optimistic UI update
        setFavoriteLibs(updatedLibs);

        try {
            const { error } = await supabase
                .from('profiles')
                .update({ favorite_libraries: updatedLibs })
                .eq('id', user.id);
                
            if (error) throw error;
            
            trackEvent("favorite_library_add", {
                library_count: updatedLibs.length,
                region_code: selectedRegion || "unknown",
            });
            await refreshProfile();
            toast.success(`${lib.libName}이(가) 등록되었습니다.`);
            setIsAddingLibrary(false);
            setSelectedRegion("");
            setSelectedSubRegion("");
            setFoundLibraries([]);
        } catch (err) {
            console.error("Supabase update error:", err);
            const errorMessage = err instanceof Error ? err.message : "알 수 없는 오류";
            toast.error("도서관 등록 실패: " + errorMessage);
            if (userProfile?.favorite_libraries) setFavoriteLibs(userProfile.favorite_libraries);
        } finally {
            setIsSavingLibrary(false);
        }
    };

    const handleDeleteLibrary = async (libCode: string) => {
        if (!user) return;

        if (Capacitor.isNativePlatform()) {
            await Haptics.impact({ style: ImpactStyle.Light });
        }

        const currentLibs = favoriteLibs.length > 0 ? favoriteLibs : (Array.isArray(userProfile?.favorite_libraries) ? userProfile.favorite_libraries : []);
        const updatedLibs = currentLibs.filter(l => String(l.libCode) !== String(libCode));
        
        // Optimistic UI update for instant response
        setFavoriteLibs(updatedLibs);

        try {
            const { error } = await supabase
                .from('profiles')
                .update({ favorite_libraries: updatedLibs })
                .eq('id', user.id);
                
            if (error) throw error;
            await refreshProfile();
            toast.success("도서관이 삭제되었습니다.");
        } catch (err) {
            console.error("Supabase delete error:", err);
            const errorMessage = err instanceof Error ? err.message : "알 수 없는 오류";
            toast.error("도서관 삭제 실패: " + errorMessage);
            if (userProfile?.favorite_libraries) setFavoriteLibs(userProfile.favorite_libraries);
        }
    };

    const fetchScrapBooks = async () => {
        if (!user) return;
        setIsScrapLoading(true);
        try {
            const { data, error } = await supabase
                .from('book_scraps')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });
            if (error) throw error;
            setScrapBooks((data as BookScrap[]) || []);
        } catch (err) {
            console.error("Fetch scrap books error:", err);
            toast.error("스크랩 도서 목록을 불러오지 못했습니다.");
        } finally {
            setIsScrapLoading(false);
        }
    };

    const handleDeleteScrap = async (isbn: string) => {
        if (!user) return;
        if (Capacitor.isNativePlatform()) {
            await Haptics.impact({ style: ImpactStyle.Light });
        }
        setScrapBooks(prev => prev.filter(b => b.isbn !== isbn));
        try {
            const { error } = await supabase
                .from('book_scraps')
                .delete()
                .eq('user_id', user.id)
                .eq('isbn', isbn);
            if (error) throw error;
            toast.success("스크랩을 취소했습니다.");
        } catch (err) {
            console.error("Delete scrap error:", err);
            toast.error("스크랩 취소 중 오류가 발생했습니다.");
            fetchScrapBooks();
        }
    };

    const [forceReady, setForceReady] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            setForceReady(true);
        }, 3000);
        return () => clearTimeout(timer);
    }, []);

// Active child is synchronized with AuthContext

    useEffect(() => {
        if ((isInitialized || forceReady) && !user && !authLoading) {
            router.push('/?login=true');
        }
    }, [isInitialized, forceReady, user, authLoading, router]);

    // Fallback automatic recovery timer to trigger profile refresh if it stays missing for too long
    useEffect(() => {
        let timer: NodeJS.Timeout;
        if ((isInitialized || forceReady) && user && !userProfile && !authLoading) {
            timer = setTimeout(() => {
                console.log("UserProfile missing after initialization, triggering fallback profile refresh.");
                refreshProfile?.().catch(console.error);
            }, 2000);
        }
        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [isInitialized, forceReady, user, userProfile, authLoading, refreshProfile]);

    // Removed local fetchChildren logic to avoid race conditions with AuthContext

    useEffect(() => {
        if (activeChild) {
            fetchReadBooks();
        } else {
            setReadBookCount(0);
            setReadBooks([]);
        }
    }, [activeChild]);

    const fetchReadBooks = async () => {
        if (!activeChild) return;
        setIsBooksLoading(true);

        try {
            const { data, error, count } = await supabase
                .from('read_books')
                .select('*, books(*)', { count: 'exact' })
                .eq('child_id', activeChild.id)
                .order('read_date', { ascending: false });

            if (error) {
                throw error;
            }

            setReadBookCount(count || 0);
            if (data) setReadBooks(data);
        } catch (error) {
            console.error("Error fetching read books:", error);
            const errorMessage = error instanceof Error ? error.message : "알 수 없는 오류";
            toast.error("읽은 책 목록을 불러오는데 실패했습니다: " + errorMessage);
            setReadBookCount(0);
            setReadBooks([]);
        } finally {
            setIsBooksLoading(false);
        }
    };

    const [isLoading, setIsLoading] = useState(false);
    const [isBooksLoading, setIsBooksLoading] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    const handleDeleteAccount = async () => {
        if (isDeletingAccount) return;
        setIsDeletingAccount(true);
        const toastId = toast.loading("계정 삭제 중...");

        try {
            const { error } = await supabase.functions.invoke('delete-account', {
                method: 'DELETE'
            });

            if (error) {
                throw error;
            }

            toast.success("계정이 삭제되었습니다. 이용해 주셔서 감사합니다.", { id: toastId, duration: 4000 });
            setTimeout(() => { window.location.href = '/'; }, 2000);
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : '알 수 없는 오류';
            toast.error("계정 삭제 중 오류: " + message, { id: toastId });
            setIsDeletingAccount(false);
            setShowDeleteModal(false);
        }
    };

    const handleChildProfileSubmit = async () => {
        if (!newChildNickname || !newChildBirthdate || !user) {
            toast.error('이름과 생년월일을 모두 입력해주세요.');
            return;
        }

        setIsLoading(true);

        try {
            if (editingChild) {
                const { data, error } = await supabase.from('children').update({
                    name: newChildNickname,
                    birthdate: newChildBirthdate,
                    type: newChildType,
                }).eq('id', editingChild.id).select().single();

                if (error) {
                    toast.error('아이 프로필 수정 실패: ' + error.message);
                } else {
                    toast.success('아이 프로필이 수정되었습니다.');
                    setNewChildNickname('');
                    setNewChildBirthdate('');
                    setIsAddingChild(false);
                    setEditingChild(null);
                    await refreshChildren(); // Refresh global context
                    
                    if (data) {
                        const birthYear = new Date(data.birthdate).getFullYear();
                        const age = new Date().getFullYear() - birthYear;
                        setActiveChild({ ...data, age });
                    }
                }
            } else {
                const { data, error } = await supabase.from('children').insert({
                    name: newChildNickname,
                    birthdate: newChildBirthdate,
                    type: newChildType,
                    parent_id: user.id
                }).select().single();

                if (error) {
                    toast.error('아이 프로필 추가 실패: ' + error.message);
                } else {
                    toast.success('아이 프로필이 추가되었습니다.');
                    setNewChildNickname('');
                    setNewChildBirthdate('');
                    setIsAddingChild(false);
                    await refreshChildren(); // Refresh global context
                    
                    if (data) {
                        const birthYear = new Date(data.birthdate).getFullYear();
                        const age = new Date().getFullYear() - birthYear;
                        trackEvent("child_profile_create", {
                            child_age_group: mapChildAgeGroup({ age, type: newChildType }),
                            topic_count: 0,
                            source: "mypage",
                        });
                        setActiveChild({ ...data, age });
                    }
                }
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "알 수 없는 오류";
            toast.error("오류가 발생했습니다: " + errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    const handleChildDelete = async (childId: string, event: React.MouseEvent) => {
        event.stopPropagation();
        if (!confirm("정말 이 아이 프로필을 삭제하시겠습니까? 관련 데이터가 모두 삭제됩니다.")) return;

        setIsLoading(true);
        try {
            const { error } = await supabase.from('children').delete().eq('id', childId);
            if (error) {
                toast.error('아이 프로필 삭제 실패: ' + error.message);
            } else {
                toast.success('아이 프로필이 삭제되었습니다.');
                await refreshChildren();
                
                if (activeChild?.id === childId) {
                    setActiveChild(null);
                }
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "오류";
            toast.error("삭제 중 오류가 발생했습니다: " + errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    // ... (rest of code) ...

    const handleLogout = async () => {
        if (isLoggingOut) return;
        setIsLoggingOut(true);
        const toastId = toast.loading("로그아웃 중...");
        
        try {
            await signOut();
            toast.success("로그아웃되었습니다.", { id: toastId });
            window.location.href = '/'; 
        } catch (e) {
            console.error(e);
            toast.error("로그아웃 중 오류가 발생했습니다.", { id: toastId });
            window.location.href = '/';
        }
    };

    const [searchQuery, setSearchQuery] = useState("");

    const handleSearch = () => {
        if (searchQuery.trim()) {
            router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
        }
    };

    const dummySetView = () => { };

    return (
        <div className="min-h-screen bg-[#FDFDFD] text-gray-900 font-sans pb-24 lg:pb-0">
            <Header
                view="mypage"
                setView={dummySetView}
                activeMenu={activeMenu}
                setActiveMenu={setActiveMenu}
                setActiveSubMenu={setActiveSubMenu}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                handleSearch={handleSearch}
            />


            <div className="max-w-xl mx-auto px-6 py-8">
                {(!isInitialized || authLoading) && !forceReady ? (
                    // Loading Skeleton
                    <div className="space-y-8 animate-pulse">
                        <div className="flex items-center gap-5 mb-10">
                            <div className="w-20 h-20 bg-gray-200 rounded-full"></div>
                            <div>
                                <div className="h-6 w-32 bg-gray-200 rounded mb-2"></div>
                                <div className="h-4 w-24 bg-gray-200 rounded"></div>
                            </div>
                        </div>
                        <div className="h-40 bg-gray-200 rounded-4xl"></div>
                        <div className="space-y-4">
                            <div className="h-24 bg-gray-200 rounded-4xl"></div>
                            <div className="h-24 bg-gray-200 rounded-4xl"></div>
                        </div>
                    </div>
                ) : !user ? (
                    <div className="p-12 text-center text-gray-500">
                        <p className="font-medium text-lg mb-2">로그인이 필요한 서비스입니다.</p>
                        <p className="text-sm text-gray-400">로그인 페이지로 이동 중...</p>
                    </div>
                ) : (
                    <>
                        {/* Profile Section */}
                        <div className="flex items-center gap-5 mb-10">
                            <div className="w-20 h-20 bg-gray-200 rounded-full flex items-center justify-center text-gray-500 overflow-hidden shrink-0">
                                <User size={40} />
                            </div>
                            <div className="flex-1 min-w-0">
                                {isEditingNickname ? (
                                    <div className="flex items-center gap-2">
                                        <input 
                                            type="text" 
                                            value={editedNickname}
                                            onChange={(e) => setEditedNickname(e.target.value)}
                                            className="w-full max-w-[200px] p-2 border border-gray-200 rounded-xl text-lg font-black focus:outline-none focus:ring-2 focus:ring-green-500"
                                            autoFocus
                                            disabled={isSavingNickname}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') handleSaveNickname();
                                            }}
                                        />
                                        <button onClick={handleSaveNickname} disabled={isSavingNickname} className="p-2 bg-green-500 text-white rounded-xl hover:bg-green-600 disabled:opacity-50">
                                            {isSavingNickname ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Check size={20} />}
                                        </button>
                                        <button onClick={() => setIsEditingNickname(false)} disabled={isSavingNickname} className="p-2 bg-gray-100 text-gray-500 rounded-xl hover:bg-gray-200 disabled:opacity-50">
                                            <X size={20} />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-2xl font-black text-gray-900 truncate max-w-[200px]">
                                            {userProfile?.nickname || user?.user_metadata?.name || user?.user_metadata?.nickname || user?.email?.split('@')[0] || '사용자'}
                                        </h2>
                                        <button onClick={handleEditNicknameClick} className="p-1.5 text-gray-400 hover:text-green-500 hover:bg-green-50 rounded-lg transition-colors">
                                            <Edit2 size={16} />
                                        </button>
                                    </div>
                                )}
                                <p className="text-gray-400 text-sm mt-1 truncate">{user?.email}</p>
                            </div>
                        </div>

                        {/* Main List Menu */}
                        <div className="space-y-4">
                            {/* Children Section */}
                            <div className="bg-white rounded-4xl p-6 shadow-sm border border-gray-100">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="p-2.5 bg-green-100 text-green-600 rounded-xl"><Plus size={20} /></div>
                                    <h3 className="text-lg font-bold">아이 프로필</h3>
                                </div>

                                {/* List of Children */}
                                <div className="space-y-3 mb-4">
                                    {children.map(child => (
                                        <div
                                            key={child.id}
                                            onClick={() => setActiveChild(child)}
                                            className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all cursor-pointer ${activeChild?.id === child.id ? 'bg-green-50 border-2 border-green-100' : 'bg-gray-50 border border-transparent'}`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black shadow-sm ${activeChild?.id === child.id ? 'bg-green-500 text-white' : 'bg-white text-green-600'}`}>
                                                    {child.name[0]}
                                                </div>
                                                <div className="text-left">
                                                    <div className={`font-bold text-sm ${activeChild?.id === child.id ? 'text-green-900' : 'text-gray-900'}`}>{child.name}</div>
                                                    <div className="text-xs text-gray-400">{child.age}세 · {child.type}</div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                                {activeChild?.id === child.id && (
                                                    <div className="text-xs font-bold text-green-600 bg-white px-2 py-1 rounded-lg shadow-sm mr-1">선택됨</div>
                                                )}
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setEditingChild(child);
                                                        setNewChildNickname(child.name);
                                                        setNewChildBirthdate(child.birthdate);
                                                        setNewChildType(child.type);
                                                        setIsAddingChild(true);
                                                    }}
                                                    className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-white rounded-lg transition"
                                                    title="수정"
                                                >
                                                    <Edit2 size={14} />
                                                </button>
                                                <button
                                                    onClick={(e) => handleChildDelete(child.id, e)}
                                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-white rounded-lg transition"
                                                    title="삭제"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Add Child Button / Form */}
                                {!isAddingChild ? (
                                    <button onClick={() => {
                                        setEditingChild(null);
                                        setNewChildNickname('');
                                        setNewChildBirthdate('');
                                        setNewChildType('유아');
                                        setIsAddingChild(true);
                                    }} className="w-full py-3 text-center text-sm font-bold text-gray-400 hover:text-green-600 border border-dashed border-gray-200 rounded-xl transition-colors">
                                        + 아이 프로필 추가하기
                                    </button>
                                ) : (
                                    <div className="bg-gray-50 p-5 rounded-2xl animate-in fade-in">
                                        <div className="flex justify-between items-center mb-4">
                                            <h4 className="font-bold text-sm">{editingChild ? '프로필 수정' : '새 프로필 입력'}</h4>
                                            <button onClick={() => {
                                                setIsAddingChild(false);
                                                setEditingChild(null);
                                                setNewChildNickname('');
                                                setNewChildBirthdate('');
                                                setNewChildType('유아');
                                            }}><X size={16} className="text-gray-400" /></button>
                                        </div>
                                        <div className="space-y-4">
                                            <div>
                                                <label className="block text-xs font-bold text-gray-500 mb-1 ml-1">아이 이름 (닉네임)</label>
                                                <input type="text" id="childNickname" name="childNickname" placeholder="이름 (닉네임)" value={newChildNickname} onChange={e => setNewChildNickname(e.target.value)} disabled={isLoading} className="w-full p-3 rounded-xl border border-gray-200 text-sm font-bold outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-50" />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-gray-500 mb-1 ml-1">자녀 출생일 (연 / 월 / 일)</label>
                                                <KoreanDatePicker
                                                    id="childBirthdate"
                                                    name="childBirthdate"
                                                    value={newChildBirthdate}
                                                    onChange={(dateStr) => {
                                                        setNewChildBirthdate(dateStr);
                                                        if (dateStr) {
                                                            const birthYear = new Date(dateStr).getFullYear();
                                                            const currentYear = new Date().getFullYear();
                                                            const age = currentYear - birthYear;
                                                            if (age <= 4) setNewChildType('영아');
                                                            else if (age <= 7) setNewChildType('유아');
                                                            else if (age <= 10) setNewChildType('초등저학년');
                                                            else setNewChildType('초등고학년');
                                                        }
                                                    }}
                                                    disabled={isLoading}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-gray-500 mb-1 ml-1">연령 구분</label>
                                                <select id="childType" name="childType" value={newChildType} onChange={e => setNewChildType(e.target.value)} disabled={isLoading} className="w-full p-3 rounded-xl border border-gray-200 text-sm font-bold outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-50">
                                                    <option value="영아">영아 (0-4세)</option>
                                                    <option value="유아">유아 (5-7세)</option>
                                                    <option value="초등저학년">초등 저학년 (8-10세)</option>
                                                    <option value="초등고학년">초등 고학년 (11-13세)</option>
                                                </select>
                                            </div>
                                            <button
                                                onClick={handleChildProfileSubmit}
                                                disabled={isLoading}
                                                className="w-full bg-green-600 text-white py-3 rounded-xl font-bold text-sm shadow-lg shadow-green-100 hover:bg-green-700 transition flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed"
                                            >
                                                {isLoading ? (
                                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                ) : (
                                                    editingChild ? '수정 완료' : '등록 완료'
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* 자주가는 도서관 Section */}
                            <div className="bg-white rounded-4xl p-6 shadow-sm border border-gray-100 animate-in fade-in">
                                <div className="flex items-center justify-between mb-6">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 bg-green-100 text-green-600 rounded-xl">
                                            <MapPin size={20} />
                                        </div>
                                        <h3 className="text-lg font-bold">자주가는 도서관</h3>
                                    </div>
                                    <span className="text-xs text-gray-400 font-bold">
                                        {favoriteLibs.length} / 3
                                    </span>
                                </div>

                                {/* List of Favorite Libraries */}
                                <div className="space-y-3 mb-4">
                                    {favoriteLibs.map(lib => (
                                        <div
                                            key={lib.libCode}
                                            className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-transparent hover:border-gray-100 transition-all"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-white text-green-600 flex items-center justify-center font-black shadow-sm shrink-0">
                                                    <Building size={18} />
                                                </div>
                                                <div className="text-left min-w-0">
                                                    <div className="font-bold text-sm text-gray-900 truncate">{lib.libName}</div>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    e.preventDefault();
                                                    handleDeleteLibrary(lib.libCode);
                                                }}
                                                className="w-10 h-10 flex items-center justify-center p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 active:bg-red-100 rounded-xl transition-colors shrink-0 touch-manipulation cursor-pointer"
                                                aria-label={`${lib.libName} 삭제`}
                                            >
                                                <X size={18} />
                                            </button>
                                        </div>
                                    ))}

                                    {favoriteLibs.length === 0 && !isAddingLibrary && (
                                        <p className="text-sm text-gray-400 text-center py-6 leading-relaxed">
                                            자주가는 도서관을 등록하고<br />도서 소장 및 대출 가능 여부를 확인해 보세요.
                                        </p>
                                    )}
                                </div>

                                {/* Add Library Button / Form */}
                                {!isAddingLibrary ? (
                                    favoriteLibs.length < 3 && (
                                        <button
                                            type="button"
                                            onClick={() => setIsAddingLibrary(true)}
                                            className="w-full py-3.5 text-center text-sm font-bold text-gray-400 hover:text-green-600 border border-dashed border-gray-200 rounded-xl hover:border-green-300 transition-all cursor-pointer"
                                        >
                                            + 자주가는 도서관 추가하기
                                        </button>
                                    )
                                ) : (
                                    <div className="bg-gray-50 p-5 rounded-2xl animate-in fade-in duration-300">
                                        <div className="flex justify-between items-center mb-4">
                                            <h4 className="font-bold text-sm text-gray-900">도서관 검색 및 추가</h4>
                                            <button onClick={() => {
                                                setIsAddingLibrary(false);
                                                setSelectedRegion("");
                                                setSelectedSubRegion("");
                                                setFoundLibraries([]);
                                            }} className="p-1 hover:bg-gray-200 rounded-lg text-gray-400">
                                                <X size={16} />
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            {/* 시도 선택 */}
                                            <select
                                                value={selectedRegion}
                                                onChange={e => {
                                                    setSelectedRegion(e.target.value);
                                                    setSelectedSubRegion("");
                                                    setFoundLibraries([]);
                                                }}
                                                className="w-full p-3 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-green-500 transition-all"
                                            >
                                                <option value="">시/도 선택</option>
                                                {REGIONS.map(reg => (
                                                    <option key={reg.code} value={reg.code}>{reg.name}</option>
                                                ))}
                                            </select>

                                            {/* 시군구 선택 */}
                                            {selectedRegion && (
                                                <select
                                                    value={selectedSubRegion}
                                                    onChange={e => setSelectedSubRegion(e.target.value)}
                                                    className="w-full p-3 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 outline-none focus:border-green-500 transition-all animate-in fade-in"
                                                >
                                                    <option value="">시/군/구 선택</option>
                                                    {SUB_REGIONS[selectedRegion]?.map(sub => (
                                                        <option key={sub.code} value={sub.code}>{sub.name}</option>
                                                    ))}
                                                </select>
                                            )}

                                            {/* 검색 결과 리스트 */}
                                            {selectedSubRegion && (
                                                <div className="mt-4 border-t border-gray-200/50 pt-3">
                                                    <p className="text-xs font-bold text-gray-400 mb-2">검색 결과</p>
                                                    {isSearchingLibraries ? (
                                                        <div className="flex justify-center py-6">
                                                            <div className="w-6 h-6 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></div>
                                                        </div>
                                                    ) : foundLibraries.length > 0 ? (
                                                        <div className="max-h-48 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                                                            {foundLibraries.map(lib => {
                                                                const isAlreadyAdded = favoriteLibs.some(l => String(l.libCode) === String(lib.libCode));
                                                                return (
                                                                    <div
                                                                        key={lib.libCode}
                                                                        className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-100 hover:border-green-200 transition-all text-xs"
                                                                    >
                                                                        <div className="flex-1 min-w-0 pr-2">
                                                                            <div className="font-bold text-gray-900 truncate">{lib.libName}</div>
                                                                            <div className="text-[10px] text-gray-400 truncate mt-0.5">{lib.address}</div>
                                                                        </div>
                                                                        <button
                                                                            onClick={() => handleAddLibrary(lib)}
                                                                            disabled={isAlreadyAdded || isSavingLibrary}
                                                                            className={`px-3 py-1.5 rounded-lg font-bold text-[10px] shrink-0 transition-all ${
                                                                                isAlreadyAdded 
                                                                                    ? 'bg-gray-100 text-gray-400 cursor-default' 
                                                                                    : 'bg-green-600 text-white hover:bg-green-700 active:scale-95 cursor-pointer shadow-sm shadow-green-100'
                                                                            }`}
                                                                        >
                                                                            {isAlreadyAdded ? '등록됨' : '추가'}
                                                                        </button>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs text-gray-400 text-center py-4">해당 지역에 검색된 도서관이 없습니다.</p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* 자녀 보호 기능 설정 (Google Play Families Policy Compliance) */}
                            <div className="bg-white rounded-4xl p-6 shadow-sm border border-gray-100 animate-in fade-in">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 bg-indigo-100 text-indigo-600 rounded-xl">
                                            <ShieldCheck size={20} />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold text-gray-900">자녀 보호 기능 설정</h3>
                                            <p className="text-xs text-gray-400">Google Play 가족 정책 준수 - 소셜 기능 제어</p>
                                        </div>
                                    </div>
                                    <span className="text-xs font-black px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-100">
                                        Parental Controls
                                    </span>
                                </div>

                                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 flex items-center justify-between mb-3">
                                    <div>
                                        <div className="font-extrabold text-sm text-gray-900 flex items-center gap-1.5">
                                            <span>커뮤니티 소셜 기능 허용</span>
                                            {isSocialEnabled ? (
                                                <span className="text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-md border border-green-200">사용 중</span>
                                            ) : (
                                                <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-md border border-red-200">차단됨</span>
                                            )}
                                        </div>
                                        <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                                            비활성화 시 자녀의 게시글/댓글 작성이 제한됩니다. (성인 확인 필요)
                                        </p>
                                    </div>

                                    <button
                                        onClick={handleToggleSocialSetting}
                                        className={`w-14 h-8 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                                            isSocialEnabled ? 'bg-indigo-600 justify-end' : 'bg-gray-300 justify-start'
                                        }`}
                                    >
                                        <div className="w-6 h-6 rounded-full bg-white shadow-md flex items-center justify-center font-bold text-[10px] text-gray-700">
                                            {isSocialEnabled ? 'ON' : 'OFF'}
                                        </div>
                                    </button>
                                </div>

                                <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-4 flex items-center justify-between">
                                    <div>
                                        <div className="font-extrabold text-sm text-indigo-950 flex items-center gap-1.5">
                                            <span>🔑 보호자 비밀번호(PIN) 설정</span>
                                        </div>
                                        <p className="text-xs text-indigo-700/80 mt-1 leading-relaxed">
                                            아동 보호 성인 인증 및 커뮤니티 진입 시 사용할 4자리 비밀번호를 설정합니다.
                                        </p>
                                    </div>

                                    <button
                                        onClick={() => setShowPinChangeModal(true)}
                                        className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer shrink-0"
                                    >
                                        비밀번호 변경
                                    </button>
                                </div>
                            </div>

                            {/* Menu Items */}
                            <button
                                onClick={() => setShowReadBooksModal(true)}
                                disabled={!activeChild}
                                className="w-full bg-white rounded-4xl p-6 shadow-sm border border-gray-100 flex items-center justify-between hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-blue-50 text-blue-500 rounded-xl flex items-center justify-center"><BookOpen size={20} strokeWidth={2.5} /></div>
                                    <div className="text-left">
                                        <h3 className="font-bold text-gray-900">읽은 책 기록</h3>
                                        <p className="text-xs text-gray-400 mt-0.5">
                                            {activeChild ? `${activeChild.name} 어린이가 읽은 ${readBookCount}권의 책` : '아이를 선택해주세요'}
                                        </p>
                                    </div>
                                </div>
                                <ChevronRight size={20} className="text-gray-300" />
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    if (!user) {
                                        toast.error("로그인이 필요합니다.");
                                        return;
                                    }
                                    fetchScrapBooks();
                                    setShowScrapBooksModal(true);
                                }}
                                className="w-full bg-white rounded-4xl p-6 shadow-sm border border-gray-100 flex items-center justify-between hover:bg-gray-50 transition-colors cursor-pointer"
                            >
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-yellow-50 text-yellow-500 rounded-xl flex items-center justify-center"><Bookmark size={20} strokeWidth={2.5} /></div>
                                    <div className="text-left">
                                        <h3 className="font-bold text-gray-900">스크랩한 책</h3>
                                        <p className="text-xs text-gray-400 mt-0.5">나중에 읽으려고 저장한 책</p>
                                    </div>
                                </div>
                                <ChevronRight size={20} className="text-gray-300" />
                            </button>

                            <button onClick={() => router.push('/solution')} className="w-full bg-white rounded-4xl p-6 shadow-sm border border-gray-100 flex items-center justify-between hover:bg-gray-50 transition-colors">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-purple-50 text-purple-500 rounded-xl flex items-center justify-center"><BarChart2 size={20} strokeWidth={2.5} /></div>
                                    <div className="text-left">
                                        <h3 className="font-bold text-gray-900">독서 성향 분석</h3>
                                        <p className="text-xs text-gray-400 mt-0.5">AI가 분석한 우리 아이 맞춤 리포트</p>
                                    </div>
                                </div>
                                <ChevronRight size={20} className="text-gray-300" />
                            </button>
                        </div>

                        <div className="mt-8 text-center space-y-3">
                            <button 
                                onClick={handleLogout} 
                                disabled={isLoggingOut}
                                className={`text-gray-400 text-xs font-bold underline hover:text-red-500 transition-opacity ${isLoggingOut ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                {isLoggingOut ? "로그아웃 중..." : "로그아웃"}
                            </button>
                            <div>
                                <button
                                    onClick={() => setShowDeleteModal(true)}
                                    disabled={isDeletingAccount}
                                    className="text-gray-300 text-xs hover:text-red-400 transition-colors"
                                >
                                    계정 탈퇴
                                </button>
                            </div>
                            <div className="flex justify-center items-center space-x-4 mt-4 mb-2">
                                <Link href="/terms" className="text-gray-400 text-[11px] hover:text-gray-600 underline underline-offset-2 transition-colors">이용약관</Link>
                                <span className="text-gray-300 text-[10px]">|</span>
                                <Link href="/privacy" className="text-gray-400 text-[11px] hover:text-gray-600 underline underline-offset-2 transition-colors">개인정보처리방침</Link>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Read Books - Mobile Drawer / Desktop Modal */}
            {showReadBooksModal && (
                <>
                    {/* Mobile: Bottom sheet drawer */}
                    <div className="lg:hidden">
                        <MobileDrawer
                            isOpen={showReadBooksModal}
                            onClose={() => setShowReadBooksModal(false)}
                            title={`${activeChild?.name}의 서재 (${readBookCount}권)`}
                        >
                            <div className="space-y-4">
                                {isBooksLoading ? (
                                    <SkeletonLoader type="list" count={3} />
                                ) : readBooks.length > 0 ? (
                                    readBooks.map((item, idx) => (
                                        <div key={idx} className="flex gap-5 p-5 bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-green-500">
                                            <div className="w-20 h-28 bg-gray-100 rounded-xl overflow-hidden shrink-0 shadow-sm flex items-center justify-center text-gray-300">
                                                {item.books?.imgsrc ? (
                                                    <img src={item.books.imgsrc} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    <BookOpen size={32} />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
                                                <div>
                                                    <h4 className="font-bold text-gray-900 text-lg line-clamp-1 leading-tight">{item.books?.title || item.observation_data?.book_title || '제목 없음'}</h4>
                                                    <p className="text-sm text-gray-400 mt-1 line-clamp-1">{item.books?.author || '저자 미상'}</p>
                                                </div>
                                                
                                                <div className="mt-3">
                                                    <div className="flex flex-wrap items-center gap-3 mb-3">
                                                        {item.rating && (
                                                            <div className="flex items-center gap-1 bg-yellow-50 px-2 py-0.5 rounded-lg border border-yellow-100">
                                                                <Star size={14} className="text-yellow-400 fill-yellow-400" />
                                                                <span className="text-xs font-black text-yellow-700">{item.rating}</span>
                                                            </div>
                                                        )}
                                                        {item.difficulty_rating && (
                                                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                                                                item.difficulty_rating === '쉬움' ? 'bg-blue-50 text-blue-600' : 
                                                                item.difficulty_rating === '적당' ? 'bg-green-50 text-green-600' : 
                                                                'bg-orange-50 text-orange-600'
                                                            }`}>
                                                                {item.difficulty_rating}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-gray-400 text-[11px] font-bold">
                                                        {new Date(item.read_date).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })} 읽음
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <EmptyState icon={BookMarked} title="아직 읽은 책이 없어요" description="아이와 함께 책을 읽고 기록을 남겨보세요!" />
                                )}
                            </div>
                        </MobileDrawer>
                    </div>

                    {/* Desktop: Center modal */}
                    <div className="hidden lg:flex fixed inset-0 z-50 items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
                        <div className="bg-white rounded-3xl w-full max-w-lg h-[80vh] flex flex-col shadow-2xl animate-in zoom-in-95">
                            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">{activeChild?.name}의 서재</h3>
                                    <p className="text-xs text-gray-500 mt-1">총 {readBookCount}권의 책을 읽었어요!</p>
                                </div>
                                <button onClick={() => setShowReadBooksModal(false)} className="p-2 hover:bg-gray-100 rounded-full text-gray-500"><X size={24} /></button>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                                {isBooksLoading ? (
                                    <SkeletonLoader type="list" count={3} />
                                ) : readBooks.length > 0 ? (
                                    readBooks.map((item, idx) => (
                                        <div key={idx} className="flex gap-5 p-5 bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow border-l-4 border-l-green-500">
                                            <div className="w-20 h-28 bg-gray-100 rounded-xl overflow-hidden shrink-0 shadow-sm flex items-center justify-center text-gray-300">
                                                {item.books?.imgsrc ? (
                                                    <img src={item.books.imgsrc} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    <BookOpen size={32} />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
                                                <div>
                                                    <h4 className="font-bold text-gray-900 text-lg line-clamp-1 leading-tight">{item.books?.title || item.observation_data?.book_title || '제목 없음'}</h4>
                                                    <p className="text-sm text-gray-400 mt-1 line-clamp-1">{item.books?.author || '저자 미상'}</p>
                                                </div>
                                                
                                                <div className="mt-3">
                                                    <div className="flex flex-wrap items-center gap-3 mb-3">
                                                        {item.rating && (
                                                            <div className="flex items-center gap-1 bg-yellow-50 px-2 py-0.5 rounded-lg border border-yellow-100">
                                                                <Star size={14} className="text-yellow-400 fill-yellow-400" />
                                                                <span className="text-xs font-black text-yellow-700">{item.rating}</span>
                                                            </div>
                                                        )}
                                                        {item.difficulty_rating && (
                                                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                                                                item.difficulty_rating === '쉬움' ? 'bg-blue-50 text-blue-600' : 
                                                                item.difficulty_rating === '적당' ? 'bg-green-50 text-green-600' : 
                                                                'bg-orange-50 text-orange-600'
                                                            }`}>
                                                                {item.difficulty_rating}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-gray-400 text-[11px] font-bold">
                                                        {new Date(item.read_date).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })} 읽음
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <EmptyState icon={BookMarked} title="아직 읽은 책이 없어요" description="아이와 함께 책을 읽고 기록을 남겨보세요!" />
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* 계정 탈퇴 확인 모달 */}
            {showDeleteModal && (
                <div className="fixed inset-0 z-70 flex items-center justify-center px-4 bg-black/50 backdrop-blur-sm animate-in fade-in" style={{ paddingTop: "calc(1rem + env(safe-area-inset-top, 0px))", paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}>
                    <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl animate-in zoom-in-95 overflow-y-auto max-h-full">
                        {/* 헤더 */}
                        <div className="bg-red-50 px-6 pt-8 pb-6 text-center">
                            <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <AlertTriangle size={28} className="text-red-500" />
                            </div>
                            <h3 className="text-xl font-black text-gray-900">정말 탈퇴하시겠어요?</h3>
                            <p className="text-sm text-gray-500 mt-2 leading-relaxed">
                                탈퇴 시 모든 데이터가 <strong className="text-red-600">영구 삭제</strong>되며
                                <br />복구할 수 없습니다.
                            </p>
                        </div>
                        {/* 삭제되는 데이터 목록 */}
                        <div className="px-6 py-5">
                            <p className="text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider">삭제되는 데이터</p>
                            <ul className="space-y-2">
                                {['아이 프로필 및 독서 기록', '독서 목표 및 분석 리포트', '계정 정보 및 로그인 이력'].map((item) => (
                                    <li key={item} className="flex items-center gap-2 text-sm text-gray-600">
                                        <X size={14} className="text-red-400 shrink-0" />
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        {/* 버튼 */}
                        <div className="px-6 pb-6 flex flex-col gap-2">
                            <button
                                onClick={handleDeleteAccount}
                                disabled={isDeletingAccount}
                                className="w-full py-3.5 bg-red-500 hover:bg-red-600 text-white font-black rounded-2xl transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isDeletingAccount ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        삭제 중...
                                    </>
                                ) : '네, 탈퇴합니다'}
                            </button>
                            <button
                                onClick={() => setShowDeleteModal(false)}
                                disabled={isDeletingAccount}
                                className="w-full py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-2xl transition-colors"
                            >
                                취소
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Parental Gate Modal */}
            <ParentalGateModal
                isOpen={showParentalGate}
                onClose={() => setShowParentalGate(false)}
                onSuccess={handleParentalGateSuccess}
                title="보호자(성인) 확인"
                description="자녀 보호 기능 설정(소셜 기능 사용 토글)을 변경하기 위해 성인 확인을 진행합니다."
            />

            {/* PIN Change Modal */}
            {showPinChangeModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-70 px-4 animate-in fade-in duration-200" style={{ paddingTop: "calc(1rem + env(safe-area-inset-top, 0px))", paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}>
                    <div className="bg-white rounded-[2rem] p-6 max-w-md w-full shadow-2xl relative animate-in zoom-in-95 duration-200 max-h-full overflow-y-auto">
                        <button
                            onClick={() => setShowPinChangeModal(false)}
                            className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 transition-colors"
                        >
                            <X size={20} />
                        </button>

                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                                <Lock size={22} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-gray-900">보호자 비밀번호(PIN) 설정</h3>
                                <span className="text-[10px] font-extrabold px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-md">Parental PIN</span>
                            </div>
                        </div>

                        <p className="text-xs text-gray-500 font-medium mb-5 leading-relaxed">
                            자녀가 커뮤니티에 작성 및 접근하거나 보호자 설정을 변경할 때 사용할 4자리 이상의 비밀번호를 입력해주세요.
                        </p>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-400 mb-2">새 보호자 비밀번호 (숫자/문자 4자리 이상)</label>
                                <input
                                    type="password"
                                    maxLength={8}
                                    value={newPinInput}
                                    onChange={(e) => setNewPinInput(e.target.value)}
                                    placeholder="예: 1234"
                                    autoFocus
                                    className="w-full text-center py-3.5 px-4 bg-gray-50 border border-gray-200 rounded-xl font-black text-xl tracking-widest focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                                />
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowPinChangeModal(false)}
                                    className="flex-1 py-3 bg-gray-100 text-gray-600 font-bold rounded-xl text-sm hover:bg-gray-200 transition-colors"
                                >
                                    취소
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSaveNewPin}
                                    className="flex-1 py-3 bg-indigo-600 text-white font-black rounded-xl text-sm hover:bg-indigo-700 active:scale-95 transition-all shadow-md shadow-indigo-100"
                                >
                                    저장 완료
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Scrapped Books Modal */}
            {showScrapBooksModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-[2.5rem] p-6 max-w-lg w-full shadow-2xl relative animate-in zoom-in-95 duration-200 max-h-[85vh] flex flex-col">
                        <div className="flex justify-between items-center pb-4 border-b border-gray-100 shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-yellow-50 text-yellow-500 flex items-center justify-center">
                                    <Bookmark size={20} strokeWidth={2.5} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black text-gray-900">스크랩한 책</h3>
                                    <p className="text-xs text-gray-400 font-medium">총 {scrapBooks.length}권의 책이 저장되어 있습니다.</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowScrapBooksModal(false)}
                                className="w-9 h-9 flex items-center justify-center text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1 custom-scrollbar">
                            {isScrapLoading ? (
                                <div className="flex flex-col gap-3">
                                    {[1, 2, 3].map(i => (
                                        <div key={i} className="h-20 bg-gray-50 rounded-2xl animate-pulse" />
                                    ))}
                                </div>
                            ) : scrapBooks.length === 0 ? (
                                <div className="text-center py-12">
                                    <Bookmark size={36} className="text-gray-300 mx-auto mb-3" />
                                    <p className="text-sm font-bold text-gray-500">아직 스크랩한 책이 없습니다.</p>
                                    <p className="text-xs text-gray-400 mt-1">도서 상세 페이지에서 마음에 드는 책을 찜해보세요!</p>
                                </div>
                            ) : (
                                scrapBooks.map(book => (
                                    <div
                                        key={book.id}
                                        onClick={() => router.push(`/book/?id=${book.isbn}`)}
                                        className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 hover:bg-gray-100/80 border border-gray-100 transition-all cursor-pointer group"
                                    >
                                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                            <div className="w-12 h-16 rounded-xl bg-gray-200 overflow-hidden shrink-0 shadow-xs">
                                                {book.imgsrc ? (
                                                    <img src={book.imgsrc} alt={book.title} className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                                                        <BookOpen size={16} />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                {book.category && (
                                                    <span className="text-[10px] font-bold text-green-700 bg-green-50 px-1.5 py-0.5 rounded-md mb-1 inline-block">
                                                        {book.category}
                                                    </span>
                                                )}
                                                <h4 className="font-bold text-sm text-gray-900 truncate group-hover:text-green-700 transition-colors">{book.title}</h4>
                                                <p className="text-xs text-gray-400 truncate mt-0.5">{book.author || '저자 미상'}</p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDeleteScrap(book.isbn);
                                            }}
                                            className="w-9 h-9 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 active:bg-red-100 rounded-xl transition-colors shrink-0 ml-2"
                                            title="스크랩 취소"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="pt-3 border-t border-gray-100 shrink-0">
                            <button
                                type="button"
                                onClick={() => setShowScrapBooksModal(false)}
                                className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm transition-colors"
                            >
                                닫기
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
