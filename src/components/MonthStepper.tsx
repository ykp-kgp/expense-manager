import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from '@/components/ui';
import { spacing } from '@/theme/tokens';

/** Previous / next month buttons around the current month. */
export function MonthStepper({
  onPrevious,
  onNext,
  atCurrentMonth,
  children,
}: {
  onPrevious: () => void;
  onNext: () => void;
  atCurrentMonth: boolean;
  children: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <IconButton filled icon="chevron-left" label="Previous month" onPress={onPrevious} />
      <View style={styles.center}>{children}</View>
      <IconButton
        filled
        icon="chevron-right"
        label="Next month"
        disabled={atCurrentMonth}
        onPress={onNext}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  center: { flex: 1, alignItems: 'center' },
});
