package com.kiyam.model;

import jakarta.persistence.*;

@Entity @Table(name = "reactions", uniqueConstraints = @UniqueConstraint(columnNames = {"postId", "userId"}))
public class Reaction {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @Column(nullable = false) public Long postId;
  @Column(nullable = false) public Long userId;
  @Column(nullable = false) public String type; // LIKE | LOVE | HAHA | WOW | SAD
}
