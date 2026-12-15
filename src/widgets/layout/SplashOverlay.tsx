import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

const EASE = Easing.bezier(0.16, 1, 0.3, 1);

function Sparkle({ size, color, style, delay = 0 }: { size: number; color: string; style: object; delay?: number }) {
  const v = useState(() => new Animated.Value(0.4))[0];
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.4, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return (
    <Animated.View style={[{ position: "absolute", opacity: v, transform: [{ scale: v }] }, style]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 0C12.8 7 17 11.2 24 12C17 12.8 12.8 17 12 24C11.2 17 7 12.8 0 12C7 11.2 11.2 7 12 0Z" fill={color} />
      </Svg>
    </Animated.View>
  );
}

function Dot({ delay }: { delay: number }) {
  const v = useState(() => new Animated.Value(0.3))[0];
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.3, duration: 700 - delay, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#16A34A", opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0.3, 1], outputRange: [0, -4] }) }] }} />;
}

/**
 * 기존 웹 SplashScreen 이식: 캐릭터 등장 → 둥실 → 로고·슬로건 → 로딩 점, 2.2초 뒤 0.5초 페이드아웃.
 * 앱을 켤 때 한 번만 보인다.
 */
export default function SplashOverlay() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(true);
  const opacity = useState(() => new Animated.Value(1))[0];
  const charIn = useState(() => new Animated.Value(0))[0];
  const float = useState(() => new Animated.Value(0))[0];
  const rise1 = useState(() => new Animated.Value(0))[0];
  const rise2 = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    let floatLoop: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce) {
          [charIn, rise1, rise2].forEach((v) => v.setValue(1));
          return;
        }
        Animated.parallel([
          Animated.timing(charIn, { toValue: 1, duration: 800, easing: EASE, useNativeDriver: true }),
          Animated.timing(rise1, { toValue: 1, duration: 700, delay: 450, easing: EASE, useNativeDriver: true }),
          Animated.timing(rise2, { toValue: 1, duration: 700, delay: 650, easing: EASE, useNativeDriver: true }),
        ]).start();
        floatLoop = Animated.loop(
          Animated.sequence([
            Animated.delay(800),
            Animated.timing(float, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
            Animated.timing(float, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          ]),
        );
        floatLoop.start();
      });
    const fade = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => setVisible(false));
    }, 2200);
    return () => {
      clearTimeout(fade);
      floatLoop?.stop();
    };
  }, [charIn, float, rise1, rise2, opacity]);

  if (!visible) return null;
  const charSize = Math.min(width * 0.88, 420);
  const logoSize = Math.min(width * 0.25, 120);
  const rise = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] });

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="북콕 키즈를 불러오는 중"
      pointerEvents="auto"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999, backgroundColor: "#FFFFFF", opacity }}
    >
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: height * 0.06 }}>
        <Animated.View
          style={{
            width: charSize,
            height: charSize,
            opacity: charIn,
            transform: [
              { translateY: charIn.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
              { scale: charIn.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) },
            ],
          }}
        >
          <Animated.View style={{ flex: 1, transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }] }}>
            <Image source={require("../../../assets/images/splash_character.webp")} style={{ width: "100%", height: "100%" }} resizeMode="contain" />
          </Animated.View>
          <Sparkle size={charSize * 0.07} color="#FACC15" style={{ left: "8%", top: "22%" }} />
          <Sparkle size={charSize * 0.1} color="#FACC15" style={{ right: "10%", top: "12%" }} delay={400} />
          <Sparkle size={charSize * 0.05} color="#16A34A" style={{ right: "6%", top: "46%" }} delay={900} />
        </Animated.View>

        <Animated.View style={[{ marginTop: -width * 0.09, flexDirection: "row", alignItems: "center", gap: width * 0.015 }, rise(rise1)]}>
          <Image source={require("../../../assets/images/splash_logo.png")} style={{ width: logoSize, height: logoSize }} resizeMode="contain" />
          <Text style={{ fontWeight: "800", color: "#01C54F", fontSize: Math.min(width * 0.086, 42) }}>북콕 키즈</Text>
        </Animated.View>
        <Animated.Text style={[{ marginTop: height * 0.022, fontWeight: "700", color: "#6B7280", fontSize: Math.max(13, Math.min(width * 0.039, 17)) }, rise(rise2)]}>
          우리 아이 평생 독서의 시작
        </Animated.Text>
      </View>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + height * 0.05, flexDirection: "row", justifyContent: "center", gap: 8 }}>
        {[0, 160, 320].map((d) => (
          <Dot key={d} delay={d} />
        ))}
      </View>
    </Animated.View>
  );
}
