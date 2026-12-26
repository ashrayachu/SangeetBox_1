import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Play } from "lucide-react";
import { selectUser } from "../redux/slices/userAuth";
import { queueItemPreview } from "../redux/slices/playSong";
import { playItem } from "../utils/playback";
import { useRecentlyPlayed, useSuggestions } from "../hooks/useHomeData";
import { useCategoryPlaylists } from "../hooks/useBrowse";
import LanguageTiles from "../components/LanguageTiles";
import SongShelf from "../components/SongShelf";
import PlaylistShelf from "../components/PlaylistShelf";

const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return "Late night";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

// The last song played, over its own artwork, ready to play again.
function ContinueCard({ song, queue }) {
  const dispatch = useDispatch();
  const { title, artist, image } = queueItemPreview(song);
  return (
    <div className="relative overflow-hidden rounded-2xl">
      {image && <img src={image} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl saturate-150 opacity-70" />}
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-black/10" aria-hidden="true" />
      <div className="relative flex items-center gap-4 md:gap-6 p-4 md:p-6">
        {image ? (
          <img src={image} alt="" className="w-24 h-24 md:w-36 md:h-36 rounded-lg object-cover shadow-2xl shadow-black/60 shrink-0" />
        ) : (
          <span className="w-24 h-24 md:w-36 md:h-36 rounded-lg bg-neutral-800 shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm text-white/75">Last played</p>
          <p className="font-display text-2xl md:text-4xl text-white leading-tight truncate">{title}</p>
          {artist && <p className="text-white/80 truncate">{artist}</p>}
        </div>
        <button
          onClick={() => playItem(dispatch, song, { index: 0, queue, source: "recent" })}
          aria-label={`Play ${title}`}
          className="shrink-0 w-14 h-14 md:w-16 md:h-16 rounded-full bg-marigold text-black flex items-center justify-center shadow-xl hover:scale-105 focus-visible:ring-4 focus-visible:ring-white/70 outline-none transition motion-reduce:transition-none"
        >
          <Play className="w-6 h-6 md:w-7 md:h-7 fill-black ml-0.5" />
        </button>
      </div>
    </div>
  );
}

const Home = () => {
  const user = useSelector(selectUser);
  const firstName = user?.name?.split(" ")[0];
  const recent = useRecentlyPlayed();
  const recentSongs = recent.data || [];
  const suggestions = useSuggestions(recentSongs);
  const trending = useCategoryPlaylists("trending");
  const trendingPlaylists = trending.data?.pages?.[0]?.items || [];

  return (
    <div className="p-2 text-white flex flex-col gap-10 pb-6">
      <header className="relative p-2 px-5 md:px-8 pt-8 md:pt-10 flex flex-col gap-6 rounded-md overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-rani/35 via-indigo-night/20 to-transparent"
          aria-hidden="true"
        />
        <h1 className="relative font-display text-4xl md:text-6xl leading-[1.05]">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        {recentSongs[0] ? (
          <div className="relative">
            <ContinueCard song={recentSongs[0]} queue={recentSongs} />
          </div>
        ) : !user ? (
          <p className="relative text-neutral-300 max-w-xl">
            <Link to="/login" className="text-white font-semibold underline underline-offset-4 hover:text-marigold">
              Log in
            </Link>{" "}
            to play songs, sing along with karaoke and pick up where you left off on any device.
          </p>
        ) : (
          <p className="relative text-neutral-300 max-w-xl">Pick a language to start listening. Songs you play show up here.</p>
        )}
      </header>

      <section className="px-5 md:px-8 flex flex-col gap-3">
        <h2 className="font-display text-2xl md:text-3xl leading-tight">Listen in your language</h2>
        <LanguageTiles />
      </section>

      <SongShelf
        title="Recently played"
        subtitle="On this browser and your phone"
        items={recentSongs}
        source="recent"
        action={
          recentSongs.length > 6 ? (
            <Link to="/recent" className="shrink-0 text-sm font-semibold text-neutral-400 hover:text-white">
              Show all
            </Link>
          ) : null
        }
      />

      {suggestions.artist && (
        <SongShelf
          title={`More like ${suggestions.artist}`}
          subtitle="Suggested from what you play most"
          items={suggestions.tracks}
          source={`suggest:${suggestions.artist}`}
        />
      )}
      {suggestions.artist && (
        <PlaylistShelf title={`Playlists with ${suggestions.artist}`} playlists={suggestions.playlists.slice(0, 10)} />
      )}

      <PlaylistShelf title="Popular playlists" playlists={trendingPlaylists} />
    </div>
  );
};

export default Home;
