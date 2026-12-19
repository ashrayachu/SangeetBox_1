import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import CircularProgress from "@mui/material/CircularProgress";
import { ListMusic, Pause, Pencil, Play, Trash2, X } from "lucide-react";
import { useDeletePlaylist, usePlaylist, useRemoveFromPlaylist, useUpdatePlaylist } from "../hooks/usePlaylists";
import { selectUser } from "../redux/slices/userAuth";
import { playPause } from "../redux/slices/playSong";
import { formatDuration, playItem } from "../utils/playback";

const MyPlaylist = () => {
  const { playlistId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const authStatus = useSelector((s) => s.auth.status);
  const currentSongId = useSelector((s) => s.playSong.currentSong?.songId || s.playSong.pendingSong?.songId);
  const playerStatus = useSelector((s) => s.playSong.status);
  const { data: playlist, isLoading, isError } = usePlaylist(playlistId);
  const updatePlaylist = useUpdatePlaylist();
  const deletePlaylist = useDeletePlaylist();
  const removeSong = useRemoveFromPlaylist();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");

  if (!user) {
    return (
      <div className="min-h-screen bg-black text-neutral-400 flex items-center justify-center">
        {authStatus === "loading" ? <CircularProgress sx={{ color: "white" }} /> : "Log in to see your playlists."}
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <CircularProgress sx={{ color: "white" }} />
      </div>
    );
  }
  if (isError || !playlist) {
    return <div className="min-h-screen bg-black text-neutral-400 p-10 text-center">This playlist doesn&apos;t exist.</div>;
  }

  const songs = playlist.songs || [];
  const isThisPlaying = songs.some((s) => s.songId === currentSongId);

  const play = (index) => playItem(dispatch, songs[index], { index, queue: songs });
  const playAll = () => {
    if (isThisPlaying) dispatch(playPause());
    else if (songs.length) play(0);
  };

  const saveName = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    updatePlaylist.mutate({ id: playlist.id, name: trimmed }, { onSuccess: () => setEditing(false) });
  };

  const remove = () => {
    if (!window.confirm(`Delete "${playlist.name}"? This can't be undone.`)) return;
    deletePlaylist.mutate({ id: playlist.id }, { onSuccess: () => navigate("/") });
  };

  return (
    <div className="w-full min-h-screen bg-black pb-40">
      <div className="w-full bg-gradient-to-b from-emerald-900/80 to-black flex flex-wrap items-end p-6 md:p-10 gap-6">
        {playlist.image ? (
          <img src={playlist.image} alt="" className="w-40 h-40 md:w-56 md:h-56 object-cover rounded-md shadow-2xl" />
        ) : (
          <div className="w-40 h-40 md:w-56 md:h-56 rounded-md bg-neutral-800 shadow-2xl flex items-center justify-center">
            <ListMusic className="h-16 w-16 text-neutral-500" />
          </div>
        )}
        <div className="flex flex-col gap-3 min-w-0 flex-1">
          <span className="text-xs uppercase tracking-wider text-neutral-300">Your playlist</span>
          {editing ? (
            <form onSubmit={saveName} className="flex gap-2 items-center">
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                className="bg-neutral-800 text-white text-2xl md:text-4xl font-bold rounded-md px-3 py-1 outline-none min-w-0 flex-1"
              />
              <button className="bg-white text-black rounded-full px-4 py-2 text-sm font-semibold">Save</button>
              <button type="button" onClick={() => setEditing(false)} className="p-2 text-neutral-300 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </form>
          ) : (
            <h1 className="text-3xl md:text-6xl font-extrabold text-white break-words">{playlist.name}</h1>
          )}
          <p className="text-sm text-neutral-300">
            {user.name} · {songs.length} {songs.length === 1 ? "song" : "songs"}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 px-6 md:px-10 py-5">
        <button
          onClick={playAll}
          disabled={!songs.length}
          className="w-14 h-14 rounded-full bg-green-500 hover:scale-105 disabled:opacity-40 transition-transform flex items-center justify-center"
          aria-label="Play playlist"
        >
          {isThisPlaying && playerStatus === "playing" ? (
            <Pause className="h-6 w-6 text-black" fill="black" />
          ) : (
            <Play className="h-6 w-6 text-black ml-0.5" fill="black" />
          )}
        </button>
        <button
          onClick={() => { setName(playlist.name); setEditing(true); }}
          className="p-2 rounded-full text-neutral-400 hover:text-white"
          title="Rename"
        >
          <Pencil className="h-5 w-5" />
        </button>
        <button onClick={remove} className="p-2 rounded-full text-neutral-400 hover:text-red-400" title="Delete playlist">
          <Trash2 className="h-5 w-5" />
        </button>
      </div>

      <div className="px-2 md:px-8">
        {songs.length === 0 ? (
          <p className="text-neutral-400 text-center mt-8">
            No songs yet. Play a song and use the <span className="text-white">+</span> button in the player to add it here.
          </p>
        ) : (
          <ul className="flex flex-col">
            {songs.map((song, index) => {
              const active = song.songId === currentSongId;
              return (
                <li
                  key={song.songId}
                  onClick={() => play(index)}
                  className="group grid grid-cols-[2rem_3rem_1fr_auto_auto] items-center gap-3 p-2 rounded-md hover:bg-neutral-800/70 cursor-pointer"
                >
                  <span className={`text-sm text-center ${active ? "text-green-500" : "text-neutral-400"}`}>{index + 1}</span>
                  {song.image ? (
                    <img src={song.image} alt="" className="w-12 h-12 rounded object-cover" />
                  ) : (
                    <div className="w-12 h-12 rounded bg-neutral-800" />
                  )}
                  <div className="min-w-0">
                    <div className={`truncate font-medium ${active ? "text-green-500" : "text-white"}`}>{song.name}</div>
                    <div className="truncate text-sm text-neutral-400">{song.artists?.join(", ")}</div>
                  </div>
                  <span className="text-sm text-neutral-400 hidden sm:block">{formatDuration(song.durationMs)}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeSong.mutate({ id: playlist.id, songId: song.songId });
                    }}
                    className="p-2 rounded-full text-neutral-500 opacity-100 md:opacity-0 group-hover:opacity-100 hover:text-white"
                    title="Remove from playlist"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default MyPlaylist;
