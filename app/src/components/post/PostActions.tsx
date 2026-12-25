
import React, { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThumbsUp } from 'lucide-react-native';

import { Txt } from '../ui';
import { Post } from '../../api/types';
import { REACTIONS } from '../../theme';
import { usePrefs, useTheme } from '../../prefs';
import { TKey } from '../../i18n';

/** Tap to like/unlike, long-press to pick a reaction. */
export function PostActions({
  post,
  onReact,
  onComment,
}: {
  post: Post;
  onReact: (type: string | null) => void;
  onComment: () => void;
}) {
  const c = useTheme();
  const { t } = usePrefs();

  const [picker, setPicker] = useState(false);

  const mine = REACTIONS.find(
    (r) => r.type === post.myReaction
  );

  const share = () =>
    Share.share({
      message: `${post.author.displayName}: ${post.text ?? ''}`.trim(),
    }).catch(() => {});

  const Action = ({
    icon,
    label,
    onPress,
    onLongPress,
    active,
  }: {
    icon: React.ReactNode;
    label: string;
    onPress: () => void;
    onLongPress?: () => void;
    active?: boolean;
  }) => (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 8,
        paddingHorizontal: 10,
      }}
    >
      {icon}

      <Txt
        weight="semi"
        size={13}
        style={{ color: active ? c.brand : c.muted }}
      >
        {label}
      </Txt>
    </Pressable>
  );

  return (
    <View style={{ paddingHorizontal: 4, paddingTop: 4 }}>

      {/* Reaction Picker */}
      {picker ? (
        <View
          style={{
            flexDirection: 'row',
            alignSelf: 'flex-start',
            marginHorizontal: 10,
            marginBottom: 4,
            backgroundColor: c.surface,
            borderColor: c.line,
            borderWidth: 1,
            borderRadius: 24,
            paddingHorizontal: 8,
          }}
        >
          {REACTIONS.map((r) => (
            <Pressable
              key={r.type}
              onPress={() => {
                setPicker(false);
                onReact(r.type);
              }}
              accessibilityLabel={t(r.type.toLowerCase() as TKey)}
              style={{ padding: 6 }}
            >
              {r.type === 'LIKE' ? (
                <ThumbsUp
                  size={24}
                  color={c.brand}
                  strokeWidth={2}
                />
              ) : (
                <Txt size={26}>{r.emoji}</Txt>
              )}
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Post Actions */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-around',
          borderTopWidth: 1,
          borderTopColor: c.line,
          marginTop: 8,
        }}
      >
        {/* Like / Reaction */}
        <Action
          active={!!mine}
          onPress={() => {
            setPicker(false);
            onReact(mine ? null : 'LIKE');
          }}
          onLongPress={() => setPicker((p) => !p)}
          icon={
            mine?.type === 'LIKE' ? (
              <ThumbsUp
                size={20}
                color={c.brand}
                fill={c.brand}
                strokeWidth={2}
              />
            ) : mine ? (
              <Txt size={18}>{mine.emoji}</Txt>
            ) : (
              <ThumbsUp
                size={20}
                color={c.muted}
                strokeWidth={2}
              />
            )
          }
          label={
            mine
              ? t(mine.type.toLowerCase() as TKey)
              : t('like')
          }
        />

        {/* Comment */}
        <Action
          onPress={onComment}
          icon={
            <Ionicons
              name="chatbubble-outline"
              size={19}
              color={c.muted}
            />
          }
          label={t('comment')}
        />

        {/* Share */}
        <Action
          onPress={share}
          icon={
            <Ionicons
              name="share-social-outline"
              size={20}
              color={c.muted}
            />
          }
          label={t('share')}
        />
      </View>
    </View>
  );
}
