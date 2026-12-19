import React from "react";
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import MiniPlayer from "../components/MiniPlayer";
import { useAuth } from "../context/AuthContext";
import { usePlayer } from "../context/PlayerContext";
import { useAllSongs } from "../hooks/usePlaylists";
import { libraryTrackToQueueItem } from "../utils/tracks";

// Every song stored on Cloudinary. Admins only (the API enforces it too).
export default function AllSongsScreen({ navigation }) {
  const { isAdmin } = useAuth();
  const { playTrack, currentSong, pendingTrack } = usePlayer();
  const { data: songs = [], isLoading, error, refetch, isRefetching } = useAllSongs();
  const activeId = pendingTrack?.songId || currentSong?.songId;

  if (!isAdmin) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <Text style={styles.muted}>This page is for admins only.</Text>
      </SafeAreaView>
    );
  }

  const queueItems = songs.map(libraryTrackToQueueItem).filter((q) => q.songId);
  const play = (index) => {
    const item = queueItems[index];
    playTrack({ ...item, queueItems, index });
  };

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <FlatList
        data={queueItems}
        keyExtractor={(item) => item.songId}
        contentContainerStyle={styles.list}
        refreshing={isRefetching}
        onRefresh={refetch}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <Ionicons name="cloud" size={30} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>All songs</Text>
              <Text style={styles.muted}>Admin · {songs.length} songs on Cloudinary</Text>
            </View>
            <TouchableOpacity style={styles.playAll} onPress={() => queueItems.length && play(0)}>
              <Ionicons name="play" size={24} color="#000" style={{ marginLeft: 3 }} />
            </TouchableOpacity>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <ActivityIndicator color="#1db954" style={{ marginTop: 30 }} />
          ) : (
            <Text style={[styles.muted, styles.centerText]}>
              {error ? "Couldn't load songs." : "No songs on Cloudinary yet."}
            </Text>
          )
        }
        renderItem={({ item, index }) => {
          const active = item.songId === activeId;
          return (
            <TouchableOpacity style={styles.row} onPress={() => play(index)}>
              {item.image ? <Image source={{ uri: item.image }} style={styles.art} /> : <View style={styles.art} />}
              <View style={styles.meta}>
                <Text style={[styles.title, active && styles.active]} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.muted} numberOfLines={1}>{item.artist}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
      <MiniPlayer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0b0b" },
  center: { alignItems: "center", justifyContent: "center" },
  list: { padding: 16, paddingBottom: 120 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 },
  headerIcon: { width: 64, height: 64, borderRadius: 10, backgroundColor: "#3b5bdb", alignItems: "center", justifyContent: "center" },
  headerTitle: { color: "#fff", fontSize: 24, fontWeight: "800" },
  playAll: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#1db954", alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  art: { width: 50, height: 50, borderRadius: 6, backgroundColor: "#333" },
  meta: { flex: 1, marginLeft: 12 },
  title: { color: "#fff", fontSize: 15, fontWeight: "600" },
  active: { color: "#1db954" },
  muted: { color: "#999", fontSize: 13, marginTop: 2 },
  centerText: { textAlign: "center", marginTop: 30 },
});
