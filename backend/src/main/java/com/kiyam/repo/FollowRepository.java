package com.kiyam.repo;

import com.kiyam.model.Follow;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FollowRepository extends JpaRepository<Follow, Long> {
  List<Follow> findByFollowerId(Long followerId);
  boolean existsByFollowerIdAndFollowingId(Long a, Long b);
  long countByFollowingId(Long id);
  long countByFollowerId(Long id);
  void deleteByFollowerIdAndFollowingId(Long a, Long b);
  void deleteByFollowerIdOrFollowingId(Long a, Long b);
}
