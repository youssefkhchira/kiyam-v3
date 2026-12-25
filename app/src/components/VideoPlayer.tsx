import React, { useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

export function VideoPlayer({ uri, style, active, loop, controls = true, cover }: {
  uri: string; style?: StyleProp<ViewStyle>; active?: boolean; loop?: boolean; controls?: boolean; cover?: boolean;
}) {
  const player = useVideoPlayer(uri, (p) => { p.loop = !!loop; });
  useEffect(() => {
    if (active === undefined) return;
    if (active) player.play(); else player.pause();
  }, [active, player]);
  return <VideoView player={player} style={style} nativeControls={controls} contentFit={cover ? 'cover' : 'contain'} />;
}
