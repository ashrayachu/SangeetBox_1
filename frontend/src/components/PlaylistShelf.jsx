import React from "react";
import { useNavigate } from "react-router-dom";

// A row of playlists that scrolls sideways; clicking one opens it.
export default function PlaylistShelf({ title, subtitle, playlists }) {
  const navigate = useNavigate();
  if (!playlists?.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <div className="px-5 md:px-8">
        <h2 className="font-display text-2xl md:text-3xl text-white leading-tight">{title}</h2>
        {subtitle && <p className="text-sm text-neutral-400">{subtitle}</p>}
      </div>
      <ul className="no-scrollbar flex gap-1 overflow-x-auto snap-x scroll-px-3 md:scroll-px-6 px-3 md:px-6 pb-1">
        {playlists.map((playlist) => (
          <li key={playlist.id} className="snap-start shrink-0 w-36 md:w-44">
            <button
              onClick={() => navigate(`/playlist/${playlist.id}`, { state: { playlist } })}
              className="w-full p-2 rounded-lg text-left hover:bg-white/10 focus-visible:bg-white/10 outline-none"
            >
              {playlist.images?.[0]?.url ? (
                <img src={playlist.images[0].url} alt="" loading="lazy" className="aspect-square w-full object-cover rounded-md bg-neutral-800 shadow-lg shadow-black/40" />
              ) : (
                <span className="block aspect-square w-full rounded-md bg-neutral-800" />
              )}
              <span className="mt-2 block text-sm font-medium text-white truncate" title={playlist.name}>{playlist.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
