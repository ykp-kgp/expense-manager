import { Tabs } from 'expo-router';
import { StyleSheet, type ColorValue } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { IconName } from '@/components/ui';
import { useAppTheme } from '@/theme';
import { typography } from '@/theme/tokens';

const tabIcon =
  (active: IconName, inactive: IconName) =>
  ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) => (
    <MaterialCommunityIcons name={focused ? active : inactive} color={color} size={size} />
  );

export default function TabsLayout() {
  const { ios } = useAppTheme();
  const p = ios.palette;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.tint,
        tabBarInactiveTintColor: p.secondaryLabel,
        tabBarStyle: {
          backgroundColor: p.groupedCard,
          borderTopColor: p.separator,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        tabBarLabelStyle: {
          fontSize: typography.caption2.fontSize,
          fontWeight: '500',
          letterSpacing: 0.1,
        },
      }}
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
  );
}
