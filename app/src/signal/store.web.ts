import { webSqliteStore } from '@open-e2ee/signal-protocol-sdk/local/store/web-sqlite';

export const openSignalStore = (name: string) => webSqliteStore({ name });
