package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity @Table(name = "posts", indexes = @Index(columnList = "authorId,createdAt"))
public class Post {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @Column(nullable = false) public Long authorId;
  @Column(length = 5000) public String text;
  public String mediaUrl;
  public String mediaType; // IMAGE | VIDEO | null
  public Instant createdAt = Instant.now();
}
