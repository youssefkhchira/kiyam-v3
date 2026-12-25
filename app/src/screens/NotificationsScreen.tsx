import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { Notif } from '../api/types';
import { Avatar, Empty, ErrorState, Txt } from '../components/ui';
import { usePrefs, useTheme } from '../prefs';
import { timeAgo } from '../util';

export function NotificationsScreen({ navigation }: any) {
  const { t } = usePrefs();
  const c = useTheme();
  const [items, setItems] = useState<Notif[] | null>(null);
  const [err, setErr] = useState(false);

  const load = useCallback(() => {
    setErr(false);
    api.notifications().then((n) => { setItems(n); if (n.some((x) => !x.seen)) api.markNotificationsRead().catch(() => {}); }).catch(() => setErr(true));
  }, []);
  useFocusEffect(load);

  const text = (n: Notif) => (n.type === 'REACTION' ? t('reacted') : n.type === 'COMMENT' ? t('commented') : t('startedFollowing'));
  if (err) return <ErrorState onRetry={load} />;
  return (
    <FlatList style={{ backgroundColor: c.bg }} data={items ?? []} keyExtractor={(n) => String(n.id)}
      ListEmptyComponent={
        items ? <Empty icon="notifications-outline" text={t('noNotifications')} /> : undefined
      }
      renderItem={({ item }) => (
        <Pressable onPress={() => item.postId ? navigation.navigate('PostDetail', { postId: item.postId }) : navigation.navigate('Profile', { userId: item.actor.id })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: item.seen ? c.surface : c.soft, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <Avatar user={item.actor} size={44} />
          <View style={{ flex: 1 }}><Txt><Txt weight="semi">{item.actor.displayName}</Txt> {text(item)}</Txt></View>
          <Txt size={12} muted>{timeAgo(item.createdAt, t)}</Txt>
        </Pressable>
      )} />
  );
}
