// Native key-value store (SQLite backed). The web build uses kv.web.ts.
import Storage from 'expo-sqlite/kv-store';

export const kv = {
  get: (key: string) => Storage.getItem(key),
  set: (key: string, value: string) => Storage.setItem(key, value),
  remove: (key: string) => Storage.removeItem(key),
};
