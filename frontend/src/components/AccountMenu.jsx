import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { History, Library, LogOut, MonitorSpeaker, UserRound } from "lucide-react";
import { logout, selectIsAdmin, selectUser } from "../redux/slices/userAuth";
import Avatar from "./Avatar";

// The avatar in the navbar, and the menu it opens: who's signed in, and where to go.
export default function AccountMenu() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const isAdmin = useSelector(selectIsAdmin);
  const remote = useSelector((s) => s.playSong.remote);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const close = () => setOpen(false);
  const item = "flex items-center gap-3 w-full px-3 py-2.5 rounded-md text-left text-neutral-200 hover:bg-white/10 hover:text-white focus-visible:bg-white/10 outline-none";

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account"
        className="rounded-full p-0.5 bg-neutral-800 hover:scale-105 focus-visible:ring-2 focus-visible:ring-white outline-none transition"
      >
        <Avatar user={user} />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-72 rounded-xl bg-neutral-900 border border-neutral-800 shadow-2xl shadow-black/60 p-2 text-sm z-[70]">
          <div className="flex items-center gap-3 px-3 py-3">
            <Avatar user={user} size="w-12 h-12" text="text-lg" />
            <div className="min-w-0">
              <p className="font-semibold text-white truncate">{user.name}</p>
              <p className="text-neutral-400 truncate">{user.email}</p>
              {isAdmin && <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-marigold/15 text-marigold text-xs font-semibold">Admin</span>}
            </div>
          </div>
          {remote?.live && remote.isPlaying && !remote.thisDevice && (
            <p className="flex items-center gap-2 mx-1 mb-1 px-3 py-2 rounded-md bg-peacock/20 text-teal-200">
              <MonitorSpeaker className="w-4 h-4 shrink-0" />
              <span className="truncate">Playing on {remote.deviceName}</span>
            </p>
          )}
          <div className="border-t border-neutral-800 my-1" />
          <Link role="menuitem" to="/account" onClick={close} className={item}>
            <UserRound className="w-4 h-4" /> Account
          </Link>
          <Link role="menuitem" to="/recent" onClick={close} className={item}>
            <History className="w-4 h-4" /> Recently played
          </Link>
          {isAdmin && (
            <Link role="menuitem" to="/tracks" onClick={close} className={item}>
              <Library className="w-4 h-4" /> All songs
            </Link>
          )}
          <div className="border-t border-neutral-800 my-1" />
          <button
            role="menuitem"
            onClick={() => {
              close();
              dispatch(logout());
            }}
            className={item}
          >
            <LogOut className="w-4 h-4" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
