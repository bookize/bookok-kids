import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * 웹의 localStorage 대체. 기기 저장소(AsyncStorage)는 비동기라 앱 시작 때 `hydrateStorage()`로
 * 메모리에 한 번 읽어 두고, 이후 `getItemSync`로 동기 조회한다(쓰기는 메모리 즉시 + 디스크 비동기).
 * 비밀값(토큰)은 여기에 두지 않는다.
 */
const PREFIX = "bookok_kids:";
const cache = new Map<string, string>();
let hydrated = false;

export async function hydrateStorage(): Promise<void> {
  if (hydrated) return;
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
    const pairs = await AsyncStorage.multiGet(keys);
    for (const [k, v] of pairs) if (v != null) cache.set(k.slice(PREFIX.length), v);
  } catch {
    // 저장소를 못 읽어도 앱은 기본값으로 동작한다
  }
  hydrated = true;
}

export const storage = {
  getItemSync(key: string): string | null {
    return cache.get(key) ?? null;
  },
  async getItem(key: string): Promise<string | null> {
    if (cache.has(key)) return cache.get(key) ?? null;
    try {
      return await AsyncStorage.getItem(PREFIX + key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    cache.set(key, value);
    AsyncStorage.setItem(PREFIX + key, value).catch(() => undefined);
  },
  removeItem(key: string): void {
    cache.delete(key);
    AsyncStorage.removeItem(PREFIX + key).catch(() => undefined);
  },
};
