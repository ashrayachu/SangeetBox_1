import React from "react";
import { useSelector } from "react-redux";
import { AudioLines } from "lucide-react";
import { queueItemId, queueItemPreview } from "../redux/slices/playSong";
import { formatDuration } from "../utils/playback";

const durationOf = (item) => (item?.track || item?.songDetails || item)?.duration_ms;

// A list of songs in any queue-item shape. Clicking a row calls onPlay(index).
export default function SongList({ items, onPlay }) {
  const currentId = useSelector((s) => s.playSong.pendingSong?.songId || s.playSong.currentSong?.songId);

  return (
    <div className="text-white">
      <div className="hidden sm:grid grid-cols-[2.5rem_1fr_4rem] gap-3 px-3 pb-2 mb-2 border-b border-neutral-800 text-xs uppercase tracking-wider text-neutral-500">
        <span className="text-right">#</span>
        <span>Title</span>
        <span className="text-right">Time</span>
      </div>
      <ul>
        {items.map((item, index) => {
          const id = queueItemId(item);
          const { title, artist, image } = queueItemPreview(item);
          const current = id && id === currentId;
          return (
            <li key={`${id || "song"}-${index}`}>
              <button
                onClick={() => onPlay(index)}
                className="group w-full grid grid-cols-[2.5rem_1fr_4rem] items-center gap-3 px-3 py-2 rounded-md text-left hover:bg-neutral-800/80 focus-visible:bg-neutral-800 outline-none"
              >
                <span className="text-right text-sm tabular-nums text-neutral-500">
                  {current ? <AudioLines className="inline h-4 w-4 text-green-500" /> : index + 1}
                </span>
                <span className="flex items-center gap-3 min-w-0">
                  {image ? (
                    <img src={image} alt="" loading="lazy" className="w-11 h-11 rounded object-cover shrink-0 bg-neutral-800" />
                  ) : (
                    <span className="w-11 h-11 rounded bg-neutral-800 shrink-0" />
                  )}
                  <span className="min-w-0">
                    <span className={`block truncate ${current ? "text-green-500" : "text-white"}`}>{title}</span>
                    {artist && <span className="block truncate text-sm text-neutral-400">{artist}</span>}
                  </span>
                </span>
                <span className="text-right text-sm tabular-nums text-neutral-500">{formatDuration(durationOf(item))}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
