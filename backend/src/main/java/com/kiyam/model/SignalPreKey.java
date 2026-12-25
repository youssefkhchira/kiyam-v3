package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="signal_prekeys", indexes=@Index(columnList="userId,deviceId,keyType,consumed"))
public class SignalPreKey {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @Column(nullable=false) public Long userId;
  @Column(nullable=false) public Integer deviceId;
  @Column(nullable=false,length=32) public String keyType;
  @Column(nullable=false) public Integer keyId;
  @Column(nullable=false,columnDefinition="TEXT") public String publicKey;
  @Column(columnDefinition="TEXT") public String signature;
  @Column(nullable=false) public boolean consumed=false;
  @Column(nullable=false) public Instant createdAt=Instant.now();
}