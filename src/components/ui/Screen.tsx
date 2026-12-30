import { cloneElement, createContext, useContext, useRef, type ReactElement, type ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardOverlap } from '@/lib/keyboard';
import { usePalette } from '@/theme';
import { spacing } from '@/theme/tokens';
import { AmbientGlow } from './AmbientGlow';

/** Height the floating tab bar covers; 0 on screens without one. */
export const TabBarSpace = createContext(0);

/** Bottom padding that keeps the last item clear of the tab or system bar. */
export function useBottomClearance(): number {
  const insets = useSafeAreaInsets();
  const tabBar = useContext(TabBarSpace);
  return (tabBar || insets.bottom) + spacing.md;
}

/** Scrolling base for every screen. Handles insets, keyboard and tab bar. */
export function Screen({
  children,
  padded = true,
  glow = false,
  contentStyle,
  refreshControl,
  footer,
}: {
  children: ReactNode;
  padded?: boolean;
  glow?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  refreshControl?: ReactElement<RefreshControlProps>;
  /** Pinned under the content and above the keyboard. */
  footer?: ReactNode;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const clearance = useBottomClearance();
  const root = useRef<View>(null);
  const keyboard = useKeyboardOverlap(root);

  return (
    <View
      ref={root}
      collapsable={false}
      style={[styles.flex, { backgroundColor: p.background, paddingBottom: keyboard }]}
    >
      {glow ? <AmbientGlow /> : null}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          padded && styles.padded,
          { paddingBottom: footer || keyboard ? spacing.md : clearance },
          contentStyle,
        ]}
        refreshControl={
          refreshControl
            ? cloneElement(refreshControl, {
                colors: [p.accentText],
                tintColor: p.accentText,
                progressBackgroundColor: p.elevatedSurface,
                progressViewOffset: insets.top,
              })
            : undefined
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      {footer ? (
        <View
          style={[
            styles.footer,
            { borderTopColor: p.separator, paddingBottom: spacing.sm + (keyboard ? 0 : insets.bottom) },
          ]}
        >
          {footer}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  padded: { padding: spacing.sm },
  footer: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
