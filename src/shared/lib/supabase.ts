import "react-native-url-polyfill/auto";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

/**
 * 전환기 데이터 계층: 지금 운영 중인 키즈 Supabase 를 그대로 쓴다.
 * bookok-api(/api/kids/*)가 준비되면 이 모듈을 쓰는 곳을 API 클라이언트로 바꾼다(docs/rn-migration-plan.md §5.2).
 * URL·anon 키는 공개값(RLS 로 보호)이며 기존 웹 코드와 같은 기본값을 쓴다.
 */
export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || "https://holaqlorkluptvrcfwtu.supabase.co";
export const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhvbGFxbG9ya2x1cHR2cmNmd3R1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIyMjQ2ODksImV4cCI6MjA3NzgwMDY4OX0.S2yKt3PJBtt4va9WvrjgqqytqcsJQS8s_Fo3N6H43Sk";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    flowType: "pkce",
  },
});

// 앱이 포그라운드일 때만 토큰 자동 갱신(Supabase RN 권장 방식)
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
