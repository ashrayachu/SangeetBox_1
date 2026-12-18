import React from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { usePlayer } from "../context/PlayerContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function MiniPlayer({ navigation }) {
  const { currentSong, isPlaying, isLoading, togglePlayPause } = usePlayer();
  // Absolutely positioned views ignore the SafeAreaView padding, so add the bottom inset here.
  const insets = useSafeAreaInsets();
  if (!currentSong) return null;

  const title = currentSong?.songDetails?.name || currentSong?.name || "Unknown";
  const artist = currentSong?.songDetails?.artists?.[0]?.name || "";
  const image = currentSong?.songDetails?.album?.images?.[0]?.url;

  return (
    <TouchableOpacity style={[styles.container, { bottom: 16 + insets.bottom }]} activeOpacity={0.9} onPress={() => navigation.navigate("NowPlaying")}>
      {image ? <Image source={{ uri: image }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
      <View style={styles.meta}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        <Text style={styles.artist} numberOfLines={1}>{artist}</Text>
      </View>
      <TouchableOpacity style={styles.control} onPress={togglePlayPause} disabled={isLoading}>
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.controlText}>{isPlaying ? "Pause" : "Play"}</Text>
        )}
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 16,
    backgroundColor: "#1f1f1f",
    borderRadius: 14,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#333",
  },
  art: { width: 48, height: 48, borderRadius: 8, backgroundColor: "#333" },
  artPlaceholder: { backgroundColor: "#333" },
  meta: { flex: 1, marginHorizontal: 10 },
  title: { color: "#fff", fontWeight: "600", fontSize: 14 },
  artist: { color: "#aaa", fontSize: 12, marginTop: 2 },
  control: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "#1db954", borderRadius: 8, minWidth: 64, alignItems: "center" },
  controlText: { color: "#000", fontWeight: "700" },
});
