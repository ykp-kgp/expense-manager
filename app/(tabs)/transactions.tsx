import { useCallback, useMemo, useState } from 'react';
import { View, StyleSheet, SectionList, Pressable } from 'react-native';
import { Menu } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { subMonths } from 'date-fns';
import { confirmDelete } from '@/lib/confirm';
import { useDb } from '@/lib/db-context';
import { useReloadOnFocus } from '@/lib/hooks';
import { useSettings } from '@/lib/settings-context';
import { listExpenses, deleteExpense, type ExpenseWithRefs } from '@/lib/queries';
import { ExpenseRow } from '@/components/ExpenseRow';
import { formatCurrency, formatDate, monthRange, plural } from '@/lib/format';
import {
  AddButton,
  AppText,
  EmptyState,
  LargeTitle,
  SearchField,
  Segmented,
  Separator,
  type IconName,
} from '@/components/ui';
import { useAppTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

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
  const { ios } = useAppTheme();
  const p = ios.palette;
  const router = useRouter();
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

  useReloadOnFocus(load);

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

  return (
    <View style={[styles.flex, { backgroundColor: p.background }]}>
      {selected.size > 0 ? (
        <View style={[styles.selectionBar, { paddingTop: insets.top + spacing.sm, borderBottomColor: p.separator }]}>
          <Pressable onPress={() => setSelected(new Set())} hitSlop={8}>
            <AppText variant="body" tone="tint">Cancel</AppText>
          </Pressable>
          <AppText variant="headline">{selected.size} selected</AppText>
          <Pressable onPress={deleteSelected} hitSlop={8}>
            <AppText variant="body" tone="negative" weight="600">Delete</AppText>
          </Pressable>
        </View>
      ) : (
        <LargeTitle
          title="Activity"
          trailing={<AddButton onPress={() => router.push('/modal/add-expense')} />}
        />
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

      <SectionList
        sections={sections}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <AppText variant="footnote" tone="secondary" weight="600" style={{ letterSpacing: 0.3 }}>
              {section.title.toUpperCase()}
            </AppText>
            <AppText variant="footnote" tone="secondary" weight="600">
              {formatCurrency(section.total, settings.currency)}
            </AppText>
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="magnify"
            iconSize={30}
            text="No expenses match your filters."
            style={{ paddingVertical: spacing.xxxl }}
          />
        }
        renderItem={({ item, index, section }) => {
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <View
              style={[
                styles.itemWrap,
                { backgroundColor: p.groupedCard },
                first && styles.itemFirst,
                last && styles.itemLast,
              ]}
            >
              <ExpenseRow
                item={item}
                currency={settings.currency}
                selected={selected.has(item.id)}
                onPress={() => onItemPress(item)}
                onLongPress={() => toggleSelect(item.id)}
              />
              {!last ? <Separator inset={64} /> : null}
            </View>
          );
        }}
      />
    </View>
  );
}

/** Filter chip that opens a menu of `items` plus an "all" entry. */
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
  items: Array<{ id: number; name: string }>;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const choose = (id: number | null) => {
    onSelect(id);
    setOpen(false);
  };
  return (
    <Menu
      visible={open}
      onDismiss={() => setOpen(false)}
      anchor={
        <FilterChip
          label={items.find((i) => i.id === selectedId)?.name ?? label}
          active={selectedId !== null}
          icon={icon}
          onPress={() => setOpen(true)}
        />
      }
    >
      <Menu.Item onPress={() => choose(null)} title={allLabel} />
      {items.map((i) => (
        <Menu.Item key={i.id} onPress={() => choose(i.id)} title={i.name} />
      ))}
    </Menu>
  );
}

function FilterChip({
  label,
  active,
  icon,
  onPress,
}: {
  label: string;
  active: boolean;
  icon: IconName;
  onPress: () => void;
}) {
  const { ios } = useAppTheme();
  const p = ios.palette;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: active ? p.selection : p.fill },
        pressed && { opacity: 0.6 },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={15} color={active ? p.tint : p.secondaryLabel} />
      <AppText variant="footnote" weight={active ? '600' : '400'} color={active ? p.tint : p.label} numberOfLines={1}>
        {label}
      </AppText>
      <MaterialCommunityIcons name="chevron-down" size={15} color={active ? p.tint : p.secondaryLabel} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  controls: { paddingHorizontal: spacing.lg, gap: spacing.md, paddingBottom: spacing.md },
  filterRow: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  listContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  itemWrap: { overflow: 'hidden' },
  itemFirst: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  itemLast: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
});
