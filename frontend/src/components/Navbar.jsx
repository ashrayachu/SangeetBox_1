import React, { useEffect, useState } from "react";
import { Link, useLocation, useMatch, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Home, Search, X } from "lucide-react";
import logo from "../assets/sangeeth-logo-bg.png";
import { googleAuth, selectUser } from "../redux/slices/userAuth";
import { recentSearches } from "../hooks/useHomeData";
import AccountMenu from "./AccountMenu";

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const authStatus = useSelector((state) => state.auth.status);
  const searchMatch = useMatch("/search/:query");
  const [query, setQuery] = useState("");

  useEffect(() => {
    dispatch(googleAuth());
  }, [dispatch]);

  // The box shows the search being looked at.
  useEffect(() => {
    setQuery(searchMatch ? decodeURIComponent(searchMatch.params.query) : "");
  }, [searchMatch?.params.query]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return navigate("/search");
    recentSearches.add(q);
    navigate(`/search/${encodeURIComponent(q)}`);
  };

  const atHome = location.pathname === "/";

  return (
    <header className="sticky top-0 z-50 bg-black px-3 md:px-4 py-2.5 flex items-center gap-2 md:gap-4">
      <Link to="/" className="hidden md:block shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white" aria-label="SangeethBox home">
        <img src={logo} alt="" className="w-10 h-10" />
      </Link>

      <div className="flex-1 flex justify-center items-center gap-2 min-w-0">
        <Link
          to="/"
          aria-label="Home"
          className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center bg-neutral-800 hover:bg-neutral-700 outline-none focus-visible:ring-2 focus-visible:ring-white ${atHome ? "text-white" : "text-neutral-400"}`}
        >
          <Home className="w-5 h-5" />
        </Link>

        <form role="search" onSubmit={submit} className="relative w-full max-w-[480px]">
          <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => !query && location.pathname !== "/search" && navigate("/search")}
            enterKeyHint="search"
            aria-label="Search songs and playlists"
            placeholder="Search songs, artists, playlists"
            className="w-full h-11 rounded-full bg-neutral-800 hover:bg-neutral-700 focus:bg-neutral-700 pl-12 pr-11 text-white placeholder:text-neutral-400 outline-none focus-visible:ring-2 focus-visible:ring-white [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>
      </div>

      <div className="shrink-0 flex items-center gap-2">
        {user ? (
          <AccountMenu />
        ) : authStatus === "loading" || authStatus === "idle" ? (
          <span className="w-10 h-10 rounded-full bg-neutral-800 animate-pulse" />
        ) : (
          <>
            <Link to="/register" className="hidden sm:block px-3 py-2 text-sm font-semibold text-neutral-300 hover:text-white">
              Sign up
            </Link>
            <Link to="/login" className="px-5 py-2.5 rounded-full bg-white text-black text-sm font-semibold hover:scale-105 transition">
              Log in
            </Link>
          </>
        )}
      </div>
    </header>
  );
};

export default Navbar;
