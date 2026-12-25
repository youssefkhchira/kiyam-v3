
import React, { useState } from 'react';
import {
  DevSettings,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';

import { api } from '../api';
import { Btn, Field, Txt } from '../components/ui';
import { useAuth } from '../auth';
import { LANGS } from '../i18n';
import { Mode, usePrefs, useTheme } from '../prefs';

async function reloadApp() {
  if (Platform.OS === 'web') {
    return globalThis.location?.reload();
  }

  if (__DEV__) {
    return DevSettings.reload();
  }

  try {
    (await import('expo-updates')).reloadAsync();
  } catch {}
}

export function SettingsScreen({ navigation }: any) {
  const {
    logout,
    user,
    encryptionStatus,
    encryptionError,
  } = useAuth();

  const {
    t,
    lang,
    setLang,
    mode,
    setMode,
    needsReload,
  } = usePrefs();

  const c = useTheme();

  const [confirm, setConfirm] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const choose = (
    active: boolean,
    label: string,
    onPress: () => void,
  ) => (
    <Pressable
      key={label}
      onPress={onPress}
      style={{
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: active ? c.brand : c.line,
        backgroundColor: active ? c.soft : c.surface,
      }}
    >
      <Txt
        weight={active ? 'semi' : 'regular'}
        style={{ color: active ? c.brand : c.ink }}
      >
        {label}
      </Txt>
    </Pressable>
  );

  const Section = ({
    title,
    children,
  }: {
    title: string;
    children: React.ReactNode;
  }) => (
    <View style={{ gap: 10 }}>
      <Txt weight="bold" size={17}>
        {title}
      </Txt>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        {children}
      </View>
    </View>
  );

  const doDelete = async () => {
    if (!password) return;

    setBusy(true);
    setError('');

    try {
      await api.deleteMe(password);
      setConfirm(false);
      await logout();
    } catch (e: any) {
      setError(e.message || 'Could not delete your account.');
    } finally {
      setBusy(false);
    }
  };

  const encryptionLabel =
    encryptionStatus === 'ready'
      ? 'Active'
      : encryptionStatus === 'recovery-required'
        ? 'Recovery required'
        : encryptionStatus === 'error'
          ? 'Needs attention'
          : 'Setup required';

  const encryptionColor =
    encryptionStatus === 'ready'
      ? c.brand
      : c.danger;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{
        padding: 20,
        gap: 28,
        maxWidth: 520,
        width: '100%',
        alignSelf: 'center',
      }}
    >
      <Section title={t('language')}>
        {LANGS.map((language) =>
          choose(
            lang === language.code,
            language.label,
            () => setLang(language.code),
          ),
        )}
      </Section>

      {needsReload ? (
        <View style={{ gap: 8 }}>
          <Txt size={13} muted>
            {t('restartNote')}
          </Txt>

          <Btn
            small
            variant="outline"
            title="OK"
            onPress={reloadApp}
            style={{ alignSelf: 'flex-start' }}
          />
        </View>
      ) : null}

      <Section title={t('appearance')}>
        {(['system', 'light', 'dark'] as Mode[]).map((appearance) =>
          choose(
            mode === appearance,
            t(appearance),
            () => setMode(appearance),
          ),
        )}
      </Section>

      <View style={{ gap: 12 }}>
        <Txt weight="bold" size={17}>
          End-to-end encryption
        </Txt>

        <View
          style={{
            padding: 14,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: c.line,
            backgroundColor: c.surface,
            gap: 8,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <Txt weight="semi">
              Encryption status
            </Txt>

            <Txt
              weight="semi"
              style={{ color: encryptionColor }}
            >
              {encryptionLabel}
            </Txt>
          </View>

          <Txt size={13} muted>
            Your private encryption key stays on your device.
            Your recovery code is needed to restore your encrypted
            messages on another device.
          </Txt>

          {encryptionError ? (
            <Txt size={13} style={{ color: c.danger }}>
              {encryptionError}
            </Txt>
          ) : null}

          <Btn
            variant="outline"
            title="Encryption and recovery"
            onPress={() => navigation.navigate('Encryption')}
          />
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Txt weight="bold" size={17}>
          {t('dangerZone')} · @{user?.username}
        </Txt>

        <Btn
          variant="outline"
          title={t('logout')}
          onPress={logout}
        />

        <Btn
          variant="danger"
          title={t('deleteAccount')}
          onPress={() => {
            setPassword('');
            setError('');
            setConfirm(true);
          }}
        />
      </View>

      <Modal
        transparent
        visible={confirm}
        animationType="fade"
        onRequestClose={() => setConfirm(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: '#0008',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <View
            style={{
              backgroundColor: c.surface,
              borderRadius: 18,
              padding: 20,
              gap: 12,
              maxWidth: 440,
              width: '100%',
              alignSelf: 'center',
            }}
          >
            <Txt weight="bold" size={18}>
              {t('deleteAccount')}
            </Txt>

            <Txt muted>
              {t('deleteWarning')}
            </Txt>

            <Field
              label={t('confirmPassword')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
            />

            {error ? (
              <Txt size={13} style={{ color: c.danger }}>
                {error}
              </Txt>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn
                style={{ flex: 1 }}
                variant="outline"
                title={t('cancel')}
                onPress={() => setConfirm(false)}
              />

              <Btn
                style={{ flex: 1 }}
                variant="danger"
                title={t('delete')}
                onPress={doDelete}
                loading={busy}
                disabled={!password}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
