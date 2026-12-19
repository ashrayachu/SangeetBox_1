import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAddToPlaylist, useCreatePlaylist, usePlaylists } from "../hooks/usePlaylists";

// Bottom sheet: add a song to one of the user's playlists, or to a new one.
export default function AddToPlaylistSheet({ visible, onClose, songId, songDetails }) {
  const { data: playlists = [], isLoading } = usePlaylists();
  const addSong = useAddToPlaylist();
  const createPlaylist = useCreatePlaylist();
  const [name, setName] = useState("");
  const [added, setAdded] = useState(null);

  const add = (id) =>
    addSong.mutate(
      { id, songId, songDetails },
      {
        onSuccess: (p) => {
          setAdded(p.name);
          setTimeout(() => {
            setAdded(null);
            onClose();
          }, 700);
        },
      }
    );

  const createAndAdd = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    createPlaylist.mutate({ name: trimmed }, { onSuccess: (p) => { setName(""); add(p.id); } });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.heading}>{added ? `Added to "${added}"` : "Add to playlist"}</Text>

        <View style={styles.newRow}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="New playlist name"
            placeholderTextColor="#777"
            maxLength={100}
            style={styles.input}
            onSubmitEditing={createAndAdd}
            returnKeyType="done"
          />
          <TouchableOpacity style={[styles.createBtn, !name.trim() && styles.disabled]} disabled={!name.trim()} onPress={createAndAdd}>
            <Ionicons name="add" size={22} color="#000" />
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <ActivityIndicator color="#1db954" style={{ marginVertical: 20 }} />
        ) : (
          <FlatList
            data={playlists}
            keyExtractor={(p) => p.id}
            style={{ maxHeight: 320 }}
            ListEmptyComponent={<Text style={styles.empty}>No playlists yet. Create one above.</Text>}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.row} onPress={() => add(item.id)} disabled={addSong.isPending}>
                <View style={styles.cover}>
                  <Ionicons name="musical-notes" size={18} color="#bbb" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.rowSub}>{item.songCount} songs</Text>
                </View>
                <Ionicons name="add-circle-outline" size={24} color="#aaa" />
              </TouchableOpacity>
            )}
          />
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { backgroundColor: "#1a1a1a", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, paddingBottom: 34 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: "#444", marginBottom: 14 },
  heading: { color: "#fff", fontSize: 18, fontWeight: "700", marginBottom: 14 },
  newRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  input: { flex: 1, backgroundColor: "#262626", color: "#fff", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  createBtn: { backgroundColor: "#1db954", borderRadius: 10, width: 46, alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.4 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 10, gap: 12 },
  cover: { width: 44, height: 44, borderRadius: 6, backgroundColor: "#2a2a2a", alignItems: "center", justifyContent: "center" },
  rowTitle: { color: "#fff", fontSize: 15, fontWeight: "600" },
  rowSub: { color: "#999", fontSize: 12, marginTop: 2 },
  empty: { color: "#888", textAlign: "center", marginVertical: 18 },
});
