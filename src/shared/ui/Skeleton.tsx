import { useEffect, useState } from "react";
import { Animated, type StyleProp, type ViewStyle } from "react-native";

export interface SkeletonProps {
  /** 크기·모양은 className(h-4 w-3/4 rounded 등)으로. 기본 배경 gray-100 */
  className?: string;
  style?: StyleProp<ViewStyle>;
}

/** 깜빡이는(pulse) 회색 자리표시 블록 */
export default function Skeleton({ className = "", style }: SkeletonProps) {
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: 900, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden className={`bg-gray-100 ${className}`} style={[{ opacity }, style]} />;
}
