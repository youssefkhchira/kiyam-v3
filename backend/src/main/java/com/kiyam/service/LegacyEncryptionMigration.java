package com.kiyam.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * One-time destructive cutover from the legacy account-wide NaCl format.
 * Legacy ciphertext cannot be converted into the new ratcheting protocol.
 * This intentionally deletes old message ciphertext and obsolete account
 * recovery material after the new relay schema is available.
 */
@Component
public class LegacyEncryptionMigration implements ApplicationRunner {
  private final JdbcTemplate jdbc;
  public LegacyEncryptionMigration(JdbcTemplate jdbc) { this.jdbc=jdbc; }

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    jdbc.execute("""
      CREATE TABLE IF NOT EXISTS kiyam_migration_history (
        migration_key VARCHAR(120) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    """);
    Integer applied=jdbc.queryForObject(
      "SELECT COUNT(*) FROM kiyam_migration_history WHERE migration_key = ?",
      Integer.class,
      "2026-12-signal-e2ee-cutover"
    );
    if(applied!=null && applied>0) return;

    // The previous TweetNaCl payloads have no compatible session/ratchet state.
    jdbc.update("DELETE FROM messages");
    // Retire the old account-wide identity and recovery-code backup.
    jdbc.update("""
      UPDATE users
         SET public_key = NULL,
             encryption_backup = NULL,
             encryption_backup_nonce = NULL,
             encryption_backup_version = NULL
    """);
    jdbc.update("INSERT INTO kiyam_migration_history(migration_key) VALUES (?)",
      "2026-12-signal-e2ee-cutover");
  }
}