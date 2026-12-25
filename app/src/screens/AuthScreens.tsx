import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Field, Txt, Wordmark } from '../components/ui';
import { useAuth } from '../auth';
import { usePrefs, useTheme } from '../prefs';
import { LANGS } from '../i18n';

function Shell({ children }: { children: React.ReactNode }) {
  const c = useTheme();
  const { t, lang, setLang } = usePrefs();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 24, flexGrow: 1, justifyContent: 'center', maxWidth: 480, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={{ marginBottom: 28, gap: 4 }}>
            <Wordmark size={44} />
            <Txt muted size={17}>{t('tagline')}</Txt>
          </View>
          {children}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 28 }}>
            {LANGS.map((l) => (
              <Pressable key={l.code} onPress={() => setLang(l.code)}>
                <Txt weight={lang === l.code ? 'bold' : 'regular'} size={14} style={{ color: lang === l.code ? c.brand : c.muted }}>{l.label}</Txt>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function LoginScreen({ navigation }: any) {
  const { login } = useAuth();
  const { t } = usePrefs();
  const c = useTheme();
  const [id, setId] = useState(''); const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');

  const submit = async () => {
    if (!id.trim() || !pw) return setErr(t('required'));
    setBusy(true); setErr('');
    try { await login(id.trim(), pw); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Shell>
      <Field label={t('loginOrEmail')} value={id} onChangeText={setId} autoCapitalize="none" autoCorrect={false} />
      <Field label={t('password')} value={pw} onChangeText={setPw} secureTextEntry onSubmitEditing={submit} />
      {err ? <Txt size={13} style={{ color: c.danger, marginBottom: 8 }}>{err}</Txt> : null}
      <Btn title={t('signIn')} onPress={submit} loading={busy} />
      <Txt muted style={{ textAlign: 'center', marginTop: 16 }}>{t('noAccount')} <Txt weight="semi" style={{ color: c.brand }} onPress={() => navigation.navigate('Register')}>{t('createAccount')}</Txt></Txt>
    </Shell>
  );
}

export function RegisterScreen({ navigation }: any) {
  const { register } = useAuth();
  const { t, lang } = usePrefs();
  const c = useTheme();
  const [f, setF] = useState({ displayName: '', username: '', email: '', password: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!f.username.trim() || !f.email.trim() || !f.password) return setErr(t('required'));
    setBusy(true); setErr('');
    try { await register({ ...f, username: f.username.trim(), email: f.email.trim(), lang }); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Shell>
      <Field label={t('displayName')} value={f.displayName} onChangeText={set('displayName')} />
      <Field label={t('username')} value={f.username} onChangeText={set('username')} autoCapitalize="none" autoCorrect={false} />
      <Field label={t('email')} value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
      <Field label={`${t('password')} (${t('passwordHint')})`} value={f.password} onChangeText={set('password')} secureTextEntry onSubmitEditing={submit} />
      {err ? <Txt size={13} style={{ color: c.danger, marginBottom: 8 }}>{err}</Txt> : null}
      <Btn title={t('createAccount')} onPress={submit} loading={busy} />
      <Txt muted style={{ textAlign: 'center', marginTop: 16 }}>{t('haveAccount')} <Txt weight="semi" style={{ color: c.brand }} onPress={() => navigation.goBack()}>{t('signIn')}</Txt></Txt>
    </Shell>
  );
}
