package com.kiyam.repo;

import com.kiyam.model.SignalDeviceTransfer;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.UUID;

public interface SignalDeviceTransferRepository extends JpaRepository<SignalDeviceTransfer,UUID> {
  java.util.List<SignalDeviceTransfer> findByExpiresAtBefore(Instant now);
  void deleteByExpiresAtBefore(Instant now);
  void deleteByUserId(Long userId);
  long countByUserIdAndStatusAndExpiresAtAfter(Long userId,String status,Instant now);
}
