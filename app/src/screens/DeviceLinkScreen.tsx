import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import QRCode from 'react-native-qrcode-svg';

import { Btn, Txt } from '../components/ui';
import { useAuth } from '../auth';
import { storage } from '../storage';
import { request } from '../api/client';
import { clearSignalLocalData } from '../signal/client';
import { clearSignalHistory } from '../signal/chat-history';
import { useTheme } from '../prefs';
import {
  approveNewDeviceLink,
  cancelNewDeviceLink,
  finishNewDeviceLink,
  getPendingNewDeviceLink,
  NewDeviceLinkSession,
  startNewDeviceLink,
} from '../signal/device-link';

type Mode = 'idle' | 'new-device' | 'scan';
type DeviceSummary = { deviceId: number; deviceType: string; registered: boolean; lastSeenAt: number | null };

export function DeviceLinkScreen({ navigation, route }: any) {
  const { user, setDeviceLinkRequired, signalSetupError } = useAuth();
  const c = useTheme();
  const [mode, setMode] = useState<Mode>(route.params?.initialMode ?? 'idle');
  const [pendingChecked, setPendingChecked] = useState(false);
  const [currentDeviceId, setCurrentDeviceId] = useState<number | null>(null);
  const [devices, setDevices] = useState<DeviceSummary[]>([]);
  const [session, setSession] = useState<NewDeviceLinkSession | null>(null);
  const [scannedQr, setScannedQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [linked, setLinked] = useState(false);
  const [error, setError] = useState('');
  const [permission, requestPermission] = useCameraPermissions();

  useEffect(() => {
    if (!user) return;
    let active = true;
    storage.get(`kiyam.signal.deviceId.${String(user.id)}`).then((value) => {
      if (active) setCurrentDeviceId(Number(value ?? '0'));
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user || mode !== 'idle') return;
    let active = true;
    request<DeviceSummary[]>(`/api/signal/devices/${user.id}`)
      .then((rows) => {
        if (active) setDevices(rows);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load linked devices.');
      });
    return () => {
      active = false;
    };
  }, [user?.id, mode]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    getPendingNewDeviceLink(String(user.id))
      .then((pending) => {
        if (active && pending) {
          setSession(pending);
          setMode('new-device');
        }
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not restore the pending device link.');
      })
      .finally(() => {
        if (active) setPendingChecked(true);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!pendingChecked || mode !== 'new-device' || session || !user) return;
    let active = true;
    setBusy(true);
    setError('');
    startNewDeviceLink(String(user.id))
      .then((value) => {
        if (active) setSession(value);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not create a device-link request.');
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [pendingChecked, mode, session, user?.id]);

  useEffect(() => {
    if (mode !== 'new-device' || !session || linked) return;
    let active = true;
    let polling = false;
    const poll = async () => {
      if (!active || polling) return;
      polling = true;
      try {
        const complete = await finishNewDeviceLink(session);
        if (active && complete) setLinked(true);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'The device link could not be completed.');
      } finally {
        polling = false;
      }
    };
    const timer = setInterval(() => void poll(), 1600);
    void poll();
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [mode, session, linked]);

  const startNew = () => {
    setSession(null);
    setLinked(false);
    setScannedQr(null);
    setError('');
    setMode('new-device');
  };

  const startScan = async () => {
    setError('');
    setScannedQr(null);
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        setError('Camera permission is required to scan the QR code.');
        return;
      }
    }
    setMode('scan');
  };

  const approve = async () => {
    if (!scannedQr || !user || busy) return;
    setBusy(true);
    setError('');
    try {
      await approveNewDeviceLink(String(user.id), scannedQr);
      setLinked(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not approve this device.');
    } finally {
      setBusy(false);
    }
  };

  const unlinkDevice = async (deviceId: number) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await request<void>(`/api/signal/devices/${deviceId}`, { method: 'DELETE' });
      setDevices((current) => current.filter((device) => device.deviceId !== deviceId));
      if (deviceId === currentDeviceId && user) {
        await clearSignalLocalData(String(user.id));
        await clearSignalHistory(String(user.id));
        setCurrentDeviceId(0);
        setDeviceLinkRequired(true);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not unlink this device.');
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (session) await cancelNewDeviceLink(session);
    setSession(null);
    setMode('idle');
    setLinked(false);
    setError('');
  };

  const finish = () => {
    setDeviceLinkRequired(false);
    setMode('idle');
    setSession(null);
    setScannedQr(null);
    setLinked(false);
    if (navigation.canGoBack()) navigation.goBack();
  };

  let scannedSummary: { registrationId?: number; userId?: string; deviceType?: string } | null = null;
  if (scannedQr) {
    try {
      const parsed = JSON.parse(scannedQr);
      scannedSummary = {
        registrationId: parsed.registrationId,
        userId: parsed.userId,
        deviceType: parsed.kiyamDeviceType,
      };
    } catch {
      scannedSummary = null;
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={{ padding: 20, gap: 18, alignItems: 'center' }}
    >
      <View style={{ width: '100%', maxWidth: 480, gap: 8 }}>
        <Txt size={23} weight="bold">Link a device</Txt>
        <Txt muted>
          Connect another phone or computer to this account by scanning a one-time QR code.
          Your account identity is transferred directly between devices; no recovery code is needed.
        </Txt>
      </View>

      {mode === 'idle' ? (
        <View style={{ width: '100%', maxWidth: 480, gap: 12 }}>
          {currentDeviceId === 0
            ? <Btn title="Link this device to an existing account" onPress={startNew} />
            : null}
          {currentDeviceId !== null && currentDeviceId > 0
            ? <Btn variant="outline" title="Scan another device's QR code" onPress={startScan} />
            : null}
          {devices.length > 0 ? (
            <View style={{ width: '100%', gap: 10, marginTop: 12 }}>
              <Txt weight="bold" size={17}>Linked devices</Txt>
              {devices.map((device) => (
                <View key={device.deviceId} style={{ backgroundColor: c.surface, borderColor: c.line, borderWidth: 1, borderRadius: 14, padding: 12, gap: 5 }}>
                  <Txt weight="semi">Device {device.deviceId}{device.deviceId === currentDeviceId ? ' · This device' : ''}</Txt>
                  <Txt muted size={12}>{device.deviceType} · {device.registered ? 'Connected' : 'Setting up'}</Txt>
                  <Txt muted size={11}>{device.lastSeenAt ? `Last active: ${new Date(device.lastSeenAt).toLocaleString()}` : 'Not active yet'}</Txt>
                  {device.deviceId !== 1 && (currentDeviceId === 1 || currentDeviceId === device.deviceId)
                    ? <Btn variant="outline" title={busy ? 'Please wait…' : 'Unlink device'} onPress={() => unlinkDevice(device.deviceId)} loading={busy} />
                    : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {mode === 'new-device' ? (
        <View style={{ width: '100%', maxWidth: 480, alignItems: 'center', gap: 14 }}>
          {busy && !session ? <ActivityIndicator color={c.brand} /> : null}
          {session && !linked ? (
            <>
              <View style={{ backgroundColor: '#FFFFFF', padding: 16, borderRadius: 18 }}>
                <QRCode value={session.qrCode} size={248} />
              </View>
              <Txt weight="semi" style={{ textAlign: "center" }}>Scan this code with your already connected device</Txt>
              <Txt muted style={{ textAlign: 'center' }} size={13}>
                Keep both devices open and nearby. This code expires in five minutes.
              </Txt>
              <Txt muted size={12}>{session.deviceId ? `Device ${session.deviceId}` : "Device slot will be assigned after approval"}</Txt>
              <ActivityIndicator color={c.brand} />
              <Txt muted>Waiting for approval…</Txt>
            </>
          ) : null}
          {linked ? (
            <>
              <Txt weight="bold" size={20} style={{ color: c.brand }}>Device linked successfully</Txt>
              <Txt muted style={{ textAlign: 'center' }}>Signal Protocol keys have been initialized on this device.</Txt>
              <Btn title="Done" onPress={finish} />
            </>
          ) : null}
          {!linked ? <Btn variant="outline" title="Cancel" onPress={cancel} /> : null}
        </View>
      ) : null}

      {mode === 'scan' ? (
        <View style={{ width: '100%', maxWidth: 480, gap: 14 }}>
          {!permission?.granted && !scannedQr ? (
            <Btn title="Allow camera access" onPress={startScan} />
          ) : null}
          {permission?.granted && !scannedQr ? (
            <View style={{ overflow: 'hidden', borderRadius: 18, height: 320 }}>
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => {
                  if (!scannedQr && !busy) setScannedQr(data);
                }}
              />
            </View>
          ) : null}
          {scannedQr && !linked ? (
            <View style={{ backgroundColor: c.surface, borderColor: c.line, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 }}>
              <Txt weight="bold" size={18}>Confirm device link</Txt>
              <Txt muted>
                This will share the account's long-term encryption identity with the device shown below.
              </Txt>
              <Txt>Account matches: {scannedSummary?.userId === String(user?.id) ? 'Yes' : 'No'}</Txt>
              <Txt>Device type: {scannedSummary?.deviceType ?? 'Unknown'}</Txt>
              <Txt muted size={12}>The QR code is temporary and can be used once.</Txt>
              <Btn title="Approve and link device" onPress={approve} loading={busy} disabled={scannedSummary?.userId !== String(user?.id)} />
              <Btn variant="outline" title="Scan again" onPress={() => setScannedQr(null)} />
            </View>
          ) : null}
          {linked ? (
            <>
              <Txt weight="bold" size={20} style={{ color: c.brand }}>Device approved</Txt>
              <Txt muted style={{ textAlign: 'center' }}>The new device can now finish its secure setup.</Txt>
              <Btn title="Done" onPress={finish} />
            </>
          ) : null}
          <Btn variant="outline" title="Cancel" onPress={cancel} />
        </View>
      ) : null}

      {signalSetupError ? <Txt style={{ color: c.danger }} size={13}>{signalSetupError}</Txt> : null}
      {error ? <Txt style={{ color: c.danger }} size={13}>{error}</Txt> : null}
    </ScrollView>
  );
}
