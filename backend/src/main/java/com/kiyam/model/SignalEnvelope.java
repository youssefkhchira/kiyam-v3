package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name="signal_envelopes", indexes={
  @Index(columnList="targetUserId,targetDeviceId,delivered,createdAt"),
  @Index(columnList="senderUserId,clientMessageId")
})
public class SignalEnvelope {
  @Id public UUID id=UUID.randomUUID();
  @Column(nullable=false) public Long targetUserId;
  @Column(nullable=false) public Integer targetDeviceId;
  @Column(nullable=false) public Long senderUserId;
  @Column(nullable=false) public Integer senderDeviceId;
  @Column(nullable=false,length=32) public String messageType;
  @Column(nullable=false,length=32) public String deliveryClass;
  @Column(nullable=false) public Long timestamp;
  @Column(nullable=false) public String clientMessageId;
  @Column(nullable=false,columnDefinition="TEXT") public String ciphertext;
  @Column(nullable=false) public boolean delivered=false;
  @Column(nullable=false) public Instant createdAt=Instant.now();
}