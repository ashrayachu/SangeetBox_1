import React from "react";
import { useNavigate } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import { useCategoryPlaylists, flattenPages } from "../hooks/useBrowse";
import LoadMore from "./LoadMore";

// A category's playlists (Hindi, Tamil, ...) as a grid that grows as you scroll.
export default function CategoryPage({ category, title, accent = "from-neutral-800" }) {
  const navigate = useNavigate();
  const query = useCategoryPlaylists(category);
  const playlists = flattenPages(query.data, (p) => p.id);

  return (
    <div className="text-white">
      <div className={`bg-gradient-to-b ${accent} to-black px-5 md:px-8 pt-10 pb-6`}>
        <p className="text-sm text-neutral-300">Playlists</p>
        <h1 className="text-4xl md:text-6xl font-bold mt-1">{title}</h1>
      </div>

      <div className="px-3 md:px-6">
        {query.isPending ? (
          <div className="flex justify-center py-16">
            <CircularProgress sx={{ color: "white" }} />
          </div>
        ) : query.isError ? (
          <div className="text-center py-16 text-neutral-400">
            <p>Couldn&apos;t load playlists.</p>
            <button onClick={() => query.refetch()} className="mt-3 px-4 py-2 rounded-full bg-white text-black text-sm font-medium">
              Try again
            </button>
          </div>
        ) : playlists.length === 0 ? (
          <p className="text-center py-16 text-neutral-400">No playlists found.</p>
        ) : (
          <>
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2 md:gap-4">
              {playlists.map((playlist) => (
                <li key={playlist.id}>
                  <button
                    onClick={() => navigate(`/playlist/${playlist.id}`, { state: { playlist } })}
                    className="w-full p-2 md:p-3 rounded-lg text-left hover:bg-neutral-800/80 focus-visible:bg-neutral-800 outline-none transition-colors"
                  >
                    {playlist.images?.[0]?.url ? (
                      <img src={playlist.images[0].url} alt="" loading="lazy" className="aspect-square w-full object-cover rounded-md bg-neutral-800 shadow-lg" />
                    ) : (
                      <div className="aspect-square w-full rounded-md bg-neutral-800" />
                    )}
                    <p className="mt-2 text-sm font-medium truncate" title={playlist.name}>{playlist.name}</p>
                  </button>
                </li>
              ))}
            </ul>
            <LoadMore query={query} />
          </>
        )}
      </div>
    </div>
  );
}
