import React, { useState } from "react";
import { useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Cloud, ListMusic, Plus } from "lucide-react";
import CircularProgress from "@mui/material/CircularProgress";
import { selectIsAdmin, selectUser } from "../redux/slices/userAuth";
import { useCreatePlaylist, usePlaylists } from "../hooks/usePlaylists";

// "Your Library": the user's own playlists, plus the Cloudinary library for admins.
const LibraryList = ({ onNavigate }) => {
  const user = useSelector(selectUser);
  const isAdmin = useSelector(selectIsAdmin);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data: playlists = [], isLoading } = usePlaylists();
  const createPlaylist = useCreatePlaylist();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const go = (path) => {
    navigate(path);
    onNavigate?.();
  };

  const submit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    createPlaylist.mutate(
      { name: trimmed },
      {
        onSuccess: (playlist) => {
          setName("");
          setCreating(false);
          go(`/my-playlist/${playlist.id}`);
        },
      }
    );
  };

  if (!user) {
    return (
      <div className="p-4 text-sm text-neutral-400 flex flex-col gap-3">
        <p>Log in to create playlists and keep your favourite songs together.</p>
        <Link to="/login" onClick={onNavigate} className="self-start bg-white text-black rounded-full px-4 py-1.5 font-semibold">
          Log in
        </Link>
      </div>
    );
  }

  const row = (active) =>
    `flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
      active ? "bg-neutral-800" : "hover:bg-neutral-800/70"
    }`;

  return (
    <div className="flex flex-col gap-1 p-2">
      <div className="flex items-center justify-between px-2 pb-2">
        <span className="text-xs uppercase tracking-wider text-neutral-400">Playlists</span>
        <button
          className="p-1.5 rounded-full text-neutral-300 hover:text-white hover:bg-neutral-800"
          onClick={() => setCreating((v) => !v)}
          title="New playlist"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {creating && (
        <form onSubmit={submit} className="flex gap-2 px-2 pb-2">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            placeholder="Playlist name"
            className="flex-1 min-w-0 bg-neutral-800 text-white text-sm rounded-md px-3 py-1.5 outline-none focus:ring-1 focus:ring-green-500"
          />
          <button
            disabled={createPlaylist.isPending || !name.trim()}
            className="bg-green-500 disabled:opacity-50 text-black text-sm font-semibold rounded-md px-3"
          >
            Create
          </button>
        </form>
      )}

      {isAdmin && (
        <div className={row(pathname === "/tracks")} onClick={() => go("/tracks")}>
          <div className="w-12 h-12 rounded-md bg-gradient-to-br from-sky-500 to-indigo-700 flex items-center justify-center">
            <Cloud className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-white truncate">All songs</div>
            <div className="text-xs text-neutral-400">Admin · Cloudinary library</div>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="flex justify-center py-4">
          <CircularProgress size={20} sx={{ color: "white" }} />
        </div>
      )}

      {!isLoading && playlists.length === 0 && !creating && (
        <button onClick={() => setCreating(true)} className="mx-2 mt-1 p-3 rounded-lg bg-neutral-800/60 text-left text-sm text-neutral-300 hover:bg-neutral-800">
          <div className="font-semibold text-white">Create your first playlist</div>
          <div className="text-xs mt-1">Then add songs from the player with the + button.</div>
        </button>
      )}

      {playlists.map((p) => (
        <div key={p.id} className={row(pathname === `/my-playlist/${p.id}`)} onClick={() => go(`/my-playlist/${p.id}`)}>
          {p.image ? (
            <img src={p.image} alt="" className="w-12 h-12 rounded-md object-cover" />
          ) : (
            <div className="w-12 h-12 rounded-md bg-neutral-700 flex items-center justify-center">
              <ListMusic className="h-5 w-5 text-neutral-300" />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-semibold text-white truncate">{p.name}</div>
            <div className="text-xs text-neutral-400">
              Playlist · {p.songCount} {p.songCount === 1 ? "song" : "songs"}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default LibraryList;
