import { useEffect, useState } from "react";
import { Animated, View } from "react-native";

/** 답변 대기 중 점 3개 튀는 표시(웹 animate-bounce) */
export default function TypingDots() {
  const [values] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));

  useEffect(() => {
    const loops = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(v, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.delay((2 - i) * 150),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [values]);

  return (
    <View className="flex-row items-center gap-1.5" accessibilityLabel="답변 작성 중">
      {values.map((v, i) => (
        <Animated.View key={i} className="h-2.5 w-2.5 rounded-full bg-gray-300" style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] }} />
      ))}
    </View>
  );
}
