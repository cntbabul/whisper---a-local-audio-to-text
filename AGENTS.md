# Whisper App — Agent Guidelines

## Expo SDK Version
This project uses **Expo SDK 57**. Always read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

## Architecture
- **Expo Router** with file-based routing under `src/app/`
- Tab navigation: `(tabs)/index.tsx` (Transcribe), `(tabs)/translate.tsx` (Translate), `(tabs)/profile.tsx` (Profile)
- Core logic in `src/hooks/useWhisperModels.ts` — manages model download, initialization, and Whisper context

## Key Dependencies
- `whisper.rn` — on-device speech-to-text (native module, requires dev build)
- `expo-speech` — text-to-speech for translated output
- `expo-audio` — microphone recording
- `expo-file-system` — model file storage & management
- `nativewind` + `tailwindcss` — styling via className props

## Default Model
The default Whisper model is **`base`**. The available models in the UI are: `large-v3-turbo`, `base`, `small`.

## Translation
- Translation uses **MyMemory API** (external, free, 1000 req/day)
- Whisper's built-in `translate` mode only outputs English — Indian language translation requires a two-step flow: transcribe → API translate
- Target languages: Hindi, Tamil, Telugu, Malayalam, Bengali, Marathi, Gujarati, Kannada

## TTS
- `expo-speech` relies on native system voices — availability of Indian language voices depends on the user's device language packs

## Build & Run
```bash
npm install
npx expo run:android   # Android
npx expo run:ios       # iOS (macOS only)
```
> Cannot use Expo Go — native modules require a development build.
