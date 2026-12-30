import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';
import { AppText } from './Text';
import { Button } from './Button';
import { Card } from './Card';
import type { IconName } from './icons';

type Action = { label: string; onPress: () => void };

function Message({
  icon,
  iconColor,
  title,
  text,
  action,
  style,
}: {
  icon: IconName;
  iconColor: string;
  title: string;
  text?: string;
  action?: Action;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  return (
    <View style={[styles.message, style]}>
      <View style={[styles.badge, { backgroundColor: p.fill }]}>
        <MaterialCommunityIcons name={icon} size={size.icon} color={iconColor} />
      </View>
      <View style={styles.copy}>
        <AppText weight="600" center>{title}</AppText>
        {text ? <AppText tone="secondary" center>{text}</AppText> : null}
      </View>
      {action ? <Button variant="secondary" label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

/** Nothing to show yet, with the next step when there is one. */
export function EmptyState(props: {
  icon: IconName;
  title: string;
  text?: string;
  action?: Action;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  return <Message {...props} iconColor={p.textSecondary} />;
}

/** Something failed to load. */
export function ErrorState({
  title = 'Could not load this',
  text = 'Something went wrong while reading your data.',
  onRetry,
  style,
}: {
  title?: string;
  text?: string;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  return (
    <Message
      icon="alert-circle-outline"
      iconColor={p.error}
      title={title}
      text={text}
      action={onRetry ? { label: 'Try again', onPress: onRetry } : undefined}
      style={style}
    />
  );
}

/** Pulsing placeholder block. Holds still under reduced motion. */
export function Skeleton({
  width = '100%',
  height = spacing.sm,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!reduced) opacity.value = withRepeat(withTiming(0.4, { duration: 800 }), -1, true);
  }, [opacity, reduced]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[styles.block, { width, height, backgroundColor: p.fillPressed }, style, animated]}
    />
  );
}

/** Card of placeholder rows shaped like the icon rows used across the app. */
export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <Card padded={false} accessible accessibilityLabel="Loading">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.row}>
          <Skeleton width={size.tile} height={size.tile} style={styles.tile} />
          <View style={styles.rowText}>
            <Skeleton width="56%" />
            <Skeleton width="32%" height={spacing.xs} />
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  message: { alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  badge: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { gap: spacing.micro },
  block: { borderRadius: spacing.xs },
  tile: { borderRadius: radius.control },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm },
  rowText: { flex: 1, gap: spacing.xs },
});
