import React, { useCallback, useState } from 'react';

import { FlatList, Pressable, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { api } from '../api';
import { User } from '../api/types';
import { Avatar, Empty, ErrorState, Txt } from '../components/ui';
import { useAuth } from '../auth';
import { usePrefs, useTheme } from '../prefs';
import { timeAgo } from '../util';
import { DecryptedSignalMessage, onSignalMessage } from '../signal/client';
import { loadSignalConversations } from '../signal/chat-history';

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
      const recent = await loadSignalConversations(String(user.id));
      const rows = await Promise.all(recent.map(async (conversation) => {
        const message = conversation.lastMessage;
        if (!message.conversationId.startsWith('dm:')) return null;
        const members = message.conversationId.slice(3).split('_');
        const peerId = members.find((id) => id !== String(user.id)) ?? message.senderId;
        const peer = await api.user(Number(peerId));
        return { user: peer, last: message };
      }));
      setItems(rows.filter((row): row is ConversationRow => row !== null));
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
