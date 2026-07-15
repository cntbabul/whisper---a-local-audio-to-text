import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useWhisperModels } from "@/hooks/useWhisperModels";
import { useRouter } from "expo-router";

const ACCENT_COLOR = "#0A84FF";
const PURPLE_ACCENT = "#5E5CE6";

export default function ProfileScreen() {
  const router = useRouter();
  const {
    modelFiles,
    whisperContext,
    currentModelId,
    resetWhisperContext,
  } = useWhisperModels();

  // Settings states
  const [vadEnabled, setVadEnabled] = useState(false);
  const [highQualityAudio, setHighQualityAudio] = useState(true);
  const [useThreads, setUseThreads] = useState(true);

  // Compute model stats
  const cachedModelsCount = Object.keys(modelFiles).length;
  const totalSizeBytes = Object.values(modelFiles).reduce(
    (acc, curr) => acc + (curr.size || 0),
    0
  );

  const formatMB = (bytes: number): string => {
    if (!bytes) return "0 MB";
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  const handleReleaseMemory = async () => {
    if (!whisperContext) {
      Alert.alert("Release Memory", "No active Whisper context is loaded in memory.");
      return;
    }

    Alert.alert(
      "Release Model Context",
      "This will release the loaded Whisper model from RAM. You will need to re-initialize it to transcribe or translate. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Release",
          style: "destructive",
          onPress: () => {
            resetWhisperContext();
            Alert.alert("Released", "Whisper model memory has been freed.");
          },
        },
      ]
    );
  };

  const handleResetSettings = () => {
    Alert.alert(
      "Reset App Settings",
      "Are you sure you want to reset all configurations to default?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: () => {
            setVadEnabled(false);
            setHighQualityAudio(true);
            setUseThreads(true);
            Alert.alert("Reset Complete", "App settings have been restored to defaults.");
          },
        },
      ]
    );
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

        {/* Profile Card Header */}
        <View className="flex-row items-center bg-white rounded-2xl border border-[#e5e5ea] p-5 mb-7">
          <View className="w-[60px] h-[60px] rounded-full justify-center items-center mr-4 bg-[#0A84FF]">
            <Text className="text-[22px] font-bold text-white">WE</Text>
          </View>
          <View className="flex-1">
            <View className="flex-row items-center mb-1">
              <Text className="text-lg font-bold text-[#111111] mr-2">Whisper Explorer</Text>
              <View className="bg-[#5e5ce6]/10 py-0.5 px-1.5 rounded-md">
                <Text className="text-[10px] font-semibold text-[#5E5CE6]">Developer</Text>
              </View>
            </View>
            <Text className="text-xs text-[#666666]">local.ai@device.offline</Text>
          </View>
        </View>

        {/* Dynamic Statistics Grid */}
        <View className="mb-7">
          <Text className="text-xs font-semibold text-[#777777] uppercase tracking-[0.8px] mb-3">System Statistics</Text>
          <View className="flex-row flex-wrap -mx-1.5">
            
            <View className="bg-white border border-[#e5e5ea] rounded-2xl p-4 w-[47%] mx-1.5 mb-3 justify-between min-h-[110px]">
              <Ionicons name="folder-open" size={24} color={ACCENT_COLOR} />
              <Text className="text-[11px] font-semibold text-[#8e8e93] mt-2.5 mb-1">Models Cached</Text>
              <Text className="text-lg font-bold text-[#111111]">{cachedModelsCount}</Text>
            </View>

            <View className="bg-white border border-[#e5e5ea] rounded-2xl p-4 w-[47%] mx-1.5 mb-3 justify-between min-h-[110px]">
              <Ionicons name="hardware-chip" size={24} color={PURPLE_ACCENT} />
              <Text className="text-[11px] font-semibold text-[#8e8e93] mt-2.5 mb-1">Disk Usage</Text>
              <Text className="text-lg font-bold text-[#111111]">{formatMB(totalSizeBytes)}</Text>
            </View>

            <View className="bg-white border border-[#e5e5ea] rounded-2xl p-4 w-[47%] mx-1.5 mb-3 justify-between min-h-[110px]">
              <Ionicons
                name="heart-half"
                size={24}
                color={whisperContext ? "#34c759" : "#8e8e93"}
              />
              <Text className="text-[11px] font-semibold text-[#8e8e93] mt-2.5 mb-1">Memory RAM</Text>
              <Text
                className={`text-lg font-bold ${
                  whisperContext ? "text-[#34c759]" : "text-[#111111]"
                }`}
                style={{ fontSize: whisperContext ? 14 : 18 }}
              >
                {whisperContext ? "Active Model" : "Inactive"}
              </Text>
            </View>

            <View className="bg-white border border-[#e5e5ea] rounded-2xl p-4 w-[47%] mx-1.5 mb-3 justify-between min-h-[110px]">
              <Ionicons name="analytics" size={24} color="#ff9500" />
              <Text className="text-[11px] font-semibold text-[#8e8e93] mt-2.5 mb-1">Loaded Model</Text>
              <Text
                className="text-lg font-bold text-[#111111] capitalize"
                style={{ fontSize: currentModelId ? 13 : 18 }}
                numberOfLines={1}
              >
                {currentModelId || "None"}
              </Text>
            </View>

          </View>
        </View>

        {/* Whisper Configuration Settings */}
        <View className="mb-7">
          <Text className="text-xs font-semibold text-[#777777] uppercase tracking-[0.8px] mb-3">Whisper Engine Preferences</Text>
          <View className="bg-white rounded-2xl border border-[#e5e5ea] overflow-hidden">
            
            <View className="flex-row items-center justify-between p-4 border-b border-[#f2f2f7]">
              <View className="flex-1 pr-2.5">
                <Text className="text-[15px] font-semibold text-[#111111] mb-0.5">Voice Activity Detection (VAD)</Text>
                <Text className="text-xs text-[#8e8e93]">
                  Filter out silence before sending to Whisper.
                </Text>
              </View>
              <Switch
                value={vadEnabled}
                onValueChange={setVadEnabled}
                trackColor={{ false: "#d1d1d6", true: "#34c759" }}
                thumbColor={Platform.OS === "android" ? "#ffffff" : undefined}
              />
            </View>

            <View className="flex-row items-center justify-between p-4 border-b border-[#f2f2f7]">
              <View className="flex-1 pr-2.5">
                <Text className="text-[15px] font-semibold text-[#111111] mb-0.5">Multi-Threaded Decoding</Text>
                <Text className="text-xs text-[#8e8e93]">
                  Run transcription in parallel on 4 CPU threads.
                </Text>
              </View>
              <Switch
                value={useThreads}
                onValueChange={setUseThreads}
                trackColor={{ false: "#d1d1d6", true: "#34c759" }}
                thumbColor={Platform.OS === "android" ? "#ffffff" : undefined}
              />
            </View>

            <View className="flex-row items-center justify-between p-4">
              <View className="flex-1 pr-2.5">
                <Text className="text-[15px] font-semibold text-[#111111] mb-0.5">High Quality Recording</Text>
                <Text className="text-xs text-[#8e8e93]">
                  Use 16kHz 16-bit mono wav preset for voice inputs.
                </Text>
              </View>
              <Switch
                value={highQualityAudio}
                onValueChange={setHighQualityAudio}
                trackColor={{ false: "#d1d1d6", true: "#34c759" }}
                thumbColor={Platform.OS === "android" ? "#ffffff" : undefined}
              />
            </View>

          </View>
        </View>

        {/* RAM & App Maintenance Actions */}
        <View className="mb-7">
          <Text className="text-xs font-semibold text-[#777777] uppercase tracking-[0.8px] mb-3">System Maintenance</Text>
          <View className="bg-white rounded-2xl border border-[#e5e5ea] overflow-hidden">
            
            <TouchableOpacity className="flex-row items-center justify-between p-4 border-b border-[#f2f2f7]" onPress={handleReleaseMemory}>
              <View className="flex-row items-center">
                <Ionicons name="trash-outline" size={20} color="#ff3b30" />
                <Text className="text-[15px] font-semibold text-[#ff3b30] ml-3">
                  Release Loaded Whisper RAM
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8e8e93" />
            </TouchableOpacity>

            <TouchableOpacity className="flex-row items-center justify-between p-4" onPress={handleResetSettings}>
              <View className="flex-row items-center">
                <Ionicons name="refresh-outline" size={20} color="#8e8e93" />
                <Text className="text-[15px] font-semibold text-[#111111] ml-3">Reset Preferences to Default</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#8e8e93" />
            </TouchableOpacity>

          </View>
        </View>

        {/* Footer info */}
        <View className="mt-5 items-center">
          <Text className="text-[11px] text-[#8e8e93] mb-1">whisper.rn v0.6.0 · SDK 57</Text>
          <Text className="text-[11px] text-[#8e8e93] mb-1">Local Neural Offline Speech AI Engine</Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
