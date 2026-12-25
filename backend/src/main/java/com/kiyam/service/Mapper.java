package com.kiyam.service;

import com.kiyam.dto.Dtos.*;
import com.kiyam.model.*;
import com.kiyam.repo.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
public class Mapper {
  private final UserRepository users; private final PostRepository posts; private final FollowRepository follows;
  private final CommentRepository comments; private final ReactionRepository reactions;

  public Mapper(UserRepository users, PostRepository posts, FollowRepository follows, CommentRepository comments, ReactionRepository reactions) {
    this.users = users; this.posts = posts; this.follows = follows; this.comments = comments; this.reactions = reactions;
  }

  public UserDto userDto(User u, Long viewer) {
    return new UserDto(u.id, u.username, u.displayName, u.bio, u.avatarUrl, u.publicKey, u.lang,
        follows.countByFollowingId(u.id), follows.countByFollowerId(u.id), posts.countByAuthorId(u.id),
        viewer != null && follows.existsByFollowerIdAndFollowingId(viewer, u.id));
  }

  public Map<Long, UserDto> userDtos(Collection<Long> ids, Long viewer) {
    Map<Long, UserDto> out = new HashMap<>();
    for (User u : users.findAllById(new HashSet<>(ids))) out.put(u.id, userDto(u, viewer));
    return out;
  }

  public List<PostDto> postDtos(List<Post> ps, Long viewer) {
    Map<Long, UserDto> authors = userDtos(ps.stream().map(p -> p.authorId).collect(Collectors.toSet()), viewer);
    return ps.stream().map(p -> new PostDto(p.id, authors.get(p.authorId), p.text, p.mediaUrl, p.mediaType, p.createdAt,
        reactions.countByPostId(p.id), reactions.findByPostIdAndUserId(p.id, viewer).map(r -> r.type).orElse(null),
        comments.countByPostId(p.id))).toList();
  }

  public PostDto postDto(Post p, Long viewer) { return postDtos(List.of(p), viewer).get(0); }

  public MessageDto messageDto(Message m, Long viewer) {
    String body = m.senderId.equals(viewer) ? m.bodyForSender : m.bodyForRecipient;
    return new MessageDto(m.id, m.senderId, m.recipientId, body, m.nonce, m.createdAt);
  }
}
