import type { ComponentProps, RefObject } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { AppText } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useKeyboardVisible } from '@/lib/keyboard';
import { useIsDark, usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

// Efficient blur needs RenderNode, added in Android 12. Older versions get a
// nearly opaque fill instead.
const CAN_BLUR = Platform.OS !== 'android' || Platform.Version >= 31;

/** Space from the bottom edge of the screen to the top of the bar. */
export function tabBarSpace(bottomInset: number): number {
  return size.tabBar + spacing.xs + bottomInset;
}

/** Floating bar with live blur; the only blurred surface in the app. */
export function FloatingTabBar({
  state,
  descriptors,
  navigation,
  insets,
  blurTarget,
}: TabBarProps & { blurTarget: RefObject<View | null> }) {
  const p = usePalette();
  const isDark = useIsDark();
  const keyboardVisible = useKeyboardVisible();
  if (keyboardVisible) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.dock, { paddingBottom: insets.bottom + spacing.xs }]}
    >
      <LinearGradient
        pointerEvents="none"
        colors={[p.backgroundClear, p.background]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.shadow, { boxShadow: p.shadow }]}>
        <View
          accessibilityRole="tablist"
          style={[
            styles.bar,
            { borderColor: p.glassBorder, backgroundColor: CAN_BLUR ? undefined : p.navFillSolid },
          ]}
        >
          {CAN_BLUR ? (
            <BlurView
              blurTarget={blurTarget}
              blurMethod="dimezisBlurViewSdk31Plus"
              intensity={48}
              tint={isDark ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            >
              <View style={[StyleSheet.absoluteFill, { backgroundColor: p.navFill }]} />
            </BlurView>
          ) : null}
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const color = focused ? p.accentText : p.textSecondary;
            const label = options.title ?? route.name;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (focused || event.defaultPrevented) return;
              haptic('select');
              navigation.navigate(route.name, route.params);
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: focused }}
                style={styles.tab}
              >
                {options.tabBarIcon?.({ focused, color, size: size.icon })}
                {/* The bar has a fixed height, so labels stop growing early. */}
                <AppText
                  variant="caption"
                  weight={focused ? '600' : '500'}
                  color={color}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                >
                  {label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  shadow: {
    width: '100%',
    maxWidth: size.maxContent,
    alignSelf: 'center',
    borderRadius: radius.sheet,
  },
  bar: {
    flexDirection: 'row',
    height: size.tabBar,
    borderRadius: radius.sheet,
    borderWidth: size.border,
    overflow: 'hidden',
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.micro },
});
