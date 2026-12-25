package com.kiyam.service;

import com.kiyam.model.Post;
import com.kiyam.repo.*;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

/** Removes a user and everything that belongs to them: posts (+ their comments, reactions, files), activity, follows, messages, notifications. */
@Service
public class AccountService {
  private final UserRepository users; private final PostRepository posts; private final CommentRepository comments;
  private final ReactionRepository reactions; private final FollowRepository follows;
  private final NotificationRepository notifications; private final MediaService media; private final JdbcTemplate jdbc;
  private final SignalDeviceRepository signalDevices;
  private final SignalPreKeyRepository signalPreKeys;
  private final SignalEnvelopeRepository signalEnvelopes;
  private final SignalDeviceTransferRepository signalTransfers;

  public AccountService(UserRepository users, PostRepository posts, CommentRepository comments, ReactionRepository reactions,
                        FollowRepository follows, NotificationRepository notifications, MediaService media, JdbcTemplate jdbc,
                        SignalDeviceRepository signalDevices, SignalPreKeyRepository signalPreKeys,
                        SignalEnvelopeRepository signalEnvelopes, SignalDeviceTransferRepository signalTransfers) {
    this.users = users; this.posts = posts; this.comments = comments; this.reactions = reactions;
    this.follows = follows; this.notifications = notifications; this.media = media; this.jdbc = jdbc;
    this.signalDevices = signalDevices; this.signalPreKeys = signalPreKeys;
    this.signalEnvelopes = signalEnvelopes; this.signalTransfers = signalTransfers;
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
    Boolean legacyMessagesExist = jdbc.queryForObject(
      "SELECT to_regclass('public.messages') IS NOT NULL", Boolean.class);
    if (Boolean.TRUE.equals(legacyMessagesExist)) {
      jdbc.update("DELETE FROM messages WHERE sender_id = ? OR recipient_id = ?", userId, userId);
    }
    notifications.deleteByUserIdOrActorId(userId, userId);
    signalEnvelopes.deleteByAccount(userId);
    signalPreKeys.deleteByUserId(userId);
    signalTransfers.deleteByUserId(userId);
    signalDevices.deleteByUserId(userId);
    users.findById(userId).ifPresent(u -> { media.delete(u.avatarUrl); users.delete(u); });
  }
}
