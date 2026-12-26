import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import CircularProgress from "@mui/material/CircularProgress";
import { Clock, Play, X } from "lucide-react";
import { selectUser } from "../redux/slices/userAuth";
import { queueItemPreview } from "../redux/slices/playSong";
import { playItem } from "../utils/playback";
import { recentSearches, useRecentlyPlayed, useSearch } from "../hooks/useHomeData";
import SongList from "../components/SongList";
import SongShelf from "../components/SongShelf";
import LanguageTiles from "../components/LanguageTiles";

// Before searching: recent searches, recently played and the languages.
function SearchStart() {
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const recent = useRecentlyPlayed();
  const [searches, setSearches] = useState(() => recentSearches.list());

  return (
    <div className="flex flex-col gap-10 py-8">
      {searches.length > 0 && (
        <section className="px-5 md:px-8">
          <div className="flex items-end justify-between mb-3">
            <h2 className="font-display text-2xl md:text-3xl text-white">Recent searches</h2>
            <button
              onClick={() => {
                recentSearches.clear();
                setSearches([]);
              }}
              className="text-sm font-semibold text-neutral-400 hover:text-white"
            >
              Clear
            </button>
          </div>
          <ul className="flex flex-wrap gap-2">
            {searches.map((q) => (
              <li key={q} className="flex items-center rounded-full bg-neutral-800 text-white">
                <button onClick={() => navigate(`/search/${encodeURIComponent(q)}`)} className="flex items-center gap-2 pl-4 pr-2 py-2 hover:text-marigold">
                  <Clock className="w-4 h-4 text-neutral-400" /> {q}
                </button>
                <button
                  onClick={() => {
                    recentSearches.remove(q);
                    setSearches(recentSearches.list());
                  }}
                  aria-label={`Remove ${q}`}
                  className="pr-3 pl-1 py-2 text-neutral-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {user ? (
        <SongShelf title="Recently played" items={recent.data || []} source="recent" />
      ) : (
        <p className="px-5 md:px-8 text-neutral-400">
          <Link to="/login" className="text-white font-semibold underline underline-offset-4">Log in</Link> to search and see your recently played songs.
        </p>
      )}

      <section className="px-5 md:px-8">
        <h2 className="font-display text-2xl md:text-3xl text-white mb-3">Browse by language</h2>
        <LanguageTiles compact />
      </section>
    </div>
  );
}

// The first song found, shown large.
function TopResult({ track, onPlay }) {
  const { title, artist, image } = queueItemPreview(track);
  return (
    <button onClick={onPlay} className="group w-full flex flex-col gap-4 p-5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-left outline-none focus-visible:ring-2 focus-visible:ring-white transition-colors">
      {image ? <img src={image} alt="" className="w-24 h-24 rounded-md object-cover shadow-xl" /> : <span className="w-24 h-24 rounded-md bg-neutral-800" />}
      <span className="min-w-0">
        <span className="block font-display text-3xl text-white leading-tight line-clamp-2">{title}</span>
        <span className="block text-neutral-400 truncate">{artist}</span>
      </span>
      <span className="self-end -mt-10 w-12 h-12 rounded-full bg-marigold text-black flex items-center justify-center shadow-lg group-hover:scale-105 transition">
        <Play className="w-5 h-5 fill-black ml-0.5" />
      </span>
    </button>
  );
}

function SearchResults({ query }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const search = useSearch(query);
  const tracks = search.data?.tracks || [];
  const playlists = search.data?.playlists || [];
  const play = (index) => playItem(dispatch, tracks[index], { index, queue: tracks, source: `search:${query}` });

  if (search.isPending) {
    return <div className="flex justify-center py-20"><CircularProgress sx={{ color: "white" }} /></div>;
  }
  if (search.isError) {
    return (
      <div className="text-center py-20 text-neutral-400">
        <p>Search isn&apos;t working right now.</p>
        <button onClick={() => search.refetch()} className="mt-3 px-4 py-2 rounded-full bg-white text-black text-sm font-medium">Try again</button>
      </div>
    );
  }
  if (!tracks.length && !playlists.length) {
    return (
      <div className="text-center py-20">
        <p className="font-display text-3xl text-white">Nothing found for “{query}”</p>
        <p className="text-neutral-400 mt-2">Check the spelling, or try an artist or film name.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10 py-6">
      {tracks.length > 0 && (
        <div className="px-3 md:px-6 grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6">
          <section>
            <h2 className="font-display text-2xl md:text-3xl text-white mb-3 px-2">Top result</h2>
            <TopResult track={tracks[0]} onPlay={() => play(0)} />
          </section>
          <section>
            <h2 className="font-display text-2xl md:text-3xl text-white mb-3 px-2">Songs</h2>
            <SongList items={tracks} onPlay={play} />
          </section>
        </div>
      )}
      {playlists.length > 0 && (
        <section className="px-3 md:px-6">
          <h2 className="font-display text-2xl md:text-3xl text-white mb-3 px-2">Playlists</h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2">
            {playlists.map((playlist) => (
              <li key={playlist.id}>
                <button
                  onClick={() => navigate(`/playlist/${playlist.id}`, { state: { playlist } })}
                  className="w-full p-2 md:p-3 rounded-lg text-left hover:bg-white/10 focus-visible:bg-white/10 outline-none"
                >
                  {playlist.images?.[0]?.url ? (
                    <img src={playlist.images[0].url} alt="" loading="lazy" className="aspect-square w-full object-cover rounded-md bg-neutral-800" />
                  ) : (
                    <span className="block aspect-square w-full rounded-md bg-neutral-800" />
                  )}
                  <span className="mt-2 block text-sm font-medium text-white truncate" title={playlist.name}>{playlist.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const Search = () => {
  const { query } = useParams();
  const user = useSelector(selectUser);
  const q = query ? decodeURIComponent(query).trim() : "";
  return (
    <div className="min-h-full text-white">
      {q && user ? <SearchResults query={q} /> : <SearchStart />}
    </div>
  );
};

export default Search;
