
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

    private static final int PUBLIC_KEY_LENGTH = 32;
    private static final int NONCE_LENGTH = 24;
    private static final int MIN_CIPHERTEXT_LENGTH = 16;
    private static final int BACKUP_VERSION = 1;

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

    private User findForUpdate(Long id) {
        return users.findByIdForUpdate(id)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "User not found"
                )
            );
    }

    private byte[] decodeBase64(
        String value,
        String fieldName
    ) {
        try {
            return Base64.getDecoder().decode(value);
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid Base64 value for " + fieldName
            );
        }
    }

    private void validateLength(
        byte[] value,
        int expectedLength,
        String fieldName
    ) {
        if (value.length != expectedLength) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid " + fieldName + " length"
            );
        }
    }

    private void validateEncryptionBackup(
        String publicKeyValue,
        String encryptedPrivateKeyValue,
        String nonceValue,
        Integer version
    ) {
        if (version == null || version != BACKUP_VERSION) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Unsupported encryption backup version"
            );
        }

        byte[] publicKey = decodeBase64(
            publicKeyValue,
            "public key"
        );

        validateLength(
            publicKey,
            PUBLIC_KEY_LENGTH,
            "public key"
        );

        byte[] encryptedPrivateKey = decodeBase64(
            encryptedPrivateKeyValue,
            "encrypted private key"
        );

        if (encryptedPrivateKey.length < MIN_CIPHERTEXT_LENGTH) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Encrypted private key is too short"
            );
        }

        byte[] nonce = decodeBase64(
            nonceValue,
            "backup nonce"
        );

        validateLength(
            nonce,
            NONCE_LENGTH,
            "backup nonce"
        );
    }

    private boolean hasEncryptionIdentity(User user) {
        return user.publicKey != null
            || user.encryptionBackup != null
            || user.encryptionBackupNonce != null
            || user.encryptionBackupVersion != null;
    }

    private EncryptionBackupDto updateEncryptionBackup(
        User user,
        String publicKey,
        String encryptedPrivateKey,
        String nonce,
        Integer version
    ) {
        user.publicKey = publicKey;
        user.encryptionBackup = encryptedPrivateKey;
        user.encryptionBackupNonce = nonce;
        user.encryptionBackupVersion = version;

        users.save(user);

        return new EncryptionBackupDto(
            user.publicKey,
            user.encryptionBackup,
            user.encryptionBackupNonce,
            user.encryptionBackupVersion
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
            request.publicKey() != null &&
            !request.publicKey().isBlank()
        ) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Encryption keys must be managed through the encryption backup API"
            );
        }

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
    // INITIAL ENCRYPTION BACKUP
    // --------------------------------------------------

    @PutMapping("/me/encryption-backup")
    @Transactional
    public EncryptionBackupDto saveEncryptionBackup(
        Authentication authentication,
        @Valid @RequestBody SaveEncryptionBackupReq request
    ) {
        Long me = Auth.me(authentication);

        // Lock the account row to prevent concurrent first setups.
        User user = findForUpdate(me);

        if (hasEncryptionIdentity(user)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "An encryption identity already exists. "
                    + "Use the explicit identity replacement endpoint."
            );
        }

        validateEncryptionBackup(
            request.publicKey(),
            request.encryptedPrivateKey(),
            request.nonce(),
            request.version()
        );

        return updateEncryptionBackup(
            user,
            request.publicKey(),
            request.encryptedPrivateKey(),
            request.nonce(),
            request.version()
        );
    }

    // --------------------------------------------------
    // EXPLICIT ENCRYPTION IDENTITY REPLACEMENT
    // --------------------------------------------------

    @PutMapping("/me/encryption-backup/replace")
    @Transactional
    public EncryptionBackupDto replaceEncryptionBackup(
        Authentication authentication,
        @Valid @RequestBody ReplaceEncryptionBackupReq request
    ) {
        Long me = Auth.me(authentication);

        User user = findForUpdate(me);

        if (!encoder.matches(request.password(), user.passwordHash)) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Wrong password"
            );
        }

        validateEncryptionBackup(
            request.publicKey(),
            request.encryptedPrivateKey(),
            request.nonce(),
            request.version()
        );

        return updateEncryptionBackup(
            user,
            request.publicKey(),
            request.encryptedPrivateKey(),
            request.nonce(),
            request.version()
        );
    }

    // --------------------------------------------------
    // DOWNLOAD ENCRYPTED KEY BACKUP
    // --------------------------------------------------

    @GetMapping("/me/encryption-backup")
    public EncryptionBackupDto getEncryptionBackup(
        Authentication authentication
    ) {
        Long me = Auth.me(authentication);
        User user = find(me);

        if (
            user.encryptionBackup == null ||
            user.encryptionBackupNonce == null ||
            user.publicKey == null ||
            user.encryptionBackupVersion == null
        ) {
            throw new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "No encryption backup exists for this account"
            );
        }

        return new EncryptionBackupDto(
            user.publicKey,
            user.encryptionBackup,
            user.encryptionBackupNonce,
            user.encryptionBackupVersion
        );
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
