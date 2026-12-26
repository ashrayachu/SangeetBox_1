import { playSong, queueItemId, queueItemPreview, setCurrentIndex, setPlaylist, setQueueSource } from "../redux/slices/playSong";

// Start a song from any list. The player appears immediately with the song's
// title and artwork and a loading state; a later click always wins.
// `queue` replaces the queue (for next/previous); `index` is the song's place in it.
// `source` names the list the queue came from, so pages of it loaded later join the queue.
export function playItem(dispatch, item, { index, queue, source } = {}) {
  const songId = queueItemId(item);
  if (!songId) return;
  if (queue) {
    dispatch(setPlaylist(queue));
    if (source) dispatch(setQueueSource(source));
  }
  if (index !== undefined) dispatch(setCurrentIndex(index));
  dispatch(
    playSong({ songId, songUrl: `https://open.spotify.com/track/${songId}`, preview: queueItemPreview(item) })
  );
}

export const formatDuration = (ms) => {
  if (!ms) return "";
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
