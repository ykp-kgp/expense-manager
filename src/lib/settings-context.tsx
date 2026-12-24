import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getSetting, setSetting, setSettingsBatch } from '@/db';
import { useDb } from '@/lib/db-context';

export type ThemePref = 'light' | 'dark' | 'system';

export type AppSettings = {
  currency: string;
  theme: ThemePref;
  reminderEnabled: boolean;
  reminderTime: string;
  autoLockMinutes: number;
  biometricEnabled: boolean;
};

const DEFAULT_SETTINGS: AppSettings = {
  currency: 'INR',
  theme: 'system',
  reminderEnabled: false,
  reminderTime: '21:00',
  autoLockMinutes: 2,
  biometricEnabled: false,
};

/** Decodes each setting from its stored string form. */
const PARSERS: { [K in keyof AppSettings]: (raw: string) => AppSettings[K] } = {
  currency: (raw) => raw,
  theme: (raw) => raw as ThemePref,
  reminderEnabled: (raw) => raw === '1',
  reminderTime: (raw) => raw,
  autoLockMinutes: (raw) => parseInt(raw, 10) || DEFAULT_SETTINGS.autoLockMinutes,
  biometricEnabled: (raw) => raw === '1',
};

function toRaw(value: string | number | boolean): string {
  return typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
}

async function loadSettings(): Promise<AppSettings> {
  const settings = { ...DEFAULT_SETTINGS };
  const read = async <K extends keyof AppSettings>(key: K) => {
    const raw = await getSetting(key);
    if (raw != null) settings[key] = PARSERS[key](raw);
  };
  for (const key of Object.keys(PARSERS) as Array<keyof AppSettings>) await read(key);
  return settings;
}

type Ctx = {
  settings: AppSettings;
  ready: boolean;
  update: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => Promise<void>;
  updateMany: (partial: Partial<AppSettings>) => Promise<void>;
};

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { ready: dbReady } = useDb();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!dbReady) return;
    loadSettings().then((loaded) => {
      setSettings(loaded);
      setReady(true);
    });
  }, [dbReady]);

  // Kept separate from `updateMany`, whose transaction could overlap another
  // one if two single-setting updates were made in quick succession.
  const update = useCallback(
    async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      await setSetting(key, toRaw(value));
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const updateMany = useCallback(async (partial: Partial<AppSettings>) => {
    await setSettingsBatch(
      Object.fromEntries(Object.entries(partial).map(([key, value]) => [key, toRaw(value)]))
    );
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const value = useMemo(
    () => ({ settings, ready, update, updateMany }),
    [settings, ready, update, updateMany]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a <SettingsProvider>.');
  }
  return ctx;
}
