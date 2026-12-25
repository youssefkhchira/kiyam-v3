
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
        String lang
    ) {}

    public record DeleteAccountReq(
        @NotBlank String password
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
