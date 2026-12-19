import React, { useState } from "react";
import { ActivityIndicator, Dimensions, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNowPlaying } from "../hooks/useNowPlaying";
import LyricsView from "../components/LyricsView";
import SeekBar from "../components/SeekBar";
import AddToPlaylistSheet from "../components/AddToPlaylistSheet";

const ART_SIZE = Math.min(Dimensions.get("window").width - 56, 360);

export default function NowPlayingScreen({ navigation }) {
  const {
    currentSong,
    shown,
    hasSong,
    isPlaying,
    isLoading,
    positionMs,
    durationMs,
    togglePlayPause,
    playNext,
    playPrev,
    seekTo,
    getCurrentTimeSec,
    queue,
    currentIndex,
    error,
  } = useNowPlaying();
  const [showLyrics, setShowLyrics] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  if (!hasSong) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <Ionicons name="musical-notes-outline" size={48} color="#555" />
        <Text style={styles.empty}>No song playing</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.emptyBtn}>
          <Text style={styles.emptyBtnText}>Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const hasNext = currentIndex >= 0 && currentIndex < queue.length - 1;
  const hasPrev = currentIndex > 0;
  const onPrev = () => (positionMs > 3000 || !hasPrev ? seekTo(0) : playPrev());

  return (
    <View style={styles.container}>
      {shown.image ? <Image source={{ uri: shown.image }} style={StyleSheet.absoluteFill} blurRadius={40} /> : null}
      <View style={[StyleSheet.absoluteFill, styles.shade]} />

      <SafeAreaView style={styles.safe} edges={["top", "bottom", "left", "right"]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={10}>
            <Ionicons name="chevron-down" size={30} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerText}>NOW PLAYING</Text>
          <TouchableOpacity onPress={() => setShowLyrics((v) => !v)} hitSlop={10}>
            <Ionicons name="mic" size={24} color={showLyrics ? "#1db954" : "#fff"} />
          </TouchableOpacity>
        </View>

        <View style={styles.middle}>
          {showLyrics && currentSong && !isLoading ? (
            <View style={styles.lyrics}>
              <LyricsView songId={currentSong.songId} getTimeSec={getCurrentTimeSec} onSeek={seekTo} />
            </View>
          ) : (
            <View>
              {shown.image ? (
                <Image source={{ uri: shown.image }} style={[styles.art, isLoading && styles.dim]} />
              ) : (
                <View style={[styles.art, styles.artPlaceholder]}>
                  <Ionicons name="musical-note" size={64} color="#666" />
                </View>
              )}
              {isLoading ? <ActivityIndicator size="large" color="#fff" style={StyleSheet.absoluteFill} /> : null}
            </View>
          )}
        </View>

        <View style={styles.bottom}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>{shown.title || "Loading song…"}</Text>
              <Text style={[styles.artist, isLoading && styles.loadingText]} numberOfLines={1}>
                {isLoading ? "Loading…" : shown.artist}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setSheetOpen(true)}
              disabled={!currentSong || isLoading}
              hitSlop={10}
              accessibilityLabel="Add to playlist"
            >
              <Ionicons name="add-circle-outline" size={30} color={currentSong && !isLoading ? "#fff" : "#666"} />
            </TouchableOpacity>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <SeekBar positionMs={isLoading ? 0 : positionMs} durationMs={isLoading ? 0 : durationMs} onSeek={seekTo} disabled={isLoading} />

          <View style={styles.controls}>
            <TouchableOpacity onPress={() => seekTo(Math.max(0, positionMs - 10000))} disabled={isLoading} hitSlop={8}>
              <Ionicons name="play-back" size={26} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity onPress={onPrev} disabled={isLoading} hitSlop={8}>
              <Ionicons name="play-skip-back" size={32} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.playBtn} onPress={togglePlayPause} disabled={isLoading}>
              {isLoading ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Ionicons name={isPlaying ? "pause" : "play"} size={34} color="#000" style={!isPlaying && { marginLeft: 4 }} />
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={playNext} disabled={!hasNext || isLoading} hitSlop={8}>
              <Ionicons name="play-skip-forward" size={32} color={hasNext ? "#fff" : "#666"} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => seekTo(Math.min(durationMs, positionMs + 10000))} disabled={isLoading} hitSlop={8}>
              <Ionicons name="play-forward" size={26} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>

      <AddToPlaylistSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        songId={currentSong?.songId}
        songDetails={currentSong?.songDetails}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0b0b" },
  center: { alignItems: "center", justifyContent: "center", gap: 12 },
  shade: { backgroundColor: "rgba(0,0,0,0.55)" },
  safe: { flex: 1, paddingHorizontal: 24 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8 },
  headerText: { color: "rgba(255,255,255,0.75)", fontSize: 11, fontWeight: "700", letterSpacing: 2 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center" },
  lyrics: { alignSelf: "stretch", flex: 1, paddingVertical: 8 },
  art: { width: ART_SIZE, height: ART_SIZE, borderRadius: 14, backgroundColor: "#222" },
  artPlaceholder: { alignItems: "center", justifyContent: "center" },
  dim: { opacity: 0.5 },
  bottom: { paddingBottom: 18 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
  title: { color: "#fff", fontSize: 22, fontWeight: "800" },
  artist: { color: "rgba(255,255,255,0.7)", fontSize: 15, marginTop: 4 },
  loadingText: { color: "#1db954" },
  error: { color: "#ff6b6b", marginBottom: 8 },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  playBtn: { width: 70, height: 70, borderRadius: 35, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  empty: { color: "#aaa", fontSize: 16 },
  emptyBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: "#444" },
  emptyBtnText: { color: "#fff" },
});
