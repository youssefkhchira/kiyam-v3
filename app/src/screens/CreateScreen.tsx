import React, { useState } from 'react';
import { Image, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { Avatar, Btn, Txt } from '../components/ui';
import { VideoPlayer } from '../components/VideoPlayer';
import { useAuth } from '../auth';
import { usePrefs, useTheme } from '../prefs';
import { font } from '../theme';
import { bus } from '../util';

export function CreateScreen({ navigation }: any) {
  const { user } = useAuth();
  const { t } = usePrefs();
  const c = useTheme();
  const [text, setText] = useState('');
  const [media, setMedia] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [busy, setBusy] = useState<'' | 'upload' | 'post'>('');
  const [err, setErr] = useState('');

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.85, videoMaxDuration: 90 });
    if (!res.canceled) setMedia(res.assets[0]);
  };

  const submit = async () => {
    if (!text.trim() && !media) return;
    setErr('');
    try {
      let uploaded: { url: string; type: string } | undefined;
      if (media) { setBusy('upload'); uploaded = await api.upload({ uri: media.uri, mimeType: media.mimeType ?? (media.type === 'video' ? 'video/mp4' : 'image/jpeg'), fileName: media.fileName, file: (media as any).file }); }
      setBusy('post');
      await api.createPost({ text: text.trim() || undefined, mediaUrl: uploaded?.url, mediaType: uploaded?.type });
      setText(''); setMedia(null);
      bus.emitPostsChanged();
      navigation.navigate('Home');
    } catch (e: any) { setErr(e.message); } finally { setBusy(''); }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, gap: 14, maxWidth: 680, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <Avatar user={user} size={44} />
        <TextInput value={text} onChangeText={setText} multiline placeholder={t('whatsOnMind')} placeholderTextColor={c.muted} maxLength={5000}
          style={{ flex: 1, minHeight: 110, fontFamily: font.regular, fontSize: 18, color: c.ink, textAlignVertical: 'top', paddingTop: 8, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null) }} />
      </View>
      {media ? (
        <View style={{ borderRadius: 16, overflow: 'hidden', backgroundColor: c.soft }}>
          {media.type === 'video'
            ? <VideoPlayer uri={media.uri} style={{ width: '100%', height: 300 }} />
            : <Image source={{ uri: media.uri }} style={{ width: '100%', height: 300 }} resizeMode="cover" />}
          <Pressable onPress={() => setMedia(null)} style={{ position: 'absolute', top: 8, end: 8, backgroundColor: '#000a', borderRadius: 14, padding: 4 }}>
            <Ionicons name="close" size={20} color="#fff" />
          </Pressable>
        </View>
      ) : null}
      <Pressable onPress={pick} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }}>
        <Ionicons name="images-outline" size={22} color={c.brand} />
        <Txt weight="semi">{media ? t('changeMedia') : t('addMedia')}</Txt>
      </Pressable>
      {err ? <Txt size={13} style={{ color: c.danger }}>{err}</Txt> : null}
      <Btn title={busy === 'upload' ? t('uploading') : busy === 'post' ? t('posting') : t('post')} onPress={submit} loading={!!busy} disabled={!text.trim() && !media} />
    </ScrollView>
  );
}
