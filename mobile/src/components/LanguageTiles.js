import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { colors, fonts } from "../theme";

// Each language's name in its own script, on its own colour: the way in to its playlists.
export const LANGUAGES = [
  { id: "hindi", script: "हिन्दी", label: "Hindi", bg: colors.rani, fg: "#fff", font: fonts.display },
  { id: "tamil", script: "தமிழ்", label: "Tamil", bg: colors.marigold, fg: "#000", font: fonts.tamil },
  { id: "malayalam", script: "മലയാളം", label: "Malayalam", bg: colors.peacock, fg: "#fff", font: fonts.malayalam },
  { id: "english", script: "English", label: "English", bg: colors.indigo, fg: "#fff", font: fonts.display },
  { id: "kpop", script: "케이팝", label: "K-Pop", bg: colors.coral, fg: "#000", font: fonts.korean },
  { id: "trending", script: "Trending", label: "What's popular now", bg: "#fff", fg: "#000", font: fonts.display },
];

export default function LanguageTiles({ navigation, compact = false }) {
  return (
    <View style={styles.grid}>
      {LANGUAGES.map((lang) => (
        <TouchableOpacity
          key={lang.id}
          style={[styles.tile, compact && styles.compact, { backgroundColor: lang.bg }]}
          onPress={() => navigation.navigate("Category", { category: lang.id, title: lang.label === "What's popular now" ? "Trending" : lang.label })}
          accessibilityRole="button"
          accessibilityLabel={`${lang.label} playlists`}
          activeOpacity={0.85}
        >
          <Text style={[styles.label, { color: lang.fg }]}>{lang.label}</Text>
          <Text style={[styles.script, { color: lang.fg, fontFamily: lang.font }]} numberOfLines={1} adjustsFontSizeToFit>
            {lang.script}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  tile: { width: "48.5%", height: 118, borderRadius: 14, padding: 14, justifyContent: "space-between", overflow: "hidden" },
  compact: { height: 96 },
  label: { fontSize: 12, fontWeight: "700", opacity: 0.85 },
  script: { fontSize: 34, lineHeight: 50 },
});
