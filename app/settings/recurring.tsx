import { useCallback, useState } from 'react';
import { View, StyleSheet, Pressable, Alert } from 'react-native';
import { Switch } from 'react-native-paper';
import { useRouter } from 'expo-router';
import {
  listRecurringRules,
  deleteRecurringRule,
  updateRecurringRule,
  type RecurringRuleRow,
} from '@/lib/queries';
import { useDb } from '@/lib/db-context';
import { useReloadOnFocus } from '@/lib/hooks';
import { useSettings } from '@/lib/settings-context';
import { formatCurrency, formatDate } from '@/lib/format';
import {
  AppText,
  EmptyState,
  IconTile,
  Screen,
  Separator,
  TintedIconTile,
  type IconName,
} from '@/components/ui';
import { useAppTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export default function RecurringList() {
  const { ios } = useAppTheme();
  const p = ios.palette;
  const router = useRouter();
  const { settings } = useSettings();
  const { bump } = useDb();
  const [rules, setRules] = useState<RecurringRuleRow[]>([]);

  const load = useCallback(async () => {
    setRules(await listRecurringRules());
  }, []);

  useReloadOnFocus(load);

  const toggleActive = async (id: number, active: boolean) => {
    await updateRecurringRule(id, { active });
    bump();
  };

  const remove = (id: number) => {
    Alert.alert('Delete recurring rule?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteRecurringRule(id);
          bump();
        },
      },
    ]);
  };

  return (
    <Screen scroll>
      <View style={[styles.card, { backgroundColor: p.groupedCard }]}>
        <Pressable
          onPress={() => router.push('/settings/recurring-edit')}
          style={({ pressed }) => [styles.addRow, pressed && { backgroundColor: p.fill }]}
        >
          <IconTile icon="plus" iconSize={18} background={p.tint} />
          <AppText variant="body" tone="tint" weight="600">Add recurring expense</AppText>
        </Pressable>
      </View>

      {rules.length === 0 ? (
        <EmptyState
          icon="repeat"
          text="No recurring expenses yet."
          style={{ paddingVertical: spacing.xxxl }}
        />
      ) : (
        <View style={[styles.card, { backgroundColor: p.groupedCard }]}>
          {rules.map((item, i) => (
            <View key={item.id}>
              <Pressable
                onPress={() => router.push(`/settings/recurring-edit?id=${item.id}`)}
                onLongPress={() => remove(item.id)}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: p.fill }]}
              >
                <TintedIconTile
                  icon={(item.categoryIcon ?? 'repeat') as IconName}
                  color={item.categoryColor ?? p.tint}
                />
                <View style={styles.text}>
                  <AppText variant="body" weight="600" numberOfLines={1}>
                    {item.categoryName} · {formatCurrency(item.amount, settings.currency)}
                  </AppText>
                  <AppText variant="footnote" tone="secondary" numberOfLines={1}>
                    {capitalize(item.frequency)} • next {formatDate(item.next_run_date)}
                  </AppText>
                </View>
                <Switch
                  value={!!item.active}
                  onValueChange={(v) => toggleActive(item.id, v)}
                  color={p.toggleOn}
                />
              </Pressable>
              {i < rules.length - 1 ? <Separator inset={64} /> : null}
            </View>
          ))}
        </View>
      )}
      <AppText variant="footnote" tone="secondary" style={styles.hint}>
        Tap a rule to edit it, or press and hold to delete.
      </AppText>
    </Screen>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, overflow: 'hidden', marginBottom: spacing.md },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 50 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 60 },
  text: { flex: 1, gap: 1 },
  hint: { marginLeft: spacing.xs },
});
