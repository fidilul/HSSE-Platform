import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
import { SessionProvider } from "@/lib/session";
import { LanguageProvider } from "@/lib/i18n";

export default function RootLayout() {
  return (
    <LanguageProvider>
      <SessionProvider>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerLargeTitle: true,
            headerShadowVisible: false,
            headerBackButtonDisplayMode: "minimal",
            contentStyle: { backgroundColor: "#f6f7f9" }
          }}
        >
          <Stack.Screen name="index" options={{ title: "Radial HSSE" }} />
          <Stack.Screen name="identity" options={{ title: "Access" }} />
          <Stack.Screen name="login" options={{ title: "Sign in", headerLargeTitle: false }} />
          <Stack.Screen name="dashboard" options={{ title: "Dashboard" }} />
          <Stack.Screen name="report-violation" options={{ title: "New violation", presentation: "formSheet" }} />
        </Stack>
      </SessionProvider>
    </LanguageProvider>
  );
}
