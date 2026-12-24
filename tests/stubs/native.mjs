// One in-memory stand-in for every native module the data layer touches.
// `state` lets tests inspect and steer it.
import { randomBytes } from 'node:crypto';

export const state = {
  secureStore: new Map(),
  files: new Map(),
  shared: [],
  notifications: [],
  biometric: { hardware: true, enrolled: true, success: true },
};

// expo-secure-store
export const getItemAsync = async (key) => state.secureStore.get(key) ?? null;
export const setItemAsync = async (key, value) => void state.secureStore.set(key, value);
export const deleteItemAsync = async (key) => void state.secureStore.delete(key);

// expo-crypto
export const getRandomBytesAsync = async (n) => new Uint8Array(randomBytes(n));

// expo-local-authentication
export const hasHardwareAsync = async () => state.biometric.hardware;
export const isEnrolledAsync = async () => state.biometric.enrolled;
export const authenticateAsync = async () => ({ success: state.biometric.success });

// expo-file-system/legacy
export const cacheDirectory = 'cache/';
export const documentDirectory = 'documents/';
export const EncodingType = { UTF8: 'utf8' };
export const writeAsStringAsync = async (path, contents) => void state.files.set(path, contents);
export const getInfoAsync = async (path) => ({ exists: state.files.has(path) });
export const makeDirectoryAsync = async (path) => void state.files.set(path, '<dir>');
export const copyAsync = async ({ from, to }) => void state.files.set(to, `copy of ${from}`);
export const deleteAsync = async (path) => void state.files.delete(path);

// expo-sharing
export const isAvailableAsync = async () => true;
export const shareAsync = async (path, options) => void state.shared.push({ path, options });

// expo-notifications
export const AndroidImportance = { DEFAULT: 3, LOW: 2 };
export const SchedulableTriggerInputTypes = { DAILY: 'daily' };
export const setNotificationHandler = () => {};
export const setNotificationChannelAsync = async () => {};
export const getPermissionsAsync = async () => ({ granted: true });
export const requestPermissionsAsync = async () => ({ granted: true });
export const cancelScheduledNotificationAsync = async () => {};
export const scheduleNotificationAsync = async (request) => {
  state.notifications.push(request);
  return 'id';
};

// expo-auth-session (sign-in itself is not covered by these tests)
export class AuthRequest {}
export const ResponseType = { Code: 'code' };
export const exchangeCodeAsync = async () => ({});

// react-native
export const Platform = { OS: 'android' };
