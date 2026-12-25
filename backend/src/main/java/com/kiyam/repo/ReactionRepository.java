package com.kiyam.repo;

import com.kiyam.model.Reaction;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReactionRepository extends JpaRepository<Reaction, Long> {
  Optional<Reaction> findByPostIdAndUserId(Long postId, Long userId);
  long countByPostId(Long postId);
  void deleteByPostId(Long postId);
  void deleteByUserId(Long userId);
}
