import { requireOptionalNativeModule } from 'expo';

type Pbkdf2 = {
  /** PBKDF2-HMAC-SHA256 off the JS thread. `salt` and the result are hex. */
  derive(password: string, salt: string, iterations: number, bytes: number): Promise<string>;
};

/** Null where the native module isn't built in, such as Expo Go and iOS. */
export default requireOptionalNativeModule<Pbkdf2>('Pbkdf2');
