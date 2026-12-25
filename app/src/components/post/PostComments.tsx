import React, { useCallback, useEffect, useImperativeHandle, forwardRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { api } from '../../api';
import { Comment } from '../../api/types';
import { Avatar, Empty, Txt } from '../ui';
import { useAuth } from '../../auth';
import { usePrefs, useTheme } from '../../prefs';
import { timeAgo } from '../../util';

export type CommentsHandle = { add: (text: string) => Promise<void> };

export const PostComments = forwardRef<CommentsHandle, { postId: number; postAuthorId: number; onCountChange: (delta: number) => void }>(
  function PostComments({ postId, postAuthorId, onCountChange }, ref) {
    const { user } = useAuth();
    const { t } = usePrefs();
    const c = useTheme();
    const nav = useNavigation<any>();
    const [items, setItems] = useState<Comment[] | null>(null);

    useEffect(() => { api.comments(postId).then(setItems).catch(() => setItems([])); }, [postId]);

    useImperativeHandle(ref, () => ({
      add: async (text: string) => {
        const created = await api.addComment(postId, text);
        setItems((prev) => [...(prev ?? []), created]);
        onCountChange(1);
      },
    }), [postId, onCountChange]);

    const remove = useCallback((cm: Comment) => {
      Alert.alert(t('delete'), undefined, [
        { text: t('cancel'), style: 'cancel' },
        { text: t('delete'), style: 'destructive', onPress: async () => {
          await api.deleteComment(cm.id).catch(() => {});
          setItems((p) => (p ?? []).filter((x) => x.id !== cm.id)); onCountChange(-1);
        } },
      ]);
    }, [t, onCountChange]);

    if (!items) return null;
    if (!items.length) return <Empty icon="chatbubbles-outline" text={t('noComments')} />;
    return (
      <View style={{ paddingHorizontal: 14, gap: 12, paddingTop: 8 }}>
        {items.map((cm) => (
          <View key={cm.id} style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => nav.navigate('Profile', { userId: cm.author.id })}><Avatar user={cm.author} size={32} /></Pressable>
            <View style={{ flex: 1, backgroundColor: c.bg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt weight="semi" size={13}>{cm.author.displayName} <Txt size={11} muted>{timeAgo(cm.createdAt, t)}</Txt></Txt>
                {(cm.author.id === user?.id || postAuthorId === user?.id) ? (
                  <Pressable onPress={() => remove(cm)} hitSlop={8}><Ionicons name="close" size={16} color={c.muted} /></Pressable>
                ) : null}
              </View>
              <Txt size={14}>{cm.text}</Txt>
            </View>
          </View>
        ))}
      </View>
    );
  });
