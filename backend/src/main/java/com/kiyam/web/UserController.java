
package com.kiyam.web;

import com.kiyam.dto.Dtos.*;
import com.kiyam.model.*;
import com.kiyam.repo.*;
import com.kiyam.service.*;

import jakarta.validation.Valid;

import java.util.*;
import java.util.Base64;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserRepository users;
    private final FollowRepository follows;
    private final NotificationRepository notifications;

    private final Mapper mapper;
    private final AccountService accounts;
    private final PasswordEncoder encoder;
    private final MediaService media;

    public UserController(
        UserRepository users,
        FollowRepository follows,
        NotificationRepository notifications,
        Mapper mapper,
        AccountService accounts,
        PasswordEncoder encoder,
        MediaService media
    ) {
        this.users = users;
        this.follows = follows;
        this.notifications = notifications;
        this.mapper = mapper;
        this.accounts = accounts;
        this.encoder = encoder;
        this.media = media;
    }

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    private User find(Long id) {
        return users.findById(id)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "User not found"
                )
            );
    }

    // --------------------------------------------------
    // CURRENT USER
    // --------------------------------------------------

    @GetMapping("/me")
    public UserDto me(Authentication authentication) {
        Long me = Auth.me(authentication);
        return mapper.userDto(find(me), me);
    }

    // --------------------------------------------------
    // UPDATE PROFILE
    // --------------------------------------------------

    @PutMapping("/me")
    public UserDto update(
        Authentication authentication,
        @RequestBody UpdateProfileReq request
    ) {
        Long me = Auth.me(authentication);
        User user = find(me);


        if (
            request.displayName() != null &&
            !request.displayName().isBlank()
        ) {
            user.displayName = request.displayName().trim();
        }

        if (request.bio() != null) {
            user.bio = request.bio().length() > 500
                ? request.bio().substring(0, 500)
                : request.bio();
        }

        if (request.avatarUrl() != null) {
            if (!request.avatarUrl().equals(user.avatarUrl)) {
                media.delete(user.avatarUrl);
            }

            user.avatarUrl = request.avatarUrl();
        }

        if (request.lang() != null) {
            user.lang = request.lang();
        }

        users.save(user);

        return mapper.userDto(user, me);
    }

    // --------------------------------------------------
    // DELETE ACCOUNT
    // --------------------------------------------------

    @PostMapping("/me/delete")
    public void deleteMe(
        Authentication authentication,
        @Valid @RequestBody DeleteAccountReq request
    ) {
        User user = find(Auth.me(authentication));

        if (
            !encoder.matches(
                request.password(),
                user.passwordHash
            )
        ) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Wrong password"
            );
        }

        accounts.deleteAccount(user.id);
    }

    // --------------------------------------------------
    // SEARCH
    // --------------------------------------------------

    @GetMapping("/search")
    public List<UserDto> search(
        Authentication authentication,
        @RequestParam String q
    ) {
        Long me = Auth.me(authentication);

        if (q.isBlank()) {
            return List.of();
        }

        return users
            .findTop20ByUsernameContainingIgnoreCaseOrDisplayNameContainingIgnoreCase(
                q,
                q
            )
            .stream()
            .map(user -> mapper.userDto(user, me))
            .toList();
    }

    // --------------------------------------------------
    // SUGGESTIONS
    // --------------------------------------------------

    @GetMapping("/suggestions")
    public List<UserDto> suggestions(
        Authentication authentication
    ) {
        Long me = Auth.me(authentication);

        Set<Long> followed = new HashSet<>();

        follows.findByFollowerId(me)
            .forEach(follow ->
                followed.add(follow.followingId)
            );

        return users.findAll(PageRequest.of(0, 50))
            .stream()
            .filter(user ->
                !user.id.equals(me) &&
                !followed.contains(user.id)
            )
            .limit(10)
            .map(user -> mapper.userDto(user, me))
            .toList();
    }

    // --------------------------------------------------
    // GET USER
    // --------------------------------------------------

    @GetMapping("/{id}")
    public UserDto get(
        Authentication authentication,
        @PathVariable Long id
    ) {
        return mapper.userDto(
            find(id),
            Auth.me(authentication)
        );
    }

    // --------------------------------------------------
    // FOLLOW
    // --------------------------------------------------

    @PostMapping("/{id}/follow")
    @Transactional
    public UserDto follow(
        Authentication authentication,
        @PathVariable Long id
    ) {
        Long me = Auth.me(authentication);
        User target = find(id);

        if (
            !me.equals(id) &&
            !follows.existsByFollowerIdAndFollowingId(me, id)
        ) {
            Follow follow = new Follow();

            follow.followerId = me;
            follow.followingId = id;

            follows.save(follow);

            notifications.save(
                Notification.of(
                    id,
                    me,
                    "FOLLOW",
                    null
                )
            );
        }

        return mapper.userDto(target, me);
    }

    // --------------------------------------------------
    // UNFOLLOW
    // --------------------------------------------------

    @DeleteMapping("/{id}/follow")
    @Transactional
    public UserDto unfollow(
        Authentication authentication,
        @PathVariable Long id
    ) {
        Long me = Auth.me(authentication);

        follows.deleteByFollowerIdAndFollowingId(
            me,
            id
        );

        return mapper.userDto(
            find(id),
            me
        );
    }
}
