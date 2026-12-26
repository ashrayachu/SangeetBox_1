import React from "react";
import { FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { usePlayer } from "../context/PlayerContext";
import { colors, fonts } from "../theme";

export function SectionTitle({ title, subtitle, action }) {
  return (
    <View style={styles.titleRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

// A row of songs that scrolls sideways. Tapping one plays it, with the row as the queue.
export function SongShelf({ title, subtitle, items, source, action }) {
  const { playTrack, currentSong, pendingTrack } = usePlayer();
  const activeId = pendingTrack?.songId || currentSong?.songId;
  if (!items?.length) return null;
  return (
    <View style={styles.section}>
      <SectionTitle title={title} subtitle={subtitle} action={action} />
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item, i) => `${item.songId}-${i}`}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => playTrack({ ...item, preview: item, queueItems: items, index, source })}
            accessibilityRole="button"
            accessibilityLabel={`Play ${item.title}`}
          >
            {item.image ? <Image source={{ uri: item.image }} style={styles.art} /> : <View style={[styles.art, styles.placeholder]} />}
            <Text style={[styles.cardTitle, item.songId === activeId && { color: colors.marigold }]} numberOfLines={1}>{item.title}</Text>
            <Text style={styles.cardSub} numberOfLines={1}>{item.artist || " "}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

// A row of playlists that scrolls sideways; tapping one opens it.
export function PlaylistShelf({ title, subtitle, playlists, navigation }) {
  if (!playlists?.length) return null;
  return (
    <View style={styles.section}>
      <SectionTitle title={title} subtitle={subtitle} />
      <FlatList
        horizontal
        data={playlists}
        keyExtractor={(p) => p.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        renderItem={({ item }) => {
          const image = item.images?.[0]?.url;
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate("Playlist", { playlistId: item.id, name: item.name, image })}
              accessibilityRole="button"
            >
              {image ? <Image source={{ uri: image }} style={styles.art} /> : <View style={[styles.art, styles.placeholder]}><Ionicons name="musical-notes" size={32} color="#666" /></View>}
              <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 30 },
  titleRow: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 18, marginBottom: 10, gap: 12 },
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 24, lineHeight: 34 },
  subtitle: { color: colors.muted, fontSize: 13 },
  row: { paddingHorizontal: 12 },
  card: { width: 140, padding: 6 },
  art: { width: 128, height: 128, borderRadius: 8, backgroundColor: "#262626" },
  placeholder: { alignItems: "center", justifyContent: "center" },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: "600", marginTop: 8 },
  cardSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
});
