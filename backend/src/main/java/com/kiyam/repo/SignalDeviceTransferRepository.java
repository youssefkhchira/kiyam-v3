package com.kiyam.repo;

import com.kiyam.model.SignalDeviceTransfer;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.UUID;

public interface SignalDeviceTransferRepository extends JpaRepository<SignalDeviceTransfer,UUID> {
  void deleteByExpiresAtBefore(Instant now);
}
