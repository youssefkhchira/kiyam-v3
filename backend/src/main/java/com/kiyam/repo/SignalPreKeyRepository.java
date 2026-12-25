package com.kiyam.repo;

import com.kiyam.model.SignalPreKey;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface SignalPreKeyRepository extends JpaRepository<SignalPreKey,Long> {
  List<SignalPreKey> findByUserIdAndDeviceIdAndKeyTypeAndConsumedFalse(Long userId,Integer deviceId,String keyType);
  long countByUserIdAndDeviceIdAndKeyTypeAndConsumedFalse(Long userId,Integer deviceId,String keyType);
  Optional<SignalPreKey> findFirstByUserIdAndDeviceIdAndKeyTypeAndConsumedFalseOrderByIdAsc(Long userId,Integer deviceId,String keyType);
  Optional<SignalPreKey> findFirstByUserIdAndDeviceIdAndKeyTypeAndConsumedFalseOrderByIdDesc(Long userId,Integer deviceId,String keyType);
  Optional<SignalPreKey> findByUserIdAndDeviceIdAndKeyTypeAndKeyId(Long userId,Integer deviceId,String keyType,Integer keyId);
  void deleteByUserIdAndDeviceIdAndKeyTypeAndConsumedTrue(Long userId,Integer deviceId,String keyType);
  void deleteByUserIdAndDeviceIdAndKeyTypeAndConsumedFalse(Long userId,Integer deviceId,String keyType);
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select p from SignalPreKey p where p.userId=:uid and p.deviceId=:did and p.keyType=:type and p.consumed=false order by p.id")
  List<SignalPreKey> lockAvailable(@Param("uid") Long uid,@Param("did") Integer did,@Param("type") String type);
  void deleteByUserIdAndDeviceId(Long userId,Integer deviceId);
  void deleteByUserId(Long userId);
}