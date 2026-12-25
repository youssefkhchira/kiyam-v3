package com.kiyam.web;

import com.kiyam.dto.Dtos.*;
import com.kiyam.model.Message;
import com.kiyam.repo.*;
import com.kiyam.service.Mapper;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** The server stores and relays ciphertext only. Encryption/decryption happens on the clients. */
@RestController
@RequestMapping("/api/messages")
public class MessageController {
  private final MessageRepository messages;
  private final UserRepository users;
  private final Mapper mapper;

  public MessageController(MessageRepository messages, UserRepository users, Mapper mapper) {
    this.messages = messages;
    this.users = users;
    this.mapper = mapper;
  }

  @GetMapping("/conversations")
  public List<ConversationDto> conversations(Authentication a) {
    Long me = Auth.me(a);
    Map<Long, Message> latest = new LinkedHashMap<>();
    for (Message m : messages.involving(me)) latest.putIfAbsent(m.senderId.equals(me) ? m.recipientId : m.senderId, m);
    Map<Long, UserDto> people = mapper.userDtos(latest.keySet(), me);
    return latest.entrySet().stream().filter(e -> people.containsKey(e.getKey()))
        .map(e -> new ConversationDto(people.get(e.getKey()), mapper.messageDto(e.getValue(), me))).toList();
  }

  @GetMapping("/with/{userId}")
  public List<MessageDto> thread(Authentication a, @PathVariable Long userId) {
    Long me = Auth.me(a);
    return messages.thread(me, userId).stream().map(m -> mapper.messageDto(m, me)).toList();
  }

  @PostMapping
  public MessageDto send(Authentication a, @Valid @RequestBody SendMessageReq r) {
    Long me = Auth.me(a);
    if (!users.existsById(r.recipientId())) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
    Message m = new Message();
    m.senderId = me; m.recipientId = r.recipientId(); m.bodyForRecipient = r.bodyForRecipient(); m.bodyForSender = r.bodyForSender(); m.nonce = r.nonce();
    messages.save(m);
    return mapper.messageDto(m, me);
  }
}
