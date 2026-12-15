import { createContext, useContext } from "react";

/** (tabs) 안에서는 커스텀 탭바가 하단 안전영역을 처리하므로 Screen 이 중복으로 띄우지 않는다. */
export const InsideTabsContext = createContext(false);
export const useInsideTabs = () => useContext(InsideTabsContext);
