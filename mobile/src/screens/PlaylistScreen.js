import React, { useEffect, useState } from "react";
import { View, Text, FlatList, Image, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import client from "../api/client";
import { usePlayer } from "../context/PlayerContext";
import MiniPlayer from "../components/MiniPlayer";

export default function PlaylistScreen({ route, navigation }) {
  const { playlistId, name, image } = route.params || {};
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { playTrack } = usePlayer();

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await client.get("/api/playlist", { params: { playlistId } });
        const payload = res.data?.data;
        // spotify81 playlist_tracks shape can vary; handle common cases
        const list = Array.isArray(payload?.items) ? payload.items : Array.isArray(payload) ? payload : [];
        setItems(list);
      } catch (e) {
        setError(e?.response?.data?.message || e?.message || "Failed to load playlist");
      } finally {
        setLoading(false);
      }
    })();
  }, [playlistId]);

  const toTrack = (item) => {
    // handle shapes: { track: {...} } or direct track-like object
    const t = item?.track || item?.data || item;
    const id = t?.id || t?.track?.id;
    const songUrl = t?.external_urls?.spotify || (id ? `https://open.spotify.com/track/${id}` : null);
    const title = t?.name || t?.track?.name || "Unknown";
    const img = t?.album?.images?.[0]?.url || t?.albumOfTrack?.coverArt?.sources?.[0]?.url || image;
    const artist = t?.artists?.[0]?.name || t?.artists?.items?.[0]?.profile?.name || "";
    return { songId: id, songUrl, title, image: img, artist };
  };

  const onPlay = (item, index) => {
    const queueItems = items.map(toTrack).filter((t) => t.songId && t.songUrl);
    const t = toTrack(item);
    if (!t.songId || !t.songUrl) return;
    const actualIndex = queueItems.findIndex((q) => q.songId === t.songId);
    playTrack({ songId: t.songId, songUrl: t.songUrl, queueItems, index: actualIndex >= 0 ? actualIndex : index });
  };

  const renderItem = ({ item, index }) => {
    const t = toTrack(item);
    return (
      <TouchableOpacity style={styles.row} onPress={() => onPlay(item, index)}>
        {t.image ? <Image source={{ uri: t.image }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={1}>{t.title}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>{t.artist}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <View style={styles.header}>
        {image ? <Image source={{ uri: image }} style={styles.headerArt} /> : <View style={[styles.headerArt, styles.artPlaceholder]} />}
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.playlistName} numberOfLines={2}>{name || "Playlist"}</Text>
          <Text style={styles.count}>{items.length} items</Text>
        </View>
      </View>

      {loading ? <ActivityIndicator color="#1db954" style={{ marginTop: 20 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        data={items}
        keyExtractor={(_, idx) => `pl-${idx}`}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 110 }}
        ListEmptyComponent={!loading ? <Text style={styles.empty}>No tracks found.</Text> : null}
      />
      <MiniPlayer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0b0b", paddingHorizontal: 16 },
  header: { flexDirection: "row", alignItems: "center", marginVertical: 16 },
  headerArt: { width: 90, height: 90, borderRadius: 8, backgroundColor: "#333" },
  playlistName: { color: "#fff", fontSize: 22, fontWeight: "700" },
  count: { color: "#aaa", marginTop: 6 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  art: { width: 52, height: 52, borderRadius: 6, backgroundColor: "#333" },
  artPlaceholder: { backgroundColor: "#333" },
  meta: { flex: 1, marginLeft: 12 },
  title: { color: "#fff", fontSize: 15, fontWeight: "500" },
  subtitle: { color: "#aaa", fontSize: 13, marginTop: 2 },
  error: { color: "#ff6b6b", marginTop: 10 },
  empty: { color: "#777", textAlign: "center", marginTop: 40 },
});
