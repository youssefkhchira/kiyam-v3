
package com.kiyam.dto;

import jakarta.validation.constraints.*;
import java.time.Instant;

public class Dtos {

    public record RegisterReq(
        @NotBlank String username,
        @Email @NotBlank String email,
        @Size(min = 8) String password,
        String displayName,
        String lang
    ) {}

    public record LoginReq(
        @NotBlank String login,
        @NotBlank String password
    ) {}

    public record AuthRes(
        String token,
        UserDto user
    ) {}

    public record UserDto(
        Long id,
        String username,
        String displayName,
        String bio,
        String avatarUrl,
        String publicKey,
        String lang,
        long followers,
        long following,
        long posts,
        boolean followedByMe
    ) {}

    public record UpdateProfileReq(
        String displayName,
        String bio,
        String avatarUrl,
        String lang,
        String publicKey
    ) {}

    public record DeleteAccountReq(
        @NotBlank String password
    ) {}

    // --------------------------------------------------
    // E2EE ENCRYPTION BACKUP
    // --------------------------------------------------

    public record SaveEncryptionBackupReq(
        @NotBlank
        String publicKey,

        @NotBlank
        String encryptedPrivateKey,

        @NotBlank
        String nonce,

        @NotNull
        @Min(1)
        Integer version
    ) {}

    public record ReplaceEncryptionBackupReq(
        @NotBlank
        String password,

        @NotBlank
        String publicKey,

        @NotBlank
        String encryptedPrivateKey,

        @NotBlank
        String nonce,

        @NotNull
        @Min(1)
        Integer version
    ) {}

    public record EncryptionBackupDto(
        String publicKey,
        String encryptedPrivateKey,
        String nonce,
        Integer version
    ) {}

    // --------------------------------------------------
    // POSTS
    // --------------------------------------------------

    public record PostDto(
        Long id,
        UserDto author,
        String text,
        String mediaUrl,
        String mediaType,
        Instant createdAt,
        long reactionCount,
        String myReaction,
        long commentCount
    ) {}

    public record CreatePostReq(
        String text,
        String mediaUrl,
        String mediaType
    ) {}

    public record ReactionReq(
        @NotBlank String type
    ) {}

    // --------------------------------------------------
    // COMMENTS
    // --------------------------------------------------

    public record CommentDto(
        Long id,
        Long postId,
        UserDto author,
        String text,
        Instant createdAt
    ) {}

    public record CommentReq(
        @NotBlank String text
    ) {}

    // --------------------------------------------------
    // MESSAGES
    // --------------------------------------------------

    public record MessageDto(
        Long id,
        Long senderId,
        Long recipientId,
        String body,
        String nonce,
        Instant createdAt
    ) {}

    public record SendMessageReq(
        @NotNull Long recipientId,
        @NotBlank String bodyForRecipient,
        @NotBlank String bodyForSender,
        @NotBlank String nonce
    ) {}

    public record ConversationDto(
        UserDto user,
        MessageDto last
    ) {}

    // --------------------------------------------------
    // NOTIFICATIONS
    // --------------------------------------------------

    public record NotificationDto(
        Long id,
        String type,
        UserDto actor,
        Long postId,
        Instant createdAt,
        boolean seen
    ) {}
}
