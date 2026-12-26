import React, { useEffect, useMemo } from "react";
import { useLocation, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import CircularProgress from "@mui/material/CircularProgress";
import { selectUser } from "../redux/slices/userAuth";
import { queueItemId, syncQueue } from "../redux/slices/playSong";
import { playItem } from "../utils/playback";
import { usePlaylistTracks, flattenPages } from "../hooks/useBrowse";
import PlaylistHeader from "../components/PlaylistHeader";
import SongList from "../components/SongList";
import LoadMore from "../components/LoadMore";

// The playlist's name and artwork: passed along by the link that opened this page,
// or found among the category playlists already loaded.
function usePlaylistInfo(playlistId) {
  const location = useLocation();
  const queryClient = useQueryClient();
  const fromLink = location.state?.playlist;
  if (fromLink?.id === playlistId) return fromLink;
  for (const [, data] of queryClient.getQueriesData({ queryKey: ["category-playlists"] })) {
    for (const page of data?.pages || []) {
      const found = page.items?.find((p) => p?.id === playlistId);
      if (found) return found;
    }
  }
  return null;
}

const Playlist = () => {
  const dispatch = useDispatch();
  const { playlistId } = useParams();
  const user = useSelector(selectUser);
  const authStatus = useSelector((state) => state.auth.status);
  const info = usePlaylistInfo(playlistId);

  const query = usePlaylistTracks(playlistId, !!user);
  const songs = useMemo(
    () => flattenPages(query.data, queueItemId).filter((item) => queueItemId(item)),
    [query.data]
  );
  const source = `playlist:${playlistId}`;
  const total = query.data?.pages?.[0]?.total;

  // Songs loaded by scrolling join the queue if it came from this playlist.
  useEffect(() => {
    if (songs.length) dispatch(syncQueue({ source, items: songs }));
  }, [dispatch, source, songs]);

  const handlePlay = (index) => playItem(dispatch, songs[index], { index, queue: songs, source });
  const count = Number.isFinite(total) ? `${total} songs` : songs.length ? `${songs.length} songs` : null;

  let body;
  if (!user) {
    body =
      authStatus === "loading" || authStatus === "idle" ? (
        <CircularProgress sx={{ color: "white" }} />
      ) : (
        <p className="text-neutral-400">Log in to see this playlist&apos;s songs.</p>
      );
  } else if (query.isPending) {
    body = <CircularProgress sx={{ color: "white" }} />;
  } else if (query.isError) {
    body = (
      <div className="text-neutral-400">
        <p>Couldn&apos;t load this playlist.</p>
        <button onClick={() => query.refetch()} className="mt-3 px-4 py-2 rounded-full bg-white text-black text-sm font-medium">
          Try again
        </button>
      </div>
    );
  } else if (!songs.length) {
    body = <p className="text-neutral-400">This playlist has no songs.</p>;
  }

  return (
    <div className="min-h-full bg-black">
      <PlaylistHeader
        image={info?.images?.[0]?.url}
        title={info?.name || "Playlist"}
        description={info?.description}
        count={count}
        onPlay={songs.length ? () => handlePlay(0) : null}
      />
      <div className="px-2 md:px-6 pt-2">
        {body ? (
          <div className="flex justify-center text-center py-16">{body}</div>
        ) : (
          <>
            <SongList items={songs} onPlay={handlePlay} />
            <LoadMore query={query} endText={songs.length > 20 ? "That's every song in this playlist." : null} />
          </>
        )}
      </div>
    </div>
  );
};

export default Playlist;
