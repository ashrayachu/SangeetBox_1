import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";

const songUrlOf = (id) => `https://open.spotify.com/track/${id}`;
const TRACKS_PAGE = 50;

// ---- Song shapes -> the player's queue items { songId, songUrl, title, image, artist } ----
export const spotifyTrackToQueueItem = (t) => ({
  songId: t?.id,
  songUrl: t?.id ? songUrlOf(t.id) : null,
  title: t?.name || "Unknown song",
  image: t?.album?.images?.[0]?.url || null,
  artist: (t?.artists || []).map((a) => a?.name).filter(Boolean).join(", "),
});

// A Spotify playlist item ({ track: {...} }, the shape can vary).
export const playlistItemToQueueItem = (item, fallbackImage) => {
  const t = item?.track || item?.data || item;
  const id = t?.id || t?.track?.id;
  return {
    songId: id,
    songUrl: id ? songUrlOf(id) : null,
    title: t?.name || t?.track?.name || "Unknown song",
    image: t?.album?.images?.[0]?.url || t?.albumOfTrack?.coverArt?.sources?.[0]?.url || fallbackImage || null,
    artist: (t?.artists || []).map((a) => a?.name || a?.profile?.name).filter(Boolean).join(", "),
  };
};

// ---- Recently played: songs started on any of the user's devices (GET /api/playback/recent) ----
export function useRecentlyPlayed() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["recent-played", user?.id],
    enabled: !!user,
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data } = await client.get("/api/playback/recent");
      return (data?.data || [])
        .filter((s) => s?.songId)
        .map((s) => ({ songId: s.songId, songUrl: songUrlOf(s.songId), title: s.title || "Unknown song", image: s.image, artist: s.artist || "" }));
    },
  });
}

// ---- Search (cached on the server) ----
export function useSearch(query) {
  const q = (query || "").trim();
  return useQuery({
    queryKey: ["search", q.toLowerCase()],
    enabled: !!q,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data } = await client.get("/api/search", { params: { query: q } });
      return {
        tracks: (data?.tracks?.items || []).filter((t) => t?.id).map(spotifyTrackToQueueItem),
        playlists: (data?.playlists?.items || []).filter((p) => p?.id),
      };
    },
  });
}

// The artist the user plays most among their recent songs.
export function topArtist(recent) {
  const counts = new Map();
  for (const song of (recent || []).slice(0, 15)) {
    const name = song.artist?.split(", ")[0];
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
    tracks: (search.data?.tracks || []).filter((t) => !played.has(t.songId)),
    playlists: search.data?.playlists || [],
  };
}

// ---- Lists that load a page at a time ----
export function useCategoryPlaylists(category) {
  return useInfiniteQuery({
    queryKey: ["category-playlists", category],
    staleTime: 10 * 60 * 1000,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data } = await client.get("/api/playlists/trending", { params: { category, offset: pageParam } });
      return { items: data?.data || [], offset: data?.offset ?? pageParam, hasMore: !!data?.hasMore };
    },
    getNextPageParam: (page) => (page.hasMore ? page.offset + page.items.length : undefined),
  });
}

export function usePlaylistTracks(playlistId) {
  return useInfiniteQuery({
    queryKey: ["playlist-tracks", playlistId],
    enabled: !!playlistId,
    staleTime: 10 * 60 * 1000,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data } = await client.get("/api/playlist", { params: { playlistId, offset: pageParam, limit: TRACKS_PAGE } });
      return data?.data || { items: [] };
    },
    getNextPageParam: (page) => {
      const items = page?.items || [];
      const next = (page?.offset || 0) + items.length;
      if (!items.length) return undefined;
      if (Number.isFinite(page.total)) return next < page.total ? next : undefined;
      return page.next || items.length >= TRACKS_PAGE ? next : undefined;
    },
  });
}

// All loaded pages as one list, without repeats.
export const flattenPages = (data, idOf) => {
  const seen = new Set();
  const out = [];
  for (const page of data?.pages || []) {
    for (const item of page?.items || []) {
      const id = item && idOf(item);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(item);
    }
  }
  return out;
};

// ---- Recent searches, kept on this phone ----
const SEARCHES_KEY = "recentSearches";
export const recentSearches = {
  async list() {
    try {
      const list = JSON.parse((await AsyncStorage.getItem(SEARCHES_KEY)) || "[]");
      return Array.isArray(list) ? list.filter((q) => typeof q === "string") : [];
    } catch {
      return [];
    }
  },
  async add(query) {
    const q = query.trim();
    if (!q) return;
    const next = [q, ...(await this.list()).filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8);
    await AsyncStorage.setItem(SEARCHES_KEY, JSON.stringify(next));
  },
  async remove(query) {
    await AsyncStorage.setItem(SEARCHES_KEY, JSON.stringify((await this.list()).filter((x) => x !== query)));
  },
  async clear() {
    await AsyncStorage.removeItem(SEARCHES_KEY);
  },
};
