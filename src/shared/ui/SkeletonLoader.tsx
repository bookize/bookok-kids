import { View } from "react-native";
import Skeleton from "./Skeleton";

/** 목록·카드 자리표시(기존 웹 SkeletonLoader 와 같은 모양) */
export default function SkeletonLoader({ count = 3, type = "list" }: { count?: number; type?: "list" | "card" }) {
  return (
    <View className="w-full gap-6">
      {Array.from({ length: count }).map((_, i) =>
        type === "list" ? (
          <View key={i} className="border-b border-gray-100 pb-8">
            <View className="mb-3 flex-row items-center gap-2">
              <Skeleton style={{ width: 24, height: 24, borderRadius: 12 }} />
              <Skeleton style={{ width: 80, height: 12 }} />
              <Skeleton style={{ width: 64, height: 12 }} />
            </View>
            <View className="flex-row justify-between gap-6">
              <View className="flex-1 gap-3">
                <Skeleton style={{ width: "75%", height: 24 }} />
                <Skeleton style={{ width: "100%", height: 16 }} />
                <Skeleton style={{ width: "66%", height: 16 }} />
              </View>
              <Skeleton style={{ width: 96, height: 96, borderRadius: 12 }} />
            </View>
          </View>
        ) : (
          <View key={i} className="gap-3">
            <Skeleton style={{ width: "100%", aspectRatio: 3 / 4, borderRadius: 12 }} />
            <Skeleton style={{ width: "75%", height: 16 }} />
            <Skeleton style={{ width: "50%", height: 12 }} />
          </View>
        ),
      )}
    </View>
  );
}
