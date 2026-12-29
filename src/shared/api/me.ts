/**
 * 내 정보·약관 동의 API (bookok-api /api/v1/me, /api/v1/me/consents)
 * 탈퇴(DELETE /api/v1/me)는 로그인 작업(PM)에서 붙인다.
 */
import { api } from "./client";
import type { ConsentRequest, ConsentResponse } from "./schema";

export const getMe = () => api.get("/api/v1/me");

/** 닉네임 수정(앞뒤 공백 제거 후 1~20자) */
export const updateMe = (nickname: string) => api.patch("/api/v1/me", { body: { nickname } });

/** 탈퇴 유예 중 복구 */
export const restoreMe = () => api.post("/api/v1/me/restore");

export const listConsents = () => api.get("/api/v1/me/consents");

export const createConsent = (body: ConsentRequest) => api.post("/api/v1/me/consents", { body });

/** 키즈 커뮤니티 이용 규약(옛 profiles.eula_agreed_at) 버전 */
export const KIDS_COMMUNITY_TERMS_VERSION = "2026-05-11";

/** 철회하지 않은 동의가 있는가 */
export const hasConsent = (consents: ConsentResponse[], type: ConsentRequest["consentType"], app: ConsentRequest["app"] = "kids") =>
  consents.some((c) => c.consentType === type && c.app === app && !c.withdrawnAt);
