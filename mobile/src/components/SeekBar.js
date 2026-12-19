import React, { useRef, useState } from "react";
import { PanResponder, StyleSheet, Text, View } from "react-native";
import { formatTime } from "../hooks/useNowPlaying";

// Progress bar you can tap or drag to seek.
export default function SeekBar({ positionMs, durationMs, onSeek, disabled }) {
  const [width, setWidth] = useState(0);
  const [dragMs, setDragMs] = useState(null);
  const stateRef = useRef({});
  stateRef.current = { width, durationMs, onSeek, disabled };

  const msAt = (x) => {
    const { width: w, durationMs: d } = stateRef.current;
    if (!w || !d) return 0;
    return Math.max(0, Math.min(d, (x / w) * d));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !stateRef.current.disabled && !!stateRef.current.durationMs,
      onMoveShouldSetPanResponder: () => !stateRef.current.disabled && !!stateRef.current.durationMs,
      onPanResponderGrant: (e) => setDragMs(msAt(e.nativeEvent.locationX)),
      onPanResponderMove: (e) => setDragMs(msAt(e.nativeEvent.locationX)),
      onPanResponderRelease: (e) => {
        stateRef.current.onSeek?.(msAt(e.nativeEvent.locationX));
        setDragMs(null);
      },
      onPanResponderTerminate: () => setDragMs(null),
    })
  ).current;

  const shownMs = dragMs ?? positionMs;
  const progress = durationMs ? Math.min(1, shownMs / durationMs) : 0;

  return (
    <View>
      <View style={styles.touch} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}>
        <View style={styles.track} pointerEvents="none">
          <View style={[styles.fill, { width: `${progress * 100}%` }]} />
        </View>
        <View pointerEvents="none" style={[styles.thumb, { left: progress * width - 7 }, dragMs != null && styles.thumbActive]} />
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{formatTime(shownMs)}</Text>
        <Text style={styles.time}>{formatTime(durationMs)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  touch: { height: 28, justifyContent: "center" },
  track: { height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.2)", overflow: "hidden" },
  fill: { height: 4, backgroundColor: "#fff" },
  thumb: { position: "absolute", width: 14, height: 14, borderRadius: 7, backgroundColor: "#fff", top: 7 },
  thumbActive: { transform: [{ scale: 1.3 }] },
  times: { flexDirection: "row", justifyContent: "space-between" },
  time: { color: "rgba(255,255,255,0.6)", fontSize: 12, fontVariant: ["tabular-nums"] },
});
