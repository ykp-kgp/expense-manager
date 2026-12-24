// The slice of expo-sqlite used by the app and Drizzle, over in-memory node:sqlite.
import { DatabaseSync } from 'node:sqlite';

const plain = (row) => (row ? { ...row } : null);

export const addDatabaseChangeListener = () => ({ remove() {} });

export async function openDatabaseAsync() {
  const db = new DatabaseSync(':memory:');
  const api = {
    execAsync: async (sql) => db.exec(sql),
    runAsync: async (sql, params = []) => db.prepare(sql).run(...params),
    getFirstAsync: async (sql, params = []) => plain(db.prepare(sql).get(...params)),
    getAllAsync: async (sql, params = []) => db.prepare(sql).all(...params).map(plain),
    // Same BEGIN / COMMIT / ROLLBACK sequence as expo-sqlite.
    withTransactionAsync: async (task) => {
      try {
        db.exec('BEGIN');
        await task();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    prepareSync: (sql) => ({
      executeSync(params) {
        const stmt = db.prepare(sql);
        if (stmt.columns().length === 0) {
          const { changes, lastInsertRowid } = stmt.run(...params);
          return { changes, lastInsertRowId: lastInsertRowid };
        }
        const rows = stmt.all(...params).map(plain);
        return { getAllSync: () => rows, getFirstSync: () => rows[0] ?? null };
      },
      executeForRawResultSync(params) {
        const stmt = db.prepare(sql);
        stmt.setReturnArrays(true);
        const rows = stmt.all(...params);
        return { getAllSync: () => rows };
      },
    }),
  };
  return api;
}
