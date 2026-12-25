import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { api } from '../api';
import { Post } from '../api/types';
import { PostCard } from '../components/post/PostCard';
import { ErrorState } from '../components/ui';
import { useTheme } from '../prefs';

export function PostDetailScreen({ route }: any) {
  const c = useTheme();
  const [post, setPost] = useState<Post | null>(null);
  const [err, setErr] = useState(false);
  const load = () => { setErr(false); api.post(route.params.postId).then(setPost).catch(() => setErr(true)); };
  useEffect(load, [route.params.postId]);
  if (err) return <ErrorState onRetry={load} />;
  if (!post) return <ActivityIndicator color={c.brand} style={{ margin: 40 }} />;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView keyboardShouldPersistTaps="handled"><PostCard initial={post} detail /></ScrollView>
    </KeyboardAvoidingView>
  );
}
