package com.kiyam.repo;

import com.kiyam.model.Notification;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
  List<Notification> findTop50ByUserIdOrderByCreatedAtDesc(Long userId);
  List<Notification> findByUserIdAndSeenFalse(Long userId);
  void deleteByUserIdOrActorId(Long a, Long b);
  void deleteByPostId(Long postId);
}
