import { usePlayer } from "../context/PlayerContext";

// What the player should show: the tapped song while it loads, otherwise the current one.
export function useNowPlaying() {
  const player = usePlayer();
  const { currentSong, pendingTrack, isLoading } = player;
  const details = currentSong?.songDetails || {};
  const shown =
    isLoading && pendingTrack
      ? pendingTrack
      : {
          songId: currentSong?.songId,
          title: details.name || currentSong?.name || "",
          artist: (details.artists || []).map((a) => a.name).filter(Boolean).join(", "),
          image: details.album?.images?.[0]?.url || null,
        };
  return { ...player, shown, hasSong: !!(currentSong || pendingTrack) };
}

export const formatTime = (ms) => {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
