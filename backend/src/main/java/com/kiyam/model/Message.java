package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;

/** Stores only ciphertext. Clients encrypt with NaCl box; the server never sees plaintext. */
@Entity @Table(name = "messages", indexes = {@Index(columnList = "senderId"), @Index(columnList = "recipientId")})
public class Message {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
  @Column(nullable = false) public Long senderId;
  @Column(nullable = false) public Long recipientId;
  @Column(columnDefinition = "TEXT", nullable = false) public String bodyForRecipient;
  @Column(columnDefinition = "TEXT", nullable = false) public String bodyForSender;
  @Column(nullable = false) public String nonce;
  public Instant createdAt = Instant.now();
}
