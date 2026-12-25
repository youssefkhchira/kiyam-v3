package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="signal_prekeys",
  indexes=@Index(name="idx_signal_prekey_lookup",columnList="user_id,device_id,key_type,consumed"),
  uniqueConstraints=@UniqueConstraint(name="uq_signal_prekey",columnNames={"user_id","device_id","key_type","key_id"}))
public class SignalPreKey {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @Column(name="user_id",nullable=false) public Long userId;
  @Column(name="device_id",nullable=false) public Integer deviceId;
  @Column(name="key_type",nullable=false,length=32) public String keyType;
  @Column(name="key_id",nullable=false) public Integer keyId;
  @Column(name="public_key",nullable=false,columnDefinition="TEXT") public String publicKey;
  @Column(columnDefinition="TEXT") public String signature;
  @Column(nullable=false) public boolean consumed=false;
  @Column(name="created_at",nullable=false) public Instant createdAt=Instant.now();
}