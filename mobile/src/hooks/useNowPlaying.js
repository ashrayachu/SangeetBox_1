import { usePlayer } from "../context/PlayerContext";
import { remotePosition } from "../context/usePlaybackSync";

// What the player should show: the tapped song while it loads, the song another
// device is playing (remoteMode), otherwise the current one.
export function useNowPlaying() {
  const player = usePlayer();
  const { currentSong, pendingTrack, isLoading, remote, remoteNow } = player;

  if (remote) {
    const playing = remote.isPlaying && !remote.thisDevice;
    const label = remote.thisDevice
      ? "Continue where you left off"
      : remote.live
        ? `${playing ? "Playing" : "Paused"} on ${remote.deviceName}`
        : `Last played on ${remote.deviceName}`;
    return {
      ...player,
      shown: { songId: remote.songId, title: remote.title, artist: remote.artist, image: remote.image },
      hasSong: true,
      remoteMode: true,
      remoteLabel: label,
      isPlaying: playing,
      positionMs: remotePosition(remote, remoteNow) * 1000,
      durationMs: (remote.durationSec || 0) * 1000,
    };
  }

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
  return { ...player, shown, hasSong: !!(currentSong || pendingTrack), remoteMode: false };
}

export const formatTime = (ms) => {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
