import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { Txt } from '../components/ui';
import { useAuth } from '../auth';
import { usePrefs, useTheme } from '../prefs';
import { font } from '../theme';
import {
  DecryptedSignalMessage,
  directConversationId,
  getSignalClient,
  onSignalMessage,
  recordOutgoingSignalMessage,
} from '../signal/client';
import { loadSignalConversation } from '../signal/chat-history';

type ChatRow = {
  id: string;
  senderId: string;
  content: string;
  timestamp: number;
  fromMe?: boolean;
};

export function ChatScreen({
  route,
  navigation,
}: any) {
  const peer = route.params.user;
  const { user } = useAuth();
  const { t } = usePrefs();
  const c = useTheme();

  const [messages, setMessages] = useState<ChatRow[]>([]);
  const [text, setText] = useState('');
  const [signalReady, setSignalReady] = useState(false);
  const [signalError, setSignalError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList<ChatRow>>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: peer.displayName });
  }, [navigation, peer.displayName]);

  const acceptMessage = useCallback((message: DecryptedSignalMessage) => {
    const myId = String(user?.id ?? '');
    const peerId = String(peer.id);
    if (
      !myId ||
      message.conversationId !== directConversationId(myId, peerId) ||
      (message.senderId !== peerId && message.senderId !== myId)
    ) return;

    setMessages((previous) => {
      if (previous.some((item) => item.id === message.messageId)) return previous;
      return [{
        id: message.messageId,
        senderId: message.senderId,
        content: message.content,
        timestamp: message.timestamp,
      }, ...previous];
    });
  }, [peer.id, user?.id]);

  useEffect(() => {
    let active = true;
    if (user) {
      loadSignalConversation(String(user.id), directConversationId(String(user.id), String(peer.id)))
        .then((history) => {
          if (active) {
            setMessages((previous) => {
              const merged = new Map<string, ChatRow>();
              for (const message of history) {
                merged.set(message.messageId, {
                  id: message.messageId,
                  senderId: message.senderId,
                  content: message.content,
                  timestamp: message.timestamp,
                });
              }
              for (const message of previous) merged.set(message.id, message);
              return [...merged.values()].sort((a, b) => b.timestamp - a.timestamp);
            });
          }
        })
        .catch((error) => console.warn('[Signal] Could not load local conversation history:', error));
    }
    return () => {
      active = false;
    };
  }, [peer.id, user?.id]);

  useEffect(() => {
    let active = true;
    const unsubscribe = onSignalMessage(acceptMessage);

    if (user) {
      getSignalClient(String(user.id))
        .then(() => {
          if (active) {
            setSignalReady(true);
            setSignalError(null);
          }
        })
        .catch((error) => {
          console.error('[Signal] Client initialization failed:', error);
          if (active) {
            setSignalError(error instanceof Error ? error.message : 'Could not initialize secure messaging.');
          }
        });
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.id, acceptMessage]);

  const rows = useMemo(
    () => messages.map((message) => ({
      ...message,
      fromMe: message.senderId === String(user?.id),
    })),
    [messages, user?.id],
  );

  const send = async () => {
    const value = text.trim();
    if (!value || !user || !signalReady || sending) return;

    setSending(true);
    setText('');

    try {
      const signal = await getSignalClient(String(user.id));
      const result = await signal.send(String(peer.id), value);
      const sentAt = result.timestamp ?? Date.now();
      setMessages((previous) => [{
        id: result.messageId,
        senderId: String(user.id),
        content: value,
        timestamp: sentAt,
      }, ...previous]);
      await recordOutgoingSignalMessage(directConversationId(String(user.id), String(peer.id)), String(user.id), result.messageId, value, sentAt);
    } catch (error) {
      console.error('[Signal] Message send failed:', error);
      setText(value);
      setSignalError(error instanceof Error ? error.message : 'The encrypted message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      {!signalReady ? (
        <View style={{ padding: 12, alignItems: 'center', gap: 6 }}>
          <ActivityIndicator color={c.brand} />
          <Txt size={13} muted>
            {signalError ?? 'Preparing end-to-end encryption…'}
          </Txt>
        </View>
      ) : null}

      {signalError && signalReady ? (
        <Txt size={12} muted style={{ paddingHorizontal: 12, paddingTop: 8 }}>
          {signalError}
        </Txt>
      ) : null}

      <FlatList
        ref={list}
        inverted
        data={rows}
        keyExtractor={(row) => row.id}
        contentContainerStyle={{ padding: 12, gap: 6 }}
        ListFooterComponent={
          <Txt size={12} muted style={{ textAlign: 'center', marginVertical: 12 }}>
            🔒 {t('encrypted')}
          </Txt>
        }
        renderItem={({ item }) => (
          <View
            style={{
              alignSelf: item.fromMe ? 'flex-end' : 'flex-start',
              maxWidth: '80%',
              backgroundColor: item.fromMe ? c.brand : c.surface,
              borderColor: c.line,
              borderWidth: item.fromMe ? 0 : 1,
              borderRadius: 18,
              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <Txt style={{ color: item.fromMe ? c.onBrand : c.ink }}>
              {item.content}
            </Txt>
          </View>
        )}
      />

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
          editable={signalReady && !sending}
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
          disabled={!text.trim() || !signalReady || sending}
          hitSlop={8}
        >
          <Ionicons
            name="send"
            size={22}
            color={text.trim() && signalReady && !sending ? c.brand : c.muted}
          />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
