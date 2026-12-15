import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type ToastKind = "info" | "success" | "error";
interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

export interface ToastApi {
  show: (message: string, kind?: ToastKind) => void;
  info: (message: string) => void;
  success: (message: string) => void;
  error: (message: string) => void;
}

const Ctx = createContext<ToastApi | null>(null);

const BG: Record<ToastKind, string> = { info: "#1A1A1A", success: "#16A34A", error: "#DC2626" };

function ToastView({ item }: { item: ToastItem }) {
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [opacity]);
  return (
    <Animated.View style={{ opacity }} className="mt-2 max-w-[90%] self-center rounded-2xl px-4 py-3" accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View className="absolute inset-0 rounded-2xl" style={{ backgroundColor: BG[item.kind] }} />
      <Text className="text-[14px] font-semibold text-white">{item.message}</Text>
    </Animated.View>
  );
}

/** 하단 탭바 위에 잠깐 떠 있는 안내 메시지. 루트 레이아웃에서 한 번만 감싼다. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const show = useCallback((message: string, kind: ToastKind = "info") => {
    const id = nextId.current++;
    setItems((cur) => [...cur.slice(-2), { id, message, kind }]);
    setTimeout(() => setItems((cur) => cur.filter((t) => t.id !== id)), 2400);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({ show, info: (m) => show(m, "info"), success: (m) => show(m, "success"), error: (m) => show(m, "error") }),
    [show],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <View pointerEvents="none" className="absolute left-0 right-0 items-center" style={{ bottom: insets.bottom + 96, zIndex: 9999 }}>
        {items.map((t) => (
          <ToastView key={t.id} item={t} />
        ))}
      </View>
    </Ctx.Provider>
  );
}

export function useToast(): ToastApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useToast 는 ToastProvider 안에서만 쓸 수 있어요.");
  return v;
}
