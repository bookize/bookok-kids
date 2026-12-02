import { Suspense } from "react";
import RecommendOnboardingWidget from "@widgets/concierge/RecommendOnboardingWidget";

export default function RecommendPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center text-sm text-[#6B7280]">
          화면을 불러오는 중이에요...
        </div>
      }
    >
      <RecommendOnboardingWidget />
    </Suspense>
  );
}
