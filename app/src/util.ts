import { TKey } from './i18n';

export function timeAgo(iso: string, t: (k: TKey) => string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return t('now');
  const m = Math.floor(s / 60); if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24); if (d < 7) return `${d}d`;
  return new Date(iso).toLocaleDateString();
}

// Tiny pub/sub so screens can tell the feed to reload after a new post.
const listeners = new Set<() => void>();
export const bus = {
  emitPostsChanged: () => listeners.forEach((l) => l()),
  onPostsChanged: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
};
