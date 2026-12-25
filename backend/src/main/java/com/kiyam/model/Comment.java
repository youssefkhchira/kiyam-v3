package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity @Table(name = "comments", indexes = @Index(columnList = "postId"))
public class Comment {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @Column(nullable = false) public Long postId;
  @Column(nullable = false) public Long authorId;
  @Column(length = 2000, nullable = false) public String text;
  public Instant createdAt = Instant.now();
}
