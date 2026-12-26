import React, { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import MiniPlayer from "../components/MiniPlayer";
import SongRow from "../components/SongRow";
import LanguageTiles from "../components/LanguageTiles";
import { SongShelf } from "../components/Shelves";
import { usePlayer } from "../context/PlayerContext";
import { recentSearches, useRecentlyPlayed, useSearch } from "../hooks/useBrowse";
import { colors, fonts } from "../theme";

// Before searching: recent searches, recently played and the languages.
function SearchStart({ navigation, onPick }) {
  const recent = useRecentlyPlayed();
  const [searches, setSearches] = useState([]);
  useEffect(() => {
    recentSearches.list().then(setSearches);
  }, []);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 130 }} keyboardShouldPersistTaps="handled">
      {searches.length ? (
        <View style={styles.pad}>
          <View style={styles.rowBetween}>
            <Text style={styles.section}>Recent searches</Text>
            <TouchableOpacity onPress={() => recentSearches.clear().then(() => setSearches([]))} hitSlop={8}>
              <Text style={styles.link}>Clear</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.chips}>
            {searches.map((q) => (
              <View key={q} style={styles.chip}>
                <TouchableOpacity onPress={() => onPick(q)} style={styles.chipMain}>
                  <Ionicons name="time-outline" size={15} color={colors.muted} />
                  <Text style={styles.chipText} numberOfLines={1}>{q}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => recentSearches.remove(q).then(() => recentSearches.list()).then(setSearches)} hitSlop={8} accessibilityLabel={`Remove ${q}`}>
                  <Ionicons name="close" size={15} color={colors.muted} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      <SongShelf title="Recently played" items={recent.data || []} source="recent" />
      <View style={[styles.pad, { marginTop: 30 }]}>
        <Text style={styles.section}>Browse by language</Text>
        <LanguageTiles navigation={navigation} compact />
      </View>
    </ScrollView>
  );
}

function SearchResults({ query, navigation }) {
  const { playTrack, currentSong, pendingTrack } = usePlayer();
  const activeId = pendingTrack?.songId || currentSong?.songId;
  const search = useSearch(query);
  const tracks = search.data?.tracks || [];
  const playlists = search.data?.playlists || [];
  const play = (index) => playTrack({ ...tracks[index], preview: tracks[index], queueItems: tracks, index, source: `search:${query}` });

  if (search.isPending) return <ActivityIndicator color={colors.marigold} style={{ marginTop: 30 }} />;
  if (search.isError) {
    return (
      <TouchableOpacity onPress={() => search.refetch()} style={{ alignItems: "center", marginTop: 30 }}>
        <Text style={styles.muted}>Search isn't working right now. Tap to try again.</Text>
      </TouchableOpacity>
    );
  }
  if (!tracks.length && !playlists.length) {
    return (
      <View style={[styles.pad, { marginTop: 40, alignItems: "center" }]}>
        <Text style={styles.emptyTitle}>Nothing found for “{query}”</Text>
        <Text style={styles.muted}>Check the spelling, or try an artist or film name.</Text>
      </View>
    );
  }

  const top = tracks[0];
  return (
    <FlatList
      data={tracks}
      keyExtractor={(item, i) => `${item.songId}-${i}`}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 130 }}
      ListHeaderComponent={
        top ? (
          <View style={styles.pad}>
            <Text style={styles.section}>Top result</Text>
            <TouchableOpacity style={styles.top} onPress={() => play(0)} accessibilityRole="button" accessibilityLabel={`Play ${top.title}`}>
              {top.image ? <Image source={{ uri: top.image }} style={styles.topArt} /> : <View style={styles.topArt} />}
              <View style={{ flex: 1 }}>
                <Text style={styles.topTitle} numberOfLines={2}>{top.title}</Text>
                <Text style={styles.muted} numberOfLines={1}>{top.artist}</Text>
              </View>
              <View style={styles.play}>
                <Ionicons name="play" size={22} color="#000" style={{ marginLeft: 2 }} />
              </View>
            </TouchableOpacity>
            <Text style={[styles.section, { marginTop: 24 }]}>Songs</Text>
          </View>
        ) : null
      }
      renderItem={({ item, index }) => <SongRow item={item} index={index} active={item.songId === activeId} onPress={() => play(index)} />}
      ListFooterComponent={
        playlists.length ? (
          <View style={{ marginTop: 24 }}>
            <Text style={[styles.section, styles.pad]}>Playlists</Text>
            {playlists.map((p) => {
              const image = p.images?.[0]?.url;
              return (
                <TouchableOpacity key={p.id} style={styles.playlistRow} onPress={() => navigation.navigate("Playlist", { playlistId: p.id, name: p.name, image })}>
                  {image ? <Image source={{ uri: image }} style={styles.playlistArt} /> : <View style={styles.playlistArt} />}
                  <Text style={styles.playlistName} numberOfLines={1}>{p.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null
      }
    />
  );
}

export default function SearchScreen({ navigation, route }) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");

  const submit = (value = text) => {
    const q = value.trim();
    setText(q);
    setQuery(q);
    if (q) recentSearches.add(q);
  };

  useEffect(() => {
    const initial = route.params?.initialQuery;
    if (initial) {
      submit(initial);
      navigation.setParams({ initialQuery: undefined });
    }
  }, [route.params?.initialQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.bar}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={10} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color="#fff" />
        </TouchableOpacity>
        <View style={styles.inputWrap}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            style={styles.input}
            placeholder="Search songs, artists, playlists"
            placeholderTextColor="#8a8a8a"
            value={text}
            onChangeText={(v) => {
              setText(v);
              if (!v.trim()) setQuery("");
            }}
            onSubmitEditing={() => submit()}
            returnKeyType="search"
            autoFocus={!route.params?.initialQuery}
            autoCorrect={false}
          />
          {text ? (
            <TouchableOpacity onPress={() => { setText(""); setQuery(""); }} hitSlop={8} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      {query ? <SearchResults query={query} navigation={navigation} /> : <SearchStart navigation={navigation} onPick={submit} />}
      <MiniPlayer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: 18 },
  bar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  inputWrap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#262626", borderRadius: 24, paddingHorizontal: 14 },
  input: { flex: 1, color: "#fff", paddingVertical: 10, fontSize: 15 },
  section: { color: colors.text, fontFamily: fonts.display, fontSize: 24, lineHeight: 34, marginBottom: 10, marginTop: 16 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  link: { color: colors.muted, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#262626", borderRadius: 20, paddingLeft: 12, paddingRight: 10, paddingVertical: 8, maxWidth: "100%" },
  chipMain: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  chipText: { color: "#fff", flexShrink: 1 },
  muted: { color: colors.muted, textAlign: "center" },
  emptyTitle: { color: "#fff", fontFamily: fonts.display, fontSize: 24, lineHeight: 34, textAlign: "center", marginBottom: 6 },
  top: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.surface, borderRadius: 14, padding: 14 },
  topArt: { width: 72, height: 72, borderRadius: 8, backgroundColor: "#333" },
  topTitle: { color: "#fff", fontFamily: fonts.display, fontSize: 22, lineHeight: 30 },
  play: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.marigold, alignItems: "center", justifyContent: "center" },
  playlistRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingVertical: 8 },
  playlistArt: { width: 52, height: 52, borderRadius: 6, backgroundColor: "#262626" },
  playlistName: { color: "#fff", fontSize: 15, flex: 1 },
});
