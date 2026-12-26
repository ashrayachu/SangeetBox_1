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
    karaokeOn,
    stems,
    stemsError,
    toggleKaraoke,
    remoteMode,
    remoteLabel,
    remote,
    playHere,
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

  // While another device plays, this screen is a remote: play/pause control that
  // device, "Play on this phone" moves the song here. Lyrics, karaoke and the
  // queue buttons need the song playing here.
  const local = !remoteMode;
  const hasNext = local && currentIndex >= 0 && currentIndex < queue.length - 1;
  const hasPrev = local && currentIndex > 0;
  const onPrev = () => (positionMs > 3000 || !hasPrev ? seekTo(0) : playPrev());

  // Karaoke status line: the AI instrumental replaces the original once it's ready.
  const stemsPending = stems.status === "queued" || stems.status === "processing";
  let karaokeStatus = null;
  if (karaokeOn) {
    if (stemsError) karaokeStatus = stemsError;
    else if (stems.status === "ready") karaokeStatus = "AI vocals removed";
    else if (stemsPending || stems.status === "none") karaokeStatus = "Preparing AI karaoke…";
    else if (stems.status === "failed") karaokeStatus = "AI karaoke failed for this song";
  }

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
          <TouchableOpacity onPress={() => setShowLyrics((v) => !v)} hitSlop={10} disabled={!local}>
            <Ionicons name="mic" size={24} color={!local ? "#666" : showLyrics ? "#1db954" : "#fff"} />
          </TouchableOpacity>
        </View>

        <View style={styles.middle}>
          {showLyrics && local && currentSong && !isLoading ? (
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
              disabled={!local || !currentSong || isLoading}
              hitSlop={10}
              accessibilityLabel="Add to playlist"
            >
              <Ionicons name="add-circle-outline" size={30} color={local && currentSong && !isLoading ? "#fff" : "#666"} />
            </TouchableOpacity>
          </View>

          {error && local ? <Text style={styles.error}>{error}</Text> : null}

          {remoteMode ? (
            <View style={styles.remoteRow}>
              <View style={styles.remoteLabelRow}>
                <Ionicons name="volume-medium" size={16} color="#1db954" />
                <Text style={styles.remoteLabel} numberOfLines={1}>{remoteLabel}</Text>
              </View>
              {!remote?.thisDevice ? (
                <TouchableOpacity onPress={playHere} style={styles.playHereBtn} accessibilityLabel="Play on this phone">
                  <Ionicons name="phone-portrait-outline" size={14} color="#000" />
                  <Text style={styles.playHereText}>Play here</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
          <View style={styles.karaokeRow}>
            <TouchableOpacity
              onPress={toggleKaraoke}
              disabled={!currentSong || isLoading}
              style={[styles.karaokeBtn, karaokeOn && styles.karaokeBtnOn]}
              accessibilityLabel={karaokeOn ? "Turn karaoke off" : "Turn karaoke on"}
            >
              <Ionicons name="mic-off" size={14} color={karaokeOn ? "#000" : "#fff"} />
              <Text style={[styles.karaokeText, karaokeOn && styles.karaokeTextOn]}>
                Karaoke {karaokeOn ? "on" : "off"}
              </Text>
            </TouchableOpacity>
            {karaokeStatus ? (
              <View style={styles.karaokeStatusRow}>
                {karaokeOn && stems.status !== "ready" && stems.status !== "failed" && !stemsError ? (
                  <ActivityIndicator size="small" color="#1db954" />
                ) : null}
                <Text style={styles.karaokeStatus} numberOfLines={1}>{karaokeStatus}</Text>
              </View>
            ) : null}
          </View>
          )}

          <SeekBar
            positionMs={isLoading ? 0 : positionMs}
            durationMs={isLoading ? 0 : durationMs}
            onSeek={seekTo}
            disabled={isLoading || !local}
          />

          <View style={styles.controls}>
            <TouchableOpacity onPress={() => seekTo(Math.max(0, positionMs - 10000))} disabled={isLoading || !local} hitSlop={8}>
              <Ionicons name="play-back" size={26} color={local ? "#fff" : "#666"} />
            </TouchableOpacity>
            <TouchableOpacity onPress={onPrev} disabled={isLoading || !local} hitSlop={8}>
              <Ionicons name="play-skip-back" size={32} color={local ? "#fff" : "#666"} />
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
            <TouchableOpacity onPress={() => seekTo(Math.min(durationMs, positionMs + 10000))} disabled={isLoading || !local} hitSlop={8}>
              <Ionicons name="play-forward" size={26} color={local ? "#fff" : "#666"} />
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
  karaokeRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  karaokeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
  },
  karaokeBtnOn: { backgroundColor: "#1db954", borderColor: "#1db954" },
  karaokeText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  karaokeTextOn: { color: "#000" },
  karaokeStatusRow: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  karaokeStatus: { color: "#1db954", fontSize: 13, flexShrink: 1 },
  remoteRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 },
  remoteLabelRow: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  remoteLabel: { color: "#1db954", fontSize: 14, fontWeight: "700", flexShrink: 1 },
  playHereBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#1db954",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  playHereText: { color: "#000", fontSize: 13, fontWeight: "700" },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  playBtn: { width: 70, height: 70, borderRadius: 35, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  empty: { color: "#aaa", fontSize: 16 },
  emptyBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: "#444" },
  emptyBtnText: { color: "#fff" },
});
