package com.kiyam.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(unique = true, nullable = false)
    public String username;

    @Column(unique = true, nullable = false)
    public String email;

    @Column(nullable = false)
    public String passwordHash;

    public String displayName;

    @Column(length = 500)
    public String bio;

    public String avatarUrl;

    // Account-level E2EE public key.
    @Column(length = 100)
    public String publicKey;

    /*
     * Encrypted private-key backup.
     *
     * The backend stores ciphertext only.
     * It never receives the recovery code or plaintext private key.
     */

    @Column(name = "encryption_backup", columnDefinition = "TEXT")
    public String encryptionBackup;

    @Column(name = "encryption_backup_nonce", length = 100)
    public String encryptionBackupNonce;

    @Column(name = "encryption_backup_version")
    public Integer encryptionBackupVersion;

    public String lang = "en";

    public Instant createdAt = Instant.now();
}