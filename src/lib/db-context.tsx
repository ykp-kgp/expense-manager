import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { initDb } from '@/db';
import { listCategories, listPaymentMethods } from './queries';
import type { Category, PaymentMethod } from '@/db/schema';

type Ctx = {
  ready: boolean;
  /** The database could not be opened; `retry` tries again. */
  error: boolean;
  retry: () => void;
  categories: Category[];
  paymentMethods: PaymentMethod[];
  refresh: () => Promise<void>;
  bump: () => void;
  version: number;
};

const DbContext = createContext<Ctx | null>(null);

export function DbProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const refresh = async () => {
    const [cats, pms] = await Promise.all([listCategories(), listPaymentMethods()]);
    setCategories(cats);
    setPaymentMethods(pms);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await initDb();
        if (!mounted) return;
        await refresh();
        setReady(true);
      } catch {
        if (mounted) setError(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setError(false);
    setAttempt((n) => n + 1);
  }, []);

  return (
    <DbContext.Provider
      value={{
        ready,
        error,
        retry,
        categories,
        paymentMethods,
        refresh,
        bump,
        version,
      }}
    >
      {children}
    </DbContext.Provider>
  );
}

export function useDb(): Ctx {
  const ctx = useContext(DbContext);
  if (!ctx) {
    throw new Error('useDb must be used within a <DbProvider>.');
  }
  return ctx;
}
