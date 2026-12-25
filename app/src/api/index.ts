import { Platform } from 'react-native';
import { request } from './client';

import {
  Comment,
  Conversation,
  EncryptionBackup,
  Message,
  Notif,
  Post,
  SaveEncryptionBackupRequest,
  User,
} from './types';

export const api = {
  // --------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------

  register: (b: {
    username: string;
    email: string;
    password: string;
    displayName: string;
    lang: string;
  }) =>
    request<{ token: string; user: User }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: b,
      }
    ),

  login: (login: string, password: string) =>
    request<{ token: string; user: User }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: { login, password },
      }
    ),

  // --------------------------------------------------
  // USER PROFILE
  // --------------------------------------------------

  me: () =>
    request<User>('/api/users/me'),

  updateMe: (
    b: Partial<
      Pick<User, 'displayName' | 'bio' | 'avatarUrl' | 'lang'>
    >
  ) =>
    request<User>('/api/users/me', {
      method: 'PUT',
      body: b,
    }),

  deleteMe: (password: string) =>
    request<void>('/api/users/me/delete', {
      method: 'POST',
      body: { password },
    }),

  user: (id: number) =>
    request<User>(`/api/users/${id}`),

  searchUsers: (q: string) =>
    request<User[]>(
      `/api/users/search?q=${encodeURIComponent(q)}`
    ),

  suggestions: () =>
    request<User[]>('/api/users/suggestions'),

  follow: (id: number) =>
    request<User>(`/api/users/${id}/follow`, {
      method: 'POST',
    }),

  unfollow: (id: number) =>
    request<User>(`/api/users/${id}/follow`, {
      method: 'DELETE',
    }),

  // --------------------------------------------------
  // END-TO-END ENCRYPTION AND RECOVERY
  // --------------------------------------------------

  // First-time setup only.
  // Backend returns 409 if an identity already exists.
  saveEncryptionBackup: (
    backup: SaveEncryptionBackupRequest
  ) =>
    request<EncryptionBackup>(
      '/api/users/me/encryption-backup',
      {
        method: 'PUT',
        body: backup,
      }
    ),

  // Download the encrypted private-key backup.
  getEncryptionBackup: () =>
    request<EncryptionBackup>(
      '/api/users/me/encryption-backup'
    ),

  // Explicit identity replacement.
  // Requires the account password.
  replaceEncryptionBackup: (
    password: string,
    backup: SaveEncryptionBackupRequest
  ) =>
    request<EncryptionBackup>(
      '/api/users/me/encryption-backup/replace',
      {
        method: 'PUT',
        body: {
          password,
          ...backup,
        },
      }
    ),

  // --------------------------------------------------
  // POSTS
  // --------------------------------------------------

  feed: (page: number) =>
    request<Post[]>(`/api/posts/feed?page=${page}`),

  explore: (page: number, q = '') =>
    request<Post[]>(
      `/api/posts/explore?page=${page}&q=${encodeURIComponent(q)}`
    ),

  reels: (page: number) =>
    request<Post[]>(`/api/posts/reels?page=${page}`),

  userPosts: (id: number, page: number) =>
    request<Post[]>(`/api/posts/user/${id}?page=${page}`),

  post: (id: number) =>
    request<Post>(`/api/posts/${id}`),

  createPost: (b: {
    text?: string;
    mediaUrl?: string;
    mediaType?: string;
  }) =>
    request<Post>('/api/posts', {
      method: 'POST',
      body: b,
    }),

  deletePost: (id: number) =>
    request<void>(`/api/posts/${id}`, {
      method: 'DELETE',
    }),

  react: (id: number, type: string) =>
    request<Post>(`/api/posts/${id}/reaction`, {
      method: 'PUT',
      body: { type },
    }),

  unreact: (id: number) =>
    request<Post>(`/api/posts/${id}/reaction`, {
      method: 'DELETE',
    }),

  // --------------------------------------------------
  // COMMENTS
  // --------------------------------------------------

  comments: (id: number) =>
    request<Comment[]>(`/api/posts/${id}/comments`),

  addComment: (id: number, text: string) =>
    request<Comment>(`/api/posts/${id}/comments`, {
      method: 'POST',
      body: { text },
    }),

  deleteComment: (id: number) =>
    request<void>(`/api/comments/${id}`, {
      method: 'DELETE',
    }),

  // --------------------------------------------------
  // MESSAGES
  // --------------------------------------------------

  conversations: () =>
    request<Conversation[]>('/api/messages/conversations'),

  thread: (userId: number) =>
    request<Message[]>(`/api/messages/with/${userId}`),

  send: (b: {
    recipientId: number;
    bodyForRecipient: string;
    bodyForSender: string;
    nonce: string;
  }) =>
    request<Message>('/api/messages', {
      method: 'POST',
      body: b,
    }),

  // --------------------------------------------------
  // NOTIFICATIONS
  // --------------------------------------------------

  notifications: () =>
    request<Notif[]>('/api/notifications'),

  markNotificationsRead: () =>
    request<void>('/api/notifications/read', {
      method: 'POST',
    }),

  // --------------------------------------------------
  // MEDIA UPLOAD
  // --------------------------------------------------

  async upload(asset: {
    uri: string;
    mimeType?: string | null;
    fileName?: string | null;
    file?: File;
  }) {
    const form = new FormData();
    const mime = asset.mimeType ?? 'application/octet-stream';
    const extension = mime.split('/')[1]?.split(';')[0] ?? 'bin';
    const name = asset.fileName ?? `upload.${extension}`;

    if (Platform.OS === 'web') {
      // Browser FormData accepts Blob/File values, not React Native's
      // { uri, name, type } file descriptor.
      const file = asset.file ?? await fetch(asset.uri).then(async response => {
        if (!response.ok) {
          throw new Error(`Unable to read the selected media (${response.status})`);
        }
        return response.blob();
      });

      form.append('file', file, name);
    } else {
      // React Native FormData requires this descriptor shape. Passing a
      // browser File here can trigger "unsupported FormDataPart implementation".
      form.append(
        'file',
        {
          uri: asset.uri,
          name,
          type: mime,
        } as any
      );
    }

    return request<{
      url: string;
      type: 'IMAGE' | 'VIDEO';
    }>('/api/media', {
      method: 'POST',
      form,
    });
  },
};
