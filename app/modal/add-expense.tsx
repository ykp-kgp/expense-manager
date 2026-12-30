import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { IconChips } from '@/components/ChipRow';
import { DateField } from '@/components/DateField';
import { confirmDelete } from '@/lib/confirm';
import { useDb } from '@/lib/db-context';
import { showAlert } from '@/lib/dialog';
import { useSettings } from '@/lib/settings-context';
import { createExpense, deleteExpense, getExpense, updateExpense } from '@/lib/queries';
import { deleteReceipt, saveReceipt } from '@/lib/receipts';
import { CURRENCY_SYMBOLS, sanitizeAmount, todayISO } from '@/lib/format';
import {
  AppText,
  Button,
  Card,
  ErrorState,
  FieldError,
  IconButton,
  Label,
  PressableScale,
  Screen,
  Skeleton,
  SkeletonRows,
  TextField,
} from '@/components/ui';
import { usePalette } from '@/theme';
import { radius, size, spacing, typography } from '@/theme/tokens';

export default function AddExpenseScreen() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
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
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [amountError, setAmountError] = useState<string | null>(null);
  const amountRef = useRef<RNTextInput>(null);

  // Load the existing expense (edit mode) exactly once. The form stays hidden
  // until this resolves, so a user tap can never be clobbered by the async read.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (editingId) {
        setLoadFailed(false);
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
    })().catch(() => {
      if (!cancelled) setLoadFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [editingId, attempt]);

  // Apply defaults for NEW expenses only, and only after loading has settled so
  // we never overwrite a loaded value or the user's selection.
  useEffect(() => {
    if (!loaded || editingId) return;
    if (categoryId == null && categories.length) setCategoryId(categories[0].id);
    if (paymentMethodId == null && paymentMethods.length) setPaymentMethodId(paymentMethods[0].id);
  }, [loaded, editingId, categories, paymentMethods, categoryId, paymentMethodId]);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets?.length) return;
    try {
      setAttachment(await saveReceipt(res.assets[0]));
    } catch {
      showAlert('Could not attach receipt', 'Please try again with a different image.');
    }
  };

  const removeAttachment = async () => {
    if (attachment) await deleteReceipt(attachment);
    setAttachment(null);
  };

  const save = async () => {
    const value = parseFloat(amount) || 0;
    if (value <= 0) {
      setAmountError('Enter an amount greater than 0.');
      amountRef.current?.focus();
      return;
    }
    if (!categoryId || !paymentMethodId) return;
    setBusy(true);
    try {
      const now = new Date();
      const payload = {
        amount: value,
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
    } catch {
      showAlert('Could not save expense', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (!editingId) return;
    confirmDelete('Delete expense?', async () => {
      await deleteExpense(editingId);
      bump();
      router.back();
    });
  };

  if (editingId && !loaded) {
    return (
      <Screen contentStyle={styles.loading}>
        {loadFailed ? (
          <Card>
            <ErrorState title="Could not load this expense" onRetry={() => setAttempt((n) => n + 1)} />
          </Card>
        ) : (
          <>
            <Skeleton width="48%" height={spacing.lg} style={styles.centered} />
            <SkeletonRows count={4} />
          </>
        )}
      </Screen>
    );
  }

  return (
    <Screen
      padded={false}
      contentStyle={styles.content}
      footer={
        <Button label={editingId ? 'Update expense' : 'Save expense'} onPress={save} loading={busy} />
      }
    >
      <Pressable accessible={false} style={styles.amountBox} onPress={() => amountRef.current?.focus()}>
        <Label>Amount</Label>
        <View style={styles.amountRow}>
          <AppText variant="display" tone={amount ? 'primary' : 'secondary'}>
            {symbol.trim()}
          </AppText>
          <RNTextInput
            ref={amountRef}
            value={amount}
            onChangeText={(text) => {
              setAmount(sanitizeAmount(text));
              setAmountError(null);
            }}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={p.textSecondary}
            selectionColor={p.accentText}
            cursorColor={p.accentText}
            autoFocus={!editingId}
            accessibilityLabel={`Amount in ${settings.currency}`}
            style={[styles.amountInput, { color: p.text }]}
          />
        </View>
        <FieldError message={amountError} center />
      </Pressable>

      <View style={styles.field}>
        <Label style={styles.inset}>Category</Label>
        <IconChips label="Category" items={categories} selectedId={categoryId} onSelect={setCategoryId} />
      </View>

      <View style={styles.field}>
        <Label style={styles.inset}>Payment method</Label>
        <IconChips
          label="Payment method"
          items={paymentMethods}
          selectedId={paymentMethodId}
          onSelect={setPaymentMethodId}
        />
      </View>

      <View style={[styles.form, styles.inset]}>
        <DateField label="Date" value={date} onChange={setDate} maximumDate={new Date()} />
        <TextField label="Note (optional)" value={note} onChangeText={setNote} multiline />

        <View style={styles.field}>
          <Label>Receipt</Label>
          <Card padded={false}>
            <View style={styles.receiptRow}>
              <Pressable
                onPress={pickImage}
                accessibilityRole="button"
                style={({ pressed }) => [styles.receiptPick, pressed && { backgroundColor: p.fillPressed }]}
              >
                <MaterialCommunityIcons name="paperclip" size={size.icon} color={p.textSecondary} />
                <AppText style={styles.flex}>{attachment ? 'Change receipt' : 'Attach receipt'}</AppText>
                {attachment ? null : (
                  <MaterialCommunityIcons name="chevron-right" size={size.icon} color={p.textTertiary} />
                )}
              </Pressable>
              {attachment ? (
                <IconButton
                  icon="close-circle"
                  label="Remove receipt"
                  color={p.textSecondary}
                  onPress={removeAttachment}
                />
              ) : null}
            </View>
          </Card>
          {attachment ? (
            <PressableScale
              onPress={() => setViewerOpen(true)}
              accessibilityLabel="View receipt full screen"
              style={[styles.preview, { borderColor: p.glassBorder }]}
            >
              <Image source={{ uri: attachment }} style={styles.previewImage} resizeMode="cover" />
              <View style={[styles.previewHint, { backgroundColor: p.mediaPlate }]}>
                <MaterialCommunityIcons name="magnify-plus-outline" size={size.iconSm} color={p.onMedia} />
                <AppText variant="caption" color={p.onMedia}>Tap to view</AppText>
              </View>
            </PressableScale>
          ) : null}
        </View>

        {editingId ? <Button variant="destructive" label="Delete" onPress={remove} /> : null}
      </View>

      <Modal
        visible={viewerOpen}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setViewerOpen(false)}
      >
        <View style={[styles.flex, { backgroundColor: p.mediaBackdrop }]}>
          <Pressable
            style={styles.flex}
            accessibilityLabel="Close receipt"
            onPress={() => setViewerOpen(false)}
          >
            {attachment ? (
              <Image source={{ uri: attachment }} style={styles.viewerImage} resizeMode="contain" />
            ) : null}
          </Pressable>
          <IconButton
            icon="close"
            label="Close"
            color={p.onMedia}
            onPress={() => setViewerOpen(false)}
            style={[styles.viewerClose, { top: insets.top + spacing.xs, backgroundColor: p.mediaPlate }]}
          />
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { gap: spacing.md },
  centered: { alignSelf: 'center' },
  content: { gap: spacing.md, paddingVertical: spacing.sm },
  inset: { marginHorizontal: spacing.sm },
  field: { gap: spacing.xs },
  form: { gap: spacing.md },

  amountBox: { alignItems: 'center', paddingHorizontal: spacing.sm, gap: spacing.micro },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.micro },
  // No lineHeight: Android clips single-line inputs that set one.
  amountInput: {
    minWidth: size.touch,
    minHeight: size.touch,
    padding: 0,
    fontSize: typography.display.fontSize,
    fontWeight: typography.display.fontWeight,
    letterSpacing: typography.display.letterSpacing,
    fontVariant: ['tabular-nums'],
  },

  receiptRow: { flexDirection: 'row', alignItems: 'center' },
  receiptPick: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touch + spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  preview: {
    height: size.receipt,
    borderRadius: radius.card,
    borderWidth: size.border,
    overflow: 'hidden',
  },
  previewImage: { width: '100%', height: '100%' },
  previewHint: {
    position: 'absolute',
    right: spacing.xs,
    bottom: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.micro,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.micro,
    borderRadius: radius.control,
  },
  viewerImage: { width: '100%', height: '100%' },
  viewerClose: { position: 'absolute', right: spacing.sm },
});
