import React, {
  useCallback,
  useState,
} from 'react';

import {
  FlatList,
  Pressable,
  View,
} from 'react-native';

import { useFocusEffect } from '@react-navigation/native';

import { api } from '../api';
import { Conversation } from '../api/types';

import {
  Avatar,
  Empty,
  ErrorState,
  Txt,
} from '../components/ui';

import { decryptMessage } from '../crypto';
import { useAuth } from '../auth';
import { usePrefs, useTheme } from '../prefs';
import { timeAgo } from '../util';

export function ChatsScreen({ navigation }: any) {
  const { user, keys } = useAuth();

  const { t } = usePrefs();
  const c = useTheme();

  const [items, setItems] = useState<
    Conversation[] | null
  >(null);

  const [err, setErr] = useState(false);

  const load = useCallback(() => {
    setErr(false);

    api.conversations()
      .then(setItems)
      .catch(() => setErr(true));
  }, []);

  useFocusEffect(load);

  if (err) {
    return <ErrorState onRetry={load} />;
  }

  return (
    <FlatList
      style={{
        backgroundColor: c.bg,
      }}
      data={items ?? []}
      keyExtractor={(item) => String(item.user.id)}
      ListEmptyComponent={
        items ? (
          <Empty
            icon="chatbubbles-outline"
            text={t('noChats')}
          />
        ) : undefined
      }
      renderItem={({ item }) => {
        const fromMe =
          Number(item.last.senderId) === Number(user?.id);

        const preview =
          decryptMessage(
            item.last.body,
            item.last.nonce,
            fromMe,
            item.user.publicKey,
            keys
          ) ?? t('cannotDecrypt');

        return (
          <Pressable
            onPress={() =>
              navigation.navigate('Chat', {
                user: item.user,
              })
            }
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
              <Txt weight="semi">
                {item.user.displayName}
              </Txt>

              <Txt
                size={13}
                muted
                numberOfLines={1}
              >
                {fromMe ? '↩ ' : ''}
                {preview}
              </Txt>
            </View>

            <Txt size={12} muted>
              {timeAgo(item.last.createdAt, t)}
            </Txt>
          </Pressable>
        );
      }}
    />
  );
}