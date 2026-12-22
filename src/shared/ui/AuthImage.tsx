import { useEffect, useState } from "react";
import { View } from "react-native";
import { Image, type ImageProps } from "expo-image";
import { getAuthHeaders } from "../lib/api";

interface Props extends Omit<ImageProps, "source"> {
  /** 로그인 헤더가 필요한 API 이미지 주소(예: 커뮤니티 글 이미지) */
  uri: string | null | undefined;
  alt?: string;
}

/**
 * 로그인·App Check 헤더를 붙여 받는 이미지. 커뮤니티 이미지는 공개 URL 이 없어(비공개 버킷)
 * 서버 경로에 헤더를 붙여야 한다. 응답이 `Cache-Control: private` 이라 디스크 캐시한다.
 */
export default function AuthImage({ uri, alt, contentFit = "cover", style, ...rest }: Props) {
  // 헤더를 받아 온 주소와 함께 둔다(주소가 바뀌면 새 헤더를 받을 때까지 빈 자리)
  const [loaded, setLoaded] = useState<{ uri: string; headers: Record<string, string> } | null>(null);

  useEffect(() => {
    if (!uri) return;
    let cancelled = false;
    getAuthHeaders()
      .catch(() => ({}))
      .then((headers) => {
        if (!cancelled) setLoaded({ uri, headers });
      });
    return () => {
      cancelled = true;
    };
  }, [uri]);

  const headers = loaded && loaded.uri === uri ? loaded.headers : null;
  if (!uri || !headers) return <View style={[{ backgroundColor: "#F3F4F6" }, style as object]} />;
  return (
    <Image
      source={{ uri, headers }}
      contentFit={contentFit}
      cachePolicy="memory-disk"
      transition={150}
      accessibilityLabel={alt}
      style={[{ backgroundColor: "#F3F4F6" }, style]}
      {...rest}
    />
  );
}
