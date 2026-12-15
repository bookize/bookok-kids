import { Image, type ImageProps } from "expo-image";
import { getOptimizedImageUrl, type ImageSizePreset } from "../lib/image-utils";

interface Props extends Omit<ImageProps, "source"> {
  src: string | undefined | null;
  /** 사이즈 프리셋. 기본값 'card' */
  sizePreset?: ImageSizePreset;
  /** 대체 텍스트(스크린리더) */
  alt?: string;
}

/** 표지 등 원격 이미지. Supabase 저장소 이미지는 리사이즈 URL 을 쓰고, 디스크 캐시한다. */
export default function OptimizedImage({ src, sizePreset = "card", alt, contentFit = "cover", ...rest }: Props) {
  const uri = getOptimizedImageUrl(src, sizePreset);
  return (
    <Image
      source={uri ? { uri } : undefined}
      contentFit={contentFit}
      cachePolicy="memory-disk"
      transition={150}
      accessibilityLabel={alt}
      style={[{ backgroundColor: "#F3F4F6" }, rest.style]}
      {...rest}
    />
  );
}
