package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** Short-lived, opaque transport for QR-approved device identity transfer. */
@Entity
@Table(name="signal_device_transfers", indexes=@Index(name="idx_signal_device_transfer_expiry",columnList="expires_at"))
public class SignalDeviceTransfer {
  @Id public UUID id;
  @Column(name="user_id",nullable=false) public Long userId;
  @Column(name="device_id") public Integer deviceId;
  @Column(name="registration_id",nullable=false) public Integer registrationId;
  @Column(name="device_type",nullable=false,length=16) public String deviceType;
  @Column(name="new_device_auth_token_hash",nullable=false,length=64) public String newDeviceAuthTokenHash;
  @Column(name="receiver_public_key",nullable=false,length=128) public String receiverPublicKey;
  @Column(name="sender_public_key",length=128) public String senderPublicKey;
  @Column(name="ciphertext",columnDefinition="TEXT") public String ciphertext;
  @Column(name="iv",length=128) public String iv;
  @Column(name="auth_tag",length=128) public String authTag;
  @Column(name="backup_version") public Integer backupVersion;
  @Column(name="backup_timestamp") public Long backupTimestamp;
  @Column(name="backup_size_bytes") public Integer backupSizeBytes;
  @Column(nullable=false,length=16) public String status="PENDING";
  @Column(name="created_at",nullable=false) public Instant createdAt=Instant.now();
  @Column(name="expires_at",nullable=false) public Instant expiresAt;
}
