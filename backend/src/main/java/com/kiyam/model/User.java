package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(unique = true, nullable = false)
    public String username;

    @Column(unique = true, nullable = false)
    public String email;

    @Column(nullable = false)
    public String passwordHash;

    public String displayName;

    @Column(length = 500)
    public String bio;

    public String avatarUrl;

    public String lang = "en";

    public Instant createdAt = Instant.now();
}