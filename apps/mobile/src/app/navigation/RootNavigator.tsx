import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { MainTabParamList, RootStackParamList } from './types';
import { useTheme } from '../providers/ThemeProvider';

import { HomeScreen } from '../../features/home/HomeScreen';
import { HistoryScreen } from '../../features/history/screens/HistoryScreen';
import { SettingsScreen } from '../../features/settings/screens/SettingsScreen';
import { OnboardingScreen } from '../../features/onboarding/OnboardingScreen';
import { ErrorInputScreen } from '../../features/analyzer/screens/ErrorInputScreen';
import { AnalysisResultsScreen } from '../../features/analyzer/screens/AnalysisResultsScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

const MainTabs: React.FC = () => {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surfaceContainer,
          borderTopColor: colors.surfaceBorder,
          borderTopWidth: 1,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontFamily: 'monospace',
          fontSize: 11,
          fontWeight: '600',
          letterSpacing: 0.2,
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: 'DIAGNOSE',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="terminal-outline" size={size - 2} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="HistoryTab"
        component={HistoryScreen}
        options={{
          tabBarLabel: 'SQLITE',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="server-outline" size={size - 2} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{
          tabBarLabel: 'ENGINE',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="hardware-chip-outline" size={size - 2} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

export const RootNavigator: React.FC = () => {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      initialRouteName="MainTabs"
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surfaceContainer,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          fontFamily: 'monospace',
          fontSize: 14,
          fontWeight: '700',
        },
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Stack.Screen
        name="MainTabs"
        component={MainTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Onboarding"
        component={OnboardingScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ErrorInput"
        component={ErrorInputScreen}
        options={{ title: 'DEVTRACE // INPUT_WELL' }}
      />
      <Stack.Screen
        name="AnalysisResult"
        component={AnalysisResultsScreen}
        options={{ title: 'DEVTRACE // DIAGNOSIS' }}
      />
    </Stack.Navigator>
  );
};
