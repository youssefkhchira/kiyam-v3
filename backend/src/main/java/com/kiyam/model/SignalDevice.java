package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="signal_devices", uniqueConstraints=@UniqueConstraint(columnNames={"user_id","device_id"}))
public class SignalDevice {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
  @Column(name="user_id",nullable=false) public Long userId;
  @Column(name="device_id",nullable=false) public Integer deviceId;
  @Column(name="registration_id",nullable=false) public Integer registrationId;
  @Column(name="device_type",nullable=false,length=16) public String deviceType;
  @Column(name="encrypted_device_name",columnDefinition="TEXT") public String encryptedDeviceName;
  @Column(name="identity_json",columnDefinition="TEXT") public String identityJson;
  @Column(name="auth_token_hash",length=64) public String authTokenHash;
  @Column(nullable=false) public boolean linked=false;
  @Column(nullable=false) public boolean enabled=true;
  @Column(nullable=false) public boolean registered=false;
  @Column(nullable=false) public Instant createdAt=Instant.now();
  public Instant lastSeenAt;
}