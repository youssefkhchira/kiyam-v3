# Kiyam multi-device end-to-end encryption

## Architecture

- The mobile client uses `@open-e2ee/signal-protocol-sdk` with the Signal Protocol profile and a Kiyam-owned Spring Boot relay.
- The relay stores public identity/prekey material and encrypted envelopes only. It does not receive message plaintext or private identity keys.
- Every linked device has its own random 256-bit relay credential. The server stores only its SHA-256 hash and requires it for device-scoped relay operations.
- Device slots are created only after an already-linked device approves a one-time QR request. The new device's ephemeral key and device credential are bound to the server-side request.
- The QR flow derives an ECDH transfer key and encrypts the account identity backup with AES-256-GCM. No recovery code is shown or entered by the user.
- Direct-message envelopes are fanned out per recipient device. Acknowledged envelopes are deleted from the relay mailbox.
- Local chat history is encrypted per account. Android/iOS use SQLCipher-backed SQLite with a SecureStore key; web uses AES-GCM with IndexedDB.

## Device recovery and history

This design deliberately has no user-entered recovery code. A new device must be approved by an existing linked device. If every linked device is lost, the account's Signal identity cannot be recovered; this is the security trade-off for not keeping a server-readable or user-entered recovery secret.

The identity-only QR transfer does not copy old chat history or old session state. Each linked device receives future messages addressed to its device after it has published fresh prekeys. Old TweetNaCl message history and account-wide recovery backups are retired by the guarded cutover.

## Runtime requirements

- Expo Go is not sufficient for the SQLCipher native configuration. Use an Expo development build or a release build on a physical Android device.
- The Android app needs the SQLCipher config plugin and a native rebuild after changing `app.json`.
- Production API traffic must use HTTPS. Plain HTTP is only appropriate for local development on a trusted network.
- The SDK is a third-party TypeScript implementation; it is not the official Signal Messenger library and is not wire-compatible with Signal Messenger or WhatsApp. This migration does not make Kiyam interoperable with those services.

## Verification

The GitHub Actions workflow checks:

1. Backend Maven `verify`.
2. Locked mobile dependency installation.
3. Mobile TypeScript.
4. Android JavaScript export.
5. Web JavaScript export.

A successful CI run does not replace an end-to-end test on a physical device. Verify first-device setup, QR approval, cancellation/expiry, message fanout between two devices, and device revocation before production release.

## Legacy cutover

The destructive migration is disabled by default. Only after the new client and relay have passed the required tests, take a database backup and explicitly enable:

```properties
kiyam.e2ee.legacy-cutover-enabled=true
```

The one-time migration drops the legacy `messages` table and old account public-key/recovery-backup columns, then records its completion in `kiyam_migration_history`. Disable the property again after the migration. Do not enable it while the new client is incomplete.
