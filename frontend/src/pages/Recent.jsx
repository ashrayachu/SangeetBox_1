import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import { selectUser } from "../redux/slices/userAuth";
import { playItem } from "../utils/playback";
import { useRecentlyPlayed } from "../hooks/useHomeData";
import PlaylistHeader from "../components/PlaylistHeader";
import SongList from "../components/SongList";

// Songs played on any of the user's devices, newest first.
const Recent = () => {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const recent = useRecentlyPlayed();
  const songs = recent.data || [];
  const play = (index) => playItem(dispatch, songs[index], { index, queue: songs, source: "recent" });

  return (
    <div className="min-h-full">
      <PlaylistHeader
        kicker="Your history"
        title="Recently played"
        description="The last 30 songs you played, on this browser and your phone."
        image={songs[0]?.image}
        count={songs.length ? `${songs.length} songs` : null}
        onPlay={songs.length ? () => play(0) : null}
      />
      <div className="px-2 md:px-6 pt-2">
        {!user ? (
          <p className="text-center py-16 text-neutral-400">
            <Link to="/login" className="text-white font-semibold underline underline-offset-4">Log in</Link> to see what you played.
          </p>
        ) : recent.isPending ? (
          <div className="flex justify-center py-16"><CircularProgress sx={{ color: "white" }} /></div>
        ) : songs.length ? (
          <SongList items={songs} onPlay={play} />
        ) : (
          <p className="text-center py-16 text-neutral-400">Songs you play will show up here.</p>
        )}
      </div>
    </div>
  );
};

export default Recent;
