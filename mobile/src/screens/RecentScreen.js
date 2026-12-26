import React from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MiniPlayer from "../components/MiniPlayer";
import SongRow from "../components/SongRow";
import { usePlayer } from "../context/PlayerContext";
import { useRecentlyPlayed } from "../hooks/useBrowse";
import { colors } from "../theme";

// Songs played on any of the user's devices, newest first.
export default function RecentScreen({ navigation }) {
  const { playTrack, currentSong, pendingTrack } = usePlayer();
  const activeId = pendingTrack?.songId || currentSong?.songId;
  const recent = useRecentlyPlayed();
  const songs = recent.data || [];
  const play = (index) => playTrack({ ...songs[index], preview: songs[index], queueItems: songs, index, source: "recent" });

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <FlatList
        data={songs}
        keyExtractor={(item) => item.songId}
        refreshing={recent.isRefetching}
        onRefresh={recent.refetch}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 130 }}
        ListHeaderComponent={<Text style={styles.note}>The last 30 songs you played, on this phone and the web.</Text>}
        renderItem={({ item, index }) => <SongRow item={item} index={index} active={item.songId === activeId} onPress={() => play(index)} />}
        ListEmptyComponent={
          recent.isPending ? <ActivityIndicator color={colors.marigold} style={{ marginTop: 30 }} /> : <Text style={styles.empty}>Songs you play will show up here.</Text>
        }
      />
      <MiniPlayer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  note: { color: colors.muted, paddingHorizontal: 18, paddingBottom: 8 },
  empty: { color: colors.muted, textAlign: "center", marginTop: 30 },
});
