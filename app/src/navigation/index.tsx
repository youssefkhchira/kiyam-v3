
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { useAuth } from '../auth';
import { api } from '../api';
import { usePrefs, useTheme } from '../prefs';
import { dark, font } from '../theme';
import { IconBtn, Wordmark } from '../components/ui';

import { LoginScreen, RegisterScreen } from '../screens/AuthScreens';
import { EncryptionScreen } from '../screens/EncryptionScreen';
import { FeedScreen } from '../screens/FeedScreen';
import { ExploreScreen } from '../screens/ExploreScreen';
import { CreateScreen } from '../screens/CreateScreen';
import { ReelsScreen } from '../screens/ReelsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { PostDetailScreen } from '../screens/PostDetailScreen';
import { ChatsScreen } from '../screens/ChatsScreen';
import { ChatScreen } from '../screens/ChatScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

function useUnread() {
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    api.notifications()
      .then((items) => {
        setCount(items.filter((item) => !item.seen).length);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refresh();

    const interval = setInterval(refresh, 30000);

    return () => clearInterval(interval);
  }, [refresh]);

  return count;
}

function MainTabs({ navigation }: any) {
  const c = useTheme();
  const { t } = usePrefs();
  const unread = useUnread();

  const icon = (name: string, focusedName: string) =>
    ({ focused, color, size }: any) => (
      <Ionicons
        name={(focused ? focusedName : name) as any}
        size={size}
        color={color}
      />
    );

  return (
    <Tabs.Navigator
      screenOptions={{
        tabBarActiveTintColor: c.brand,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.line,
        },
        tabBarLabelStyle: {
          fontFamily: font.semi,
          fontSize: 11,
        },
        headerStyle: {
          backgroundColor: c.surface,
        },
        headerShadowVisible: false,
        headerTitleStyle: {
          fontFamily: font.bold,
          color: c.ink,
        },
        headerTintColor: c.ink,
      }}
    >
      <Tabs.Screen
        name="Home"
        component={FeedScreen}
        options={{
          title: t('home'),
          tabBarIcon: icon('home-outline', 'home'),
          headerTitle: () => <Wordmark size={26} />,
          headerTitleAlign: 'left',
          headerRight: () => (
            <View
              style={{
                flexDirection: 'row',
                gap: 16,
                marginHorizontal: 14,
              }}
            >
              <IconBtn
                name="notifications-outline"
                badge={unread}
                onPress={() => navigation.navigate('Notifications')}
              />
              <IconBtn
                name="paper-plane-outline"
                onPress={() => navigation.navigate('Chats')}
              />
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="Explore"
        component={ExploreScreen}
        options={{
          title: t('explore'),
          tabBarIcon: icon('compass-outline', 'compass'),
        }}
      />

      <Tabs.Screen
        name="Create"
        component={CreateScreen}
        options={{
          title: t('create'),
          tabBarIcon: icon('add-circle-outline', 'add-circle'),
        }}
      />

      <Tabs.Screen
        name="Reels"
        component={ReelsScreen}
        options={{
          title: t('reels'),
          tabBarIcon: icon('play-circle-outline', 'play-circle'),
          headerShown: false,
        }}
      />

      <Tabs.Screen
        name="Me"
        component={ProfileScreen}
        options={{
          title: t('profile'),
          tabBarIcon: icon('person-outline', 'person'),
          headerRight: () => (
            <View style={{ marginHorizontal: 14 }}>
              <IconBtn
                name="settings-outline"
                onPress={() => navigation.navigate('Settings')}
              />
            </View>
          ),
        }}
      />
    </Tabs.Navigator>
  );
}

export function RootNavigation() {
  const {
    user,
    loading,
    encryptionStatus,
  } = useAuth();

  const { t } = usePrefs();
  const c = useTheme();

  const base = c.bg === dark.bg ? DarkTheme : DefaultTheme;

  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: c.bg,
      card: c.surface,
      text: c.ink,
      border: c.line,
      primary: c.brand,
    },
  };

  const header = {
    headerStyle: {
      backgroundColor: c.surface,
    },
    headerTintColor: c.ink,
    headerTitleStyle: {
      fontFamily: font.bold,
    },
    headerShadowVisible: false,
  };

  if (loading) {
    
  return (
    <NavigationContainer
      theme={navTheme}
      key={
        !user
          ? 'unauthenticated'
          : encryptionStatus === 'ready'
            ? 'authenticated'
            : 'encryption'
      }
    >
      {!user ? (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </Stack.Navigator>
      ) : encryptionStatus !== 'ready' ? (
        <Stack.Navigator screenOptions={header}>
          <Stack.Screen
            name="Encryption"
            component={EncryptionScreen}
            options={{
              title: 'Account encryption',
              headerBackVisible: false,
              gestureEnabled: false,
            }}
          />
        </Stack.Navigator>
      ) : (
        <Stack.Navigator screenOptions={header}>
          <Stack.Screen
            name="Tabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />

          <Stack.Screen
            name="PostDetail"
            component={PostDetailScreen}
            options={{ title: t('comments') }}
          />

          <Stack.Screen
            name="Profile"
            component={ProfileScreen}
            options={{ title: t('profile') }}
          />

          <Stack.Screen
            name="EditProfile"
            component={EditProfileScreen}
            options={{ title: t('editProfile') }}
          />

          <Stack.Screen
            name="Chats"
            component={ChatsScreen}
            options={{ title: t('chats') }}
          />

          <Stack.Screen name="Chat" component={ChatScreen} />

          <Stack.Screen
            name="Notifications"
            component={NotificationsScreen}
            options={{ title: t('notifications') }}
          />

          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ title: t('settings') }}
          />

          <Stack.Screen
            name="Encryption"
            component={EncryptionScreen}
            options={{ title: 'Account encryption' }}
          />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );

  }

  return (
    <NavigationContainer theme={navTheme}>
      {!user ? (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </Stack.Navigator>
      ) : encryptionStatus !== 'ready' ? (
        <Stack.Navigator screenOptions={header}>
          <Stack.Screen
            name="Encryption"
            component={EncryptionScreen}
            options={{
              title: 'Account encryption',
              headerBackVisible: false,
              gestureEnabled: false,
            }}
          />
        </Stack.Navigator>
      ) : (
        <Stack.Navigator screenOptions={header}>
          <Stack.Screen
            name="Tabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />

          <Stack.Screen
            name="PostDetail"
            component={PostDetailScreen}
            options={{ title: t('comments') }}
          />

          <Stack.Screen
            name="Profile"
            component={ProfileScreen}
            options={{ title: t('profile') }}
          />

          <Stack.Screen
            name="EditProfile"
            component={EditProfileScreen}
            options={{ title: t('editProfile') }}
          />

          <Stack.Screen
            name="Chats"
            component={ChatsScreen}
            options={{ title: t('chats') }}
          />

          <Stack.Screen name="Chat" component={ChatScreen} />

          <Stack.Screen
            name="Notifications"
            component={NotificationsScreen}
            options={{ title: t('notifications') }}
          />

          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ title: t('settings') }}
          />

          <Stack.Screen
            name="Encryption"
            component={EncryptionScreen}
            options={{ title: 'Account encryption' }}
          />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
