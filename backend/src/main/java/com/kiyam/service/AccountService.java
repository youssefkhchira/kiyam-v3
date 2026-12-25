package com.kiyam.service;

import com.kiyam.model.Post;
import com.kiyam.repo.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Removes a user and everything that belongs to them: posts (+ their comments, reactions, files), activity, follows, messages, notifications. */
@Service
public class AccountService {
  private final UserRepository users; private final PostRepository posts; private final CommentRepository comments;
  private final ReactionRepository reactions; private final FollowRepository follows; private final MessageRepository messages;
  private final NotificationRepository notifications; private final MediaService media;

  public AccountService(UserRepository users, PostRepository posts, CommentRepository comments, ReactionRepository reactions,
                        FollowRepository follows, MessageRepository messages, NotificationRepository notifications, MediaService media) {
    this.users = users; this.posts = posts; this.comments = comments; this.reactions = reactions;
    this.follows = follows; this.messages = messages; this.notifications = notifications; this.media = media;
  }

  @Transactional
  public void deleteAccount(Long userId) {
    for (Post p : posts.findByAuthorId(userId)) {
      comments.deleteByPostId(p.id);
      reactions.deleteByPostId(p.id);
      notifications.deleteByPostId(p.id);
      media.delete(p.mediaUrl);
    }
    posts.deleteByAuthorId(userId);
    comments.deleteByAuthorId(userId);
    reactions.deleteByUserId(userId);
    follows.deleteByFollowerIdOrFollowingId(userId, userId);
    messages.deleteBySenderIdOrRecipientId(userId, userId);
    notifications.deleteByUserIdOrActorId(userId, userId);
    users.findById(userId).ifPresent(u -> { media.delete(u.avatarUrl); users.delete(u); });
  }
}
