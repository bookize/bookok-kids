import { Tabs } from "expo-router";
import BottomTabBar from "@widgets/layout/BottomTabBar";
import { InsideTabsContext } from "@shared/lib/tabs-context";

export default function TabsLayout() {
  return (
    <InsideTabsContext.Provider value={true}>
      <Tabs tabBar={(props) => <BottomTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: "#FDFDFD" } }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="solution" />
        <Tabs.Screen name="community" />
        <Tabs.Screen name="mypage" />
      </Tabs>
    </InsideTabsContext.Provider>
  );
}
