
import React, { useState } from 'react';
import {
  ScrollView,
  Text,
  View,
} from 'react-native';

import { Btn, Field, Txt } from '../components/ui';
import { useAuth } from '../auth';
import { useTheme } from '../prefs';

export function EncryptionScreen() {
  const {
    user,
    keys,
    encryptionStatus,
    encryptionError,
    recoveryCode,
    beginEncryptionSetup,
    confirmEncryptionSetup,
    restoreEncryption,
    beginNewEncryptionIdentity,
    logout,
  } = useAuth();

  const c = useTheme();

  const [recoveryInput, setRecoveryInput] = useState('');
  const [confirmationInput, setConfirmationInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmNewIdentity, setConfirmNewIdentity] =
    useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');

    try {
      await action();
    } catch (e: any) {
      setError(e?.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const createBackup = () =>
    run(beginEncryptionSetup);

  const saveBackup = () =>
    run(confirmEncryptionSetup);

  const restore = () =>
    run(() => restoreEncryption(recoveryInput.trim()));

  const createNewIdentity = () =>
    run(beginNewEncryptionIdentity);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        flexGrow: 1,
        padding: 24,
        justifyContent: 'center',
        maxWidth: 520,
        width: '100%',
        alignSelf: 'center',
        gap: 18,
      }}
    >
      <View style={{ gap: 8 }}>
        <Txt weight="bold" size={25}>
          Kiyam encryption
        </Txt>

        <Txt muted>
          Your private encryption key stays on your devices.
          Your recovery code lets you restore the same identity
          when you use another device.
        </Txt>

        {user ? (
          <Txt muted size={13}>
            Account: @{user.username}
          </Txt>
        ) : null}
      </View>

      {encryptionStatus === 'ready' ? (
        <View style={{
          backgroundColor: c.surface,
          borderColor: c.line,
          borderWidth: 1,
          borderRadius: 16,
          padding: 18,
          gap: 12,
        }}>
          <Txt weight="bold" size={18}>
            Encryption identity ready
          </Txt>

          <Txt muted>
            Your encryption identity is available on this device.
            Your encrypted backup is registered with your account.
          </Txt>

          <Txt muted>
            Your encryption identity is ready. Opening Kiyam...
          </Txt>
        </View>
      ) : null}

      {encryptionStatus === 'setup-required' ? (
        <View style={{ gap: 14 }}>
          {!recoveryCode ? (
            <>
              <Txt weight="bold" size={18}>
                Set up account recovery
              </Txt>

              <Txt muted>
                Create a recovery code before using encrypted
                messaging. Keep this code somewhere safe. Anyone
                with this code and access to your account backup
                can restore your encryption identity.
              </Txt>

              <Btn
                title={
                  keys
                    ? 'Create recovery backup'
                    : 'Create encryption identity'
                }
                onPress={createBackup}
                loading={busy}
              />
            </>
          ) : (
            <View style={{
              backgroundColor: c.surface,
              borderColor: c.line,
              borderWidth: 1,
              borderRadius: 16,
              padding: 18,
              gap: 14,
            }}>
              <Txt weight="bold" size={19}>
                Save your recovery code
              </Txt>

              <Txt muted>
                Copy this code and store it somewhere safe.
                It will not be shown again after setup.
              </Txt>

              <View style={{
                backgroundColor: c.bg,
                borderWidth: 1,
                borderColor: c.line,
                borderRadius: 10,
                padding: 14,
              }}>
                <Text
                  selectable
                  style={{
                    color: c.ink,
                    fontSize: 14,
                    lineHeight: 24,
                    fontWeight: '600',
                  }}
                >
                  {recoveryCode}
                </Text>
              </View>

              <Txt weight="semi">
                Confirm that you saved your recovery code
              </Txt>

              <Field
                label="Enter your recovery code"
                value={confirmationInput}
                onChangeText={setConfirmationInput}
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Btn
                title="I've saved my recovery code"
                onPress={saveBackup}
                loading={busy}
                disabled={
                  confirmationInput.trim() !== recoveryCode
                }
              />
            </View>
          )}
        </View>
      ) : null}

      {encryptionStatus === 'recovery-required' ? (
        <View style={{ gap: 14 }}>
          <Txt weight="bold" size={19}>
            Restore your encryption identity
          </Txt>

          <Txt muted>
            This account already has an encryption identity.
            Enter the recovery code you saved during setup to
            restore access to your encrypted messages.
          </Txt>

          <Field
            label="Recovery code"
            value={recoveryInput}
            onChangeText={setRecoveryInput}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Btn
            title="Restore encryption"
            onPress={restore}
            loading={busy}
            disabled={!recoveryInput.trim()}
          />

          {!confirmNewIdentity ? (
            <Btn
              variant="outline"
              title="I lost my recovery code"
              onPress={() => setConfirmNewIdentity(true)}
            />
          ) : (
            <View style={{
              borderWidth: 1,
              borderColor: c.danger,
              borderRadius: 12,
              padding: 14,
              gap: 12,
            }}>
              <Txt weight="bold" style={{ color: c.danger }}>
                Create a new encryption identity?
              </Txt>

              <Txt muted>
                You will lose access to messages encrypted for
                your previous identity unless you still have its
                private key on another device. This does not
                delete messages or database records.
              </Txt>

              <Btn
                variant="danger"
                title="Confirm and create new identity"
                onPress={createNewIdentity}
                loading={busy}
              />

              <Btn
                variant="outline"
                title="Cancel"
                onPress={() => setConfirmNewIdentity(false)}
              />
            </View>
          )}
        </View>
      ) : null}

      {encryptionStatus === 'error' ? (
        <View style={{ gap: 12 }}>
          <Txt weight="bold" size={18}>
            Encryption needs attention
          </Txt>

          <Txt muted>
            Automatic changes to your encryption identity have
            been stopped to protect your existing messages.
          </Txt>

          <Btn
            variant="outline"
            title="Log out"
            onPress={logout}
          />
        </View>
      ) : null}

      {encryptionError ? (
        <Txt style={{ color: c.danger }} size={13}>
          {encryptionError}
        </Txt>
      ) : null}

      {error ? (
        <Txt style={{ color: c.danger }} size={13}>
          {error}
        </Txt>
      ) : null}
    </ScrollView>
  );
}
