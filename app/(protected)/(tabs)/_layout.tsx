import { Platform, View } from 'react-native'
import { Tabs } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { GlobalVoiceBar } from '@/components/GlobalVoiceBar'

export default function TabsLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontFamily: 'Bold', fontSize: 11 },
        tabBarStyle: {
          backgroundColor: '#161719',
          borderTopColor: '#222',
          ...(Platform.OS === 'web'
            ? { height: 64, paddingBottom: 10, paddingTop: 6 }
            : {}),
        },
        tabBarActiveTintColor: '#DBFD59',
        tabBarInactiveTintColor: '#A5A7AD',
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" color={color} size={size} />
          ),
        }}
      />

      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Progress',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart-outline" color={color} size={size} />
          ),
        }}
      />

      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="time-outline" color={color} size={size} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" color={color} size={size} />
          ),
        }}
      />
      </Tabs>
      <GlobalVoiceBar />
    </View>
  )
}
