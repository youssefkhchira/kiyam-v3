package com.kiyam.repo;

import com.kiyam.model.Post;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PostRepository extends JpaRepository<Post, Long> {
  List<Post> findByAuthorIdInOrderByCreatedAtDesc(Collection<Long> ids, Pageable p);
  List<Post> findByAuthorIdOrderByCreatedAtDesc(Long id, Pageable p);
  List<Post> findAllByOrderByCreatedAtDesc(Pageable p);
  List<Post> findByTextContainingIgnoreCaseOrderByCreatedAtDesc(String q, Pageable p);
  List<Post> findByMediaTypeOrderByCreatedAtDesc(String type, Pageable p);
  List<Post> findByAuthorId(Long id);
  long countByAuthorId(Long id);
  void deleteByAuthorId(Long id);
}
