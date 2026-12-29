import type { KidsRankingAge } from '@shared/api/books';

export const MENU_CONFIG = {
    intro: { label: '북콕 소개', sub: ['북콕 서비스', '북콕 비전'] },
    rec: { label: '도서 추천', sub: ['사서 추천', '연령별 추천 도서', '수상 도서작', '기타 자료실'] },
    solution: { label: 'AI 독서 솔루션', sub: ['우리 아이 독서 성향 AI 분석', 'AI 문해력 진단'] },
    comm: { label: '커뮤니티', sub: ['전체 게시글', '인기 게시판', '유아동 독서 고민', '유아동 교육 고민'] }
} as const;

/**
 * 홈 '더보기' 목록의 하위 탭. bookok-api 키즈 도서 API 로 가져온다(어린이·유아·초등·청소년 분류만).
 * - query: 키즈 도서 검색어(GET /api/v1/kids/books?q=)
 * - rankingAge: 예스24 연령 카테고리 베스트셀러·신간(GET /api/v1/kids/books/rankings?age=)
 */
/** 계약(openapi)의 rankings age 값 */
export type RecommendationRankingAge = KidsRankingAge;
export interface RecommendationTab {
    label: string;
    query?: string;
    rankingAge?: RecommendationRankingAge;
}

export const RECOMMENDATION_TABS: Record<string, RecommendationTab[]> = {
    '사서 추천': [
        { label: '전체', query: '사서추천' },
        { label: '국립중앙도서관', query: '국립중앙도서관' },
        { label: '학교도서관저널', query: '학교도서관저널' },
        { label: '서울시교육청', query: '서울시교육청' },
        { label: '국립어린이청소년도서관', query: '국립어린이청소년도서관' }
    ],
    '연령별 매칭 도서': [
        { label: '0~3세', rankingAge: 'age_0_3' },
        { label: '3~6세', rankingAge: 'age_4_6' },
        { label: '초등 저학년', rankingAge: 'grade_1_2' },
        { label: '초등 고학년', rankingAge: 'grade_5_6' }
    ],
    '수상 도서작': [
        { label: '전체', query: '문학상' },
        { label: '칼데콧상', query: '칼데콧' },
        { label: '뉴베리상', query: '뉴베리' },
        { label: '볼로냐 라가치상', query: '볼로냐라가치' },
        { label: '안데르센상', query: '안데르센' },
        { label: '방정환문학상', query: '방정환문학상' }
    ],
    '아이 맞춤 추천 도서': [
        { label: '전체 (맞춤)', query: '어린이 베스트셀러' },
        { label: '그림책 · 동화', query: '창작그림책' },
        { label: '자연 · 과학', query: '어린이 과학 자연' },
        { label: '역사 · 사회', query: '어린이 역사 인물' },
        { label: '수학 · 논리', query: '어린이 수학 퍼즐' },
        { label: '예술 · 체육', query: '어린이 예술 미술' },
        { label: '인성 · 마음', query: '어린이 인성 생활습관' },
        { label: '언어 · 한글', query: '어린이 한글 말놀이' },
        { label: '학습만화', query: '어린이 학습만화' }
    ]
};
