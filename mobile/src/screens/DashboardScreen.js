import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MiniPlayer from "../components/MiniPlayer";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";
import { usePlayer } from "../context/PlayerContext";

const categories = [
  { id: "trending", title: "Trending", color: "#a52f25" },
  { id: "malayalam", title: "Malayalam", color: "#6248a9" },
  { id: "english", title: "English", color: "#254176" },
  { id: "tamil", title: "Tamil", color: "#a92d68" },
  { id: "hindi", title: "Hindi", color: "#a92a2a" },
  { id: "kpop", title: "K-Pop", color: "#81358a" },
];

export default function DashboardScreen({ navigation }) {
  const { user, logout } = useAuth();
  const { currentSong, queue, playTrack, isPlaying } = usePlayer();
  const [library, setLibrary] = useState([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [libraryError, setLibraryError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("trending");
  const [categoryPlaylists, setCategoryPlaylists] = useState([]);
  const [loadingCategory, setLoadingCategory] = useState(true);
  const [categoryError, setCategoryError] = useState(null);
  const song = currentSong?.songDetails || currentSong || {};
  const title = song.name || "Your next favorite song is waiting";
  const artist = (song.artists || []).map((item) => item.name).filter(Boolean).join(", ");
  const image = song.album?.images?.[0]?.url;

  useEffect(() => {
    let mounted = true;
    client.get("/api/tracks")
      .then((response) => {
        if (mounted) setLibrary(Array.isArray(response.data) ? response.data : []);
      })
      .catch((error) => {
        if (mounted) {
          setLibraryError(error?.response?.data?.message || error?.response?.data?.error || "Couldn't load your saved songs.");
        }
      })
      .finally(() => {
        if (mounted) setLoadingLibrary(false);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoadingCategory(true);
    setCategoryError(null);
    client.get("/api/dashboard/playlists", { params: { category: selectedCategory } })
      .then((response) => {
        if (mounted) setCategoryPlaylists(Array.isArray(response.data) ? response.data : []);
      })
      .catch((error) => {
        if (mounted) {
          setCategoryError(error?.response?.data?.error || "Couldn't load playlists for this category.");
          setCategoryPlaylists([]);
        }
      })
      .finally(() => {
        if (mounted) setLoadingCategory(false);
      });
    return () => { mounted = false; };
  }, [selectedCategory]);

  const toQueueItem = (track) => {
    const details = track.songDetails || {};
    const id = track.songId || details.id;
    return {
      songId: id,
      songUrl: details.external_urls?.spotify || (id ? `https://open.spotify.com/track/${id}` : null),
      title: track.name || details.name || "Unknown song",
      image: details.album?.images?.[0]?.url,
      artist: (details.artists || []).map((item) => item.name).filter(Boolean).join(", "),
      // Library songs are already on Cloudinary, so they can play without asking the server.
      url: track.cloudinaryUrl,
      songDetails: details,
    };
  };

  const playLibraryTrack = (track, index) => {
    const queueItems = library.map(toQueueItem).filter((item) => item.songId && item.songUrl);
    const selected = toQueueItem(track);
    const queueIndex = queueItems.findIndex((item) => item.songId === selected.songId);
    playTrack({
      songId: selected.songId,
      songUrl: selected.songUrl,
      url: selected.url,
      songDetails: selected.songDetails,
      title: selected.title,
      queueItems,
      index: queueIndex >= 0 ? queueIndex : index,
    });
  };

  const playQueuedTrack = (item, index) => {
    const queueItems = queue.map((track) => ({ ...track }));
    playTrack({
      songId: item.songId,
      songUrl: item.songUrl,
      url: item.url,
      songDetails: item.songDetails,
      title: item.title,
      queueItems,
      index,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>SangeetBox</Text>
            <Text style={styles.greeting}>Welcome{user?.name ? `, ${user.name}` : " back"}</Text>
          </View>
          <TouchableOpacity onPress={logout} accessibilityRole="button">
            <Text style={styles.logout}>Log out</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>YOUR MUSIC, YOUR MOOD</Text>
          <Text style={styles.heroTitle}>Find the sound you love.</Text>
          <Text style={styles.heroCopy}>Search songs and playlists, then play them right here.</Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.navigate("Search")}
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>Search music</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.categoriesSection}>
          <Text style={styles.sectionTitle}>Browse categories</Text>
          <View style={styles.categoryGrid}>
            {categories.map((category) => (
              <TouchableOpacity
                key={category.title}
                style={[styles.categoryCard, { backgroundColor: category.color }, selectedCategory === category.id && styles.selectedCategory]}
                onPress={() => setSelectedCategory(category.id)}
                accessibilityRole="button"
              >
                <Text style={styles.categoryTitle}>{category.title}</Text>
                <Text style={styles.categoryHint}>Explore music</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.playlistHeading}>{categories.find((category) => category.id === selectedCategory)?.title} playlists</Text>
          {loadingCategory ? <ActivityIndicator color="#1db954" style={styles.loader} /> : null}
          {categoryError ? <Text style={styles.error}>{categoryError}</Text> : null}
          {!loadingCategory && !categoryError && categoryPlaylists.length === 0 ? (
            <Text style={styles.emptyLibrary}>No playlists found for this category.</Text>
          ) : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.playlistRow}>
            {categoryPlaylists.map((playlist) => {
              const playlistImage = playlist.images?.[0]?.url;
              return (
                <TouchableOpacity
                  key={playlist.id}
                  style={styles.playlistCard}
                  onPress={() => navigation.navigate("Playlist", { playlistId: playlist.id, name: playlist.name, image: playlistImage })}
                  accessibilityRole="button"
                >
                  {playlistImage ? <Image source={{ uri: playlistImage }} style={styles.playlistArt} /> : <View style={[styles.playlistArt, styles.artPlaceholder]} />}
                  <Text style={styles.songTitle} numberOfLines={2}>{playlist.name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pick up where you left off</Text>
        </View>
        {currentSong ? (
          <TouchableOpacity
            style={styles.nowPlayingCard}
            onPress={() => navigation.navigate("NowPlaying")}
            accessibilityRole="button"
          >
            {image ? <Image source={{ uri: image }} style={styles.art} /> : <View style={[styles.art, styles.artPlaceholder]} />}
            <View style={styles.songMeta}>
              <Text style={styles.songTitle} numberOfLines={1}>{title}</Text>
              <Text style={styles.songArtist} numberOfLines={1}>{artist || "Ready to play"}</Text>
            </View>
            <Text style={styles.playingLabel}>{isPlaying ? "PLAYING" : "OPEN"}</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No recent music yet</Text>
            <Text style={styles.emptyCopy}>Search for a song and it will show up here while you listen.</Text>
          </View>
        )}

        <View style={styles.librarySection}>
          <Text style={styles.sectionTitle}>
            Your library{!loadingLibrary && library.length ? ` (${library.length})` : ""}
          </Text>
          {loadingLibrary ? <ActivityIndicator color="#1db954" style={styles.loader} /> : null}
          {libraryError ? <Text style={styles.error}>{libraryError}</Text> : null}
          {!loadingLibrary && !libraryError && library.length === 0 ? (
            <Text style={styles.emptyLibrary}>Saved songs will appear here after you play them.</Text>
          ) : null}
          {!loadingLibrary && library.map((track, index) => {
            const item = toQueueItem(track);
            return (
              <TouchableOpacity
                key={item.songId || `library-${index}`}
                style={styles.queueRow}
                onPress={() => playLibraryTrack(track, index)}
                accessibilityRole="button"
              >
                {item.image ? <Image source={{ uri: item.image }} style={styles.queueArt} /> : <View style={[styles.queueArt, styles.artPlaceholder]} />}
                <View style={styles.songMeta}>
                  <Text style={styles.songTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.songArtist} numberOfLines={1}>{item.artist}</Text>
                </View>
                <Text style={styles.queueAction}>PLAY</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {queue.length > 0 ? (
          <View style={styles.queueSection}>
            <Text style={styles.sectionTitle}>Up next</Text>
            {queue.slice(0, 3).map((item, index) => (
              <TouchableOpacity
                key={`${item.songId}-${index}`}
                style={styles.queueRow}
                onPress={() => playQueuedTrack(item, index)}
                accessibilityRole="button"
              >
                {item.image ? <Image source={{ uri: item.image }} style={styles.queueArt} /> : <View style={[styles.queueArt, styles.artPlaceholder]} />}
                <View style={styles.songMeta}>
                  <Text style={styles.songTitle} numberOfLines={1}>{item.title || "Unknown song"}</Text>
                  <Text style={styles.songArtist} numberOfLines={1}>{item.artist || ""}</Text>
                </View>
                <Text style={styles.queueAction}>PLAY</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </ScrollView>
      <MiniPlayer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0b0b" },
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 120 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 24 },
  brand: { color: "#1db954", fontSize: 14, fontWeight: "800", letterSpacing: 1 },
  greeting: { color: "#fff", fontSize: 23, fontWeight: "700", marginTop: 5 },
  logout: { color: "#aaa", fontWeight: "600", padding: 8 },
  hero: { backgroundColor: "#38213f", borderRadius: 22, padding: 22, minHeight: 220, justifyContent: "center", overflow: "hidden" },
  eyebrow: { color: "#f7b7da", fontSize: 11, fontWeight: "800", letterSpacing: 1.5, marginBottom: 10 },
  heroTitle: { color: "#fff", fontSize: 30, lineHeight: 36, fontWeight: "800", maxWidth: 280 },
  heroCopy: { color: "#e0d4e3", fontSize: 14, lineHeight: 20, marginTop: 9, maxWidth: 290 },
  primaryButton: { backgroundColor: "#1db954", alignSelf: "flex-start", paddingHorizontal: 18, paddingVertical: 11, borderRadius: 24, marginTop: 18 },
  primaryButtonText: { color: "#07140b", fontSize: 14, fontWeight: "800" },
  categoriesSection: { marginTop: 28 },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 12 },
  categoryCard: { width: "48%", minHeight: 86, borderRadius: 14, padding: 14, justifyContent: "center", marginBottom: 10 },
  categoryTitle: { color: "#fff", fontSize: 16, fontWeight: "800" },
  categoryHint: { color: "#ffffffcc", fontSize: 11, marginTop: 5 },
  selectedCategory: { borderWidth: 2, borderColor: "#1db954" },
  playlistHeading: { color: "#ddd", fontSize: 15, fontWeight: "700", marginTop: 8, marginBottom: 8 },
  playlistRow: { paddingBottom: 4 },
  playlistCard: { width: 138, marginRight: 12 },
  playlistArt: { width: 132, height: 132, borderRadius: 10, backgroundColor: "#303030", marginBottom: 8 },
  sectionHeader: { marginTop: 28, marginBottom: 12 },
  sectionTitle: { color: "#fff", fontSize: 19, fontWeight: "700" },
  nowPlayingCard: { backgroundColor: "#181818", borderRadius: 14, padding: 12, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#292929" },
  art: { width: 58, height: 58, borderRadius: 9, backgroundColor: "#333" },
  artPlaceholder: { backgroundColor: "#303030" },
  songMeta: { flex: 1, marginHorizontal: 12 },
  songTitle: { color: "#fff", fontSize: 15, fontWeight: "600" },
  songArtist: { color: "#aaa", fontSize: 12, marginTop: 4 },
  playingLabel: { color: "#1db954", fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  emptyCard: { backgroundColor: "#151515", borderWidth: 1, borderColor: "#252525", borderRadius: 14, padding: 18 },
  emptyTitle: { color: "#fff", fontSize: 15, fontWeight: "700" },
  emptyCopy: { color: "#999", fontSize: 13, lineHeight: 19, marginTop: 5 },
  librarySection: { marginTop: 26 },
  loader: { marginTop: 16 },
  error: { color: "#ff6b6b", fontSize: 13, marginTop: 10 },
  emptyLibrary: { color: "#888", fontSize: 13, lineHeight: 19, marginTop: 10 },
  queueSection: { marginTop: 26 },
  queueRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  queueArt: { width: 48, height: 48, borderRadius: 7, backgroundColor: "#333" },
  queueAction: { color: "#1db954", fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
});
