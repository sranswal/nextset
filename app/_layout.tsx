import { View } from 'react-native'
import { useFonts } from 'expo-font'
import { StatusBar } from 'expo-status-bar'
import { Stack } from 'expo-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { queryClient } from '@/lib/queryClient'
import { AuthProvider } from '@/providers/AuthProvider'
import { useAuthStore } from '@/stores/authStore'
import { AppDialogHost } from '@/components/AppDialog'

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Display: require('@expo-google-fonts/barlow-condensed/800ExtraBold/BarlowCondensed_800ExtraBold.ttf'),
    Body: require('@expo-google-fonts/manrope/500Medium/Manrope_500Medium.ttf'),
    Bold: require('@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf'),
  })
  const user = useAuthStore((s) => s.user)
  if (!loaded && !error)
    return <View style={{ flex: 1, backgroundColor: '#101112' }} />
  return (
    <SafeAreaProvider style={{ backgroundColor: '#101112' }}>
      <StatusBar style="light" />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#101112' },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Protected guard={!!user}>
              <Stack.Screen name="(protected)" />
            </Stack.Protected>
            <Stack.Protected guard={!user}>
              <Stack.Screen name="(public)" />
            </Stack.Protected>
          </Stack>
          <AppDialogHost />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
