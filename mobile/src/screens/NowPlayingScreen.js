import React, { useState } from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { usePlayer } from "../context/PlayerContext";
import LyricsView from "../components/LyricsView";

function formatTime(ms) {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export default function NowPlayingScreen() {
  const { currentSong, isPlaying, isLoading, positionMs, durationMs, togglePlayPause, playNext, playPrev, seekTo, getCurrentTimeSec, error } = usePlayer();
  const [showLyrics, setShowLyrics] = useState(false);

  if (!currentSong) {
    return (
      <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
        <Text style={styles.empty}>No song playing</Text>
      </SafeAreaView>
    );
  }

  const title = currentSong?.songDetails?.name || currentSong?.name || "Unknown";
  const artist = (currentSong?.songDetails?.artists || []).map((a) => a.name).join(", ");
  const image = currentSong?.songDetails?.album?.images?.[0]?.url;
  const progress = durationMs ? Math.min(1, positionMs / durationMs) : 0;

  const onSeekBy = (deltaMs) => {
    const next = Math.max(0, Math.min(durationMs || 0, positionMs + deltaMs));
    seekTo(next);
  };

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <View style={styles.card}>
        {showLyrics ? (
          <View style={styles.lyrics}>
            <LyricsView songId={currentSong?.songId} getTimeSec={getCurrentTimeSec} onSeek={seekTo} />
          </View>
        ) : image ? (
          <Image source={{ uri: image }} style={styles.art} />
        ) : (
          <View style={[styles.art, styles.artPlaceholder]} />
        )}
        <Text style={styles.title} numberOfLines={2}>{title}</Text>
        <Text style={styles.artist} numberOfLines={1}>{artist}</Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.progressWrap}>
          <View style={styles.progressBg}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.time}>{formatTime(positionMs)}</Text>
            <Text style={styles.time}>{formatTime(durationMs)}</Text>
          </View>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity style={styles.smallBtn} onPress={() => onSeekBy(-10000)}>
            <Text style={styles.smallBtnText}>-10s</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.smallBtn} onPress={playPrev}>
            <Text style={styles.smallBtnText}>Prev</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.playBtn} onPress={togglePlayPause} disabled={isLoading}>
            <Text style={styles.playBtnText}>{isLoading ? "..." : isPlaying ? "Pause" : "Play"}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.smallBtn} onPress={playNext}>
            <Text style={styles.smallBtnText}>Next</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.smallBtn} onPress={() => onSeekBy(10000)}>
            <Text style={styles.smallBtnText}>+10s</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={[styles.lyricsBtn, showLyrics && styles.lyricsBtnOn]} onPress={() => setShowLyrics((v) => !v)}>
          <Text style={[styles.lyricsBtnText, showLyrics && styles.lyricsBtnTextOn]}>Lyrics</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0b0b", padding: 20 },
  card: { flex: 1, alignItems: "center", justifyContent: "center" },
  art: { width: 300, height: 300, borderRadius: 12, backgroundColor: "#222", marginBottom: 24 },
  artPlaceholder: { backgroundColor: "#333" },
  lyrics: { width: "100%", flex: 1, maxHeight: 360, marginBottom: 16 },
  lyricsBtn: { marginTop: 18, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: "#1db954" },
  lyricsBtnOn: { backgroundColor: "#1db954" },
  lyricsBtnText: { color: "#1db954", fontWeight: "700" },
  lyricsBtnTextOn: { color: "#000" },
  title: { color: "#fff", fontSize: 24, fontWeight: "700", textAlign: "center" },
  artist: { color: "#aaa", fontSize: 15, marginTop: 8, textAlign: "center" },
  progressWrap: { width: "100%", marginTop: 28 },
  progressBg: { height: 6, backgroundColor: "#333", borderRadius: 4, overflow: "hidden" },
  progressFill: { height: 6, backgroundColor: "#1db954" },
  timeRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  time: { color: "#aaa", fontSize: 12 },
  controls: { flexDirection: "row", alignItems: "center", marginTop: 28, gap: 8 },
  playBtn: { backgroundColor: "#1db954", paddingVertical: 14, paddingHorizontal: 24, borderRadius: 30, marginHorizontal: 6 },
  playBtnText: { color: "#000", fontWeight: "800", fontSize: 16 },
  smallBtn: { paddingVertical: 10, paddingHorizontal: 10 },
  smallBtnText: { color: "#fff", fontWeight: "600" },
  empty: { color: "#fff", textAlign: "center", marginTop: 40 },
  error: { color: "#ff6b6b", marginTop: 10, textAlign: "center" },
});
