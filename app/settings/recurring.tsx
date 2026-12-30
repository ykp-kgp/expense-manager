import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  listRecurringRules,
  deleteRecurringRule,
  updateRecurringRule,
  type RecurringRuleRow,
} from '@/lib/queries';
import { confirmDelete } from '@/lib/confirm';
import { useDb } from '@/lib/db-context';
import { haptic } from '@/lib/haptics';
import { useLoadState } from '@/lib/hooks';
import { useSettings } from '@/lib/settings-context';
import { formatCurrency, formatDate } from '@/lib/format';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconTile,
  Reveal,
  ROW_TEXT_INSET,
  Screen,
  Separator,
  SkeletonRows,
  Toggle,
  type IconName,
} from '@/components/ui';
import { usePalette } from '@/theme';
import { size, spacing } from '@/theme/tokens';

export default function RecurringList() {
  const p = usePalette();
  const router = useRouter();
  const { settings } = useSettings();
  const { bump } = useDb();
  const [rules, setRules] = useState<RecurringRuleRow[]>([]);

  const load = useCallback(async () => {
    setRules(await listRecurringRules());
  }, []);

  const { status, retry } = useLoadState(load);

  const toggleActive = async (id: number, active: boolean) => {
    await updateRecurringRule(id, { active });
    bump();
  };

  const remove = (id: number) => {
    confirmDelete('Delete recurring rule?', async () => {
      await deleteRecurringRule(id);
      bump();
    });
  };

  const addRule = () => router.push('/settings/recurring-edit');

  if (status === 'loading') {
    return (
      <Screen>
        <SkeletonRows count={4} />
      </Screen>
    );
  }

  if (status === 'error') {
    return (
      <Screen>
        <Card>
          <ErrorState title="Could not load recurring expenses" onRetry={retry} />
        </Card>
      </Screen>
    );
  }

  if (rules.length === 0) {
    return (
      <Screen>
        <Card>
          <EmptyState
            icon="repeat"
            title="No recurring expenses yet"
            text="Add rent, bills or subscriptions once and they are logged for you."
            action={{ label: 'Add recurring expense', onPress: addRule }}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen footer={<Button icon="plus" label="Add recurring expense" onPress={addRule} />}>
      <Reveal style={styles.list}>
        <Card padded={false}>
          {rules.map((item, i) => (
            <View key={item.id}>
              {i > 0 ? <Separator inset={ROW_TEXT_INSET} /> : null}
              <View style={styles.row}>
                <Pressable
                  onPress={() => router.push(`/settings/recurring-edit?id=${item.id}`)}
                  onLongPress={() => {
                    haptic('longPress');
                    remove(item.id);
                  }}
                  accessibilityRole="button"
                  accessibilityHint="Opens the rule. Press and hold to delete."
                  style={({ pressed }) => [styles.main, pressed && { backgroundColor: p.fillPressed }]}
                >
                  <IconTile
                    icon={(item.categoryIcon ?? 'repeat') as IconName}
                    color={item.categoryColor}
                  />
                  <View style={styles.text}>
                    <AppText weight="500" tabular>
                      {item.categoryName} · {formatCurrency(item.amount, settings.currency)}
                    </AppText>
                    <AppText variant="caption" tone="secondary" tabular>
                      {capitalize(item.frequency)} • next {formatDate(item.next_run_date)}
                    </AppText>
                  </View>
                </Pressable>
                <Toggle
                  label={`${item.categoryName} rule active`}
                  value={!!item.active}
                  onValueChange={(v) => toggleActive(item.id, v)}
                />
              </View>
            </View>
          ))}
        </Card>
        <AppText variant="caption" tone="secondary" style={styles.hint}>
          Tap a rule to edit it, or press and hold to delete.
        </AppText>
      </Reveal>
    </Screen>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.sm },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touch + spacing.sm,
    paddingLeft: spacing.sm,
    paddingVertical: spacing.xs,
  },
  text: { flex: 1 },
  hint: { marginHorizontal: spacing.sm },
});
