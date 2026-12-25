package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name="signal_envelopes",
  indexes={
    @Index(name="idx_signal_mailbox",columnList="target_user_id,target_device_id,delivered,created_at"),
    @Index(name="idx_signal_sender_dedup",columnList="sender_user_id,client_message_id,target_user_id,target_device_id")
  },
  uniqueConstraints=@UniqueConstraint(name="uq_signal_sender_client_message",columnNames={"sender_user_id","client_message_id","target_user_id","target_device_id"}))
public class SignalEnvelope {
  @Id public UUID id=UUID.randomUUID();
  @Column(name="target_user_id",nullable=false) public Long targetUserId;
  @Column(name="target_device_id",nullable=false) public Integer targetDeviceId;
  @Column(name="sender_user_id",nullable=false) public Long senderUserId;
  @Column(name="sender_device_id",nullable=false) public Integer senderDeviceId;
  @Column(name="message_type",nullable=false,length=32) public String messageType;
  @Column(name="delivery_class",nullable=false,length=32) public String deliveryClass;
  @Column(nullable=false) public Long timestamp;
  @Column(name="client_message_id",nullable=false) public String clientMessageId;
  @Column(name="content_kind",length=24) public String contentKind;
  @Column(name="operation_epoch_milliseconds") public Long operationEpochMilliseconds;
  @Column(name="declared_device_ids",columnDefinition="TEXT") public String declaredDeviceIds;
  @Column(name="recipient_registration_id") public Integer recipientRegistrationId;
  @Column(name="content_hint",length=24) public String contentHint;
  @Column(nullable=false,columnDefinition="TEXT") public String ciphertext;
  @Column(nullable=false) public boolean delivered=false;
  @Column(name="created_at",nullable=false) public Instant createdAt=Instant.now();
}