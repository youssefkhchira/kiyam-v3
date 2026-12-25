import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, FlatListProps } from 'react-native';
import { Post } from '../api/types';
import { PostCard } from './post/PostCard';
import { Empty, ErrorState } from './ui';
import { useTheme } from '../prefs';

/** Paged list of PostCards with pull-to-refresh and infinite scroll. */
export function PagedPosts({ load, emptyText, header, refreshKey, ...rest }: {
  load: (page: number) => Promise<Post[]>; emptyText: string; header?: React.ReactElement | null; refreshKey?: unknown;
} & Partial<FlatListProps<Post>>) {
  const c = useTheme();
  const [items, setItems] = useState<Post[]>([]);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const page = useRef(0); const done = useRef(false); const busy = useRef(false);

  const fetchPage = useCallback(async (reset: boolean) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const p = reset ? 0 : page.current;
      const data = await load(p);
      done.current = data.length < 10;
      page.current = p + 1;
      setItems((prev) => (reset ? data : [...prev, ...data.filter((d) => !prev.some((x) => x.id === d.id))]));
      setState('ok');
    } catch { if (reset) setState('error'); }
    finally { busy.current = false; setRefreshing(false); }
  }, [load]);

  useEffect(() => { setState('loading'); fetchPage(true); }, [fetchPage, refreshKey]);

  if (state === 'error') return <ErrorState onRetry={() => { setState('loading'); fetchPage(true); }} />;
  return (
    <FlatList
      {...rest}
      data={items}
      keyExtractor={(p) => String(p.id)}
      renderItem={({ item }) => <PostCard initial={item} onDeleted={(id) => setItems((prev) => prev.filter((x) => x.id !== id))} />}
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={state === 'loading' ? <ActivityIndicator color={c.brand} style={{ margin: 32 }} /> : <Empty text={emptyText} />}
      contentContainerStyle={{ padding: 12, maxWidth: 680, width: '100%', alignSelf: 'center' }}
      refreshing={refreshing}
      onRefresh={() => { setRefreshing(true); fetchPage(true); }}
      onEndReached={() => { if (!done.current && state === 'ok') fetchPage(false); }}
      onEndReachedThreshold={0.6}
      keyboardShouldPersistTaps="handled"
    />
  );
}
