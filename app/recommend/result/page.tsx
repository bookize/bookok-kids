import { Suspense } from "react";
import RecommendResultWidget from "@widgets/concierge/RecommendResultWidget";
import { ResultLoadingView } from "@features/results/ResultStateViews";

export default function RecommendResultPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8">
          <ResultLoadingView />
        </div>
      }
    >
      <RecommendResultWidget />
    </Suspense>
  );
}
