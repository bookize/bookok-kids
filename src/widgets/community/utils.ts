import { storage } from "@shared/lib/storage";

/** 'n분 전' 형식 상대 시간(기존 웹과 같은 규칙) */
export const getRelativeTime = (dateStr: string) => {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return "방금 전";
  if (diffMins < 60) return `${diffMins}분 전`;
  if (diffHours < 24) return `${diffHours}시간 전`;
  if (diffDays < 7) return `${diffDays}일 전`;
  return formatKoreanDate(dateStr);
};

/** toLocaleDateString('ko-KR', { year, month: 'long', day }) 와 같은 'YYYY년 M월 D일' */
export const formatKoreanDate = (dateStr: string) => {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
};

/** 차단한 사용자 목록(기존 localStorage 'blocked_users' 키 그대로) */
export const getBlockedUsers = (): string[] => {
  try {
    const parsed = JSON.parse(storage.getItemSync("blocked_users") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.warn("Failed to parse blocked_users:", e);
    return [];
  }
};

export const addBlockedUser = (userId: string) => {
  const blockedUsers = getBlockedUsers();
  if (!blockedUsers.includes(userId)) {
    blockedUsers.push(userId);
    storage.setItem("blocked_users", JSON.stringify(blockedUsers));
  }
};
