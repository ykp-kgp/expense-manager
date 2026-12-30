import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppMark } from '@/components/AppMark';
import { PinKeypad } from '@/components/PinKeypad';
import { PinDots } from '@/components/PinDots';
import { AmbientGlow, AppText } from '@/components/ui';
import { usePalette } from '@/theme';
import { spacing, typography } from '@/theme/tokens';
import { useAuth } from '@/lib/auth-context';
import { pad2, plural } from '@/lib/format';
import {
  verifyPin,
  verifyPinWithLockout,
  getLockStatus,
  getPinLength,
  backfillPinLength,
  resetLockout,
  authenticateBiometric,
  isBiometricAvailable,
  isBiometricEnabled,
  type PinVerifyResult,
} from '@/lib/auth';

const MAX_PIN = 6;

function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m}m ${pad2(s)}s` : `${s}s`;
}

export default function Lock() {
  const p = usePalette();
  const { markUnlocked } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [bio, setBio] = useState(false);
  const [pinLength, setPinLength] = useState<number | null>(null);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [tick, setTick] = useState(Date.now());
  const lastChecked = useRef('');
  // Ignore keys during a counted check, so two attempts can't overlap and count as one.
  const checking = useRef(false);

  const maxLen = pinLength ?? MAX_PIN;
  const remainingMs = lockedUntil ? Math.max(0, lockedUntil - tick) : 0;
  const locked = remainingMs > 0;

  const unlock = useCallback(
    async (enteredLength?: number) => {
      if (enteredLength) await backfillPinLength(enteredLength);
      await resetLockout();
      markUnlocked();
    },
    [markUnlocked]
  );

  const failFor = useCallback((res: PinVerifyResult) => {
    setLockedUntil(res.lockedUntil);
    setAttemptsRemaining(res.attemptsRemaining);
    if (res.locked && res.lockedUntil) {
      setTick(Date.now());
      setError('Too many attempts.');
    } else {
      setError(
        res.attemptsRemaining > 0
          ? `Incorrect PIN. ${plural(res.attemptsRemaining, 'attempt')} left.`
          : 'Incorrect PIN.'
      );
    }
    setTimeout(() => {
      setPin('');
      setError(null);
      lastChecked.current = '';
    }, 700);
  }, []);

  // Initial biometric prompt + load PIN length and any existing lockout.
  useEffect(() => {
    (async () => {
      const [status, len] = await Promise.all([getLockStatus(), getPinLength()]);
      setPinLength(len);
      setLockedUntil(status.lockedUntil);
      setAttemptsRemaining(status.attemptsRemaining);

      const [enabled, avail] = await Promise.all([
        isBiometricEnabled(),
        isBiometricAvailable(),
      ]);
      const useBio = enabled && avail;
      setBio(useBio);
      if (useBio && !status.locked) {
        const ok = await authenticateBiometric();
        if (ok) await unlock();
      }
    })();
  }, [unlock]);

  // Tick the countdown while locked.
  useEffect(() => {
    if (!locked) return;
    const id = setInterval(() => setTick(Date.now()), 500);
    return () => clearInterval(id);
  }, [locked]);

  // Verify as digits are entered.
  useEffect(() => {
    if (locked || pin.length < 4 || pin === lastChecked.current) return;

    const atFullLength = pin.length === maxLen;
    // For legacy PINs of unknown length, opportunistically check for a match at
    // any length ≥ 4 (without counting), and count only at the maximum length.
    const legacyProbe = pinLength == null && pin.length < maxLen;
    if (!atFullLength && !legacyProbe) return;

    lastChecked.current = pin;
    const entered = pin;
    (async () => {
      if (atFullLength) {
        checking.current = true;
        const res = await verifyPinWithLockout(entered).finally(() => {
          checking.current = false;
        });
        if (res.ok) await unlock(entered.length);
        else failFor(res);
      } else {
        // Legacy probe: match-only, no lockout accounting.
        if (await verifyPin(entered)) await unlock(entered.length);
      }
    })();
  }, [pin, locked, pinLength, maxLen, unlock, failFor]);

  const handleDigit = (d: string) => {
    if (locked || checking.current) return;
    setError(null);
    if (pin.length < maxLen) setPin(pin + d);
  };

  const handleBackspace = () => {
    if (!checking.current) setPin((prev) => prev.slice(0, -1));
  };

  const handleBio = async () => {
    if (locked) return;
    const ok = await authenticateBiometric();
    if (ok) await unlock();
  };

  const statusText = locked
    ? `Too many attempts. Try again in ${formatCountdown(remainingMs)}.`
    : error
      ? error
      : attemptsRemaining != null && attemptsRemaining < 3
        ? `${plural(attemptsRemaining, 'attempt')} left before lockout.`
        : null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: p.background }]}>
      <AmbientGlow />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.top}>
          <AppMark icon="lock" />
          <AppText variant="heading" center accessibilityRole="header">
            Enter Passcode
          </AppText>
          <PinDots length={maxLen} filled={pin.length} error={!!error} />
          <View style={styles.statusWrap} accessibilityLiveRegion="polite">
            {statusText ? (
              <AppText tone="error" center tabular>
                {statusText}
              </AppText>
            ) : null}
          </View>
        </View>
        <PinKeypad
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onBiometric={handleBio}
          showBiometric={bio && !locked}
          disabled={locked}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  top: { alignItems: 'center', gap: spacing.sm },
  // Reserves one line so the keypad doesn't jump when a message appears.
  statusWrap: { minHeight: typography.body.lineHeight, justifyContent: 'center' },
});
