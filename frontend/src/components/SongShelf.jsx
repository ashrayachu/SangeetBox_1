import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { Play } from "lucide-react";
import { queueItemId, queueItemPreview } from "../redux/slices/playSong";
import { playItem } from "../utils/playback";

// A row of songs that scrolls sideways. Clicking one plays it, with the row as the queue.
export default function SongShelf({ title, subtitle, items, source, action }) {
  const dispatch = useDispatch();
  const currentId = useSelector((s) => s.playSong.pendingSong?.songId || s.playSong.currentSong?.songId);
  if (!items?.length) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-4 px-5 md:px-8">
        <div className="min-w-0">
          <h2 className="font-display text-2xl md:text-3xl text-white leading-tight">{title}</h2>
          {subtitle && <p className="text-sm text-neutral-400 truncate">{subtitle}</p>}
        </div>
        {action}
      </div>
      <ul className="no-scrollbar flex gap-1 overflow-x-auto snap-x scroll-px-3 md:scroll-px-6 px-3 md:px-6 pb-1">
        {items.map((item, index) => {
          const id = queueItemId(item);
          const { title: name, artist, image } = queueItemPreview(item);
          const current = id === currentId;
          return (
            <li key={`${id}-${index}`} className="snap-start shrink-0 w-36 md:w-44">
              <button
                onClick={() => playItem(dispatch, item, { index, queue: items, source })}
                className="group w-full p-2 rounded-lg text-left hover:bg-white/10 focus-visible:bg-white/10 outline-none"
              >
                <span className="relative block">
                  {image ? (
                    <img src={image} alt="" loading="lazy" className="aspect-square w-full object-cover rounded-md bg-neutral-800 shadow-lg shadow-black/40" />
                  ) : (
                    <span className="block aspect-square w-full rounded-md bg-neutral-800" />
                  )}
                  <span className="absolute right-2 bottom-2 w-10 h-10 rounded-full bg-marigold text-black flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 transition motion-reduce:transition-none">
                    <Play className="w-4 h-4 fill-black" />
                  </span>
                </span>
                <span className={`mt-2 block truncate font-medium ${current ? "text-marigold" : "text-white"}`}>{name}</span>
                <span className="block truncate text-sm text-neutral-400">{artist || " "}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
