// One in-memory stand-in for every native module the data layer touches.
// `state` lets tests inspect and steer it.
import { pbkdf2Sync, randomBytes } from 'node:crypto';

export const state = {
  expoGo: false, // set before importing app code to leave out the local native modules
  secureStore: new Map(),
  files: new Map(),
  shared: [],
  notifications: [],
  drive: { grant: 'access', calls: [], cleared: [] },
  biometric: { hardware: true, enrolled: true, success: true },
};

// expo-secure-store
export const getItemAsync = async (key) => state.secureStore.get(key) ?? null;
export const setItemAsync = async (key, value) => void state.secureStore.set(key, value);
export const deleteItemAsync = async (key) => void state.secureStore.delete(key);

// expo-crypto
export const getRandomBytes = (n) => new Uint8Array(randomBytes(n));
export const getRandomBytesAsync = async (n) => getRandomBytes(n);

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

// expo (local native modules). `grant` is the token, or null when the user cancels.
const nativeModules = {
  DriveAuth: {
    authorize: async (scope, interactive) => {
      state.drive.calls.push([scope, interactive]);
      return state.drive.grant;
    },
    clearToken: async (token) => void state.drive.cleared.push(token),
  },
  Pbkdf2: {
    derive: async (password, salt, iterations, bytes) =>
      pbkdf2Sync(password, Buffer.from(salt, 'hex'), iterations, bytes, 'sha256').toString('hex'),
  },
};
export const requireOptionalNativeModule = (name) => (state.expoGo ? null : nativeModules[name]);

// react-native
export const Platform = { OS: 'android' };
