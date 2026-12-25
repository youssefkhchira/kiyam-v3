package com.kiyam.repo;

import com.kiyam.model.SignalEnvelope;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface SignalEnvelopeRepository extends JpaRepository<SignalEnvelope,UUID> {
  List<SignalEnvelope> findTop100ByTargetUserIdAndTargetDeviceIdAndDeliveredFalseOrderByCreatedAtAsc(Long userId,Integer deviceId);
  Optional<SignalEnvelope> findBySenderUserIdAndClientMessageIdAndTargetUserIdAndTargetDeviceId(Long senderUserId,String clientMessageId,Long targetUserId,Integer targetDeviceId);
  @Modifying @Query("delete from SignalEnvelope e where e.targetUserId=:uid and e.targetDeviceId=:did")
  void deleteMailbox(@Param("uid") Long uid,@Param("did") Integer did);
  @Modifying @Query("delete from SignalEnvelope e where e.targetUserId=:uid or e.senderUserId=:uid")
  void deleteByAccount(@Param("uid") Long uid);
}