import { useCallback, useMemo, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { subMonths } from 'date-fns';
import { confirmDelete } from '@/lib/confirm';
import { useDb } from '@/lib/db-context';
import { useLoadState } from '@/lib/hooks';
import { useSettings } from '@/lib/settings-context';
import { listExpenses, deleteExpense, type ExpenseWithRefs } from '@/lib/queries';
import { ExpenseRow } from '@/components/ExpenseRow';
import { OptionSheet } from '@/components/OptionSheet';
import { formatCurrency, formatDate, monthRange, plural } from '@/lib/format';
import {
  AddButton,
  AppText,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  IconButton,
  Label,
  LargeTitle,
  ROW_TEXT_INSET,
  SearchField,
  Segmented,
  Separator,
  SkeletonRows,
  useBottomClearance,
  type IconName,
} from '@/components/ui';
import { usePalette } from '@/theme';
import { radius, size, spacing } from '@/theme/tokens';

type DateRange = 'this_month' | 'last_month' | 'last_3_months' | 'all';

const RANGE_OPTIONS = [
  { value: 'this_month' as const, label: 'Month' },
  { value: 'last_month' as const, label: 'Last' },
  { value: 'last_3_months' as const, label: '3 Mo' },
  { value: 'all' as const, label: 'All' },
];

function datesFor(range: DateRange): { startDate?: string; endDate?: string } {
  const now = new Date();
  switch (range) {
    case 'this_month':
      return { startDate: monthRange(now).start };
    case 'last_month': {
      const { start, end } = monthRange(subMonths(now, 1));
      return { startDate: start, endDate: end };
    }
    case 'last_3_months':
      return { startDate: monthRange(subMonths(now, 2)).start };
    case 'all':
      return {};
  }
}

export default function Transactions() {
  const p = usePalette();
  const router = useRouter();
  const clearance = useBottomClearance();
  const insets = useSafeAreaInsets();
  const { categories, paymentMethods, bump } = useDb();
  const { settings } = useSettings();

  const [search, setSearch] = useState('');
  const [range, setRange] = useState<DateRange>('this_month');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [items, setItems] = useState<ExpenseWithRefs[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const filter = useMemo(
    () => ({
      ...datesFor(range),
      categoryId: categoryId ?? undefined,
      paymentMethodId: paymentMethodId ?? undefined,
      search: search.trim() || undefined,
    }),
    [range, categoryId, paymentMethodId, search]
  );

  const load = useCallback(async () => {
    setItems(await listExpenses(filter));
  }, [filter]);

  const { status, retry } = useLoadState(load);

  const sections = useMemo(() => {
    const map = new Map<string, ExpenseWithRefs[]>();
    for (const it of items) {
      const list = map.get(it.date) ?? [];
      list.push(it);
      map.set(it.date, list);
    }
    // listExpenses returns newest first, so the groups are already in order.
    return Array.from(map, ([date, data]) => ({
      title: formatDate(date, 'EEEE, d MMMM'),
      total: data.reduce((s, x) => s + x.amount, 0),
      data,
    }));
  }, [items]);

  const toggleSelect = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const onItemPress = (item: ExpenseWithRefs) => {
    if (selected.size > 0) toggleSelect(item.id);
    else router.push(`/modal/add-expense?id=${item.id}`);
  };

  const deleteSelected = () => {
    confirmDelete(`Delete ${plural(selected.size, 'expense')}?`, async () => {
      for (const id of selected) await deleteExpense(id);
      setSelected(new Set());
      bump();
    });
  };

  const addExpense = () => router.push('/modal/add-expense');
  const filtered =
    range !== 'this_month' || categoryId !== null || paymentMethodId !== null || search.trim() !== '';
  const clearFilters = () => {
    setSearch('');
    setRange('this_month');
    setCategoryId(null);
    setPaymentMethodId(null);
  };

  return (
    <View style={[styles.flex, { backgroundColor: p.background }]}>
      {selected.size > 0 ? (
        <View style={[styles.selectionBar, { paddingTop: insets.top + spacing.sm }]}>
          <IconButton icon="close" label="Cancel selection" onPress={() => setSelected(new Set())} />
          <AppText variant="heading" tabular accessibilityLiveRegion="polite" style={styles.flex}>
            {selected.size} selected
          </AppText>
          <IconButton
            icon="trash-can-outline"
            label={`Delete ${plural(selected.size, 'expense')}`}
            color={p.error}
            onPress={deleteSelected}
          />
        </View>
      ) : (
        <LargeTitle title="Activity" trailing={<AddButton onPress={addExpense} />} />
      )}

      <View style={styles.controls}>
        <SearchField value={search} onChangeText={setSearch} placeholder="Search amount or note" />
        <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} />
        <View style={styles.filterRow}>
          <FilterMenu
            label="Category"
            allLabel="All categories"
            icon="tag-outline"
            items={categories}
            selectedId={categoryId}
            onSelect={setCategoryId}
          />
          <FilterMenu
            label="Method"
            allLabel="All methods"
            icon="credit-card-outline"
            items={paymentMethods}
            selectedId={paymentMethodId}
            onSelect={setPaymentMethodId}
          />
        </View>
      </View>

      {status === 'loading' ? (
        <View style={styles.state}>
          <SkeletonRows count={6} />
        </View>
      ) : status === 'error' ? (
        <View style={styles.state}>
          <Card>
            <ErrorState title="Could not load your expenses" onRetry={retry} />
          </Card>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.listContent, { paddingBottom: clearance }]}
          stickySectionHeadersEnabled={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Label style={styles.sectionTitle}>{section.title}</Label>
              <AppText variant="caption" tone="secondary" weight="600" tabular>
                {formatCurrency(section.total, settings.currency)}
              </AppText>
            </View>
          )}
          ListEmptyComponent={
            filtered ? (
              <EmptyState
                icon="magnify"
                title="No matches"
                text="No expenses match your filters."
                action={{ label: 'Clear filters', onPress: clearFilters }}
              />
            ) : (
              <EmptyState
                icon="calendar-blank-outline"
                title="Nothing logged this month"
                action={{ label: 'Add expense', onPress: addExpense }}
              />
            )
          }
          renderItem={({ item, index, section }) => {
            const first = index === 0;
            const last = index === section.data.length - 1;
            return (
              <View
                style={[
                  styles.itemWrap,
                  { backgroundColor: p.surface1, borderColor: p.glassBorder },
                  first ? styles.itemFirst : styles.itemNotFirst,
                  last ? styles.itemLast : styles.itemNotLast,
                ]}
              >
                <ExpenseRow
                  item={item}
                  currency={settings.currency}
                  selected={selected.has(item.id)}
                  onPress={() => onItemPress(item)}
                  onLongPress={() => toggleSelect(item.id)}
                />
                {!last ? <Separator inset={ROW_TEXT_INSET} /> : null}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const ALL = 'all';

/** Filter chip that opens a sheet of `items` plus an "all" entry. */
function FilterMenu({
  label,
  allLabel,
  icon,
  items,
  selectedId,
  onSelect,
}: {
  label: string;
  allLabel: string;
  icon: IconName;
  items: Array<{ id: number; name: string; icon: string; color?: string }>;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.filter}>
      <Chip
        role="button"
        label={items.find((i) => i.id === selectedId)?.name ?? label}
        icon={icon}
        selected={selectedId !== null}
        trailing={(color) => (
          <MaterialCommunityIcons name="chevron-down" size={size.iconSm} color={color} />
        )}
        onPress={() => setOpen(true)}
      />
      <OptionSheet
        visible={open}
        title={label}
        options={[
          { value: ALL, label: allLabel, icon },
          ...items.map((i) => ({
            value: String(i.id),
            label: i.name,
            icon: i.icon as IconName,
            iconColor: i.color,
          })),
        ]}
        value={selectedId === null ? ALL : String(selectedId)}
        onSelect={(v) => onSelect(v === ALL ? null : Number(v))}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Same metrics as LargeTitle, so the list doesn't move when selection starts.
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  controls: { paddingHorizontal: spacing.sm, gap: spacing.xs, paddingBottom: spacing.xs },
  filterRow: { flexDirection: 'row', gap: spacing.xs },
  filter: { flexShrink: 1 },
  state: { padding: spacing.sm },
  listContent: { paddingHorizontal: spacing.sm },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  sectionTitle: { flex: 1 },
  itemWrap: { overflow: 'hidden', borderLeftWidth: size.border, borderRightWidth: size.border },
  // Rows change position as expenses are added or deleted. Every edge needs an
  // explicit value: on Android, removing a border width resets it to NaN, which
  // breaks the `overflow: 'hidden'` clip and can hide the whole row.
  itemFirst: {
    borderTopWidth: size.border,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  itemNotFirst: { borderTopWidth: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  itemLast: {
    borderBottomWidth: size.border,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  itemNotLast: { borderBottomWidth: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
});
