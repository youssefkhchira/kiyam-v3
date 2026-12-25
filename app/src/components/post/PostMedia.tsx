import React from 'react';
import { Image, View, useWindowDimensions } from 'react-native';
import { mediaUrl } from '../../api/client';
import { Post } from '../../api/types';
import { VideoPlayer } from '../VideoPlayer';
import { useTheme } from '../../prefs';

export function PostMedia({ post }: { post: Post }) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const uri = mediaUrl(post.mediaUrl);
  if (!uri) return null;
  const size = Math.min(width, 640);
  return (
    <View style={{ marginTop: 10, backgroundColor: c.soft }}>
      {post.mediaType === 'VIDEO'
        ? <VideoPlayer uri={uri} style={{ width: '100%', height: size * 1.1 }} />
        : <Image source={{ uri }} style={{ width: '100%', height: size }} resizeMode="cover" />}
    </View>
  );
}
