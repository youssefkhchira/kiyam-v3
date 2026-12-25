import { expoStore } from '@open-e2ee/signal-protocol-sdk/local/store/expo';

export const openSignalStore = (name: string) => expoStore({ name });
