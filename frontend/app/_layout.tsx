import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { LogBox, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { ThemeProvider, useAppTheme } from "@/src/theme-context";
import { SecurityProvider, useSecurity } from "@/src/security-context";
import LockScreen from "@/src/components/lock-screen";

LogBox.ignoreAllLogs(true);

SplashScreen.preventAutoHideAsync();

function AppContent() {
  const { colors, isDark } = useAppTheme();
  const { isLocked } = useSecurity();

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.surface },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add-fuel" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="edit-fuel" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="reminders" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
      {isLocked && <LockScreen />}
    </View>
  );
}

export default function RootLayout() {
  const [loaded, error] = useIconFonts();

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <SecurityProvider>
            <AppContent />
          </SecurityProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
