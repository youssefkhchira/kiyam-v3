import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { api } from '../api';
import { User } from '../api/types';
import { Avatar, Btn, Txt } from './ui';
import { usePrefs, useTheme } from '../prefs';

export function Suggestions({ onFollowed }: { onFollowed?: () => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const { t } = usePrefs();
  const c = useTheme();
  const nav = useNavigation<any>();
  useEffect(() => { api.suggestions().then(setUsers).catch(() => {}); }, []);
  if (!users.length) return null;
  return (
    <View style={{ marginBottom: 12 }}>
      <Txt weight="bold" size={17} style={{ marginBottom: 8 }}>{t('suggested')}</Txt>
      <FlatList horizontal showsHorizontalScrollIndicator={false} data={users} keyExtractor={(u) => String(u.id)} contentContainerStyle={{ gap: 10 }}
        renderItem={({ item }) => (
          <View style={{ width: 150, backgroundColor: c.surface, borderColor: c.line, borderWidth: 1, borderRadius: 16, padding: 12, alignItems: 'center', gap: 6 }}>
            <Pressable onPress={() => nav.navigate('Profile', { userId: item.id })} style={{ alignItems: 'center', gap: 6 }}>
              <Avatar user={item} size={56} />
              <Txt weight="semi" numberOfLines={1}>{item.displayName}</Txt>
              <Txt size={12} muted numberOfLines={1}>@{item.username}</Txt>
            </Pressable>
            <Btn small title={t('follow')} onPress={async () => { await api.follow(item.id).catch(() => {}); setUsers((p) => p.filter((u) => u.id !== item.id)); onFollowed?.(); }} />
          </View>
        )} />
    </View>
  );
}
