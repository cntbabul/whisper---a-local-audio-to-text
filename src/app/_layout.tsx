import { Buffer } from "buffer";
(globalThis as any).Buffer = (globalThis as any).Buffer || Buffer;

import "../../global.css";
import { Stack } from "expo-router";
import { WhisperProvider } from "@/hooks/useWhisperModels";

export default function RootLayout() {
  return (
    <WhisperProvider>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </WhisperProvider>
  );
}


