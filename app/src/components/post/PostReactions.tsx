import React from 'react';
import { View } from 'react-native';
import { Txt } from '../ui';
import { Post } from '../../api/types';
import { REACTIONS } from '../../theme';
import { usePrefs } from '../../prefs';

/** Summary row: reaction count on one side, comment count on the other. */
export function PostReactions({ post, onOpenComments }: { post: Post; onOpenComments: () => void }) {
  const { t } = usePrefs();
  if (!post.reactionCount && !post.commentCount) return null;
  const mine = REACTIONS.find((r) => r.type === post.myReaction);
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 10 }}>
      <Txt size={13} muted>{post.reactionCount ? `${mine?.emoji ?? '👍'} ${post.reactionCount}` : ''}</Txt>
      {post.commentCount ? <Txt size={13} muted onPress={onOpenComments}>{t('comments')} {post.commentCount}</Txt> : null}
    </View>
  );
}
