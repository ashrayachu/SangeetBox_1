import { useEffect } from "react";
import { useSelector, useStore } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import { selectUser } from "../redux/slices/userAuth";
import { startPlaybackSync } from "../sync/playbackSync";

// Keeps playback in sync with the user's other devices while they're logged in.
export default function PlaybackSync() {
  const userId = useSelector(selectUser)?.id;
  const store = useStore();
  useEffect(() => (userId ? startPlaybackSync(store) : undefined), [userId, store]);

  // A new song started here: refresh "Recently played" once the server has it.
  const queryClient = useQueryClient();
  const songId = useSelector((s) => s.playSong.currentSong?.songId);
  useEffect(() => {
    if (!songId || !userId) return undefined;
    const timer = setTimeout(() => queryClient.invalidateQueries({ queryKey: ["recent-played"] }), 2500);
    return () => clearTimeout(timer);
  }, [songId, userId, queryClient]);
  return null;
}
