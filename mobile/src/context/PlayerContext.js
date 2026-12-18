import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import client from "../api/client";

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const player = useAudioPlayer(null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [currentSong, setCurrentSong] = useState(null); // { url, songDetails, songId, name }
  const [queue, setQueue] = useState([]); // items with { songId, songUrl, title, image, artist }
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    setAudioModeAsync({
      allowsRecording: false,
      shouldPlayInBackground: false,
      playsInSilentMode: true,
      interruptionMode: "duckOthers",
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setIsPlaying(status.playing);
    setPositionMs((status.currentTime || 0) * 1000);
    setDurationMs((status.duration || 0) * 1000);
    if (status.error) setError(status.error);
    if (status.didJustFinish) setIsPlaying(false);
  }, [status.playing, status.currentTime, status.duration, status.error, status.didJustFinish]);

  const loadAndPlayUrl = async (url) => {
    player.replace({ uri: url });
    player.play();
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
    if (!status.isLoaded) return;
    if (status.playing) player.pause();
    else player.play();
  };

  const seekTo = async (ms) => {
    if (!status.isLoaded) return;
    try {
      await player.seekTo(ms / 1000);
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
