import React, { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MiniPlayer from "../components/MiniPlayer";
import Avatar from "../components/Avatar";
import LanguageTiles from "../components/LanguageTiles";
import { PlaylistShelf, SectionTitle, SongShelf } from "../components/Shelves";
import { useAuth } from "../context/AuthContext";
import { usePlayer } from "../context/PlayerContext";
import { useCreatePlaylist, usePlaylists } from "../hooks/usePlaylists";
import { useCategoryPlaylists, useRecentlyPlayed, useSuggestions } from "../hooks/useBrowse";
import { colors, fonts } from "../theme";

const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return "Late night";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

// The last song played, over its own artwork, ready to play again.
function ContinueCard({ song, queue }) {
  const { playTrack } = usePlayer();
  return (
    <View style={styles.continueCard}>
      {song.image ? <Image source={{ uri: song.image }} style={StyleSheet.absoluteFill} blurRadius={40} /> : null}
      <View style={[StyleSheet.absoluteFill, styles.continueShade]} />
      {song.image ? <Image source={{ uri: song.image }} style={styles.continueArt} /> : <View style={[styles.continueArt, styles.placeholder]} />}
      <View style={styles.continueMeta}>
        <Text style={styles.continueKicker}>Last played</Text>
        <Text style={styles.continueTitle} numberOfLines={1}>{song.title}</Text>
        {song.artist ? <Text style={styles.continueArtist} numberOfLines={1}>{song.artist}</Text> : null}
      </View>
      <TouchableOpacity
        style={styles.playButton}
        onPress={() => playTrack({ ...song, preview: song, queueItems: queue, index: 0, source: "recent" })}
        accessibilityRole="button"
        accessibilityLabel={`Play ${song.title}`}
      >
        <Ionicons name="play" size={26} color="#000" style={{ marginLeft: 3 }} />
      </TouchableOpacity>
    </View>
  );
}

export default function DashboardScreen({ navigation }) {
  const { user, isAdmin } = useAuth();
  const { data: myPlaylists = [], isLoading: loadingPlaylists } = usePlaylists();
  const createPlaylist = useCreatePlaylist();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const recent = useRecentlyPlayed();
  const recentSongs = recent.data || [];
  const suggestions = useSuggestions(recentSongs);
  const trending = useCategoryPlaylists("trending");
  const trendingPlaylists = trending.data?.pages?.[0]?.items || [];
  const firstName = user?.name?.split(" ")[0];

  const submitPlaylist = () => {
    const name = newName.trim();
    if (!name) return;
    createPlaylist.mutate(
      { name },
      {
        onSuccess: (playlist) => {
          setNewName("");
          setCreating(false);
          navigation.navigate("MyPlaylist", { playlistId: playlist.id });
        },
      }
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.glow} pointerEvents="none" />
        <View style={styles.topBar}>
          <Text style={styles.brand}>SangeethBox</Text>
          <View style={styles.topActions}>
            <TouchableOpacity onPress={() => navigation.navigate("Search")} hitSlop={10} accessibilityLabel="Search">
              <Ionicons name="search" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate("Account")} accessibilityLabel="Account">
              <Avatar user={user} size={34} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.pad}>
          <Text style={styles.greeting}>
            {greeting()}
            {firstName ? `, ${firstName}` : ""}
          </Text>
          {recentSongs[0] ? (
            <ContinueCard song={recentSongs[0]} queue={recentSongs} />
          ) : (
            <Text style={styles.lead}>Pick a language to start listening. Songs you play show up here.</Text>
          )}
        </View>

        <View style={[styles.pad, { marginTop: 30 }]}>
          <Text style={styles.sectionTitle}>Listen in your language</Text>
          <LanguageTiles navigation={navigation} />
        </View>

        <SongShelf
          title="Recently played"
          subtitle="On this phone and the web"
          items={recentSongs}
          source="recent"
          action={
            recentSongs.length > 6 ? (
              <TouchableOpacity onPress={() => navigation.navigate("Recent")} hitSlop={8}>
                <Text style={styles.showAll}>Show all</Text>
              </TouchableOpacity>
            ) : null
          }
        />
        {suggestions.artist ? (
          <SongShelf
            title={`More like ${suggestions.artist}`}
            subtitle="Suggested from what you play most"
            items={suggestions.tracks}
            source={`suggest:${suggestions.artist}`}
          />
        ) : null}
        {suggestions.artist ? (
          <PlaylistShelf title={`Playlists with ${suggestions.artist}`} playlists={suggestions.playlists.slice(0, 10)} navigation={navigation} />
        ) : null}
        <PlaylistShelf title="Popular playlists" playlists={trendingPlaylists} navigation={navigation} />

        <View style={styles.section}>
          <SectionTitle
            title="Your playlists"
            action={
              <TouchableOpacity onPress={() => setCreating((v) => !v)} hitSlop={10} accessibilityLabel="New playlist">
                <Ionicons name={creating ? "close" : "add"} size={26} color="#fff" />
              </TouchableOpacity>
            }
          />
          {creating ? (
            <View style={[styles.newRow, styles.pad]}>
              <TextInput
                value={newName}
                onChangeText={setNewName}
                placeholder="Playlist name"
                placeholderTextColor="#777"
                maxLength={100}
                autoFocus
                style={styles.newInput}
                onSubmitEditing={submitPlaylist}
                returnKeyType="done"
              />
              <TouchableOpacity style={styles.newBtn} onPress={submitPlaylist} disabled={!newName.trim() || createPlaylist.isPending}>
                <Text style={styles.newBtnText}>Create</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {loadingPlaylists ? <ActivityIndicator color={colors.marigold} style={{ marginTop: 12 }} /> : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }}>
            {isAdmin ? (
              <TouchableOpacity style={styles.card} onPress={() => navigation.navigate("AllSongs")} accessibilityRole="button">
                <View style={[styles.cardArt, styles.adminArt]}>
                  <Ionicons name="cloud" size={40} color="#fff" />
                </View>
                <Text style={styles.cardTitle} numberOfLines={1}>All songs</Text>
                <Text style={styles.cardSub} numberOfLines={1}>Library (admin)</Text>
              </TouchableOpacity>
            ) : null}
            {myPlaylists.map((p) => (
              <TouchableOpacity key={p.id} style={styles.card} onPress={() => navigation.navigate("MyPlaylist", { playlistId: p.id })} accessibilityRole="button">
                {p.image ? (
                  <Image source={{ uri: p.image }} style={styles.cardArt} />
                ) : (
                  <View style={[styles.cardArt, styles.placeholder]}>
                    <Ionicons name="musical-notes" size={36} color="#777" />
                  </View>
                )}
                <Text style={styles.cardTitle} numberOfLines={1}>{p.name}</Text>
                <Text style={styles.cardSub}>{p.songCount} {p.songCount === 1 ? "song" : "songs"}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          {!loadingPlaylists && myPlaylists.length === 0 && !creating ? (
            <Text style={[styles.lead, styles.pad]}>Tap + to create a playlist, then add songs from the player.</Text>
          ) : null}
        </View>
      </ScrollView>
      <MiniPlayer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: 130 },
  glow: { position: "absolute", top: -120, left: -60, right: -60, height: 360, backgroundColor: colors.rani, opacity: 0.22, borderRadius: 200 },
  pad: { paddingHorizontal: 18 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 8, paddingBottom: 4 },
  brand: { color: colors.text, fontFamily: fonts.display, fontSize: 22, lineHeight: 32 },
  topActions: { flexDirection: "row", alignItems: "center", gap: 18 },
  greeting: { color: colors.text, fontFamily: fonts.display, fontSize: 38, lineHeight: 52, marginTop: 14, marginBottom: 14 },
  lead: { color: "#d4d4d4", fontSize: 15, lineHeight: 22 },
  continueCard: { borderRadius: 18, overflow: "hidden", flexDirection: "row", alignItems: "center", padding: 14, gap: 14, backgroundColor: "#222" },
  continueShade: { backgroundColor: "rgba(0,0,0,0.45)" },
  continueArt: { width: 84, height: 84, borderRadius: 10, backgroundColor: "#333" },
  continueMeta: { flex: 1 },
  continueKicker: { color: "rgba(255,255,255,0.75)", fontSize: 12 },
  continueTitle: { color: "#fff", fontFamily: fonts.display, fontSize: 22, lineHeight: 32 },
  continueArtist: { color: "rgba(255,255,255,0.8)", fontSize: 13 },
  playButton: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.marigold, alignItems: "center", justifyContent: "center" },
  sectionTitle: { color: colors.text, fontFamily: fonts.display, fontSize: 24, lineHeight: 34, marginBottom: 10 },
  showAll: { color: colors.muted, fontWeight: "700", fontSize: 13 },
  section: { marginTop: 30 },
  placeholder: { backgroundColor: "#262626", alignItems: "center", justifyContent: "center" },
  card: { width: 140, padding: 6 },
  cardArt: { width: 128, height: 128, borderRadius: 8, backgroundColor: "#262626" },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: "600", marginTop: 8 },
  cardSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  adminArt: { backgroundColor: colors.indigo, alignItems: "center", justifyContent: "center" },
  newRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  newInput: { flex: 1, backgroundColor: "#1d1d1d", color: "#fff", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  newBtn: { backgroundColor: colors.marigold, borderRadius: 10, paddingHorizontal: 16, justifyContent: "center" },
  newBtnText: { color: "#000", fontWeight: "800" },
});
