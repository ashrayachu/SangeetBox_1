import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../theme";

// One song in a list: number (or a playing mark), artwork, title and artist.
export default function SongRow({ item, index, active, onPress }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Play ${item.title}`}>
      <View style={styles.num}>
        {active ? <Ionicons name="musical-notes" size={16} color={colors.marigold} /> : <Text style={styles.numText}>{index + 1}</Text>}
      </View>
      {item.image ? <Image source={{ uri: item.image }} style={styles.art} /> : <View style={[styles.art, styles.placeholder]} />}
      <View style={styles.meta}>
        <Text style={[styles.title, active && { color: colors.marigold }]} numberOfLines={1}>{item.title}</Text>
        {item.artist ? <Text style={styles.artist} numberOfLines={1}>{item.artist}</Text> : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 8, paddingHorizontal: 12 },
  num: { width: 28, alignItems: "center" },
  numText: { color: "#737373", fontSize: 13 },
  art: { width: 48, height: 48, borderRadius: 6, backgroundColor: "#262626", marginLeft: 6 },
  placeholder: { backgroundColor: "#262626" },
  meta: { flex: 1, marginLeft: 12 },
  title: { color: colors.text, fontSize: 15, fontWeight: "500" },
  artist: { color: colors.muted, fontSize: 13, marginTop: 2 },
});
