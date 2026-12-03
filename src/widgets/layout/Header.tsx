import { Search, LogOut, X, Shield } from "lucide-react";
import { MainMenu, ViewState } from "@shared/types";
import { MENU_CONFIG } from "@shared/lib/constants";
import { useAuth } from "@features/auth/AuthContext";
import { useRouter } from "next/navigation";
import MobileSubMenu from "@shared/ui/MobileSubMenu";
import { useState } from "react";
import { useLoginModal } from "@features/auth/LoginModalContext";
import Image from "next/image";

import { useNativeBridge } from "@shared/lib/native-bridge";

interface HeaderProps {
    view?: ViewState;
    setView?: (view: ViewState) => void;
    activeMenu: MainMenu;
    setActiveMenu?: (menu: MainMenu) => void;
    setActiveSubMenu: (sub: string) => void;
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    handleSearch?: (page: number) => void;
    activeSubMenu?: string;
}

export default function Header({
    activeMenu,
    setActiveSubMenu,
    searchQuery,
    setSearchQuery,
    activeSubMenu = '',
}: HeaderProps) {
    const { user, signOut, userProfile, loading: authLoading, isInitialized } = useAuth();
    const { openLoginModal } = useLoginModal();
    const router = useRouter();
    const { isApp, notifyLogout } = useNativeBridge();
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [, setLogoTapCount] = useState(0);

    const handleLogoClick = () => {
        setLogoTapCount(prev => {
            const next = prev + 1;
            if (next >= 5) {
                router.push('/admin/login');
                return 0;
            }
            router.push('/');
            return next;
        });
        
        setTimeout(() => {
            setLogoTapCount(0);
        }, 2000);
    };

    const onSearchSubmit = () => {
        if (searchQuery.trim()) {
            router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
            setIsSearchOpen(false);
        }
    };

    const handleMenuClick = (key: MainMenu) => {
        let route = '/';
        switch (key) {
            case 'intro': route = '/intro'; break;
            case 'rec': route = '/'; break;
            case 'solution': route = '/solution'; break;
            case 'comm': route = '/community'; break;
        }
        router.push(route);
    };

    return (
        <header className={`bg-white/95 backdrop-blur-md shadow-[0_1px_0_rgba(0,0,0,0.06)] sticky top-0 z-60 ${isApp ? 'border-b border-gray-100' : ''} pt-[env(safe-area-inset-top,0px)]`}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 lg:h-20 flex items-center justify-between gap-4">
                {/* Logo */}
                <div
                    className="flex items-center gap-2 cursor-pointer"
                    onClick={handleLogoClick}
                >
                    <div className="relative w-8 h-8 lg:w-10 lg:h-10 bg-white border border-gray-100 rounded-xl p-1.5 flex items-center justify-center shadow-sm">
                        <div className="relative w-full h-full">
                            <Image
                                src="/images/logo_transparent_v2.png"
                                alt="Book,ok Logo"
                                fill
                                className="object-contain"
                                sizes="(max-width: 1024px) 32px, 40px"
                            />
                        </div>
                    </div>
                    <span className="text-[19px] lg:text-[23px] font-extrabold text-[#101828] tracking-tight">Book,ok Kids</span>
                </div>

                {/* Desktop Search Bar */}
                <div className="flex-1 max-w-2xl relative group hidden sm:block">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="어떤 유아/아동 도서를 찾으시나요?"
                        className="w-full bg-gray-100 rounded-full py-3.5 pl-12 pr-6 outline-none focus:bg-white focus:ring-4 focus:ring-[#E8F5E9] transition-all font-medium border border-transparent focus:border-[#2E5A44]/30"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && onSearchSubmit()}
                    />
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-2 lg:gap-3">
                    {/* Mobile Search Toggle */}
                    <button
                        className="p-2 text-gray-800 sm:hidden"
                        onClick={() => setIsSearchOpen(!isSearchOpen)}
                    >
                        {isSearchOpen ? <X size={24} /> : <Search size={24} />}
                    </button>

                    {/* Mobile Auth Button */}
                    <div className="lg:hidden flex items-center">
                        {user ? (
                            <button
                                onClick={() => router.push('/mypage')}
                                className="bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/20 rounded-full px-3 py-1 text-[11px] font-black tracking-tight hover:bg-[#16A34A]/20 transition-colors"
                            >
                                프로필
                            </button>
                        ) : (
                            <button
                                onClick={openLoginModal}
                                className="bg-black text-white rounded-full px-3 py-1 text-[11px] font-black tracking-tight hover:bg-gray-800 transition-colors"
                            >
                                로그인
                            </button>
                        )}
                    </div>

                    {/* Desktop Auth Buttons */}
                    <div className="hidden lg:flex items-center gap-3 min-w-[80px] justify-end">
                        {!isInitialized ? (
                            <div className="flex items-center gap-3 animate-pulse">
                                <div className="w-10 h-10 rounded-full bg-gray-100"></div>
                                <div className="hidden md:flex flex-col gap-1">
                                    <div className="h-2 w-12 bg-gray-100 rounded"></div>
                                    <div className="h-3 w-16 bg-gray-100 rounded"></div>
                                </div>
                            </div>
                        ) : user ? (
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => router.push('/mypage')}
                                    className="flex items-center gap-2 group"
                                >
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-black text-lg shadow-lg shadow-emerald-100 group-hover:scale-110 transition-transform ${authLoading ? 'bg-gray-300 animate-pulse' : 'bg-emerald-500'}`}>
                                        {(userProfile?.nickname?.charAt(0) || user?.user_metadata?.name?.charAt(0) || user?.email?.charAt(0) || 'U').toUpperCase()}
                                    </div>
                                    <div className="hidden md:flex flex-col items-start -space-y-1">
                                        <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-tighter">My Page</span>
                                        <span className={`text-sm font-black text-gray-900 ${authLoading && !userProfile ? 'opacity-50' : ''}`}>
                                            {userProfile?.nickname || user?.user_metadata?.name || '사용자'}
                                        </span>
                                    </div>
                                </button>
                                {userProfile?.is_admin && (
                                    <button
                                        onClick={() => router.push('/admin')}
                                        className="flex items-center gap-2 font-bold text-sm text-[#2E5A44] bg-[#E8F5E9] px-4 py-2 rounded-full hover:bg-[#2E5A44]/10 transition-colors"
                                    >
                                        <Shield size={18} />
                                        <span>관리</span>
                                    </button>
                                )}
                                <button
                                    onClick={async () => {
                                        if (isLoggingOut) return;
                                        setIsLoggingOut(true);
                                        try {
                                            // 앱 환경이면 네이티브에 알림
                                            if (isApp) notifyLogout();
                                            
                                            await signOut();
                                            // Using href for a full clean state on redirect
                                            window.location.href = '/';
                                        } catch (e) {
                                            console.error("Logout failed", e);
                                            window.location.href = '/';
                                        }
                                    }}
                                    disabled={isLoggingOut}
                                    className={`p-2 transition-colors ${isLoggingOut ? 'opacity-50 cursor-not-allowed' : 'text-gray-400 hover:text-red-500'}`}
                                    title="로그아웃"
                                >
                                    <LogOut size={20} className={isLoggingOut ? 'animate-pulse' : ''} />
                                </button>
                            </div>

                        ) : (
                            <button
                                onClick={openLoginModal}
                                className="bg-black text-white px-4 sm:px-6 py-2.5 rounded-full font-bold text-sm hover:bg-gray-800 transition whitespace-nowrap"
                            >
                                로그인/가입
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Mobile Search Input Overlay */}
            {isSearchOpen && (
                <div className="p-4 bg-white border-t sm:hidden fixed top-16 left-0 right-0 shadow-lg animate-in slide-in-from-top-2 z-100">
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                        <input
                            type="text"
                            placeholder="도서 검색..."
                            className="w-full bg-gray-50 rounded-xl py-3 pl-12 pr-4 outline-none focus:ring-2 focus:ring-green-500 font-medium text-base md:text-sm"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && onSearchSubmit()}
                            autoFocus
                        />
                    </div>
                </div>
            )}

            {/* Desktop Navigation */}
            <nav className="border-t border-gray-100/60 hidden lg:block">
                <div className="max-w-7xl mx-auto px-6 flex items-center gap-12 overflow-x-auto scrollbar-hide">
                    {(Object.keys(MENU_CONFIG) as MainMenu[]).map((key) => (
                        <button key={key} onClick={() => handleMenuClick(key)}
                            className={`py-5 text-[15px] font-black tracking-tight whitespace-nowrap transition-all relative ${activeMenu === key ? 'text-[#2E5A44]' : 'text-gray-400 hover:text-gray-900'}`}>
                            {MENU_CONFIG[key].label}
                            {activeMenu === key && <div className="absolute bottom-0 left-0 w-full h-1 bg-[#2E5A44] rounded-t-full" />}
                        </button>
                    ))}
                </div>
            </nav>

            {/* Sub Menu (Sticky) */}
            {activeSubMenu && (
                <MobileSubMenu
                    activeMenu={activeMenu}
                    activeSubMenu={activeSubMenu}
                    setActiveSubMenu={setActiveSubMenu}
                />
            )}
        </header>
    );
}
