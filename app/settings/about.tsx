import type { ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { AppMark } from '@/components/AppMark';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { spacing } from '@/theme/tokens';

export default function About() {
  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.hero}>
        <AppMark />
        <View>
          <AppText variant="heading" center>Expense Manager</AppText>
          <AppText variant="caption" tone="secondary" center tabular>
            Version {Constants.expoConfig?.version ?? '1.0.0'}
          </AppText>
        </View>
        <AppText tone="secondary" center>
          A privacy-first, offline-only expense tracker. Your data lives on your device and is never
          sent to any server unless you explicitly enable backup to your own Google Drive.
        </AppText>
      </View>

      <Block title="Privacy Policy">
        <P label="What we collect: ">
          Nothing. Expense Manager does not collect, transmit, or share any personal information by default.
        </P>
        <P label="Where data is stored: ">
          All expenses, budgets, recurring rules, and receipt images are stored in app-private storage on your device.
        </P>
        <P label="Optional Google Drive backup: ">
          If you enable it, the app stores an end-to-end encrypted backup file in a hidden “app data” folder of your
          own Google Drive (scope: drive.appdata). The encryption key is derived from your PIN; we never see it. You
          can disconnect at any time, which removes the app’s access but leaves the backup file in your Drive. Receipt
          photos are not included in backups.
        </P>
        <P label="Permissions: ">
          Notifications — for daily reminders and recurring logs.
          Biometrics — for app unlock.
        </P>
        <P label="Children: ">
          The app is general-audience and not directed at children under 13.
        </P>
      </Block>

      <Block title="Open Source Notices">
        <AppText tone="secondary">
          Built with React Native, Expo, react-native-paper, drizzle-orm, and other open-source libraries. Their
          licenses are available in the project repository.
        </AppText>
      </Block>

      <Button
        variant="secondary"
        icon="email-outline"
        label="Contact support"
        onPress={() => Linking.openURL('mailto:ykp.support@gmail.com')}
      />
    </Screen>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.block}>
      <AppText variant="heading" accessibilityRole="header">{title}</AppText>
      <Card style={styles.card}>{children}</Card>
    </View>
  );
}

function P({ label, children }: { label: string; children: string }) {
  return (
    <AppText tone="secondary">
      <AppText weight="600">{label}</AppText>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  block: { gap: spacing.xs },
  card: { gap: spacing.sm },
});
