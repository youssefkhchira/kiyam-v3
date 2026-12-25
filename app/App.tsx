import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Cairo_400Regular, Cairo_600SemiBold, Cairo_800ExtraBold, useFonts } from '@expo-google-fonts/cairo';
import { dark } from './src/theme';
import { PrefsProvider, useTheme } from './src/prefs';
import { AuthProvider } from './src/auth';
import { RootNavigation } from './src/navigation';

function Shell() {
  const c = useTheme();
  return (
    <>
      <StatusBar style={c.bg === dark.bg ? 'light' : 'dark'} />
      <RootNavigation />
    </>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({ Cairo_400Regular, Cairo_600SemiBold, Cairo_800ExtraBold });
  if (!fontsLoaded) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator /></View>;
  return (
    <SafeAreaProvider>
      <PrefsProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </PrefsProvider>
    </SafeAreaProvider>
  );
}
