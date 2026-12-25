import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { PagedPosts } from '../components/PagedPosts';
import { Suggestions } from '../components/Suggestions';
import { api } from '../api';
import { usePrefs, useTheme } from '../prefs';
import { bus } from '../util';

export function FeedScreen() {
  const { t } = usePrefs();
  const c = useTheme();
  const [key, setKey] = useState(0);
  useEffect(() => bus.onPostsChanged(() => setKey((k) => k + 1)), []);
  const load = useCallback((p: number) => api.feed(p), []);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <PagedPosts load={load} refreshKey={key} emptyText={t('feedEmpty')} header={<Suggestions onFollowed={() => setKey((k) => k + 1)} />} />
    </View>
  );
}
