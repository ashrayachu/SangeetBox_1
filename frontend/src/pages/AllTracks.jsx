import React, { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import CircularProgress from "@mui/material/CircularProgress";
import { selectIsAdmin } from "../redux/slices/userAuth";
import { queueItemId, syncQueue } from "../redux/slices/playSong";
import { playItem } from "../utils/playback";
import { useLibraryTracks, flattenPages } from "../hooks/useBrowse";
import PlaylistHeader from "../components/PlaylistHeader";
import SongList from "../components/SongList";
import LoadMore from "../components/LoadMore";

const SOURCE = "library";

// Every song in the library: admins only (the API enforces this too).
const AllTracks = () => {
  const dispatch = useDispatch();
  const isAdmin = useSelector(selectIsAdmin);
  const authStatus = useSelector((state) => state.auth.status);
  const query = useLibraryTracks(isAdmin);
  const songs = useMemo(() => flattenPages(query.data, queueItemId), [query.data]);
  const total = query.data?.pages?.[0]?.total;

  useEffect(() => {
    if (songs.length) dispatch(syncQueue({ source: SOURCE, items: songs }));
  }, [dispatch, songs]);

  if (!isAdmin) {
    return (
      <div className="w-full min-h-full py-24 flex items-center justify-center text-neutral-400">
        {authStatus === "loading" || authStatus === "idle" ? <CircularProgress sx={{ color: "white" }} /> : "This page is for admins only."}
      </div>
    );
  }

  const handlePlay = (index) => playItem(dispatch, songs[index], { index, queue: songs, source: SOURCE });

  return (
    <div className="min-h-full bg-black">
      <PlaylistHeader
        kicker="Library"
        title="All songs"
        description="Every song in the library, newest first."
        count={Number.isFinite(total) ? `${total} songs` : null}
        onPlay={songs.length ? () => handlePlay(0) : null}
      />
      <div className="px-2 md:px-6 pt-2">
        {query.isPending ? (
          <div className="flex justify-center py-16"><CircularProgress sx={{ color: "white" }} /></div>
        ) : query.isError ? (
          <div className="text-center py-16 text-neutral-400">
            <p>Couldn&apos;t load the songs.</p>
            <button onClick={() => query.refetch()} className="mt-3 px-4 py-2 rounded-full bg-white text-black text-sm font-medium">Try again</button>
          </div>
        ) : songs.length ? (
          <>
            <SongList items={songs} onPlay={handlePlay} />
            <LoadMore query={query} endText={songs.length > 20 ? "That's every song." : null} />
          </>
        ) : (
          <p className="text-center py-16 text-neutral-400">No songs yet.</p>
        )}
      </div>
    </div>
  );
};

export default AllTracks;
