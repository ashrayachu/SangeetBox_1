import React from "react";
import { Play } from "lucide-react";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1483032469466-b937c425697b?q=80&w=600&auto=format&fit=crop";

// Artwork, title and a play button at the top of a song list page.
export default function PlaylistHeader({ image, kicker = "Playlist", title, description, count, onPlay }) {
  return (
    <div className="bg-gradient-to-b from-cyan-900 to-black px-5 md:px-8 pt-10 pb-6 text-white">
      <div className="flex flex-col sm:flex-row sm:items-end gap-5 md:gap-8">
        <img
          src={image || FALLBACK_IMAGE}
          alt=""
          className="w-40 h-40 md:w-56 md:h-56 object-cover rounded-md shadow-2xl bg-neutral-800 shrink-0"
        />
        <div className="min-w-0 flex flex-col gap-2">
          <p className="text-sm text-neutral-300">{kicker}</p>
          <h1 className="font-display text-3xl md:text-5xl lg:text-6xl leading-tight line-clamp-2 break-words" title={title}>{title}</h1>
          {description && <p className="text-neutral-300 line-clamp-2">{description}</p>}
          {count && <p className="text-sm text-neutral-400">{count}</p>}
        </div>
      </div>
      <button
        onClick={onPlay}
        disabled={!onPlay}
        aria-label="Play"
        className="mt-6 w-14 h-14 rounded-full bg-green-500 hover:bg-green-400 hover:scale-105 disabled:opacity-40 disabled:hover:scale-100 text-black flex items-center justify-center shadow-lg transition"
      >
        <Play className="w-6 h-6 fill-black" />
      </button>
    </div>
  );
}
