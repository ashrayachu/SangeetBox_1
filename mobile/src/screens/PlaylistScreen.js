import React, { useEffect, useMemo } from "react";
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import MiniPlayer from "../components/MiniPlayer";
import SongRow from "../components/SongRow";
import ListFooter from "../components/ListFooter";
import { usePlayer } from "../context/PlayerContext";
import { flattenPages, playlistItemToQueueItem, usePlaylistTracks } from "../hooks/useBrowse";
import { colors, fonts } from "../theme";

// A Spotify playlist's songs, 50 at a time as you scroll.
export default function PlaylistScreen({ route, navigation }) {
  const { playlistId, name, image } = route.params || {};
  const { playTrack, syncQueue, currentSong, pendingTrack } = usePlayer();
  const activeId = pendingTrack?.songId || currentSong?.songId;
  const query = usePlaylistTracks(playlistId);
  const songs = useMemo(
    () =>
      flattenPages(query.data, (item) => playlistItemToQueueItem(item).songId)
        .map((item) => playlistItemToQueueItem(item, image))
        .filter((s) => s.songId),
    [query.data, image]
  );
  const total = query.data?.pages?.[0]?.total;
  const source = `playlist:${playlistId}`;

  // Songs loaded by scrolling join the queue if it came from this playlist.
  useEffect(() => {
    if (songs.length) syncQueue(source, songs);
  }, [songs, source, syncQueue]);

  const play = (index) => playTrack({ ...songs[index], preview: songs[index], queueItems: songs, index, source });

  const header = (
    <View style={styles.header}>
      {image ? <Image source={{ uri: image }} style={styles.headerArt} /> : <View style={styles.headerArt} />}
      <View style={styles.headerMeta}>
        <Text style={styles.name} numberOfLines={2}>{name || "Playlist"}</Text>
        <Text style={styles.count}>{Number.isFinite(total) ? `${total} songs` : songs.length ? `${songs.length} songs` : ""}</Text>
      </View>
      <TouchableOpacity style={[styles.play, !songs.length && { opacity: 0.4 }]} onPress={() => songs.length && play(0)} disabled={!songs.length} accessibilityLabel="Play">
        <Ionicons name="play" size={26} color="#000" style={{ marginLeft: 3 }} />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <FlatList
        data={songs}
        keyExtractor={(item) => item.songId}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => <SongRow item={item} index={index} active={item.songId === activeId} onPress={() => play(index)} />}
        onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage()}
        onEndReachedThreshold={0.6}
        ListFooterComponent={<ListFooter query={query} />}
        contentContainerStyle={{ paddingBottom: 130 }}
        ListEmptyComponent={
          query.isPending ? (
            <ActivityIndicator color={colors.marigold} style={{ marginTop: 30 }} />
          ) : query.isError ? (
            <TouchableOpacity onPress={() => query.refetch()} style={{ alignItems: "center", marginTop: 30 }}>
              <Text style={styles.muted}>Couldn't load this playlist. Tap to try again.</Text>
            </TouchableOpacity>
          ) : (
            <Text style={[styles.muted, { textAlign: "center", marginTop: 30 }]}>This playlist has no songs.</Text>
          )
        }
      />
      <MiniPlayer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", alignItems: "center", padding: 16, gap: 14 },
  headerArt: { width: 96, height: 96, borderRadius: 10, backgroundColor: "#262626" },
  headerMeta: { flex: 1 },
  name: { color: colors.text, fontFamily: fonts.display, fontSize: 24, lineHeight: 32 },
  count: { color: colors.muted, marginTop: 4 },
  play: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.marigold, alignItems: "center", justifyContent: "center" },
  muted: { color: colors.muted },
});
