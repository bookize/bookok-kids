/**
 * 원격 이미지 URL 정리.
 *
 * 예전에는 Supabase Storage 리사이징 프록시(render/image)를 썼지만, 데이터가 bookok-api 로 옮겨지며
 * Supabase 에 올라간 이미지가 없어졌다(표지는 예스24, 커뮤니티 이미지는 로그인 헤더가 필요한 API 경로).
 * 그래서 http(s) 주소만 그대로 돌려준다. 프리셋은 호출부 호환을 위해 남긴다.
 */

/** 사전 정의된 이미지 사이즈 프리셋 */
export type ImageSizePreset = "thumbnail" | "card" | "detail" | "full";

/** http(s) 이미지 주소면 그대로, 아니면 빈 문자열 */
export function getOptimizedImageUrl(src: string | undefined | null, _preset: ImageSizePreset = "card"): string {
  if (!src || !src.startsWith("http")) return "";
  return src;
}
