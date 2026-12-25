package com.kiyam.web;

import com.kiyam.dto.Dtos.*;
import com.kiyam.model.Notification;
import com.kiyam.repo.NotificationRepository;
import com.kiyam.service.Mapper;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/notifications")
public class NotificationController {
  private final NotificationRepository repo; private final Mapper mapper;
  public NotificationController(NotificationRepository repo, Mapper mapper) { this.repo = repo; this.mapper = mapper; }

  @GetMapping
  public List<NotificationDto> list(Authentication a) {
    Long me = Auth.me(a);
    List<Notification> ns = repo.findTop50ByUserIdOrderByCreatedAtDesc(me);
    Map<Long, UserDto> actors = mapper.userDtos(ns.stream().map(n -> n.actorId).toList(), me);
    return ns.stream().filter(n -> actors.containsKey(n.actorId))
        .map(n -> new NotificationDto(n.id, n.type, actors.get(n.actorId), n.postId, n.createdAt, n.seen)).toList();
  }

  @PostMapping("/read") @Transactional
  public void markRead(Authentication a) {
    List<Notification> unseen = repo.findByUserIdAndSeenFalse(Auth.me(a));
    unseen.forEach(n -> n.seen = true);
    repo.saveAll(unseen);
  }
}
