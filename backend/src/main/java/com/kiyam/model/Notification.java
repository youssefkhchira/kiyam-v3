package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity @Table(name = "notifications", indexes = @Index(columnList = "userId"))
public class Notification {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @Column(nullable = false) public Long userId;
  @Column(nullable = false) public Long actorId;
  @Column(nullable = false) public String type; // REACTION | COMMENT | FOLLOW
  public Long postId;
  public boolean seen = false;
  public Instant createdAt = Instant.now();

  public static Notification of(Long userId, Long actorId, String type, Long postId) {
    Notification n = new Notification();
    n.userId = userId; n.actorId = actorId; n.type = type; n.postId = postId;
    return n;
  }
}
