import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import client from "../api/client";
import { usePlayer } from "../context/PlayerContext";
import { useAuth } from "../context/AuthContext";
import MiniPlayer from "../components/MiniPlayer";

export default function SearchScreen({ navigation, route }) {
  const [query, setQuery] = useState("");
  const [tracks, setTracks] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { playTrack } = usePlayer();
  const { logout, user } = useAuth();

  const onSearch = async (searchTerm = query) => {
    const q = typeof searchTerm === "string" ? searchTerm.trim() : "";
    if (!q) return;
    setQuery(q);
    setLoading(true);
    setError(null);
    try {
      const res = await client.get("/api/search", { params: { query: q } });
      const data = res.data || {};
      setTracks(data?.tracks?.items || []);
      setPlaylists((data?.playlists?.items || []).filter(Boolean));
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Search failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialQuery = route.params?.initialQuery;
    if (initialQuery) {
      onSearch(initialQuery);
      navigation.setParams({ initialQuery: undefined });
    }
  }, [route.params?.initialQuery]);

  const onPlayTrack = (item, index) => {
    const queueItems = tracks.map((t) => ({
      songId: t.id,
      songUrl: t.external_urls?.spotify,
      title: t.name,
      image: t.album?.images?.[0]?.url,
      artist: t.artists?.[0]?.name,
    }));
    playTrack({
      songId: item.id,
      songUrl: item.external_urls?.spotify,
      queueItems,
      index,
    });
  };

  const renderTrack = ({ item, index }) => {
    const image = item?.album?.images?.[0]?.url;
    const artist = (item?.artists || []).map((a) => a.name).filter(Boolean).join(", ");
    return (
      <TouchableOpacity style={styles.row} onPress={() => onPlayTrack(item, index)}>
        {image ? <Image source={{ uri: image }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>{artist}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderPlaylist = ({ item }) => {
    const image = item?.images?.[0]?.url;
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => navigation.navigate("Playlist", { playlistId: item.id, name: item.name, image })}
      >
        {image ? <Image source={{ uri: image }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={1}>{item.name || "Playlist"}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>Playlist</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>Search</Text>
          <Text style={styles.userText}>{user?.name || user?.email || ""}</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => navigation.navigate("Dashboard")}>
            <Text style={styles.homeLink}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={logout}>
            <Text style={styles.logout}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.input}
          placeholder="Search songs..."
          placeholderTextColor="#888"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => onSearch()}
          returnKeyType="search"
        />
        <TouchableOpacity style={styles.searchBtn} onPress={() => onSearch()}>
          <Text style={styles.searchBtnText}>Go</Text>
        </TouchableOpacity>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {loading ? <ActivityIndicator color="#1db954" style={{ marginTop: 16 }} /> : null}

      <FlatList
        data={tracks}
        keyExtractor={(item, idx) => `t-${item.id}-${idx}`}
        renderItem={renderTrack}
        ListHeaderComponent={tracks.length ? <Text style={styles.section}>Songs</Text> : null}
        ListFooterComponent={
          <View style={{ paddingBottom: 100 }}>
            {playlists.length ? <Text style={styles.section}>Playlists</Text> : null}
            {playlists.map((p, idx) => (
              <View key={`p-${p.id}-${idx}`}>{renderPlaylist({ item: p })}</View>
            ))}
            {!loading && !tracks.length && !playlists.length ? (
              <Text style={styles.empty}>Search for a song to get started.</Text>
            ) : null}
          </View>
        }
      />

      <MiniPlayer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0b0b", paddingHorizontal: 16, paddingTop: 8 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14, marginTop: 8 },
  heading: { color: "#fff", fontSize: 28, fontWeight: "700" },
  userText: { color: "#aaa", marginTop: 2, fontSize: 12 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 16 },
  homeLink: { color: "#1db954", fontWeight: "700" },
  logout: { color: "#ff6b6b", fontWeight: "600" },
  searchRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  input: {
    flex: 1,
    backgroundColor: "#181818",
    color: "#fff",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  searchBtn: { backgroundColor: "#1db954", paddingHorizontal: 16, borderRadius: 10, justifyContent: "center" },
  searchBtnText: { color: "#000", fontWeight: "700" },
  section: { color: "#fff", fontSize: 20, fontWeight: "700", marginTop: 14, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  art: { width: 52, height: 52, borderRadius: 6, backgroundColor: "#333" },
  artPlaceholder: { backgroundColor: "#333" },
  meta: { flex: 1, marginLeft: 12 },
  title: { color: "#fff", fontSize: 15, fontWeight: "500" },
  subtitle: { color: "#aaa", fontSize: 13, marginTop: 2 },
  error: { color: "#ff6b6b", marginTop: 8 },
  empty: { color: "#777", textAlign: "center", marginTop: 40 },
});


