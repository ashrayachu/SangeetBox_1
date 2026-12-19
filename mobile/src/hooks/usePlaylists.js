import { Alert } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";

const message = (error, fallback) => error?.response?.data?.message || fallback;

// The logged-in user's playlists (summaries).
export function usePlaylists() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["playlists", user?.id],
    queryFn: () => client.get("/api/playlists").then((r) => r.data),
    enabled: !!user,
  });
}

export function usePlaylist(id) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["playlists", user?.id, id],
    queryFn: () => client.get(`/api/playlists/${id}`).then((r) => r.data),
    enabled: !!user && !!id,
  });
}

// Every song on Cloudinary (admins only; the API enforces it).
export function useAllSongs() {
  const { user, isAdmin } = useAuth();
  return useQuery({
    queryKey: ["allSongs", user?.id],
    queryFn: () => client.get("/api/tracks").then((r) => (Array.isArray(r.data) ? r.data : [])),
    enabled: !!user && isAdmin,
  });
}

function usePlaylistMutation(request, failure) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: request,
    onSuccess: (data, variables) => {
      if (data?.id) queryClient.setQueryData(["playlists", user?.id, data.id], data);
      if (variables?.id && !data?.id) queryClient.removeQueries({ queryKey: ["playlists", user?.id, variables.id] });
      queryClient.invalidateQueries({ queryKey: ["playlists", user?.id], exact: true });
    },
    onError: (error) => Alert.alert("Playlist", message(error, failure)),
  });
}

export const useCreatePlaylist = () =>
  usePlaylistMutation((body) => client.post("/api/playlists", body).then((r) => r.data), "Couldn't create the playlist");

export const useUpdatePlaylist = () =>
  usePlaylistMutation(
    ({ id, ...body }) => client.patch(`/api/playlists/${id}`, body).then((r) => r.data),
    "Couldn't update the playlist"
  );

export const useDeletePlaylist = () =>
  usePlaylistMutation(({ id }) => client.delete(`/api/playlists/${id}`).then(() => null), "Couldn't delete the playlist");

export const useAddToPlaylist = () =>
  usePlaylistMutation(
    ({ id, songId, songDetails }) => client.post(`/api/playlists/${id}/songs`, { songId, songDetails }).then((r) => r.data),
    "Couldn't add the song"
  );

export const useRemoveFromPlaylist = () =>
  usePlaylistMutation(
    ({ id, songId }) => client.delete(`/api/playlists/${id}/songs/${songId}`).then((r) => r.data),
    "Couldn't remove the song"
  );
