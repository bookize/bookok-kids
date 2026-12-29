import type { ReactNode } from "react";
import { ScrollView, View, type ScrollViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInsideTabs } from "../lib/tabs-context";

export interface ScreenProps {
  children: ReactNode;
  /** 화면 상단 영역(보통 <AppHeader />). 없으면 상단 안전영역만 띄운다. */
  header?: ReactNode;
  /** 기본 true. false 면 고정 레이아웃(채팅 등 자체 스크롤이 있는 화면) */
  scroll?: boolean;
  /** 콘텐츠 하단에 얹을 고정 영역(예: 입력창). ScrollView 밖에 렌더링된다. */
  footer?: ReactNode;
  className?: string;
  /** ScrollView contentContainerStyle 용 className (예: "pb-10") */
  contentClassName?: string;
  /** 웹 640px 최대 폭과 같은 중앙 정렬 컨테이너. 기본 true */
  constrain?: boolean;
  scrollProps?: Omit<ScrollViewProps, "contentContainerStyle">;
}

/** 안전영역을 처리하는 기본 화면 컨테이너. 배경 #FDFDFD. */
export default function Screen({ children, header, scroll = true, footer, className = "", contentClassName = "", constrain = true, scrollProps }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const inTabs = useInsideTabs();
  const bottom = inTabs ? 0 : insets.bottom;
  const wrap = constrain ? "w-full max-w-[640px] self-center" : "w-full";

  return (
    <View className={`flex-1 bg-surface ${className}`} style={{ paddingTop: header ? 0 : insets.top }}>
      {header}
      {scroll ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName={`${wrap} ${contentClassName}`}
          contentContainerStyle={{ paddingBottom: footer ? 0 : bottom }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          {...scrollProps}
        >
          {children}
        </ScrollView>
      ) : (
        <View className={`flex-1 ${wrap}`}>{children}</View>
      )}
      {footer ? <View style={{ paddingBottom: bottom }}>{footer}</View> : null}
    </View>
  );
}
