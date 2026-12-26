import { useInfiniteQuery } from "@tanstack/react-query";
import client from "../api/client";

// Lists that load a page at a time as the user scrolls (see components/LoadMore.jsx).
const TRACKS_PAGE = 50;

// Tracks of a Spotify playlist (Spotify playlist items: { track: {...} }).
export function usePlaylistTracks(playlistId, enabled = true) {
  return useInfiniteQuery({
    queryKey: ["playlist-tracks", playlistId],
    enabled: !!playlistId && enabled,
    staleTime: 10 * 60 * 1000,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data } = await client.get("/api/playlist", {
        params: { playlistId, offset: pageParam, limit: TRACKS_PAGE },
      });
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

// Playlists of a category (trending, hindi, tamil, ...).
export function useCategoryPlaylists(category) {
  return useInfiniteQuery({
    queryKey: ["category-playlists", category],
    staleTime: 10 * 60 * 1000,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data } = await client.get("/api/playlists/trending", {
        params: { category, offset: pageParam },
      });
      return { items: data?.data || [], offset: data?.offset ?? pageParam, hasMore: !!data?.hasMore };
    },
    getNextPageParam: (page) => (page.hasMore ? page.offset + page.items.length : undefined),
  });
}

// Every song in the library (admins).
export function useLibraryTracks(enabled) {
  return useInfiniteQuery({
    queryKey: ["library-tracks"],
    enabled,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data } = await client.get("/api/tracks", { params: { offset: pageParam, limit: TRACKS_PAGE } });
      return data;
    },
    getNextPageParam: (page) => {
      const next = page.offset + page.items.length;
      return page.items.length && next < page.total ? next : undefined;
    },
  });
}

// All loaded pages as one list, without repeats (a playlist can change between pages).
export const flattenPages = (data, idOf) => {
  const seen = new Set();
  const out = [];
  for (const page of data?.pages || []) {
    for (const item of page?.items || []) {
      if (!item) continue;
      const id = idOf(item);
      if (id) {
        if (seen.has(id)) continue;
        seen.add(id);
      }
      out.push(item);
    }
  }
  return out;
};
