package com.kiyam.web;

import com.kiyam.dto.Dtos.*;
import com.kiyam.model.*;
import com.kiyam.repo.*;
import com.kiyam.service.*;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/api")
public class PostController {
  private static final int PAGE = 10;
  private static final Set<String> REACTIONS = Set.of("LIKE", "LOVE", "HAHA", "WOW", "SAD");

  private final PostRepository posts; private final FollowRepository follows; private final CommentRepository comments;
  private final ReactionRepository reactions; private final NotificationRepository notifications; private final Mapper mapper; private final MediaService media;

  public PostController(PostRepository posts, FollowRepository follows, CommentRepository comments, ReactionRepository reactions,
                        NotificationRepository notifications, Mapper mapper, MediaService media) {
    this.posts = posts; this.follows = follows; this.comments = comments; this.reactions = reactions;
    this.notifications = notifications; this.mapper = mapper; this.media = media;
  }

  private Pageable page(int p) { return PageRequest.of(Math.max(p, 0), PAGE); }
  private Post find(Long id) { return posts.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post not found")); }

  @GetMapping("/posts/feed")
  public List<PostDto> feed(Authentication a, @RequestParam(defaultValue = "0") int page) {
    Long me = Auth.me(a);
    List<Long> ids = new ArrayList<>(follows.findByFollowerId(me).stream().map(f -> f.followingId).toList());
    ids.add(me);
    return mapper.postDtos(posts.findByAuthorIdInOrderByCreatedAtDesc(ids, page(page)), me);
  }

  @GetMapping("/posts/explore")
  public List<PostDto> explore(Authentication a, @RequestParam(defaultValue = "0") int page, @RequestParam(required = false) String q) {
    Long me = Auth.me(a);
    List<Post> ps = (q == null || q.isBlank()) ? posts.findAllByOrderByCreatedAtDesc(page(page))
        : posts.findByTextContainingIgnoreCaseOrderByCreatedAtDesc(q, page(page));
    return mapper.postDtos(ps, me);
  }

  @GetMapping("/posts/reels")
  public List<PostDto> reels(Authentication a, @RequestParam(defaultValue = "0") int page) {
    return mapper.postDtos(posts.findByMediaTypeOrderByCreatedAtDesc("VIDEO", page(page)), Auth.me(a));
  }

  @GetMapping("/posts/user/{id}")
  public List<PostDto> byUser(Authentication a, @PathVariable Long id, @RequestParam(defaultValue = "0") int page) {
    return mapper.postDtos(posts.findByAuthorIdOrderByCreatedAtDesc(id, page(page)), Auth.me(a));
  }

  @GetMapping("/posts/{id}") public PostDto get(Authentication a, @PathVariable Long id) { return mapper.postDto(find(id), Auth.me(a)); }

  @PostMapping("/posts")
  public PostDto create(Authentication a, @RequestBody CreatePostReq r) {
    boolean noText = r.text() == null || r.text().isBlank();
    if (noText && r.mediaUrl() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add some text or a photo/video");
    Post p = new Post();
    p.authorId = Auth.me(a); p.text = noText ? null : r.text().trim(); p.mediaUrl = r.mediaUrl();
    p.mediaType = r.mediaUrl() == null ? null : ("VIDEO".equals(r.mediaType()) ? "VIDEO" : "IMAGE");
    posts.save(p);
    return mapper.postDto(p, p.authorId);
  }

  @DeleteMapping("/posts/{id}") @Transactional
  public void delete(Authentication a, @PathVariable Long id) {
    Post p = find(id);
    if (!p.authorId.equals(Auth.me(a))) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your post");
    comments.deleteByPostId(id); reactions.deleteByPostId(id); notifications.deleteByPostId(id);
    media.delete(p.mediaUrl);
    posts.delete(p);
  }

  @PutMapping("/posts/{id}/reaction") @Transactional
  public PostDto react(Authentication a, @PathVariable Long id, @Valid @RequestBody ReactionReq r) {
    Long me = Auth.me(a); Post p = find(id);
    if (!REACTIONS.contains(r.type())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown reaction");
    Optional<Reaction> existing = reactions.findByPostIdAndUserId(id, me);
    Reaction x = existing.orElseGet(Reaction::new);
    x.postId = id; x.userId = me; x.type = r.type();
    reactions.save(x);
    if (existing.isEmpty() && !p.authorId.equals(me)) notifications.save(Notification.of(p.authorId, me, "REACTION", id));
    return mapper.postDto(p, me);
  }

  @DeleteMapping("/posts/{id}/reaction") @Transactional
  public PostDto unreact(Authentication a, @PathVariable Long id) {
    Long me = Auth.me(a);
    reactions.findByPostIdAndUserId(id, me).ifPresent(reactions::delete);
    return mapper.postDto(find(id), me);
  }

  @GetMapping("/posts/{id}/comments")
  public List<CommentDto> comments(Authentication a, @PathVariable Long id) {
    Long me = Auth.me(a);
    List<Comment> cs = comments.findByPostIdOrderByCreatedAtAsc(id);
    Map<Long, UserDto> authors = mapper.userDtos(cs.stream().map(c -> c.authorId).toList(), me);
    return cs.stream().map(c -> new CommentDto(c.id, c.postId, authors.get(c.authorId), c.text, c.createdAt)).toList();
  }

  @PostMapping("/posts/{id}/comments")
  public CommentDto addComment(Authentication a, @PathVariable Long id, @Valid @RequestBody CommentReq r) {
    Long me = Auth.me(a); Post p = find(id);
    Comment c = new Comment(); c.postId = id; c.authorId = me; c.text = r.text().trim();
    comments.save(c);
    if (!p.authorId.equals(me)) notifications.save(Notification.of(p.authorId, me, "COMMENT", id));
    return new CommentDto(c.id, id, mapper.userDtos(List.of(me), me).get(me), c.text, c.createdAt);
  }

  @DeleteMapping("/comments/{id}")
  public void deleteComment(Authentication a, @PathVariable Long id) {
    Long me = Auth.me(a);
    Comment c = comments.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Comment not found"));
    Post p = find(c.postId);
    if (!c.authorId.equals(me) && !p.authorId.equals(me)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed");
    comments.delete(c);
  }
}
