import React, { memo, useCallback, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { api } from '../../api';
import { Post } from '../../api/types';
import { useAuth } from '../../auth';
import { useTheme, usePrefs } from '../../prefs';
import { Txt } from '../ui';
import { PostHeader } from './PostHeader';
import { PostText } from './PostText';
import { PostMedia } from './PostMedia';
import { PostReactions } from './PostReactions';
import { PostActions } from './PostActions';
import { PostComments, CommentsHandle } from './PostComments';
import { CommentInput } from './CommentInput';

/** Composes the independent post parts. `detail` shows the full comment thread instead of a link. */
function PostCardBase({ initial, detail, onDeleted }: { initial: Post; detail?: boolean; onDeleted?: (id: number) => void }) {
  const { user } = useAuth();
  const { t } = usePrefs();
  const c = useTheme();
  const nav = useNavigation<any>();
  const [post, setPost] = useState(initial);
  const comments = useRef<CommentsHandle>(null);

  const openComments = useCallback(() => { if (!detail) nav.navigate('PostDetail', { postId: post.id }); }, [detail, nav, post.id]);

  const react = async (type: string | null) => {
    const prev = post;
    const had = !!prev.myReaction;
    setPost({ ...prev, myReaction: type, reactionCount: prev.reactionCount + (type && !had ? 1 : !type && had ? -1 : 0) }); // optimistic
    try { setPost(type ? await api.react(post.id, type) : await api.unreact(post.id)); } catch { setPost(prev); }
  };

  const remove = () => Alert.alert(t('deletePost'), t('deleteConfirm'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('delete'), style: 'destructive', onPress: async () => { await api.deletePost(post.id).catch(() => {}); onDeleted?.(post.id); if (detail) nav.goBack(); } },
  ]);

  const bump = useCallback((d: number) => setPost((p) => ({ ...p, commentCount: Math.max(0, p.commentCount + d) })), []);
  const submitComment = async (text: string) => {
    if (detail) { await comments.current?.add(text); return; }
    await api.addComment(post.id, text); bump(1);
  };

  return (
    <View style={{ backgroundColor: c.surface, borderRadius: detail ? 0 : 16, marginBottom: detail ? 0 : 12, overflow: 'hidden', borderColor: c.line, borderWidth: detail ? 0 : 1 }}>
      <PostHeader post={post} canDelete={post.author.id === user?.id} onDelete={remove} />
      <PostText text={post.text} />
      <PostMedia post={post} />
      <PostReactions post={post} onOpenComments={openComments} />
      <PostActions post={post} onReact={react} onComment={openComments} />
      {detail
        ? <PostComments ref={comments} postId={post.id} postAuthorId={post.author.id} onCountChange={bump} />
        : post.commentCount > 0 ? <Txt size={13} muted onPress={openComments} style={{ paddingHorizontal: 14, paddingTop: 10 }}>{t('viewComments', { n: post.commentCount })}</Txt> : null}
      <CommentInput onSubmit={submitComment} />
    </View>
  );
}
export const PostCard = memo(PostCardBase);
