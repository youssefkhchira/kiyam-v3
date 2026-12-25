package com.kiyam.repo;

import com.kiyam.model.SignalDevice;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface SignalDeviceRepository extends JpaRepository<SignalDevice,Long> {
  List<SignalDevice> findByUserIdAndEnabledTrue(Long userId);
  Optional<SignalDevice> findByUserIdAndDeviceId(Long userId,Integer deviceId);
  boolean existsByUserIdAndDeviceId(Long userId,Integer deviceId);
  long countByUserIdAndEnabledTrue(Long userId);
  void deleteByUserId(Long userId);
}