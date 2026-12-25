
export type User = {
  id: number;
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  publicKey?: string | null;
  lang?: string;
  followers: number;
  following: number;
  posts: number;
  followedByMe: boolean;
};

export type EncryptionBackup = {
  publicKey: string;
  encryptedPrivateKey: string;
  nonce: string;
  version: number;
};

export type SaveEncryptionBackupRequest = EncryptionBackup;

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

export type Message = {
  id: number;
  senderId: number;
  recipientId: number;
  body: string;
  nonce: string;
  createdAt: string;
};

export type Conversation = {
  user: User;
  last: Message;
};

export type Notif = {
  id: number;
  type: 'REACTION' | 'COMMENT' | 'FOLLOW';
  actor: User;
  postId?: number | null;
  createdAt: string;
  seen: boolean;
};
