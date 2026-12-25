
export type User = {
  id: number;
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  lang?: string;
  followers: number;
  following: number;
  posts: number;
  followedByMe: boolean;
};

export type Post = {
  id: number;
  author: User;
  text?: string | null;
  mediaUrl?: string | null;
  mediaType?: 'IMAGE' | 'VIDEO' | null;
  createdAt: string;
  reactionCount: number;
  myReaction?: string | null;
  commentCount: number;
};

export type Comment = {
  id: number;
  postId: number;
  author: User;
  text: string;
  createdAt: string;
};

export type Notif = {
  id: number;
  type: 'REACTION' | 'COMMENT' | 'FOLLOW';
  actor: User;
  postId?: number | null;
  createdAt: string;
  seen: boolean;
};
