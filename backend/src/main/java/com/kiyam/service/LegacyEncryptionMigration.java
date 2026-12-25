package com.kiyam.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * One-time destructive cutover from the legacy account-wide NaCl format.
 * Disabled by default. Enable only after the Signal client and relay have
 * been deployed and verified on every supported client.
 */
@Component
@ConditionalOnProperty(prefix = "kiyam.e2ee", name = "legacy-cutover-enabled", havingValue = "true")
public class LegacyEncryptionMigration implements ApplicationRunner {
  private static final String MIGRATION_KEY = "2026-12-signal-e2ee-cutover";
  private final JdbcTemplate jdbc;

  public LegacyEncryptionMigration(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    jdbc.execute("""
      CREATE TABLE IF NOT EXISTS kiyam_migration_history (
        migration_key VARCHAR(120) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    """);
    Integer applied = jdbc.queryForObject(
      "SELECT COUNT(*) FROM kiyam_migration_history WHERE migration_key = ?",
      Integer.class, MIGRATION_KEY
    );
    if (applied != null && applied > 0) return;

    // The old TweetNaCl ciphertext cannot be converted into Signal sessions.
    Boolean legacyMessagesExist = jdbc.queryForObject(
      "SELECT to_regclass('public.messages') IS NOT NULL", Boolean.class);
    if (Boolean.TRUE.equals(legacyMessagesExist)) {
      jdbc.execute("DROP TABLE messages");
    }

    java.util.List<String> legacyColumns = jdbc.queryForList("""
      SELECT column_name
        FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'users'
         AND column_name IN ('public_key', 'encryption_backup',
                             'encryption_backup_nonce', 'encryption_backup_version')
    """, String.class);
    if (!legacyColumns.isEmpty()) {
      String assignments = legacyColumns.stream()
        .map(column -> column + " = NULL")
        .collect(java.util.stream.Collectors.joining(", "));
      jdbc.update("UPDATE users SET " + assignments);
    }
    jdbc.update("INSERT INTO kiyam_migration_history(migration_key) VALUES (?)", MIGRATION_KEY);
  }
}
