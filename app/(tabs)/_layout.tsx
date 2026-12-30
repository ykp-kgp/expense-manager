import { createRef, useRef, type RefObject } from 'react';
import { StyleSheet, type ColorValue, type View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { Tabs } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FloatingTabBar, tabBarSpace } from '@/components/FloatingTabBar';
import { TabBarSpace, type IconName } from '@/components/ui';
import { usePalette } from '@/theme';

const tabIcon =
  (active: IconName, inactive: IconName) =>
  ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) => (
    <MaterialCommunityIcons name={focused ? active : inactive} color={color} size={size} />
  );

export default function TabsLayout() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  // The bar can only blur a view it isn't inside of, so each screen is its own
  // blur target and the bar points at whichever one is showing.
  const targets = useRef(new Map<string, RefObject<View | null>>()).current;
  const targetFor = (key: string) => {
    let ref = targets.get(key);
    if (!ref) {
      ref = createRef<View>();
      targets.set(key, ref);
    }
    return ref;
  };

  return (
    <TabBarSpace.Provider value={tabBarSpace(insets.bottom)}>
      <Tabs
        screenOptions={{
          headerShown: false,
          animation: reduced ? 'none' : 'fade',
          sceneStyle: { backgroundColor: p.background },
        }}
        screenLayout={({ route, children }) => (
          <BlurTargetView ref={targetFor(route.key)} style={styles.screen}>
            {children}
          </BlurTargetView>
        )}
        tabBar={(props) => (
          <FloatingTabBar {...props} blurTarget={targetFor(props.state.routes[props.state.index].key)} />
        )}
      >
        <Tabs.Screen
          name="index"
          options={{ title: 'Summary', tabBarIcon: tabIcon('chart-box', 'chart-box-outline') }}
        />
        <Tabs.Screen
          name="transactions"
          options={{ title: 'Activity', tabBarIcon: tabIcon('calendar-text', 'calendar-text-outline') }}
        />
        <Tabs.Screen
          name="reports"
          options={{ title: 'Insights', tabBarIcon: tabIcon('chart-pie', 'chart-arc') }}
        />
        <Tabs.Screen
          name="settings"
          options={{ title: 'Settings', tabBarIcon: tabIcon('cog', 'cog-outline') }}
        />
      </Tabs>
    </TabBarSpace.Provider>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
