import { useWhisperModels } from "@/hooks/useWhisperModels";
import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  useAudioStream,
} from "expo-audio";
import { Directory, File, Paths } from "expo-file-system";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Clipboard,
  Platform,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { WavFileWriter } from "whisper.rn/lib/commonjs/utils/WavFileWriter";

const APP_DIRECTORY_NAME = "whisper-app-files";
const ACCENT_COLOR = "#0A84FF";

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

export default function Index() {
  const [realtimeTranscriber, setRealtimeTranscriber] = useState<any>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRealtimeActive, setIsRealtimeActive] = useState(false);
  const [transcriptionResult, setTranscriptionResult] = useState<string>("");
  const [realtimeResult, setRealtimeResult] = useState<string>("");
  const [realtimeFinalResult, setRealtimeFinalResult] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [isDeletingModelId, setIsDeletingModelId] = useState<string | null>(
    null,
  );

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

  const {
    whisperContext,
    vadContext,
    isInitializingModel,
    isDownloading,
    downloadProgress,
    currentModelId,
    loadingModelId,
    modelFiles,
    initializeWhisperModel,
    resetWhisperContext,
    getCurrentModel,
    getDownloadProgress,
    getModelById,
    deleteModel,
  } = useWhisperModels();

  useEffect(() => {
    // Initialize with base model by default
    initializeModel("base");
  }, []);

  const initializeModel = async (modelId: string = "base") => {
    try {
      await initializeWhisperModel(modelId, { initVad: false });
    } catch (error) {
      console.error("Failed to initialize model:", error);
      setError(`Failed to initialize model: ${error}`);
    }
  };

  const ensureMicrophonePermission = async (): Promise<boolean> => {
    if (Platform.OS === "web") {
      Alert.alert(
        "Unsupported Platform",
        "Real-time transcription is not available on the web.",
      );
      return false;
    }

    const getPermissionText = (blocked: boolean) =>
      blocked
        ? Platform.OS === "android"
          ? "Please enable microphone access in Android Settings to use real-time transcription."
          : "Please enable microphone access in iOS Settings to use real-time transcription."
        : "Microphone permission is required for real-time transcription.";

    try {
      let permissionStatus = await getRecordingPermissionsAsync();

      if (permissionStatus.granted) {
        return true;
      }

      if (!permissionStatus.canAskAgain) {
        Alert.alert("Microphone Permission", getPermissionText(true));
        console.warn("Microphone permission permanently denied.");
        return false;
      }

      permissionStatus = await requestRecordingPermissionsAsync();

      if (permissionStatus.granted) {
        return true;
      }

      const blocked = !permissionStatus.canAskAgain;
      Alert.alert("Microphone Permission", getPermissionText(blocked));
      console.warn("Microphone permission not granted:", permissionStatus);
      return false;
    } catch (err) {
      console.error("Failed to verify microphone permission:", err);
      Alert.alert(
        "Microphone Permission",
        "Unable to verify microphone permission. Please try again.",
      );
      return false;
    }
  };

  const formatBytes = (bytes: number): string => {
    if (!bytes) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const index = Math.min(
      units.length - 1,
      Math.floor(Math.log(bytes) / Math.log(1024)),
    );
    const scaled = bytes / Math.pow(1024, index);
    return `${scaled.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
  };

  const handleDeleteModel = (modelId: string) => {
    if (isRealtimeActive || isTranscribing) {
      Alert.alert(
        "Busy",
        "Please stop any active transcription before deleting models.",
      );
      return;
    }

    const modelLabel = getModelById(modelId)?.label || modelId;

    Alert.alert(
      "Delete Model",
      `Remove ${modelLabel} from this device? You can download it again later.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setIsDeletingModelId(modelId);
            try {
              await deleteModel(modelId);
              setRealtimeTranscriber(null);
              setRealtimeResult("");
              setRealtimeFinalResult("");
            } catch (err) {
              const message = `Failed to delete model: ${err}`;
              console.error(message);
              Alert.alert("Delete Error", message);
            } finally {
              setIsDeletingModelId(null);
            }
          },
        },
      ],
    );
  };

  const copyToClipboard = () => {
    if (!realtimeResult) return;
    Clipboard.setString(realtimeResult);
    Alert.alert("Success", "Transcript copied to clipboard!");
  };

  const transcribeAudio = async () => {
    if (!whisperContext) {
      Alert.alert("Error", "Whisper not initialized");
      return;
    }

    try {
      setIsTranscribing(true);
      setTranscriptionResult("");
      setError("");

      console.log("Starting transcription...");

      const expoAudioPath = new File(
        Paths.document,
        APP_DIRECTORY_NAME,
        "jfk.wav",
      );

      // Download file if it doesn't exist
      if (!expoAudioPath.exists) {
        console.log("Downloading JFK sample...");
        const url =
          "https://github.com/ggerganov/whisper.cpp/raw/master/samples/jfk.wav";

        // create directory
        const destination = new Directory(Paths.document, APP_DIRECTORY_NAME);
        destination.create({ intermediates: true });

        // download
        await File.downloadFileAsync(url, expoAudioPath);
        console.log("download complete (jfk.wav) file");
      }

      // Transcribe the audio
      const options = { language: "en" };
      const { promise } = whisperContext.transcribe(expoAudioPath.uri, options);

      const startTime = Date.now();
      const { result } = await promise;
      const endTime = Date.now();

      console.log(`Transcription completed in ${endTime - startTime}ms`);
      console.log("Result:", result);

      setTranscriptionResult(result || "No transcription result");
    } catch (err) {
      const errorMessage = `Transcription failed: ${err}`;
      console.error(errorMessage);
      setError(errorMessage);
      Alert.alert("Transcription Error", errorMessage);
    } finally {
      setIsTranscribing(false);
    }
  };

  const startRealtimeTranscription = async () => {
    if (!whisperContext) {
      Alert.alert("Error", "Whisper not initialized");
      return;
    }

    try {
      const hasMicPermission = await ensureMicrophonePermission();
      if (!hasMicPermission) {
        setError("Real-time transcription requires microphone access.");
        return;
      }

      setIsRealtimeActive(true);
      setRealtimeResult("Recording live audio...");
      setError("");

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
      const errorMessage = `Recording failed: ${err}`;
      console.error(errorMessage);
      setError(errorMessage);
      Alert.alert("Recording Error", errorMessage);
      setIsRealtimeActive(false);
    }
  };

  const stopRealtimeTranscription = async () => {
    if (!whisperContext) return;
    try {
      console.log("Stopping AudioStream...");
      stream.stop();
      setIsRealtimeActive(false);

      if (writerRef.current) {
        console.log("Finalizing WAV file...");
        await writerRef.current.finalize();
        writerRef.current = null;

        setRealtimeResult("Transcribing live audio...");
        console.log(`Transcribing recorded file at: ${RECORDING_FILE_PATH}`);

        const options = { language: "en" };
        const { promise } = whisperContext.transcribe(
          RECORDING_FILE_PATH,
          options,
        );
        const { result } = await promise;

        console.log("Transcription result:", result);
        const finalResult = result || "No speech detected";
        setRealtimeResult(finalResult);
        setRealtimeFinalResult(finalResult);
      } else {
        setRealtimeResult("No audio recorded");
      }
    } catch (err) {
      console.error("Error transcribing recorded audio:", err);
      setError(`Transcription failed: ${err}`);
      setRealtimeResult("Transcription failed");
    }
  };

  const activeModelId = loadingModelId || currentModelId || "base";
  const activeModelLabel = getModelById(activeModelId)?.label || "Model";
  const downloadPercentage = getDownloadProgress(activeModelId) ?? 0;
  const whisperStatusText = isDownloading
    ? `Downloading ${activeModelLabel} · ${(downloadPercentage * 100).toFixed(
        0,
      )}%`
    : isInitializingModel
      ? "Initializing…"
      : whisperContext
        ? `Ready · ${activeModelLabel}`
        : "Not initialized";
  const realtimeStatusText = isRealtimeActive ? "Listening" : "Idle";
  const transcriptionStatusText = isTranscribing
    ? "Processing sample…"
    : "Idle";
  const storedModels = Object.entries(modelFiles);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      <ScrollView
        contentContainerClassName="px-5 pt-[60px] pb-36"
        keyboardShouldPersistTaps="handled"
      >
        <View className="mb-8">
          <Text className="text-[28px] font-bold text-[#111111] mb-2">
            Whisper Demo
          </Text>
          <Text className="text-sm text-[#555555] leading-5">
            Minimal transcription playground for whisper.rn models.
          </Text>
        </View>

        {error ? (
          <View className="bg-white rounded-2xl border border-[#ff3b30] p-5 mb-6 bg-[#fff5f4]">
            <Text className="text-xs font-semibold text-[#777777] uppercase tracking-[0.8px] mb-1">
              Something went wrong
            </Text>
            <Text className="text-[#b3261e] text-sm leading-5">{error}</Text>
          </View>
        ) : null}

        <View className="mb-7">
          <Text className="text-xs font-semibold text-[#777777] uppercase tracking-[0.8px] mb-3">
            Status
          </Text>
          <View className="flex-row flex-wrap -mx-2">
            <View
              className={`rounded-[14px] border p-4 mx-2 mb-3 min-w-[140px] flex-grow ${
                whisperContext
                  ? "border-[#0A84FF] bg-[#f5f8ff]"
                  : "border-[#e5e5ea] bg-white"
              }`}
            >
              <Text className="text-xs font-semibold text-[#666666] mb-1.5 uppercase tracking-[0.6px]">
                Model
              </Text>
              <Text className="text-base font-semibold text-[#111111] leading-[22px]">
                {whisperStatusText}
              </Text>
            </View>
            <View
              className={`rounded-[14px] border p-4 mx-2 mb-3 min-w-[140px] flex-grow ${
                isRealtimeActive
                  ? "border-[#0A84FF] bg-[#f5f8ff]"
                  : "border-[#e5e5ea] bg-white"
              }`}
            >
              <Text className="text-xs font-semibold text-[#666666] mb-1.5 uppercase tracking-[0.6px]">
                Live
              </Text>
              <Text className="text-base font-semibold text-[#111111] leading-[22px]">
                {realtimeStatusText}
              </Text>
            </View>
            <View className="rounded-[14px] border border-[#e5e5ea] p-4 mx-2 mb-3 min-w-[140px] flex-grow bg-white">
              <Text className="text-xs font-semibold text-[#666666] mb-1.5 uppercase tracking-[0.6px]">
                File
              </Text>
              <Text className="text-base font-semibold text-[#111111] leading-[22px]">
                {transcriptionStatusText}
              </Text>
            </View>
          </View>
        </View>

        <View
          className={`bg-white rounded-2xl border p-5 mb-6 ${isRealtimeActive ? "border-[#0A84FF] bg-[#f5f8ff]" : "border-[#e5e5ea]"}`}
        >
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center">
              <Text className="text-xs font-semibold text-[#777777] uppercase tracking-[0.8px]">
                Live transcription
              </Text>
              {isRealtimeActive ? (
                <Text className="text-[#0A84FF] text-xs font-semibold ml-2">● Live</Text>
              ) : null}
            </View>
            {realtimeResult ? (
              <View className="flex-row items-center">
                <TouchableOpacity onPress={copyToClipboard} className="mr-4">
                  <Text className="text-[#0A84FF] text-xs font-semibold">Copy</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { setRealtimeResult(""); setRealtimeFinalResult(""); }}>
                  <Text className="text-[#0A84FF] text-xs font-semibold">Clear</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
          <Text
            className={`text-base leading-6 ${!realtimeResult ? "text-[#8e8e93]" : "text-[#111111]"}`}
          >
            {realtimeResult ||
              "Start a live session to see the transcript populate here in real time."}
          </Text>
        </View>

        {transcriptionResult ? (
          <View className="bg-white rounded-2xl border border-[#e5e5ea] p-5 mb-6">
            <Text className="text-xs font-semibold text-[#777777] uppercase tracking-[0.8px] mb-3">
              File transcription
            </Text>
            <Text className="text-base leading-6 text-[#111111]">
              {transcriptionResult}
            </Text>
          </View>
        ) : null}

        <View className="mb-7">
          <Text className="text-xs font-semibold text-[#777777] uppercase tracking-[0.8px] mb-3">
            Models
          </Text>
          <View className="flex-row flex-wrap -mx-1.5">
            {["large-v3-turbo", "base", "small"].map((modelId) => {
              const isActive = getCurrentModel()?.id === modelId;
              return (
                <TouchableOpacity
                  key={modelId}
                  className={`py-2 px-3.5 rounded-[18px] border mx-1.5 mb-3 bg-white ${
                    isActive
                      ? "border-[#0A84FF] bg-[#f5f8ff]"
                      : "border-[#d1d1d6]"
                  } ${isDownloading || isInitializingModel ? "opacity-45" : ""}`}
                  onPress={() => initializeModel(modelId)}
                  disabled={isDownloading || isInitializingModel}
                >
                  <Text
                    className={`text-[13px] font-semibold ${
                      isActive ? "text-[#0A84FF]" : "text-[#111111]"
                    }`}
                  >
                    {modelId}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {storedModels.length > 0 ? (
          <View className="mb-7">
            <Text className="text-xs font-semibold text-[#777777] uppercase tracking-[0.8px] mb-3">
              Stored models
            </Text>
            {storedModels.map(([modelId, info]) => {
              const modelLabel = getModelById(modelId)?.label || modelId;
              const isCurrent = currentModelId === modelId;
              const deleting = isDeletingModelId === modelId;

              return (
                <View
                  key={modelId}
                  className="flex-row items-start justify-between border border-[#e5e5ea] rounded-[14px] p-4 mb-3 bg-white"
                >
                  <View className="flex-1 mr-3">
                    <Text className="text-sm font-semibold text-[#111111] mb-1.5">
                      {modelLabel}
                      {isCurrent ? " · active" : ""}
                    </Text>
                    <Text className="text-xs text-[#666666] mb-1">
                      Size {formatBytes(info.size)}
                    </Text>
                    <Text
                      className="text-[11px] text-[#8e8e93]"
                      numberOfLines={1}
                      ellipsizeMode="middle"
                    >
                      {info.path}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleDeleteModel(modelId)}
                    disabled={deleting}
                  >
                    <Text
                      className={`text-xs font-semibold text-[#111111] ${
                        deleting ? "opacity-40" : ""
                      }`}
                    >
                      {deleting ? "Deleting…" : "Remove"}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        ) : null}

        <Text className="text-xs text-[#8e8e93] text-center mt-2">
          whisper.rn demo — download a model, try a sample file, or speak live.
        </Text>
      </ScrollView>

      {/* Fixed bottom action buttons above tabbar */}
      <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e5e5ea] px-5 pt-3.5 pb-6 flex-row">
        <TouchableOpacity
          className={`rounded-xl py-3.5 px-5 mr-2 flex-1 items-center justify-center bg-[#0A84FF] ${
            !whisperContext || isTranscribing ? "opacity-45" : ""
          }`}
          onPress={transcribeAudio}
          disabled={!whisperContext || isTranscribing}
        >
          <Text className="text-white text-sm font-semibold tracking-[0.3px]">
            {isTranscribing ? "Transcribing…" : "Transcribe sample"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          className={`rounded-xl py-3.5 px-5 ml-2 flex-1 items-center justify-center ${
            isRealtimeActive
              ? "bg-[#111111]"
              : "bg-white border border-[#d1d1d6]"
          } ${!whisperContext ? "opacity-45" : ""}`}
          onPress={
            isRealtimeActive
              ? stopRealtimeTranscription
              : startRealtimeTranscription
          }
          disabled={!whisperContext}
        >
          <Text
            className={`text-sm font-semibold tracking-[0.3px] ${
              isRealtimeActive ? "text-white" : "text-[#111111]"
            }`}
          >
            {isRealtimeActive ? "Stop live session" : "Start live session"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
