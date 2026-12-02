-- 20261113120000_security_hardening_and_item_analytics.sql
-- 1) 함수 search_path 고정 및 SECURITY DEFINER 함수의 PUBLIC/anon 실행 권한 제거
ALTER FUNCTION public.check_is_admin_v3() SET search_path = public;
ALTER FUNCTION public.get_admin_analytics(timestamp with time zone, timestamp with time zone) SET search_path = public;
ALTER FUNCTION public.match_literacy_passage(vector, integer, uuid[], integer) SET search_path = public, extensions;

REVOKE EXECUTE ON FUNCTION public.check_is_admin_v3() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_is_admin_v3() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.get_admin_analytics(timestamp with time zone, timestamp with time zone) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_analytics(timestamp with time zone, timestamp with time zone) TO authenticated, service_role;

-- 2) 내부 전용(RLS 활성화, 클라이언트 접근 차단) 테이블에 명시적 service_role 전용 정책 부여
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='literacy_questions' AND policyname='Service role full access') THEN
        CREATE POLICY "Service role full access" ON public.literacy_questions FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='literacy_rate_events' AND policyname='Service role full access') THEN
        CREATE POLICY "Service role full access" ON public.literacy_rate_events FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='literacy_session_nonces' AND policyname='Service role full access') THEN
        CREATE POLICY "Service role full access" ON public.literacy_session_nonces FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='literacy_word_answers' AND policyname='Service role full access') THEN
        CREATE POLICY "Service role full access" ON public.literacy_word_answers FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
END $$;

-- 3) 문항 응답 로그 테이블 (정답률·소요시간·모르겠어요·변별도 분석용)
CREATE TABLE IF NOT EXISTS public.literacy_item_responses (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_nonce UUID NOT NULL,
    assessment_id UUID REFERENCES public.literacy_assessments(id) ON DELETE SET NULL,
    question_id UUID NOT NULL REFERENCES public.literacy_questions(id) ON DELETE CASCADE,
    passage_id UUID REFERENCES public.literacy_passages(id) ON DELETE SET NULL,
    grade_level SMALLINT NOT NULL CHECK (grade_level BETWEEN 0 AND 6),
    area TEXT NOT NULL,
    question_type TEXT NOT NULL DEFAULT 'passage',
    selected SMALLINT NOT NULL CHECK (selected BETWEEN -1 AND 3),
    correct_answer SMALLINT NOT NULL CHECK (correct_answer BETWEEN 0 AND 3),
    is_correct BOOLEAN NOT NULL,
    unsure BOOLEAN NOT NULL DEFAULT FALSE,
    time_spent_sec INTEGER NOT NULL DEFAULT 0,
    total_score SMALLINT NOT NULL CHECK (total_score BETWEEN 0 AND 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (session_nonce, question_id)
);

CREATE INDEX IF NOT EXISTS idx_literacy_item_responses_question
    ON public.literacy_item_responses (question_id);
CREATE INDEX IF NOT EXISTS idx_literacy_item_responses_grade_area
    ON public.literacy_item_responses (grade_level, area);

ALTER TABLE public.literacy_item_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.literacy_item_responses FROM anon, authenticated;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='literacy_item_responses' AND policyname='Service role full access') THEN
        CREATE POLICY "Service role full access" ON public.literacy_item_responses FOR ALL TO service_role USING (true) WITH CHECK (true);
    END IF;
END $$;

-- 4) 관리자 전용 문항 품질·변별도 분석 RPC
CREATE OR REPLACE FUNCTION public.get_literacy_item_analytics(p_grade_level integer DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_items JSONB;
    v_summary JSONB;
BEGIN
    IF NOT public.check_is_admin_v3() THEN
        RAISE EXCEPTION 'Forbidden: Admin access required.';
    END IF;

    WITH agg AS (
        SELECT
            q.id AS question_id,
            COALESCE(q.grade_level, p.grade_level) AS grade_level,
            p.title AS passage_title,
            q.area,
            q.question_type,
            q.question,
            COUNT(r.id)::BIGINT AS attempt_count,
            COALESCE(ROUND(AVG(CASE WHEN r.is_correct THEN 100.0 ELSE 0.0 END), 1), 0) AS accuracy_rate,
            COALESCE(ROUND(AVG(CASE WHEN r.unsure THEN 100.0 ELSE 0.0 END), 1), 0) AS unsure_rate,
            COALESCE(ROUND(AVG(r.time_spent_sec), 1), 0) AS avg_time_sec,
            ROUND(AVG(CASE WHEN r.total_score >= 70 THEN (CASE WHEN r.is_correct THEN 100.0 ELSE 0.0 END) END), 1) AS high_group_accuracy,
            ROUND(AVG(CASE WHEN r.total_score < 70 THEN (CASE WHEN r.is_correct THEN 100.0 ELSE 0.0 END) END), 1) AS low_group_accuracy
        FROM public.literacy_questions q
        LEFT JOIN public.literacy_passages p ON p.id = q.passage_id
        LEFT JOIN public.literacy_item_responses r ON r.question_id = q.id
        WHERE q.is_verified = true
          AND (p_grade_level IS NULL OR COALESCE(q.grade_level, p.grade_level) = p_grade_level)
        GROUP BY q.id, COALESCE(q.grade_level, p.grade_level), p.title, q.area, q.question_type, q.question
    ),
    scored AS (
        SELECT
            a.*,
            CASE
                WHEN a.high_group_accuracy IS NOT NULL AND a.low_group_accuracy IS NOT NULL
                THEN ROUND(((a.high_group_accuracy - a.low_group_accuracy) / 100.0)::numeric, 2)
                ELSE NULL
            END AS discrimination_index
        FROM agg a
    ),
    flagged AS (
        SELECT
            s.*,
            (
                s.attempt_count >= 5 AND (
                    s.accuracy_rate < 25
                    OR s.accuracy_rate > 95
                    OR s.unsure_rate >= 30
                    OR (s.discrimination_index IS NOT NULL AND s.discrimination_index < 0)
                )
            ) AS needs_review,
            ARRAY_REMOVE(ARRAY[
                CASE WHEN s.attempt_count >= 5 AND s.accuracy_rate < 25 THEN '정답률 매우 낮음(<25%)' END,
                CASE WHEN s.attempt_count >= 5 AND s.accuracy_rate > 95 THEN '변별력 낮음(>95%)' END,
                CASE WHEN s.attempt_count >= 5 AND s.unsure_rate >= 30 THEN '모르겠어요 높음(>=30%)' END,
                CASE WHEN s.attempt_count >= 5 AND s.discrimination_index IS NOT NULL AND s.discrimination_index < 0 THEN '역변별(음수)' END
            ], NULL) AS review_reasons
        FROM scored s
    )
    SELECT
        jsonb_build_object(
            'total_responses', COALESCE((SELECT SUM(attempt_count) FROM flagged), 0),
            'unique_items_tested', COALESCE((SELECT COUNT(*) FROM flagged WHERE attempt_count > 0), 0),
            'total_verified_items', COALESCE((SELECT COUNT(*) FROM flagged), 0),
            'avg_accuracy_rate', COALESCE((SELECT ROUND(AVG(accuracy_rate), 1) FROM flagged WHERE attempt_count > 0), 0),
            'avg_unsure_rate', COALESCE((SELECT ROUND(AVG(unsure_rate), 1) FROM flagged WHERE attempt_count > 0), 0),
            'flagged_count', COALESCE((SELECT COUNT(*) FROM flagged WHERE needs_review), 0)
        ),
        COALESCE(
            (
                SELECT jsonb_agg(to_jsonb(f) ORDER BY f.needs_review DESC, f.attempt_count DESC, f.grade_level ASC, f.area ASC)
                FROM flagged f
            ),
            '[]'::jsonb
        )
    INTO v_summary, v_items;

    RETURN jsonb_build_object(
        'summary', v_summary,
        'items', v_items
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_literacy_item_analytics(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_literacy_item_analytics(integer) TO authenticated, service_role;
