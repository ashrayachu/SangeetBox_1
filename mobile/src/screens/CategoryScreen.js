import React from "react";
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import MiniPlayer from "../components/MiniPlayer";
import ListFooter from "../components/ListFooter";
import { LANGUAGES } from "../components/LanguageTiles";
import { flattenPages, useCategoryPlaylists } from "../hooks/useBrowse";
import { colors, fonts } from "../theme";

// A language's playlists as a grid that grows as you scroll.
export default function CategoryScreen({ route, navigation }) {
  const { category = "trending", title = "Playlists" } = route.params || {};
  const lang = LANGUAGES.find((l) => l.id === category);
  const query = useCategoryPlaylists(category);
  const playlists = flattenPages(query.data, (p) => p.id);

  const header = (
    <View style={[styles.hero, { backgroundColor: lang?.bg || colors.surface }]}>
      <Text style={[styles.heroLabel, { color: lang?.fg || "#fff" }]}>Playlists</Text>
      <Text style={[styles.heroScript, { color: lang?.fg || "#fff", fontFamily: lang?.font || fonts.display }]} numberOfLines={1} adjustsFontSizeToFit>
        {lang?.script || title}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <FlatList
        data={playlists}
        keyExtractor={(p) => p.id}
        numColumns={2}
        ListHeaderComponent={header}
        columnWrapperStyle={styles.columns}
        contentContainerStyle={{ paddingBottom: 130 }}
        onEndReached={() => query.hasNextPage && !query.isFetchingNextPage && query.fetchNextPage()}
        onEndReachedThreshold={0.6}
        ListFooterComponent={<ListFooter query={query} />}
        ListEmptyComponent={
          query.isPending ? (
            <ActivityIndicator color={colors.marigold} style={{ marginTop: 30 }} />
          ) : query.isError ? (
            <TouchableOpacity onPress={() => query.refetch()} style={styles.retry}>
              <Text style={styles.muted}>Couldn't load playlists. Tap to try again.</Text>
            </TouchableOpacity>
          ) : (
            <Text style={[styles.muted, { textAlign: "center", marginTop: 30 }]}>No playlists found.</Text>
          )
        }
        renderItem={({ item }) => {
          const image = item.images?.[0]?.url;
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate("Playlist", { playlistId: item.id, name: item.name, image })}
              accessibilityRole="button"
            >
              {image ? <Image source={{ uri: image }} style={styles.art} /> : <View style={styles.art} />}
              <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
            </TouchableOpacity>
          );
        }}
      />
      <MiniPlayer navigation={navigation} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  hero: { margin: 12, borderRadius: 18, padding: 18, height: 150, justifyContent: "space-between" },
  heroLabel: { fontSize: 13, fontWeight: "700", opacity: 0.85 },
  heroScript: { fontSize: 52, lineHeight: 72 },
  columns: { paddingHorizontal: 6 },
  card: { width: "50%", padding: 6 },
  art: { width: "100%", aspectRatio: 1, borderRadius: 8, backgroundColor: "#262626" },
  name: { color: colors.text, fontSize: 14, fontWeight: "600", marginTop: 8 },
  muted: { color: colors.muted },
  retry: { alignItems: "center", marginTop: 30 },
});
