import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Animated,
  Alert,
  Clipboard,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import * as Speech from 'expo-speech';
import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  useAudioStream,
} from "expo-audio";
import { Directory, File, Paths } from "expo-file-system";
import { useWhisperModels, WHISPER_MODELS } from "@/hooks/useWhisperModels";
import { useRouter } from "expo-router";
import { WavFileWriter } from "whisper.rn/lib/commonjs/utils/WavFileWriter";

const ACCENT_COLOR = "#0A84FF";
const PURPLE_ACCENT = "#5E5CE6";

const RECORDING_FILE_PATH = `${Paths.document.uri}whisper-app-files/recording.wav`;

const wavFs = {
  writeFile: async (filePath: string, data: string) => {
    const file = new File(filePath);
    file.write(data, { encoding: "base64" });
  },
  appendFile: async (filePath: string, data: string) => {
    const file = new File(filePath);
    file.write(data, {
      encoding: "base64",
      append: true,
    });
  },
  readFile: async (filePath: string) => {
    const file = new File(filePath);
    return await file.base64();
  },
  exists: async (filePath: string) => {
    const file = new File(filePath);
    return file.exists;
  },
  unlink: async (filePath: string) => {
    const file = new File(filePath);
    try {
      if (file.exists) {
        file.delete();
      }
    } catch (e) {
      console.warn("Failed to delete file:", e);
    }
  },
};

const LANGUAGES = [
  { code: "auto", name: "Auto Detect" },
  { code: "es", name: "Spanish (Español)" },
  { code: "fr", name: "French (Français)" },
  { code: "de", name: "German (Deutsch)" },
  { code: "ja", name: "Japanese (日本語)" },
  { code: "zh", name: "Chinese (中文)" },
  { code: "it", name: "Italian (Italiano)" },
  { code: "pt", name: "Portuguese (Português)" },
  { code: "ru", name: "Russian (Русский)" },
  { code: "ko", name: "Korean (한국어)" },
];

// Target languages for translation (excluding auto detection)
const TARGET_LANGUAGES = [
  { code: "en", name: "English (EN)" },
  { code: "hi", name: "Hindi (हिंदी)" },
  { code: "ta", name: "Tamil (தமிழ்)" },
  { code: "te", name: "Telugu (తెలుగు)" },
  { code: "ml", name: "Malayalam (മലയാളം)" },
  { code: "bn", name: "Bengali (বাংলা)" },
  { code: "mr", name: "Marathi (मराठी)" },
  { code: "gu", name: "Gujarati (ગુજરાતી)" },
  { code: "kn", name: "Kannada (ಕನ್ನಡ)" },
];



export default function TranslateScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"voice" | "text">("voice");
  const [sourceLang, setSourceLang] = useState("auto");
  const [targetLang, setTargetLang] = useState("en"); // Target language for translation
  const [showLangModal, setShowLangModal] = useState(false);
const [showTargetLangModal, setShowTargetLangModal] = useState(false);
const [isSpeaking, setIsSpeaking] = useState(false);

  // Voice Translation State
  const [isTranslatingVoice, setIsTranslatingVoice] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceResult, setVoiceResult] = useState("");
  const [detectedLanguage, setDetectedLanguage] = useState("");
  const [error, setError] = useState("");

  // Text Translation State
  const [textToTranslate, setTextToTranslate] = useState("");
  const [textResult, setTextResult] = useState("");
  const [isTranslatingText, setIsTranslatingText] = useState(false);

  // Animations
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const recordingTimer = useRef<any>(null);
  const [secondsRecorded, setSecondsRecorded] = useState(0);

  const writerRef = useRef<WavFileWriter | null>(null);

  const { stream, isStreaming } = useAudioStream({
    sampleRate: 16000,
    channels: 1,
    encoding: "int16",
    onBuffer: async (buffer) => {
      if (writerRef.current) {
        const uint8 = new Uint8Array(buffer.data);
        await writerRef.current.appendAudioData(uint8);
      }
    },
  });
  const { whisperContext } = useWhisperModels();

  // Loop pulsing animation when recording
  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;
    if (isRecording) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.25,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
      );
      animation.start();
    } else {
      pulseAnim.setValue(1);
    }
    return () => {
      if (animation) animation.stop();
    };
  }, [isRecording]);

  // Handle recording timer
  useEffect(() => {
    if (isRecording) {
      setSecondsRecorded(0);
      recordingTimer.current = setInterval(() => {
        setSecondsRecorded((prev) => prev + 1);
      }, 1000);
    } else {
      if (recordingTimer.current) {
        clearInterval(recordingTimer.current);
      }
    }
    return () => {
      if (recordingTimer.current) {
        clearInterval(recordingTimer.current);
      }
    };
  }, [isRecording]);

  const verifyMicrophonePermission = async (): Promise<boolean> => {
    try {
      let permission = await getRecordingPermissionsAsync();
      if (permission.granted) return true;
      if (!permission.canAskAgain) {
        Alert.alert(
          "Permission Denied",
          "Microphone permission is required. Please enable it in Settings.",
        );
        return false;
      }
      permission = await requestRecordingPermissionsAsync();
      return permission.granted;
    } catch (err) {
      console.error("Mic permission error:", err);
      return false;
    }
  };

  const startVoiceRecording = async () => {
    if (!whisperContext) {
      Alert.alert(
        "Model Not Ready",
        "Please select and initialize a Whisper model on the Transcribe tab first.",
      );
      return;
    }
    try {
      const hasPermission = await verifyMicrophonePermission();
      if (!hasPermission) return;

      setIsRecording(true);
      setError("");
      setVoiceResult("");
      setDetectedLanguage("");

      console.log("Preparing WavFileWriter...");
      const dir = new Directory(Paths.document, "whisper-app-files");
      dir.create({ idempotent: true, intermediates: true });

      const writer = new WavFileWriter(wavFs, RECORDING_FILE_PATH, {
        sampleRate: 16000,
        channels: 1,
        bitsPerSample: 16,
      });
      await writer.initialize();
      writerRef.current = writer;

      console.log("Starting AudioStream...");
      await stream.start();
    } catch (err) {
      console.error("Failed to start voice recording:", err);
      setError(`Failed to start recording: ${err}`);
      setIsRecording(false);
    }
  };

  const stopVoiceRecording = async () => {
    if (!whisperContext) return;
    try {
      console.log("Stopping AudioStream...");
      stream.stop();
      setIsRecording(false);

      if (writerRef.current) {
        console.log("Finalizing WAV file...");
        await writerRef.current.finalize();
        writerRef.current = null;

        setIsTranslatingVoice(true);
        setVoiceResult("Transcribing audio...");

        // Step 1: Transcribe without translation (keep original language)
        const { promise } = whisperContext.transcribe(RECORDING_FILE_PATH, {
          language: sourceLang === "auto" ? undefined : sourceLang,
          translate: false,
        });
        const { result, language } = await promise;
        const transcribedText = result || "";
        const detectedLang = language || sourceLang;
        setDetectedLanguage(
          LANGUAGES.find((l) => l.code === detectedLang)?.name || detectedLang.toUpperCase()
        );

        // Step 2: Translate to target language if needed
        let finalText = transcribedText;
        if (targetLang && targetLang !== "en" && targetLang !== detectedLang) {
          try {
            finalText = await translateViaMyMemory(transcribedText, detectedLang, targetLang);
          } catch (e) {
            console.warn("Fallback translation failed", e);
          }
        }
        setVoiceResult(finalText || "No translation result");
      }
    } catch (err) {
      console.error("Translation failed:", err);
      setError(`Translation failed: ${err}`);
      setVoiceResult("Translation failed.");
    } finally {
      setIsTranslatingVoice(false);
    }
  };

  const translateText = async () => {
    if (!textToTranslate.trim()) return;
    setIsTranslatingText(true);
    setTextResult("");

    try {
      const fromLang = sourceLang === "auto" ? "en" : sourceLang; // fallback to English if auto
      const translated = await translateViaMyMemory(textToTranslate, fromLang, targetLang);
      setTextResult(translated);
    } catch (e) {
      console.warn("Translation API error", e);
      setTextResult("Translation failed.");
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIsTranslatingText(false);
    }
  };

  const copyToClipboard = (text: string) => {
    if (!text) return;
    Clipboard.setString(text);
    Alert.alert("Success", "Translation copied to clipboard!");
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  // Translate text via MyMemory API
  const translateViaMyMemory = async (text: string, from: string, to: string) => {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;
    const response = await fetch(url);
    const data = await response.json();
    if (data.responseStatus === 200) {
      return data.responseData.translatedText as string;
    }
    throw new Error(data.responseDetails || "Translation failed");
  };

  // Speak text using expo-speech
  const speakResult = async (text: string, langCode: string) => {
    const localeMap: Record<string, string> = {
      en: "en-US",
      hi: "hi-IN",
      ta: "ta-IN",
      te: "te-IN",
      ml: "ml-IN",
      bn: "bn-IN",
      mr: "mr-IN",
      gu: "gu-IN",
      kn: "kn-IN",
    };
    const locale = localeMap[langCode] ?? "en-US";
    if (await Speech.isSpeakingAsync()) {
      Speech.stop();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    Speech.speak(text, {
      language: locale,
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const getSourceLangName = () => {
    const lang = LANGUAGES.find((l) => l.code === sourceLang);
    return lang ? lang.name : "Select Language";
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      <ScrollView contentContainerClassName="px-5 pt-[60px] pb-12">
        
        {/* Navigation / Back Home Row */}
        <View className="flex-row items-center mb-4">
          <TouchableOpacity
            className="flex-row items-center bg-[#f2f2f7] py-2 px-3.5 rounded-full"
            onPress={() => router.replace("/(tabs)")}
          >
            <Ionicons name="arrow-back" size={20} color={ACCENT_COLOR} />
            <Text className="text-sm font-semibold text-[#0A84FF] ml-1.5">Back to Home</Text>
          </TouchableOpacity>
        </View>

        {/* Header Section */}
        <View className="mb-6">
          <Text className="text-[28px] font-bold text-[#111111] mb-2">Universal Translate</Text>
          <Text className="text-sm text-[#555555] leading-5">
            Speak in any language to translate directly into English using local AI models.
          </Text>
        </View>

        {/* Tab Toggle */}
        <View className="flex-row bg-[#f2f2f7] rounded-[12px] p-1 mb-5">
          <TouchableOpacity
            className={`flex-1 flex-row items-center justify-center py-2.5 rounded-lg ${
              activeTab === "voice" ? "bg-[#0A84FF]" : ""
            }`}
            onPress={() => setActiveTab("voice")}
          >
            <Ionicons
              name="mic"
              size={18}
              color={activeTab === "voice" ? "#ffffff" : "#666666"}
              className="mr-1.5"
            />
            <Text
              className={`text-sm font-semibold ${
                activeTab === "voice" ? "text-white" : "text-[#555555]"
              }`}
            >
              Voice Translate
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            className={`flex-1 flex-row items-center justify-center py-2.5 rounded-lg ${
              activeTab === "text" ? "bg-[#0A84FF]" : ""
            }`}
            onPress={() => setActiveTab("text")}
          >
            <Ionicons
              name="create"
              size={18}
              color={activeTab === "text" ? "#ffffff" : "#666666"}
              className="mr-1.5"
            />
            <Text
              className={`text-sm font-semibold ${
                activeTab === "text" ? "text-white" : "text-[#555555]"
              }`}
            >
              Text Translate
            </Text>
          </TouchableOpacity>
        </View>

        {/* Language Selection Header */}
        <View className="flex-row items-center bg-white rounded-2xl border border-[#e5e5ea] p-4 mb-6">
          <TouchableOpacity
            className="flex-1"
            onPress={() => setShowLangModal(true)}
          >
            <Text className="text-[11px] font-semibold text-[#8e8e93] uppercase mb-1">From</Text>
            <Text className="text-[15px] font-semibold text-[#111111]">{getSourceLangName()}</Text>
          </TouchableOpacity>

          <View className="w-8 items-center justify-center">
            <Ionicons name="arrow-forward" size={18} color="#8E8E93" />
          </View>

          <TouchableOpacity
            className="flex-1 items-end"
            onPress={() => setShowTargetLangModal(true)}
          >
            <Text className="text-[11px] font-semibold text-[#8e8e93] uppercase mb-1">To</Text>
            <Text className="text-[15px] font-semibold text-[#5E5CE6]">
              {TARGET_LANGUAGES.find(l => l.code === targetLang)?.name || "English (EN)"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Error Notification */}
        {error ? (
          <View className="flex-row items-center bg-[#fff5f4] border border-[#ff3b30] rounded-xl p-3.5 mb-5">
            <Ionicons name="alert-circle" size={20} color="#ff3b30" />
            <Text className="text-[#b3261e] text-sm ml-2 flex-1">{error}</Text>
          </View>
        ) : null}

        {/* Dynamic Modes Content */}
        {activeTab === "voice" ? (
          <View className="w-full">
            
            {/* Pulsing Mic Recorder */}
            <View className="items-center justify-center py-8 mb-6">
              <Animated.View
                style={{ transform: [{ scale: pulseAnim }] }}
                className={`absolute w-[100px] h-[100px] rounded-full bg-[rgba(10,132,255,0.15)] ${
                  isRecording ? "bg-[rgba(10,132,255,0.25)]" : ""
                }`}
              />
              <TouchableOpacity
                className={`w-[90px] h-[90px] rounded-full items-center justify-center shadow-lg elevation-8 ${
                  isRecording ? "bg-[#ff3b30]" : "bg-[#0A84FF]"
                }`}
                onPress={isRecording ? stopVoiceRecording : startVoiceRecording}
              >
                <Ionicons
                  name={isRecording ? "stop" : "mic"}
                  size={42}
                  color="#ffffff"
                />
              </TouchableOpacity>

              <Text className="mt-5 text-[15px] font-medium text-[#555555]">
                {isRecording ? "Recording..." : "Tap Mic to Translate Voice"}
              </Text>
              
              {isRecording && (
                <Text className="mt-2 text-lg font-bold text-[#ff3b30]">{formatTime(secondsRecorded)}</Text>
              )}
            </View>

            {/* Translation Output Card */}
            {(voiceResult || isTranslatingVoice) && (
              <View className="bg-[#f5f8ff] rounded-2xl border border-[rgba(10,132,255,0.2)] p-5 mb-5">
                <View className="flex-row justify-between items-center mb-2.5">
                  <Text className="text-[11px] font-semibold text-[#8e8e93] uppercase tracking-[0.6px]">
                    {detectedLanguage ? `Detected: ${detectedLanguage}` : "Translation"}
                  </Text>
                  {voiceResult && !isTranslatingVoice && (
                      <View className="flex flex-row items-center space-x-3">
                        <TouchableOpacity onPress={() => copyToClipboard(voiceResult)}>
                          <Ionicons name="copy-outline" size={18} color={ACCENT_COLOR} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => speakResult(voiceResult, targetLang)}>
                          <Ionicons name={isSpeaking ? "stop" : "volume-high"} size={18} color={ACCENT_COLOR} />
                        </TouchableOpacity>
                      </View>
                    )}
                </View>

                {isTranslatingVoice ? (
                  <View className="flex-row items-center py-2.5">
                    <ActivityIndicator size="small" color={ACCENT_COLOR} />
                    <Text className="text-sm text-[#555555] ml-2.5">Processing translation...</Text>
                  </View>
                ) : (
                  <Text className="text-base font-medium text-[#111111] leading-6">{voiceResult}</Text>
                )}
              </View>
            )}

          </View>
        ) : (
          <View className="w-full">
            
            {/* Text Input Panel */}
            <View className="bg-white rounded-2xl border border-[#e5e5ea] p-4 mb-5">
              <TextInput
                style={{ textAlignVertical: "top" }}
                className="h-[120px] text-base text-[#111111]"
                placeholder="Type word or sentence to translate..."
                placeholderTextColor="#8e8e93"
                multiline
                value={textToTranslate}
                onChangeText={setTextToTranslate}
                maxLength={400}
              />
              <View className="flex-row justify-between border-t border-[#f2f2f7] pt-2.5 mt-2.5">
                <Text className="text-xs text-[#8e8e93]">
                  {textToTranslate.length}/400
                </Text>
                {textToTranslate.length > 0 && (
                  <TouchableOpacity onPress={() => setTextToTranslate("")}>
                    <Text className="text-xs font-semibold text-[#0A84FF]">Clear</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Translate Button */}
            <TouchableOpacity
              className={`bg-[#5E5CE6] rounded-[14px] py-4 items-center justify-center mb-6 shadow-md elevation-4 ${
                !textToTranslate.trim() ? "opacity-50" : ""
              }`}
              disabled={!textToTranslate.trim() || isTranslatingText}
              onPress={translateText}
            >
              {isTranslatingText ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text className="text-white text-base font-semibold">Translate Text</Text>
              )}
            </TouchableOpacity>

            {/* Text Result Panel */}
            {(textResult || isTranslatingText) && (
              <View className="bg-[#f5f8ff] rounded-2xl border border-[rgba(10,132,255,0.2)] p-5 mb-5">
                <View className="flex-row justify-between items-center mb-2.5">
                  <Text className="text-[11px] font-semibold text-[#8e8e93] uppercase tracking-[0.6px]">English Translation</Text>
                  {textResult && !isTranslatingText && (
                      <View className="flex flex-row items-center space-x-3">
                        <TouchableOpacity onPress={() => copyToClipboard(textResult)}>
                          <Ionicons name="copy-outline" size={18} color={ACCENT_COLOR} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => speakResult(textResult, targetLang)}>
                          <Ionicons name={isSpeaking ? "stop" : "volume-high"} size={18} color={ACCENT_COLOR} />
                        </TouchableOpacity>
                      </View>
                    )}
                </View>
                {isTranslatingText ? (
                  <View className="flex-row items-center py-2.5">
                    <ActivityIndicator size="small" color={ACCENT_COLOR} />
                    <Text className="text-sm text-[#555555] ml-2.5">Translating...</Text>
                  </View>
                ) : (
                  <Text className="text-base font-medium text-[#111111] leading-6">{textResult}</Text>
                )}
              </View>
            )}

          </View>
        )}

        {/* Modal Overlay / inline list picker */}
        {showLangModal && (
          <View className="absolute top-0 left-0 right-0 bottom-0 bg-black/50 z-[999] justify-end">
            <View className="bg-white rounded-t-[20px] p-6 max-h-[75%]">
              <View className="flex-row justify-between items-center mb-4">
                <Text className="text-lg font-bold text-[#111111]">Source Language</Text>
                <TouchableOpacity onPress={() => setShowLangModal(false)}>
                  <Ionicons name="close" size={24} color="#111" />
                </TouchableOpacity>
              </View>
              <ScrollView className="mb-5">
                {LANGUAGES.map((lang) => {
                  const isSelected = sourceLang === lang.code;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      className={`flex-row justify-between items-center py-3.5 border-b border-[#f2f2f7] ${
                        isSelected ? "bg-[#f5f8ff]" : ""
                      }`}
                      onPress={() => {
                        setSourceLang(lang.code);
                        setShowLangModal(false);
                      }}
                    >
                      <Text
                        className={`text-base ${
                          isSelected ? "text-[#0A84FF] font-semibold" : "text-[#333333]"
                        }`}
                      >
                        {lang.name}
                      </Text>
                      {isSelected && (
                        <Ionicons name="checkmark" size={18} color={ACCENT_COLOR} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        )}

        {/* Target Language Modal */}
        {showTargetLangModal && (
          <View className="absolute top-0 left-0 right-0 bottom-0 bg-black/50 z-[999] justify-end">
            <View className="bg-white rounded-t-[20px] p-6 max-h-[75%]">
              <View className="flex-row justify-between items-center mb-4">
                <Text className="text-lg font-bold text-[#111111]">Target Language</Text>
                <TouchableOpacity onPress={() => setShowTargetLangModal(false)}>
                  <Ionicons name="close" size={24} color="#111" />
                </TouchableOpacity>
              </View>
              <ScrollView className="mb-5">
                {TARGET_LANGUAGES.map((lang) => {
                  const isSelected = targetLang === lang.code;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      className={`flex-row justify-between items-center py-3.5 border-b border-[#f2f2f7] ${
                        isSelected ? "bg-[#f5f8ff]" : ""
                      }`}
                      onPress={() => {
                        setTargetLang(lang.code);
                        setShowTargetLangModal(false);
                      }}
                    >
                      <Text
                        className={`text-base ${
                          isSelected ? "text-[#0A84FF] font-semibold" : "text-[#333333]"
                        }`}
                      >
                        {lang.name}
                      </Text>
                      {isSelected && (
                        <Ionicons name="checkmark" size={18} color={ACCENT_COLOR} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}
