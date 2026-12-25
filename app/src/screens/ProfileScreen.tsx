import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { api } from '../api';
import { User } from '../api/types';
import { PagedPosts } from '../components/PagedPosts';
import { Avatar, Btn, Txt } from '../components/ui';
import { useAuth } from '../auth';
import { usePrefs, useTheme } from '../prefs';

export function ProfileScreen({ route, navigation }: any) {
  const { user: me, setUser } = useAuth();
  const { t } = usePrefs();
  const c = useTheme();
  const userId: number = route.params?.userId ?? me!.id;
  const isMe = userId === me!.id;
  const focused = useIsFocused();
  const [profile, setProfile] = useState<User | null>(isMe ? me : null);

  useEffect(() => { if (focused) api.user(userId).then((u) => { setProfile(u); if (isMe) setUser(u); }).catch(() => {}); }, [focused, userId, isMe, setUser]);
  const load = useCallback((p: number) => api.userPosts(userId, p), [userId]);

  const toggleFollow = async () => {
    if (!profile) return;
    setProfile(await (profile.followedByMe ? api.unfollow(profile.id) : api.follow(profile.id)).catch(() => profile));
  };

  const Stat = ({ n, label }: { n: number; label: string }) => (
    <View style={{ alignItems: 'center', flex: 1 }}><Txt weight="bold" size={20}>{n}</Txt><Txt size={12} muted>{label}</Txt></View>
  );

  const header = profile ? (
    <View style={{ backgroundColor: c.surface, borderRadius: 16, borderColor: c.line, borderWidth: 1, padding: 16, marginBottom: 12, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar user={profile} size={76} />
        <View style={{ flex: 1 }}>
          <Txt weight="bold" size={20} numberOfLines={1}>{profile.displayName}</Txt>
          <Txt muted>@{profile.username}</Txt>
        </View>
      </View>
      {profile.bio ? <Txt>{profile.bio}</Txt> : null}
      <View style={{ flexDirection: 'row' }}>
        <Stat n={profile.posts} label={t('posts')} /><Stat n={profile.followers} label={t('followers')} /><Stat n={profile.following} label={t('following')} />
      </View>
      {isMe ? (
        <Btn variant="outline" title={t('editProfile')} onPress={() => navigation.navigate('EditProfile')} />
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn style={{ flex: 1 }} variant={profile.followedByMe ? 'outline' : 'solid'} title={profile.followedByMe ? t('following') : t('follow')} onPress={toggleFollow} />
          <Btn style={{ flex: 1 }} variant="outline" title={t('message')} onPress={() => navigation.navigate('Chat', { user: profile })} />
        </View>
      )}
    </View>
  ) : null;

  return <View style={{ flex: 1, backgroundColor: c.bg }}><PagedPosts load={load} emptyText={t('noPosts')} header={header} /></View>;
}
