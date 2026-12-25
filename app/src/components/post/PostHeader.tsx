import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Avatar, Txt } from '../ui';
import { Post } from '../../api/types';
import { useTheme, usePrefs } from '../../prefs';
import { timeAgo } from '../../util';

export function PostHeader({ post, canDelete, onDelete }: { post: Post; canDelete: boolean; onDelete: () => void }) {
  const nav = useNavigation<any>();
  const c = useTheme();
  const { t } = usePrefs();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 12 }}>
      <Pressable onPress={() => nav.navigate('Profile', { userId: post.author.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        <Avatar user={post.author} size={40} />
        <View style={{ flex: 1 }}>
          <Txt weight="semi" numberOfLines={1}>{post.author.displayName}</Txt>
          <Txt size={12} muted>@{post.author.username} · {timeAgo(post.createdAt, t)}</Txt>
        </View>
      </Pressable>
      {canDelete ? <Pressable onPress={onDelete} hitSlop={10}><Ionicons name="trash-outline" size={20} color={c.muted} /></Pressable> : null}
    </View>
  );
}
