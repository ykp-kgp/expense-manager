import { requireOptionalNativeModule } from 'expo';

type DriveAuth = {
  /** An access token, or null if consent was cancelled (or needed, when not `interactive`). */
  authorize(scope: string, interactive: boolean): Promise<string | null>;
  /** Forget a token Google has rejected, so the next `authorize` gets a new one. */
  clearToken(token: string): Promise<void>;
};

/** Null where the native module isn't built in, such as Expo Go and iOS. */
export default requireOptionalNativeModule<DriveAuth>('DriveAuth');
