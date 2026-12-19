import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Check, ListPlus, Plus } from "lucide-react";
import { selectUser } from "../redux/slices/userAuth";
import { useAddToPlaylist, useCreatePlaylist, usePlaylists } from "../hooks/usePlaylists";

// "+" button that adds a song to one of the user's playlists (or a new one).
const AddToPlaylistMenu = ({ songId, songDetails, className = "", placement = "top" }) => {
  const user = useSelector(selectUser);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const ref = useRef(null);
  const { data: playlists = [] } = usePlaylists();
  const addSong = useAddToPlaylist();
  const createPlaylist = useCreatePlaylist();

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!songId) return null;

  const add = (id) => addSong.mutate({ id, songId, songDetails }, { onSuccess: () => setOpen(false) });

  const createAndAdd = (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    createPlaylist.mutate({ name }, { onSuccess: (p) => { setNewName(""); add(p.id); } });
  };

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="p-1.5 rounded-full text-neutral-400 hover:text-white hover:bg-white/10"
        title="Add to playlist"
        aria-label="Add to playlist"
      >
        <ListPlus className="h-5 w-5" />
      </button>
      {open && (
        <div
          className={`absolute ${placement === "top" ? "bottom-full mb-2" : "top-full mt-2"} left-0 z-[70] w-64 rounded-lg bg-neutral-800 shadow-2xl border border-neutral-700 p-2 text-sm`}
        >
          {!user ? (
            <p className="p-2 text-neutral-300">
              <Link to="/login" className="underline">Log in</Link> to save songs to playlists.
            </p>
          ) : (
            <>
              <div className="px-2 py-1 text-xs uppercase tracking-wider text-neutral-400">Add to playlist</div>
              <div className="max-h-56 overflow-y-auto">
                {playlists.map((p) => (
                  <button
                    key={p.id}
                    disabled={addSong.isPending}
                    onClick={() => add(p.id)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-2 rounded-md text-left text-white hover:bg-neutral-700"
                  >
                    <span className="truncate">{p.name}</span>
                    <span className="text-xs text-neutral-400 shrink-0">{p.songCount}</span>
                  </button>
                ))}
                {playlists.length === 0 && <p className="px-2 py-2 text-neutral-400">No playlists yet.</p>}
              </div>
              <form onSubmit={createAndAdd} className="flex gap-2 border-t border-neutral-700 mt-2 pt-2">
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={100}
                  placeholder="New playlist"
                  className="flex-1 min-w-0 bg-neutral-900 text-white rounded-md px-2 py-1.5 outline-none focus:ring-1 focus:ring-green-500"
                />
                <button
                  disabled={!newName.trim() || createPlaylist.isPending}
                  className="px-2 rounded-md bg-green-500 text-black disabled:opacity-50"
                  aria-label="Create and add"
                >
                  {createPlaylist.isPending ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default AddToPlaylistMenu;
