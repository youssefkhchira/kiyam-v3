import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '../ui';
import { useAuth } from '../../auth';
import { usePrefs, useTheme } from '../../prefs';
import { font } from '../../theme';

export function CommentInput({ onSubmit }: { onSubmit: (text: string) => Promise<void> }) {
  const { user } = useAuth();
  const { t } = usePrefs();
  const c = useTheme();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const v = text.trim();
    if (!v || busy) return;
    setBusy(true);
    try { await onSubmit(v); setText(''); } finally { setBusy(false); }
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 }}>
      <Avatar user={user} size={30} />
      <TextInput value={text} onChangeText={setText} placeholder={t('writeComment')} placeholderTextColor={c.muted} onSubmitEditing={submit} returnKeyType="send"
        style={{ flex: 1, fontFamily: font.regular, fontSize: 14, color: c.ink, backgroundColor: c.bg, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 }} />
      <Pressable onPress={submit} disabled={!text.trim() || busy} hitSlop={8}>
        <Ionicons name="send" size={20} color={text.trim() ? c.brand : c.muted} />
      </Pressable>
    </View>
  );
}
