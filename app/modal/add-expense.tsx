import { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Image,
  Alert,
  Platform,
  Pressable,
  ActivityIndicator,
  Modal,
  TextInput as RNTextInput,
} from 'react-native';
import { Button, TextInput } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format, parseISO } from 'date-fns';
import { CategoryGrid } from '@/components/CategoryGrid';
import { PaymentMethodChips } from '@/components/PaymentMethodChips';
import { useDb } from '@/lib/db-context';
import { useSettings } from '@/lib/settings-context';
import { createExpense, deleteExpense, getExpense, updateExpense } from '@/lib/queries';
import { CURRENCY_SYMBOLS, todayISO } from '@/lib/format';
import { AppText } from '@/components/ui';
import { useAppTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const RECEIPTS_DIR = FileSystem.documentDirectory + 'receipts/';

async function ensureReceiptsDir() {
  const info = await FileSystem.getInfoAsync(RECEIPTS_DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(RECEIPTS_DIR, { intermediates: true });
}

// Resolve a safe, lowercase image extension for a picked asset. Falls back to
// jpg so the destination is always a valid, openable file path.
function extFor(asset: ImagePicker.ImagePickerAsset): string {
  const fromMime = asset.mimeType?.split('/')[1];
  const fromName = asset.fileName?.includes('.') ? asset.fileName.split('.').pop() : undefined;
  const raw = (fromMime || fromName || 'jpg').toLowerCase();
  const clean = raw.replace(/[^a-z0-9]/g, '');
  return clean === 'jpeg' ? 'jpg' : clean || 'jpg';
}

export default function AddExpenseScreen() {
  const { ios } = useAppTheme();
  const p = ios.palette;
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id ? parseInt(params.id, 10) : null;
  const { categories, paymentMethods, bump } = useDb();
  const { settings } = useSettings();
  const symbol = CURRENCY_SYMBOLS[settings.currency] ?? settings.currency;

  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [date, setDate] = useState(todayISO());
  const [showDate, setShowDate] = useState(false);
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const amountRef = useRef<RNTextInput>(null);

  // Load the existing expense (edit mode) exactly once. The form stays hidden
  // until this resolves, so a user tap can never be clobbered by the async read.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (editingId) {
        const ex = await getExpense(editingId);
        if (!cancelled && ex) {
          setAmount(String(ex.amount));
          setCategoryId(ex.categoryId);
          setPaymentMethodId(ex.paymentMethodId);
          setDate(ex.date);
          setNote(ex.note ?? '');
          setAttachment(ex.attachmentPath ?? null);
        }
      }
      if (!cancelled) setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [editingId]);

  // Apply defaults for NEW expenses only, and only after loading has settled so
  // we never overwrite a loaded value or the user's selection.
  useEffect(() => {
    if (!loaded || editingId) return;
    if (categoryId == null && categories.length) setCategoryId(categories[0].id);
    if (paymentMethodId == null && paymentMethods.length) setPaymentMethodId(paymentMethods[0].id);
  }, [loaded, editingId, categories, paymentMethods, categoryId, paymentMethodId]);

  const numericAmount = useMemo(() => {
    const v = parseFloat(amount);
    return isNaN(v) ? 0 : v;
  }, [amount]);

  // Keep the native decimal keyboard honest: digits plus a single decimal
  // point, capped at two decimal places.
  const handleAmountChange = (text: string) => {
    let cleaned = text.replace(/[^0-9.]/g, '');
    const dot = cleaned.indexOf('.');
    if (dot !== -1) {
      const intPart = cleaned.slice(0, dot);
      const decPart = cleaned.slice(dot + 1).replace(/\./g, '').slice(0, 2);
      cleaned = `${intPart}.${decPart}`;
    }
    setAmount(cleaned);
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission required', 'Allow photo access to attach receipts.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets?.length) return;
    try {
      await ensureReceiptsDir();
      const asset = res.assets[0];
      // Gallery URIs on Android are often `content://...` with no usable
      // extension, so never derive it from the raw URI (that produced broken
      // filenames and a failed copy). Prefer the mime type / file name instead.
      const dest = `${RECEIPTS_DIR}receipt-${Date.now()}.${extFor(asset)}`;
      await FileSystem.copyAsync({ from: asset.uri, to: dest });
      setAttachment(dest);
    } catch {
      Alert.alert('Could not attach receipt', 'Please try again with a different image.');
    }
  };

  const removeAttachment = async () => {
    if (attachment) {
      try {
        await FileSystem.deleteAsync(attachment, { idempotent: true });
      } catch {}
    }
    setAttachment(null);
  };

  const save = async () => {
    if (numericAmount <= 0) {
      Alert.alert('Enter an amount');
      return;
    }
    if (!categoryId || !paymentMethodId) return;
    setBusy(true);
    try {
      const now = new Date();
      const payload = {
        amount: numericAmount,
        categoryId,
        paymentMethodId,
        date,
        note: note || null,
        attachmentPath: attachment,
        updatedAt: now,
      };
      if (editingId) await updateExpense(editingId, payload);
      else await createExpense({ ...payload, createdAt: now });
      bump();
      router.back();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!editingId) return;
    Alert.alert('Delete expense?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteExpense(editingId);
          bump();
          router.back();
        },
      },
    ]);
  };

  if (editingId && !loaded) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: p.background }]}>
        <ActivityIndicator color={p.tint} />
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: p.background }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Amount */}
        <Pressable style={styles.amountBox} onPress={() => amountRef.current?.focus()}>
          <AppText variant="footnote" tone="secondary" style={styles.eyebrow}>
            AMOUNT
          </AppText>
          <View style={styles.amountRow}>
            <AppText weight="700" style={[styles.amountText, { color: p.label }]}>
              {symbol}
            </AppText>
            <RNTextInput
              ref={amountRef}
              value={amount}
              onChangeText={handleAmountChange}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={p.tertiaryLabel}
              autoFocus={!editingId}
              style={[styles.amountText, styles.amountInput, { color: p.label }]}
            />
          </View>
        </Pressable>

        <Label>Category</Label>
        <CategoryGrid items={categories} selectedId={categoryId} onSelect={setCategoryId} />

        <Label>Payment method</Label>
        <PaymentMethodChips items={paymentMethods} selectedId={paymentMethodId} onSelect={setPaymentMethodId} />

        <View style={styles.inset}>
          <Pressable
            onPress={() => setShowDate(true)}
            style={[styles.dateRow, { backgroundColor: p.groupedCard }]}
          >
            <MaterialCommunityIcons name="calendar" size={20} color={p.tint} />
            <AppText variant="body" style={{ flex: 1 }}>Date</AppText>
            <AppText variant="body" tone="secondary">{format(parseISO(date), 'd MMM yyyy')}</AppText>
          </Pressable>
          {showDate ? (
            <DateTimePicker
              value={parseISO(date)}
              mode="date"
              maximumDate={new Date()}
              onChange={(_, d) => {
                setShowDate(Platform.OS === 'ios');
                if (d) setDate(format(d, 'yyyy-MM-dd'));
              }}
            />
          ) : null}

          <TextInput
            label="Note (optional)"
            value={note}
            onChangeText={setNote}
            mode="outlined"
            multiline
            style={styles.input}
          />

          <Pressable
            onPress={pickImage}
            style={[styles.dateRow, { backgroundColor: p.groupedCard, marginTop: spacing.md }]}
          >
            <MaterialCommunityIcons name="paperclip" size={20} color={p.tint} />
            <AppText variant="body" style={{ flex: 1 }}>
              {attachment ? 'Change receipt' : 'Attach receipt'}
            </AppText>
            {attachment ? (
              <Pressable onPress={removeAttachment} hitSlop={8}>
                <MaterialCommunityIcons name="close-circle" size={20} color={p.tertiaryLabel} />
              </Pressable>
            ) : (
              <MaterialCommunityIcons name="chevron-right" size={20} color={p.tertiaryLabel} />
            )}
          </Pressable>
          {attachment ? (
            <Pressable onPress={() => setViewerOpen(true)}>
              <Image source={{ uri: attachment }} style={styles.preview} resizeMode="cover" />
              <View style={styles.previewHint}>
                <MaterialCommunityIcons name="magnify-plus-outline" size={16} color="#fff" />
                <AppText variant="caption1" style={{ color: '#fff' }}>Tap to view</AppText>
              </View>
            </Pressable>
          ) : null}

          <Button
            mode="contained"
            onPress={save}
            loading={busy}
            disabled={busy}
            style={styles.save}
            contentStyle={styles.saveContent}
          >
            {editingId ? 'Update expense' : 'Save expense'}
          </Button>
          {editingId ? (
            <Button mode="text" textColor={p.negative} onPress={remove}>
              Delete
            </Button>
          ) : null}
        </View>
      </ScrollView>

      <Modal
        visible={viewerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerOpen(false)}
      >
        <Pressable style={styles.viewerBackdrop} onPress={() => setViewerOpen(false)}>
          <Pressable style={styles.viewerClose} onPress={() => setViewerOpen(false)} hitSlop={12}>
            <MaterialCommunityIcons name="close" size={28} color="#fff" />
          </Pressable>
          {attachment ? (
            <Image source={{ uri: attachment }} style={styles.viewerImage} resizeMode="contain" />
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}

function Label({ children }: { children: string }) {
  return (
    <AppText variant="footnote" tone="secondary" style={styles.label}>
      {children.toUpperCase()}
    </AppText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  container: { paddingVertical: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.sm },
  amountBox: { alignItems: 'center', paddingVertical: spacing.md },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  amountText: { fontSize: 48, lineHeight: 56, fontWeight: '700' },
  amountInput: { minWidth: 80, padding: 0, textAlign: 'center' },
  eyebrow: { letterSpacing: 0.5, marginBottom: spacing.xs },
  label: { marginTop: spacing.lg, marginBottom: spacing.sm, marginLeft: spacing.lg + spacing.xs, letterSpacing: 0.5 },
  inset: { paddingHorizontal: spacing.lg },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 50,
    borderRadius: radius.md,
  },
  input: { marginTop: spacing.md },
  preview: { width: '100%', height: 180, borderRadius: radius.lg, marginTop: spacing.md },
  previewHint: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: { width: '100%', height: '100%' },
  viewerClose: { position: 'absolute', top: 48, right: 24, zIndex: 1 },
  save: { marginTop: spacing.xl, borderRadius: radius.md },
  saveContent: { paddingVertical: spacing.xs },
});
