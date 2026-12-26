import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import client from "../api/client";
import { selectUser } from "../redux/slices/userAuth";

// Songs started on any of the user's devices, newest first (backend: GET /api/playback/recent).
// Returned in the Spotify track shape the lists and the player read.
export function useRecentlyPlayed() {
  const user = useSelector(selectUser);
  return useQuery({
    queryKey: ["recent-played", user?.id],
    enabled: !!user,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data } = await client.get("/api/playback/recent");
      return (data?.data || []).map((s) => ({
        songId: s.songId,
        name: s.title || "Unknown song",
        artists: s.artist ? s.artist.split(", ").map((name) => ({ name })) : [],
        image: s.image,
        playedAt: s.playedAt,
      }));
    },
  });
}

// Search results (cached on the server), used by the search page and suggestions.
export function useSearch(query) {
  const q = (query || "").trim();
  return useQuery({
    queryKey: ["search", q.toLowerCase()],
    enabled: !!q,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data } = await client.get("/api/search", { params: { query: q } });
      return {
        tracks: (data?.tracks?.items || []).filter((t) => t?.id),
        playlists: (data?.playlists?.items || []).filter((p) => p?.id),
      };
    },
  });
}

// The artist the user plays most among their recent songs.
export function topArtist(recent) {
  const counts = new Map();
  for (const song of (recent || []).slice(0, 15)) {
    const name = song.artists?.[0]?.name;
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  }
  let best = null;
  for (const [name, n] of counts) if (!best || n > best.n) best = { name, n };
  return best?.name || null;
}

// Suggestions: songs and playlists like the artist the user plays most.
export function useSuggestions(recent) {
  const artist = topArtist(recent);
  const search = useSearch(artist);
  const played = new Set((recent || []).map((s) => s.songId));
  return {
    artist,
    isLoading: search.isLoading,
    tracks: (search.data?.tracks || []).filter((t) => !played.has(t.id)),
    playlists: search.data?.playlists || [],
  };
}

// Recent searches, kept in this browser.
const SEARCHES_KEY = "recentSearches";
export const recentSearches = {
  list() {
    try {
      const list = JSON.parse(localStorage.getItem(SEARCHES_KEY) || "[]");
      return Array.isArray(list) ? list.filter((q) => typeof q === "string") : [];
    } catch {
      return [];
    }
  },
  add(query) {
    const q = query.trim();
    if (!q) return;
    const next = [q, ...this.list().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8);
    localStorage.setItem(SEARCHES_KEY, JSON.stringify(next));
  },
  remove(query) {
    localStorage.setItem(SEARCHES_KEY, JSON.stringify(this.list().filter((x) => x !== query)));
  },
  clear() {
    localStorage.removeItem(SEARCHES_KEY);
  },
};
