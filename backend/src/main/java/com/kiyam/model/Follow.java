package com.kiyam.model;

import jakarta.persistence.*;

@Entity @Table(name = "follows", uniqueConstraints = @UniqueConstraint(columnNames = {"followerId", "followingId"}))
public class Follow {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @Column(nullable = false) public Long followerId;
  @Column(nullable = false) public Long followingId;
}
