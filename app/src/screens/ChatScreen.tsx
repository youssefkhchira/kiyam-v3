import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { api } from '../api';
import { Message } from '../api/types';
import { Txt } from '../components/ui';

import {
  decryptMessage,
  encryptMessage,
} from '../crypto';

import { useAuth } from '../auth';
import { usePrefs, useTheme } from '../prefs';
import { font } from '../theme';

export function ChatScreen({
  route,
  navigation,
}: any) {
  const peer = route.params.user;

  const { user, keys } = useAuth();

  const { t } = usePrefs();
  const c = useTheme();

  const [msgs, setMsgs] = useState<Message[]>([]);
  const [text, setText] = useState('');

  const [peerPub, setPeerPub] = useState<string | null>(
    peer.publicKey ?? null
  );

  const list = useRef<FlatList>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: peer.displayName,
    });
  }, [navigation, peer.displayName]);

  const load = useCallback(() => {
    api.thread(peer.id)
      .then(setMsgs)
      .catch(() => {});
  }, [peer.id]);

  useEffect(() => {
    let active = true;

    api.user(peer.id)
      .then((u) => {
        if (active) {
          setPeerPub(u.publicKey ?? null);
        }
      })
      .catch(() => {});

    load();

    const interval = setInterval(load, 4000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [peer.id, load]);

  const rows = useMemo(
    () =>
      [...msgs].reverse().map((message) => {
        const fromMe =
          Number(message.senderId) === Number(user?.id);

        return {
          m: message,
          fromMe,

          plain: decryptMessage(
            message.body,
            message.nonce,
            fromMe,
            peerPub,
            keys
          ),
        };
      }),
    [msgs, peerPub, keys, user?.id]
  );

  const send = async () => {
    const value = text.trim();

    if (
      !value ||
      !keys ||
      !peerPub ||
      !user
    ) {
      return;
    }

    setText('');

    try {
      const encrypted = encryptMessage(
        value,
        peerPub,
        keys
      );

      const sent = await api.send({
        recipientId: peer.id,
        ...encrypted,
      });

      setMsgs((previous) => [
        ...previous,
        sent,
      ]);
    } catch (error) {
      console.error(
        '[E2EE] Message send failed:',
        error
      );

      setText(value);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{
        flex: 1,
        backgroundColor: c.bg,
      }}
      behavior={
        Platform.OS === 'ios'
          ? 'padding'
          : undefined
      }
      keyboardVerticalOffset={90}
    >
      {!keys ? (
        <Txt
          size={13}
          muted
          style={{
            textAlign: 'center',
            padding: 10,
          }}
        >
          Encryption keys are unavailable on this
          device. Do not create a new key; recover
          the original key to read existing messages.
        </Txt>
      ) : null}

      <FlatList
        ref={list}
        inverted
        data={rows}
        keyExtractor={(row) => String(row.m.id)}
        contentContainerStyle={{
          padding: 12,
          gap: 6,
        }}
        ListFooterComponent={
          <Txt
            size={12}
            muted
            style={{
              textAlign: 'center',
              marginVertical: 12,
            }}
          >
            🔒 {t('encrypted')}
          </Txt>
        }
        renderItem={({ item }) => (
          <View
            style={{
              alignSelf: item.fromMe
                ? 'flex-end'
                : 'flex-start',

              maxWidth: '80%',

              backgroundColor: item.fromMe
                ? c.brand
                : c.surface,

              borderColor: c.line,

              borderWidth: item.fromMe ? 0 : 1,

              borderRadius: 18,

              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <Txt
              style={{
                color: item.fromMe
                  ? c.onBrand
                  : c.ink,

                fontStyle: item.plain
                  ? 'normal'
                  : 'italic',
              }}
            >
              {item.plain ?? t('cannotDecrypt')}
            </Txt>
          </View>
        )}
      />

      {!peerPub ? (
        <Txt
          size={13}
          muted
          style={{
            textAlign: 'center',
            padding: 8,
          }}
        >
          {t('noKey')}
        </Txt>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          padding: 10,
          backgroundColor: c.surface,
          borderTopWidth: 1,
          borderTopColor: c.line,
        }}
      >
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('typeMessage')}
          placeholderTextColor={c.muted}
          onSubmitEditing={send}
          returnKeyType="send"
          style={{
            flex: 1,
            fontFamily: font.regular,
            fontSize: 15,
            color: c.ink,
            backgroundColor: c.bg,
            borderRadius: 22,
            paddingHorizontal: 16,
            paddingVertical: 9,
          }}
        />

        <Pressable
          onPress={send}
          disabled={
            !text.trim() ||
            !peerPub ||
            !keys
          }
          hitSlop={8}
        >
          <Ionicons
            name="send"
            size={22}
            color={
              text.trim() && peerPub && keys
                ? c.brand
                : c.muted
            }
          />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}