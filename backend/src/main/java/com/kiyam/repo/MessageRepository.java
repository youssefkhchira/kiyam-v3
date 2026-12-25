package com.kiyam.repo;

import com.kiyam.model.Message;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MessageRepository extends JpaRepository<Message, Long> {
  @Query("select m from Message m where (m.senderId = :a and m.recipientId = :b) or (m.senderId = :b and m.recipientId = :a) order by m.createdAt asc")
  List<Message> thread(@Param("a") Long a, @Param("b") Long b);

  @Query("select m from Message m where m.senderId = :u or m.recipientId = :u order by m.createdAt desc")
  List<Message> involving(@Param("u") Long u);

  void deleteBySenderIdOrRecipientId(Long a, Long b);
}
