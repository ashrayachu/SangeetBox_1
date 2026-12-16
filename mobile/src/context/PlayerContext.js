import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Audio } from "expo-av";
import client from "../api/client";

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const soundRef = useRef(null);
  const [currentSong, setCurrentSong] = useState(null); // { url, songDetails, songId, name }
  const [queue, setQueue] = useState([]); // items with { songId, songUrl, title, image, artist }
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    }).catch(() => {});
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
      }
    };
  }, []);

  const onStatus = (status) => {
    if (!status.isLoaded) return;
    setIsPlaying(status.isPlaying);
    setPositionMs(status.positionMillis || 0);
    setDurationMs(status.durationMillis || 0);
    if (status.didJustFinish) {
      setIsPlaying(false);
      // auto-next handled by caller via ref/state check is tricky; keep simple
    }
  };

  const unloadCurrent = async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.unloadAsync();
      } catch (e) {}
      soundRef.current = null;
    }
  };

  const loadAndPlayUrl = async (url) => {
    await unloadCurrent();
    const { sound } = await Audio.Sound.createAsync(
      { uri: url },
      { shouldPlay: true },
      onStatus
    );
    soundRef.current = sound;
  };

  const playTrack = async ({ songId, songUrl, queueItems = null, index = -1 }) => {
    setError(null);
    setIsLoading(true);
    try {
      if (Array.isArray(queueItems)) {
        setQueue(queueItems);
        setCurrentIndex(index);
      }
      const res = await client.post("/api/play", { songId, songUrl });
      const data = res.data;
      setCurrentSong(data);
      if (data?.url) {
        await loadAndPlayUrl(data.url);
      } else {
        throw new Error("No audio URL returned");
      }
    } catch (e) {
      const msg = e?.response?.data?.error || e?.response?.data?.message || e?.message || "Failed to play song";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const togglePlayPause = async () => {
    const sound = soundRef.current;
    if (!sound) return;
    const status = await sound.getStatusAsync();
    if (!status.isLoaded) return;
    if (status.isPlaying) await sound.pauseAsync();
    else await sound.playAsync();
  };

  const seekTo = async (ms) => {
    const sound = soundRef.current;
    if (!sound) return;
    try {
      await sound.setPositionAsync(ms);
    } catch (e) {}
  };

  const playNext = async () => {
    if (!queue.length || currentIndex < 0 || currentIndex >= queue.length - 1) return;
    const nextIndex = currentIndex + 1;
    const item = queue[nextIndex];
    setCurrentIndex(nextIndex);
    await playTrack({ songId: item.songId, songUrl: item.songUrl });
  };

  const playPrev = async () => {
    if (!queue.length || currentIndex <= 0) return;
    const prevIndex = currentIndex - 1;
    const item = queue[prevIndex];
    setCurrentIndex(prevIndex);
    await playTrack({ songId: item.songId, songUrl: item.songUrl });
  };

  const value = useMemo(
    () => ({
      currentSong,
      queue,
      currentIndex,
      isPlaying,
      isLoading,
      positionMs,
      durationMs,
      error,
      playTrack,
      togglePlayPause,
      seekTo,
      playNext,
      playPrev,
      setError,
    }),
    [currentSong, queue, currentIndex, isPlaying, isLoading, positionMs, durationMs, error]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  return useContext(PlayerContext);
}
