import React, { useLayoutEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import MiniPlayer from "../components/MiniPlayer";
import { usePlayer } from "../context/PlayerContext";
import { useDeletePlaylist, usePlaylist, useRemoveFromPlaylist, useUpdatePlaylist } from "../hooks/usePlaylists";
import { formatDuration, playlistSongToQueueItem } from "../utils/tracks";

export default function MyPlaylistScreen({ route, navigation }) {
  const { playlistId } = route.params || {};
  const { data: playlist, isLoading, error } = usePlaylist(playlistId);
  const { playTrack, currentSong, pendingTrack, isPlaying, togglePlayPause } = usePlayer();
  const updatePlaylist = useUpdatePlaylist();
  const deletePlaylist = useDeletePlaylist();
  const removeSong = useRemoveFromPlaylist();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");

  useLayoutEffect(() => {
    navigation.setOptions({ title: playlist?.name || "Playlist" });
  }, [navigation, playlist?.name]);

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <ActivityIndicator color="#1db954" />
      </SafeAreaView>
    );
  }
  if (error || !playlist) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        <Text style={styles.muted}>This playlist doesn't exist.</Text>
      </SafeAreaView>
    );
  }

  const songs = playlist.songs || [];
  const queueItems = songs.map(playlistSongToQueueItem);
  const activeId = pendingTrack?.songId || currentSong?.songId;
  const playingThis = songs.some((s) => s.songId === activeId);

  const play = (index) => playTrack({ ...queueItems[index], queueItems, index });
  const playAll = () => (playingThis ? togglePlayPause() : songs.length && play(0));

  const saveName = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    updatePlaylist.mutate({ id: playlist.id, name: trimmed }, { onSuccess: () => setEditing(false) });
  };

  const confirmDelete = () =>
    Alert.alert("Delete playlist", `Delete "${playlist.name}"? This can't be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deletePlaylist.mutate({ id: playlist.id }, { onSuccess: () => navigation.goBack() }),
      },
    ]);

  const confirmRemove = (song) =>
    Alert.alert("Remove song", `Remove "${song.name}" from this playlist?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => removeSong.mutate({ id: playlist.id, songId: song.songId }) },
    ]);

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <FlatList
        data={songs}
        keyExtractor={(s) => s.songId}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              {playlist.image ? (
                <Image source={{ uri: playlist.image }} style={styles.cover} />
              ) : (
                <View style={[styles.cover, styles.coverEmpty]}>
                  <Ionicons name="musical-notes" size={48} color="#666" />
                </View>
              )}
              {editing ? (
                <View style={styles.editRow}>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    autoFocus
                    maxLength={100}
                    style={styles.input}
                    onSubmitEditing={saveName}
                    returnKeyType="done"
                  />
                  <TouchableOpacity onPress={saveName} style={styles.saveBtn}>
                    <Text style={styles.saveText}>Save</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setEditing(false)} hitSlop={8}>
                    <Ionicons name="close" size={24} color="#aaa" />
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={styles.name}>{playlist.name}</Text>
              )}
              <Text style={styles.muted}>{songs.length} {songs.length === 1 ? "song" : "songs"}</Text>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity onPress={() => { setName(playlist.name); setEditing(true); }} hitSlop={8}>
                <Ionicons name="pencil" size={22} color="#bbb" />
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmDelete} hitSlop={8}>
                <Ionicons name="trash-outline" size={22} color="#bbb" />
              </TouchableOpacity>
              <View style={{ flex: 1 }} />
              <TouchableOpacity style={[styles.playAll, !songs.length && styles.disabled]} onPress={playAll} disabled={!songs.length}>
                <Ionicons name={playingThis && isPlaying ? "pause" : "play"} size={26} color="#000" style={!(playingThis && isPlaying) && { marginLeft: 3 }} />
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          <Text style={[styles.muted, styles.emptyText]}>
            No songs yet. Open a song in the player and tap + to add it here.
          </Text>
        }
        renderItem={({ item, index }) => {
          const active = item.songId === activeId;
          return (
            <TouchableOpacity style={styles.row} onPress={() => play(index)} onLongPress={() => confirmRemove(item)}>
              {item.image ? <Image source={{ uri: item.image }} style={styles.art} /> : <View style={styles.art} />}
              <View style={styles.meta}>
                <Text style={[styles.title, active && styles.active]} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {(item.artists || []).join(", ")}
                  {item.durationMs ? `  ·  ${formatDuration(item.durationMs)}` : ""}
                </Text>
              </View>
              <TouchableOpacity onPress={() => confirmRemove(item)} hitSlop={10}>
                <Ionicons name="ellipsis-vertical" size={18} color="#888" />
              </TouchableOpacity>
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
  header: { alignItems: "center", gap: 8 },
  cover: { width: 200, height: 200, borderRadius: 10, backgroundColor: "#222", marginBottom: 8 },
  coverEmpty: { alignItems: "center", justifyContent: "center" },
  name: { color: "#fff", fontSize: 26, fontWeight: "800", textAlign: "center" },
  editRow: { flexDirection: "row", alignItems: "center", gap: 10, alignSelf: "stretch" },
  input: { flex: 1, backgroundColor: "#222", color: "#fff", fontSize: 18, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  saveBtn: { backgroundColor: "#fff", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  saveText: { color: "#000", fontWeight: "700" },
  actions: { flexDirection: "row", alignItems: "center", gap: 20, marginVertical: 16 },
  playAll: { width: 54, height: 54, borderRadius: 27, backgroundColor: "#1db954", alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.4 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  art: { width: 50, height: 50, borderRadius: 6, backgroundColor: "#333" },
  meta: { flex: 1, marginHorizontal: 12 },
  title: { color: "#fff", fontSize: 15, fontWeight: "600" },
  active: { color: "#1db954" },
  muted: { color: "#999", fontSize: 13, marginTop: 2 },
  emptyText: { textAlign: "center", marginTop: 24, lineHeight: 20 },
});
