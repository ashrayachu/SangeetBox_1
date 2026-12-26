import React from "react";
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNowPlaying } from "../hooks/useNowPlaying";
import { usePlayer } from "../context/PlayerContext";

// Floating player at the bottom of a screen. Appears the moment a song is tapped,
// with a spinner until its audio is ready. While another device plays, it shows
// that device's song with "Playing on <device>" and a button to play it here.
export default function MiniPlayer({ navigation }) {
  const {
    shown,
    hasSong,
    isPlaying,
    isLoading,
    togglePlayPause,
    playNext,
    queue,
    currentIndex,
    positionMs,
    durationMs,
    remoteMode,
    remoteLabel,
    remote,
    playHere,
  } = useNowPlaying();
  const { notice } = usePlayer();
  // Absolutely positioned views ignore the SafeAreaView padding, so add the bottom inset here.
  const insets = useSafeAreaInsets();
  if (!hasSong && !notice) return null;
  if (!hasSong) {
    return (
      <View style={[styles.container, styles.noticeOnly, { bottom: 12 + insets.bottom }]}>
        <Text style={styles.noticeText}>{notice}</Text>
      </View>
    );
  }

  const progress = durationMs && !isLoading ? Math.min(1, positionMs / durationMs) : 0;
  const hasNext = !remoteMode && currentIndex >= 0 && currentIndex < queue.length - 1;

  return (
    <TouchableOpacity
      style={[styles.container, { bottom: 12 + insets.bottom }]}
      activeOpacity={0.95}
      onPress={() => navigation.navigate("NowPlaying")}
    >
      <View style={styles.row}>
        <View>
          {shown.image ? (
            <Image source={{ uri: shown.image }} style={[styles.art, isLoading && styles.dim]} />
          ) : (
            <View style={[styles.art, styles.artPlaceholder]}>
              <Ionicons name="musical-note" size={20} color="#888" />
            </View>
          )}
          {isLoading ? <ActivityIndicator color="#fff" style={StyleSheet.absoluteFill} /> : null}
        </View>
        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={1}>{shown.title || "Loading song…"}</Text>
          <Text style={[styles.artist, isLoading && styles.loadingText]} numberOfLines={1}>
            {isLoading ? "Loading…" : shown.artist}
          </Text>
        </View>
        <TouchableOpacity style={styles.iconBtn} onPress={togglePlayPause} disabled={isLoading} hitSlop={8}>
          <Ionicons name={isPlaying ? "pause" : "play"} size={26} color={isLoading ? "#666" : "#fff"} />
        </TouchableOpacity>
        {remoteMode ? (
          !remote?.thisDevice && (
            <TouchableOpacity style={styles.iconBtn} onPress={playHere} hitSlop={8} accessibilityLabel="Play on this phone">
              <Ionicons name="phone-portrait-outline" size={22} color="#1db954" />
            </TouchableOpacity>
          )
        ) : (
          <TouchableOpacity style={styles.iconBtn} onPress={playNext} disabled={!hasNext || isLoading} hitSlop={8}>
            <Ionicons name="play-skip-forward" size={22} color={hasNext && !isLoading ? "#fff" : "#555"} />
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>
      {notice ? (
        <View style={styles.noticeStrip}>
          <Ionicons name="alert-circle" size={12} color="#000" />
          <Text style={styles.remoteText} numberOfLines={2}>{notice}</Text>
        </View>
      ) : null}
      {remoteMode ? (
        <View style={styles.remoteStrip}>
          <Ionicons name="volume-medium" size={12} color="#000" />
          <Text style={styles.remoteText} numberOfLines={1}>{remoteLabel}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 10,
    right: 10,
    backgroundColor: "#262626",
    borderRadius: 12,
    overflow: "hidden",
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  row: { flexDirection: "row", alignItems: "center", padding: 8 },
  art: { width: 44, height: 44, borderRadius: 6, backgroundColor: "#333" },
  artPlaceholder: { alignItems: "center", justifyContent: "center" },
  dim: { opacity: 0.5 },
  meta: { flex: 1, marginHorizontal: 10 },
  title: { color: "#fff", fontWeight: "600", fontSize: 14 },
  artist: { color: "#aaa", fontSize: 12, marginTop: 2 },
  loadingText: { color: "#1db954" },
  iconBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  progressTrack: { height: 2, backgroundColor: "rgba(255,255,255,0.12)" },
  progressFill: { height: 2, backgroundColor: "#fff" },
  remoteStrip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#1db954", paddingHorizontal: 10, paddingVertical: 3 },
  noticeStrip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#f5a623", paddingHorizontal: 10, paddingVertical: 4 },
  noticeOnly: { padding: 12 },
  noticeText: { color: "#fff", fontSize: 13 },
  remoteText: { color: "#000", fontSize: 11, fontWeight: "700", flexShrink: 1 },
});
