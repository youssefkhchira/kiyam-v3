import React, { useCallback, useState } from 'react';

import { FlatList, Pressable, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { api } from '../api';
import { User } from '../api/types';
import { Avatar, Empty, ErrorState, Txt } from '../components/ui';
import { useAuth } from '../auth';
import { usePrefs, useTheme } from '../prefs';
import { timeAgo } from '../util';
import {
  DecryptedSignalMessage,
  getRecentSignalConversations,
  onSignalMessage,
} from '../signal/client';

type ConversationRow = {
  user: User;
  last: DecryptedSignalMessage;
};

export function ChatsScreen({ navigation }: any) {
  const { user } = useAuth();
  const { t } = usePrefs();
  const c = useTheme();

  const [items, setItems] = useState<ConversationRow[] | null>(null);
  const [err, setErr] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setErr(false);
    try {
      const recent = getRecentSignalConversations();
      const rows = await Promise.all(recent.map(async (message) => {
        const peerId = message.senderId === String(user.id)
          ? message.conversationId
          : message.senderId;
        const peer = await api.user(Number(peerId));
        return { user: peer, last: message };
      }));
      setItems(rows);
    } catch {
      setErr(true);
    }
  }, [user?.id]);

  useFocusEffect(useCallback(() => {
    let active = true;
    const refresh = () => {
      if (active) void load();
    };
    refresh();
    const unsubscribe = onSignalMessage(refresh);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [load]));

  if (err) return <ErrorState onRetry={load} />;

  return (
    <FlatList
      style={{ backgroundColor: c.bg }}
      data={items ?? []}
      keyExtractor={(item) => String(item.user.id)}
      ListEmptyComponent={items ? (
        <Empty icon="chatbubbles-outline" text={t('noChats')} />
      ) : undefined}
      renderItem={({ item }) => {
        const fromMe = item.last.senderId === String(user?.id);
        return (
          <Pressable
            onPress={() => navigation.navigate('Chat', { user: item.user })}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 14,
              borderBottomWidth: 1,
              borderBottomColor: c.line,
              backgroundColor: c.surface,
            }}
          >
            <Avatar user={item.user} size={50} />
            <View style={{ flex: 1 }}>
              <Txt weight="semi">{item.user.displayName}</Txt>
              <Txt size={13} muted numberOfLines={1}>
                {fromMe ? '↩ ' : ''}{item.last.content}
              </Txt>
            </View>
            <Txt size={12} muted>
              {timeAgo(new Date(item.last.timestamp).toISOString(), t)}
            </Txt>
          </Pressable>
        );
      }}
    />
  );
}
