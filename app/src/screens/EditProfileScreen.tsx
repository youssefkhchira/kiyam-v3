import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../api';
import { Avatar, Btn, Field, Txt } from '../components/ui';
import { useAuth } from '../auth';
import { usePrefs, useTheme } from '../prefs';

export function EditProfileScreen({ navigation }: any) {
  const { user, setUser } = useAuth();
  const { t } = usePrefs();
  const c = useTheme();
  const [name, setName] = useState(user!.displayName);
  const [bio, setBio] = useState(user!.bio ?? '');
  const [avatar, setAvatar] = useState(user!.avatarUrl ?? null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');

  const pickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (res.canceled) return;
    const a = res.assets[0];
    try { const up = await api.upload({ uri: a.uri, mimeType: a.mimeType, fileName: a.fileName, file: (a as any).file }); setAvatar(up.url); } catch (e: any) { setErr(e.message); }
  };
  const save = async () => {
    setBusy(true); setErr('');
    try { setUser(await api.updateMe({ displayName: name, bio, avatarUrl: avatar ?? undefined })); navigation.goBack(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 20, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <Pressable onPress={pickAvatar} style={{ alignSelf: 'center', marginBottom: 20, alignItems: 'center', gap: 8 }}>
        <Avatar user={{ ...user!, avatarUrl: avatar }} size={96} />
        <Txt weight="semi" style={{ color: c.brand }}>{t('changeMedia')}</Txt>
      </Pressable>
      <Field label={t('displayName')} value={name} onChangeText={setName} />
      <Field label={t('bio')} value={bio} onChangeText={setBio} multiline maxLength={500} style={{ minHeight: 90, textAlignVertical: 'top' }} />
      {err ? <Txt size={13} style={{ color: c.danger, marginBottom: 8 }}>{err}</Txt> : null}
      <View><Btn title={t('save')} onPress={save} loading={busy} /></View>
    </ScrollView>
  );
}
