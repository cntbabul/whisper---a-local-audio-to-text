# 🎙️ Whisper — Local Audio to Text

A fully **on-device** speech-to-text app built with **Expo** and **[whisper.rn](https://github.com/mybigday/whisper.rn)**. Transcribe audio locally — no cloud, no API keys, complete privacy.

![App Screenshot](screen.png)

---

## ✨ Features

### 🏠 Transcribe Tab
- **Real-time live transcription** — stream microphone audio and see words appear instantly
- **File transcription** — transcribe pre-recorded audio samples
- **Copy & Clear** — one-tap copy transcript to clipboard or clear it
- **Model selector** — switch between `large-v3-turbo`, `base`, and `small` models on the fly
- **Download management** — download, store, and delete models as needed

### 🌐 Translate Tab
- **Voice translation** — record speech and translate it to Indian languages
- **Text translation** — type text and get instant translations via [MyMemory API](https://mymemory.translated.net/)
- **8 Indian languages** — Hindi, Tamil, Telugu, Malayalam, Bengali, Marathi, Gujarati, Kannada
- **Text-to-Speech** — listen to translations using `expo-speech` with native system voices
- **Source language detection** — auto-detect or manually select the source language

### 👤 Profile Tab
- App settings and preferences

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | [Expo](https://expo.dev) (SDK 57) |
| Language | TypeScript |
| Speech-to-Text | [whisper.rn](https://github.com/mybigday/whisper.rn) (on-device, offline) |
| Translation | [MyMemory API](https://mymemory.translated.net/) (free, 1000 req/day) |
| Text-to-Speech | [expo-speech](https://docs.expo.dev/versions/v57.0.0/sdk/speech/) |
| Styling | [NativeWind](https://www.nativewind.dev/) (TailwindCSS for React Native) |
| Navigation | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routing) |
| Audio | [expo-audio](https://docs.expo.dev/versions/v57.0.0/sdk/audio/) |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- Android Studio (for Android builds)
- Xcode (for iOS builds, macOS only)

### Installation

```bash
# Clone the repo
git clone https://github.com/cntbabul/whisper---a-local-audio-to-text.git
cd whisper---a-local-audio-to-text

# Install dependencies
npm install

# Run on Android
npx expo run:android

# Run on iOS
npx expo run:ios
```

> **Note:** This app uses native modules (`whisper.rn`, `expo-speech`) and requires a **development build** — it cannot run in Expo Go.

---

## 📁 Project Structure

```
src/
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx       # Tab navigator layout
│   │   ├── index.tsx         # Transcribe tab (home)
│   │   ├── translate.tsx     # Translate tab
│   │   └── profile.tsx       # Profile tab
│   └── _layout.tsx           # Root layout
├── hooks/
│   └── useWhisperModels.ts   # Model download, init & management hook
```

---

## 🧠 Whisper Models

| Model | Size | Multilingual | Best For |
|-------|------|-------------|----------|
| `large-v3-turbo` | ~800 MB | ✅ | Highest accuracy |
| `base` (default) | ~74 MB | ✅ | Good balance of speed & accuracy |
| `small` | ~150 MB | ✅ | Better accuracy, moderate size |

Models are downloaded from [Hugging Face](https://huggingface.co/ggerganov/whisper.cpp) on first use and cached locally on the device.

---

## 🌍 Supported Translation Languages

**Source (input):** Auto Detect, Spanish, French, German, Japanese, Chinese, Italian, Portuguese, Russian, Korean

**Target (output):** English, Hindi (हिंदी), Tamil (தமிழ்), Telugu (తెలుగు), Malayalam (മലയാളം), Bengali (বাংলা), Marathi (मराठी), Gujarati (ગુજરાતી), Kannada (ಕನ್ನಡ)

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

## 🙏 Acknowledgments

- [whisper.cpp](https://github.com/ggerganov/whisper.cpp) — C/C++ port of OpenAI's Whisper
- [whisper.rn](https://github.com/mybigday/whisper.rn) — React Native bindings for whisper.cpp
- [Expo](https://expo.dev) — Universal React Native framework
- [MyMemory](https://mymemory.translated.net/) — Free translation API
