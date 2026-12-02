-- Book,ok 2026-11-16 조치:
-- 1) 잔여 미검증 어휘 문항(704e35b8-e457-43b3-b945-4e589b5255bc) 검수 승인
-- 2) Performance Advisor unindexed_foreign_keys 17건 커버링 인덱스 생성
-- 3) Performance Advisor auth_rls_initplan RLS 정책 (select auth.uid()) / (select auth.role()) 최적화

-- 1. 잔여 미검증 문항 승격
UPDATE public.literacy_questions
SET is_verified = true
WHERE id = '704e35b8-e457-43b3-b945-4e589b5255bc';

-- 2. 누락된 외래 키 커버링 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_book_scraps_book_id ON public.book_scraps(book_id);
CREATE INDEX IF NOT EXISTS idx_children_parent_id ON public.children(parent_id);
CREATE INDEX IF NOT EXISTS idx_comments_author_id ON public.comments(author_id);
CREATE INDEX IF NOT EXISTS idx_comments_parent_id ON public.comments(parent_id);
CREATE INDEX IF NOT EXISTS idx_comments_post_id ON public.comments(post_id);
CREATE INDEX IF NOT EXISTS idx_literacy_assessments_passage_id ON public.literacy_assessments(passage_id);
CREATE INDEX IF NOT EXISTS idx_literacy_assessments_user_id ON public.literacy_assessments(user_id);
CREATE INDEX IF NOT EXISTS idx_literacy_item_responses_assessment_id ON public.literacy_item_responses(assessment_id);
CREATE INDEX IF NOT EXISTS idx_literacy_item_responses_passage_id ON public.literacy_item_responses(passage_id);
CREATE INDEX IF NOT EXISTS idx_literacy_word_answers_question_id ON public.literacy_word_answers(question_id);
CREATE INDEX IF NOT EXISTS idx_posts_user_id ON public.posts(user_id);
CREATE INDEX IF NOT EXISTS idx_read_books_book_id ON public.read_books(book_id);
CREATE INDEX IF NOT EXISTS idx_read_books_user_id ON public.read_books(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON public.reports(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_book_id ON public.reviews(book_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON public.reviews(user_id);

-- 3. auth_rls_initplan 최적화를 위한 RLS 정책 수정
ALTER POLICY "Admins can select sessions" ON public.app_sessions
  USING ((SELECT public.check_is_admin_v3()) OR (((SELECT auth.uid()) IS NOT NULL) AND ((SELECT auth.uid()) = user_id)));

ALTER POLICY "Allow individual delete on book_scraps" ON public.book_scraps
  USING ((SELECT auth.uid()) = user_id);
ALTER POLICY "Allow individual insert on book_scraps" ON public.book_scraps
  WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY "Allow individual select on book_scraps" ON public.book_scraps
  USING ((SELECT auth.uid()) = user_id);

ALTER POLICY "Admins can delete books" ON public.books
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = (SELECT auth.uid()) AND profiles.is_admin = true));
ALTER POLICY "Admins can insert books" ON public.books
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = (SELECT auth.uid()) AND profiles.is_admin = true));
ALTER POLICY "Admins can update books" ON public.books
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = (SELECT auth.uid()) AND profiles.is_admin = true))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = (SELECT auth.uid()) AND profiles.is_admin = true));

ALTER POLICY "Allow individual CRUD on children" ON public.children
  USING ((SELECT auth.uid()) = parent_id)
  WITH CHECK ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Allow individual delete on children" ON public.children
  USING ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Allow individual insert on children" ON public.children
  WITH CHECK ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Allow individual read on children" ON public.children
  USING ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Allow individual update on children" ON public.children
  USING ((SELECT auth.uid()) = parent_id)
  WITH CHECK ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Parents can delete own children" ON public.children
  USING ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Parents can insert own children" ON public.children
  WITH CHECK ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Parents can update own children" ON public.children
  USING ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Parents can view own children" ON public.children
  USING ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Users can delete their own children" ON public.children
  USING ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Users can insert their own children" ON public.children
  WITH CHECK ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Users can update their own children" ON public.children
  USING ((SELECT auth.uid()) = parent_id);
ALTER POLICY "Users can view their own children" ON public.children
  USING ((SELECT auth.uid()) = parent_id);

ALTER POLICY "Admins can update comments flags" ON public.comments
  USING ((SELECT profiles.is_admin FROM public.profiles WHERE profiles.id = (SELECT auth.uid())) = true);
ALTER POLICY "Authenticated users can create comments" ON public.comments
  WITH CHECK ((SELECT auth.role()) = 'authenticated'::text);
ALTER POLICY "Users can delete own comments" ON public.comments
  USING ((SELECT auth.uid()) = author_id);

ALTER POLICY "Parents can delete own children assessments" ON public.literacy_assessments
  USING ((SELECT auth.uid()) = user_id);
ALTER POLICY "Parents can view own children assessments" ON public.literacy_assessments
  USING ((SELECT auth.uid()) = user_id);

ALTER POLICY "Admins can manage popups" ON public.popups
  USING ((SELECT profiles.is_admin FROM public.profiles WHERE profiles.id = (SELECT auth.uid())) = true);

ALTER POLICY "Admins can update posts flags" ON public.posts
  USING ((SELECT profiles.is_admin FROM public.profiles WHERE profiles.id = (SELECT auth.uid())) = true);
ALTER POLICY "Users can create own posts" ON public.posts
  WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can delete own posts" ON public.posts
  USING ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can update own posts" ON public.posts
  USING ((SELECT auth.uid()) = user_id);

ALTER POLICY "Allow individual CRUD on profiles" ON public.profiles
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);
ALTER POLICY "Allow individual insert on profiles" ON public.profiles
  WITH CHECK ((SELECT auth.uid()) = id);
ALTER POLICY "Allow individual update on profiles" ON public.profiles
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);
ALTER POLICY "profiles_update_own" ON public.profiles
  USING ((SELECT auth.uid()) = id);

ALTER POLICY "Allow individual CRUD on read_books" ON public.read_books
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY "Allow individual delete on read_books" ON public.read_books
  USING (EXISTS (SELECT 1 FROM public.children WHERE children.id = read_books.child_id AND children.parent_id = (SELECT auth.uid())));
ALTER POLICY "Allow individual insert on read_books" ON public.read_books
  WITH CHECK (EXISTS (SELECT 1 FROM public.children WHERE children.id = read_books.child_id AND children.parent_id = (SELECT auth.uid())));
ALTER POLICY "Allow individual read on read_books" ON public.read_books
  USING (EXISTS (SELECT 1 FROM public.children WHERE children.id = read_books.child_id AND children.parent_id = (SELECT auth.uid())));
ALTER POLICY "Users can delete their own read records" ON public.read_books
  USING ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can insert read books for their children" ON public.read_books
  WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can view read books for their children" ON public.read_books
  USING ((SELECT auth.uid()) = user_id);

ALTER POLICY "Users can delete their own reading goals" ON public.reading_goals
  USING ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can insert their own reading goals" ON public.reading_goals
  WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can update their own reading goals" ON public.reading_goals
  USING ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can view their own reading goals" ON public.reading_goals
  USING ((SELECT auth.uid()) = user_id);

ALTER POLICY "delete_reports" ON public.reports
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = (SELECT auth.uid()) AND profiles.is_admin = true));
ALTER POLICY "insert_reports" ON public.reports
  WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY "select_reports" ON public.reports
  USING (((SELECT auth.uid()) = user_id) OR (EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = (SELECT auth.uid()) AND profiles.is_admin = true)));
ALTER POLICY "update_reports" ON public.reports
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = (SELECT auth.uid()) AND profiles.is_admin = true));

ALTER POLICY "Allow individual CRUD on reviews" ON public.reviews
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can delete their own reviews" ON public.reviews
  USING ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can insert their own reviews" ON public.reviews
  WITH CHECK ((SELECT auth.uid()) = user_id);
ALTER POLICY "Users can update their own reviews" ON public.reviews
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

ALTER POLICY "Admins can select service logs" ON public.service_usage_logs
  USING ((SELECT public.check_is_admin_v3()) OR (((SELECT auth.uid()) IS NOT NULL) AND ((SELECT auth.uid()) = user_id)));
