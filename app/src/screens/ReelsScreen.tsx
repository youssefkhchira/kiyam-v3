
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  FlatList,
  Pressable,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import {
  useIsFocused,
  useNavigation,
} from '@react-navigation/native';

import { api } from '../api';
import { mediaUrl } from '../api/client';
import { Post } from '../api/types';
import {
  Avatar,
  Empty,
  Txt,
} from '../components/ui';
import { VideoPlayer } from '../components/VideoPlayer';
import { usePrefs } from '../prefs';

function Reel({
  post,
  height,
  active,
}: {
  post: Post;
  height: number;
  active: boolean;
}) {
  const nav = useNavigation<any>();
  const [p, setP] = useState(post);

  const liked = !!p.myReaction;

  const toggle = async () => {
    const prev = p;

    setP({
      ...p,
      myReaction: liked ? null : 'LOVE',
      reactionCount: p.reactionCount + (liked ? -1 : 1),
    });

    try {
      setP(
        liked
          ? await api.unreact(p.id)
          : await api.react(p.id, 'LOVE')
      );
    } catch {
      setP(prev);
    }
  };

  return (
    <View
      style={{
        height,
        backgroundColor: '#000',
      }}
    >
      <VideoPlayer
        uri={mediaUrl(p.mediaUrl)!}
        style={{ flex: 1 }}
        active={active}
        loop
        controls={false}
        cover
      />

      <View
        style={{
          position: 'absolute',
          end: 14,
          bottom: 40,
          gap: 22,
          alignItems: 'center',
        }}
      >
        <Pressable
          onPress={toggle}
          style={{ alignItems: 'center' }}
        >
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={34}
            color={liked ? '#F26B55' : '#fff'}
          />

          <Txt
            size={12}
            style={{ color: '#fff' }}
          >
            {p.reactionCount}
          </Txt>
        </Pressable>

        <Pressable
          onPress={() =>
            nav.navigate('PostDetail', {
              postId: p.id,
            })
          }
          style={{ alignItems: 'center' }}
        >
          <Ionicons
            name="chatbubble-outline"
            size={30}
            color="#fff"
          />

          <Txt
            size={12}
            style={{ color: '#fff' }}
          >
            {p.commentCount}
          </Txt>
        </Pressable>
      </View>

      <Pressable
        onPress={() =>
          nav.navigate('Profile', {
            userId: p.author.id,
          })
        }
        style={{
          position: 'absolute',
          start: 14,
          bottom: 40,
          end: 80,
          gap: 8,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Avatar user={p.author} size={36} />

          <Txt
            weight="semi"
            style={{ color: '#fff' }}
          >
            @{p.author.username}
          </Txt>
        </View>

        {p.text ? (
          <Txt
            numberOfLines={3}
            style={{ color: '#fff' }}
          >
            {p.text}
          </Txt>
        ) : null}
      </Pressable>
    </View>
  );
}

export function ReelsScreen() {
  const { t } = usePrefs();
  const focused = useIsFocused();

  const [items, setItems] = useState<Post[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [h, setH] = useState(0);
  const [activeId, setActiveId] = useState<number | null>(null);

  const page = useRef(0);
  const done = useRef(false);

  const loadMore = useCallback(async (reset = false) => {
    if (!reset && done.current) return;

    const currentPage = reset ? 0 : page.current;

    const data = await api
      .reels(currentPage)
      .catch(() => [] as Post[]);

    done.current = data.length < 10;
    page.current = currentPage + 1;

    setItems((prev) =>
      reset ? data : [...prev, ...data]
    );

    if (reset && data[0]) {
      setActiveId(data[0].id);
    }

    setLoaded(true);
  }, []);

  useEffect(() => {
    if (focused) {
      void loadMore(true);
    }
  }, [focused, loadMore]);

  const onViewable = useRef<
    NonNullable<
      React.ComponentProps<typeof FlatList<Post>>[
        'onViewableItemsChanged'
      ]
    >
  >(({ viewableItems }) => {
    const visible = viewableItems[0];

    if (visible) {
      setActiveId((visible.item as Post).id);
    }
  }).current;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#000',
      }}
      onLayout={(event) =>
        setH(event.nativeEvent.layout.height)
      }
    >
      {h > 0 && items.length > 0 ? (
        <FlatList
          data={items}
          keyExtractor={(post) => String(post.id)}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, index) => ({
            length: h,
            offset: h * index,
            index,
          })}
          renderItem={({ item }) => (
            <Reel
              post={item}
              height={h}
              active={
                focused && item.id === activeId
              }
            />
          )}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{
            itemVisiblePercentThreshold: 80,
          }}
          onEndReached={() => void loadMore()}
          onEndReachedThreshold={0.5}
        />
      ) : loaded ? (
        <Empty
          icon="videocam-outline"
          text={t('noReels')}
        />
      ) : null}
    </View>
  );
}
