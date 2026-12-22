/**
 * 도서관별 소장·대출 상태. bookok-api 소장 도서관 응답을 libraryRegion.libraryStatusFromApi 로 바꿔 쓴다.
 * loanAvailable: Y 대출 가능, N 대출 중, U 이 도서관만 확인 실패
 */
export interface LibraryStatusDetail {
    libCode: string;
    libName: string;
    hasBook: string;
    loanAvailable: string;
    callNumber?: string;
    shelfLocName?: string;
    separateShelfName?: string;
    homepage?: string;
    operatingTime?: string;
    closed?: string;
    tel?: string;
    address?: string;
}

export type LoanState = 'available' | 'unavailable' | 'unknown' | 'none';

/** 도서관별 소장·대출 상태 → 화면 표시용 3단계 */
export function getLoanState(status: Pick<LibraryStatusDetail, 'hasBook' | 'loanAvailable'>): LoanState {
    if (status.hasBook !== 'Y') return 'none';
    if (status.loanAvailable === 'U') return 'unknown';
    return status.loanAvailable === 'Y' ? 'available' : 'unavailable';
}

export const LOAN_STATE_META: Record<LoanState, { label: string; text: string; dot: string; badge: string }> = {
    available: { label: '대출 가능', text: 'text-[#01AB44]', dot: 'bg-[#01AB44]', badge: 'bg-[#01AB44]' },
    unavailable: { label: '대출 불가', text: 'text-[#FF3939]', dot: 'bg-[#FF3939]', badge: 'bg-[#FF3939]' },
    unknown: { label: '소장 중', text: 'text-[#B7791F]', dot: 'bg-[#B7791F]', badge: 'bg-[#B7791F]' },
    none: { label: '미 소장', text: 'text-[#767676]', dot: 'bg-[#767676]', badge: 'bg-[#767676]' },
};

/** 동네 소장 도서관 전체를 요약한 대표 상태: 하나라도 대출 가능하면 가능, 확인 실패가 있으면 확인 필요, 소장만 있으면 불가 */
export function summarizeLoanState(statuses: readonly LibraryStatusDetail[]): LoanState | null {
    if (statuses.length === 0) return null;
    const states = statuses.map(getLoanState);
    if (states.includes('available')) return 'available';
    if (states.includes('unknown')) return 'unknown';
    return states.includes('unavailable') ? 'unavailable' : 'none';
}
