import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { TextInput } from 'react-native';
import { api } from '../api';
import { User } from '../api/types';
import { PagedPosts } from '../components/PagedPosts';
import { Avatar, Btn, Txt } from '../components/ui';
import { usePrefs, useTheme } from '../prefs';
import { font } from '../theme';

export function ExploreScreen() {
  const { t } = usePrefs();
  const c = useTheme();
  const nav = useNavigation<any>();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [people, setPeople] = useState<User[]>([]);

  useEffect(() => { const h = setTimeout(() => setDebounced(q.trim()), 350); return () => clearTimeout(h); }, [q]);
  useEffect(() => { if (debounced) api.searchUsers(debounced).then(setPeople).catch(() => setPeople([])); else setPeople([]); }, [debounced]);
  const load = useCallback((p: number) => api.explore(p, debounced), [debounced]);

  const toggleFollow = async (u: User) => {
    const updated = await (u.followedByMe ? api.unfollow(u.id) : api.follow(u.id)).catch(() => u);
    setPeople((p) => p.map((x) => (x.id === u.id ? updated : x)));
  };

  const header = (
    <View style={{ gap: 10, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surface, borderColor: c.line, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 }}>
        <Ionicons name="search" size={18} color={c.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder={t('searchPlaceholder')} placeholderTextColor={c.muted} autoCapitalize="none"
          style={{ flex: 1, fontFamily: font.regular, fontSize: 15, color: c.ink, paddingVertical: 11 }} />
      </View>
      {people.length ? <Txt weight="bold" size={17}>{t('people')}</Txt> : null}
      {people.map((u) => (
        <View key={u.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable onPress={() => nav.navigate('Profile', { userId: u.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <Avatar user={u} size={44} />
            <View style={{ flex: 1 }}><Txt weight="semi" numberOfLines={1}>{u.displayName}</Txt><Txt size={12} muted>@{u.username}</Txt></View>
          </Pressable>
          <Btn small variant={u.followedByMe ? 'outline' : 'solid'} title={u.followedByMe ? t('following') : t('follow')} onPress={() => toggleFollow(u)} />
        </View>
      ))}
    </View>
  );
  return <View style={{ flex: 1, backgroundColor: c.bg }}><PagedPosts load={load} emptyText={t('noPosts')} header={header} /></View>;
}
