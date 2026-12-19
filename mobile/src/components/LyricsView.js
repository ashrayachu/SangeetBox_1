import React, { useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet } from "react-native";
import { useLyrics, useLyricsClock, useLyricsOffset, useLyricsScriptPref, scriptLabels } from "../hooks/useLyrics";

// Time-synced lyrics for the current song. `getTimeSec` reads the player clock
// directly; `onSeek(ms)` jumps the player to a tapped line.
export default function LyricsView({ songId, getTimeSec, onSeek }) {
  const { loading, lyrics, error } = useLyrics(songId);
  const [offsetMs, changeOffset] = useLyricsOffset(songId);
  const lines = lyrics?.synced ? lyrics.lines : null;
  const activeIndex = useLyricsClock(lines, getTimeSec, offsetMs);
  const [scriptPref, setScriptPref] = useLyricsScriptPref();
  const hasRoman = !!lyrics?.script;
  const showRoman = hasRoman && scriptPref === "roman";
  const shownLines = lines && (showRoman && lyrics.romanized ? lyrics.romanized : lines);
  const [romanLabel, originalLabel] = scriptLabels(lyrics?.script);

  const scrollRef = useRef(null);
  const lineY = useRef([]);
  const [viewHeight, setViewHeight] = useState(0);

  // Keep the active line in the middle of the view.
  useEffect(() => {
    const y = lineY.current[Math.max(activeIndex, 0)];
    if (y == null || !viewHeight) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - viewHeight / 2 + 20), animated: true });
  }, [activeIndex, viewHeight]);

  if (loading) return <ActivityIndicator color="#1db954" style={styles.fill} />;
  if (error || !lyrics) {
    return (
      <View style={[styles.fill, styles.center]}>
        <Text style={styles.message}>{error || "No lyrics available for this song"}</Text>
      </View>
    );
  }

  const scriptToggle = hasRoman ? (
    <View style={styles.toggleRow}>
      {[
        ["roman", romanLabel],
        ["original", originalLabel],
      ].map(([value, label]) => {
        const on = (value === "roman") === showRoman;
        return (
          <TouchableOpacity key={value} style={[styles.pill, on && styles.pillOn]} onPress={() => setScriptPref(value)}>
            <Text style={[styles.pillText, on && styles.pillTextOn]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  ) : null;

  if (!lines) {
    return (
      <View style={styles.fill}>
        {scriptToggle}
        <ScrollView style={styles.fill} contentContainerStyle={styles.plainContent}>
          <Text style={styles.note}>Synced lyrics aren't available, showing plain lyrics</Text>
          <Text style={styles.plain}>{showRoman ? lyrics.romanizedPlain : lyrics.plain}</Text>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      {scriptToggle}
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={{ paddingVertical: viewHeight / 2 }}
        onLayout={(e) => setViewHeight(e.nativeEvent.layout.height)}
        showsVerticalScrollIndicator={false}
      >
        {shownLines.map((line, i) => (
          <TouchableOpacity
            key={`${line.t}-${i}`}
            onLayout={(e) => (lineY.current[i] = e.nativeEvent.layout.y)}
            onPress={() => onSeek?.(Math.max(0, line.t - offsetMs))}
          >
            <Text style={[styles.line, i === activeIndex ? styles.active : i < activeIndex ? styles.past : null]}>
              {line.text || "♪"}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.offsetRow}>
        <Text style={styles.offsetLabel}>Sync</Text>
        <TouchableOpacity style={styles.offsetBtn} onPress={() => changeOffset(-250)}>
          <Text style={styles.offsetBtnText}>−0.25s</Text>
        </TouchableOpacity>
        <Text style={styles.offsetValue}>{(offsetMs / 1000).toFixed(2)}s</Text>
        <TouchableOpacity style={styles.offsetBtn} onPress={() => changeOffset(250)}>
          <Text style={styles.offsetBtnText}>+0.25s</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignSelf: "stretch" },
  center: { alignItems: "center", justifyContent: "center" },
  message: { color: "#aaa", textAlign: "center" },
  note: { color: "#777", fontSize: 12, textAlign: "center", marginBottom: 12 },
  plainContent: { padding: 12 },
  plain: { color: "#ddd", fontSize: 17, lineHeight: 26, textAlign: "center" },
  line: { color: "#888", fontSize: 20, fontWeight: "600", textAlign: "center", paddingVertical: 8, paddingHorizontal: 8 },
  past: { color: "#555" },
  active: { color: "#fff", fontSize: 24, fontWeight: "800" },
  toggleRow: { flexDirection: "row", justifyContent: "center", gap: 8, paddingBottom: 8 },
  pill: { paddingVertical: 5, paddingHorizontal: 12, borderRadius: 14, backgroundColor: "#222" },
  pillOn: { backgroundColor: "#fff" },
  pillText: { color: "#ccc", fontSize: 12, fontWeight: "600" },
  pillTextOn: { color: "#000" },
  offsetRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingTop: 8 },
  offsetLabel: { color: "#aaa", fontSize: 12 },
  offsetBtn: { backgroundColor: "#222", paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8 },
  offsetBtnText: { color: "#fff", fontSize: 12 },
  offsetValue: { color: "#aaa", fontSize: 12, width: 48, textAlign: "center" },
});
