import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import client from "../api/client";
import { selectUser } from "../redux/slices/userAuth";

const message = (error, fallback) => error?.response?.data?.message || fallback;

// The logged-in user's playlists (summaries).
export function usePlaylists() {
  const user = useSelector(selectUser);
  return useQuery({
    queryKey: ["playlists", user?.id],
    queryFn: () => client.get("/api/playlists").then((r) => r.data),
    enabled: !!user,
  });
}

export function usePlaylist(id) {
  const user = useSelector(selectUser);
  return useQuery({
    queryKey: ["playlists", user?.id, id],
    queryFn: () => client.get(`/api/playlists/${id}`).then((r) => r.data),
    enabled: !!user && !!id,
  });
}

// After any change: update the open playlist in place and refresh the list.
function usePlaylistMutation(request, { success, failure }) {
  const queryClient = useQueryClient();
  const user = useSelector(selectUser);
  return useMutation({
    mutationFn: request,
    onSuccess: (data, variables) => {
      if (data?.id) queryClient.setQueryData(["playlists", user?.id, data.id], data);
      if (variables?.id && !data?.id) queryClient.removeQueries({ queryKey: ["playlists", user?.id, variables.id] });
      queryClient.invalidateQueries({ queryKey: ["playlists", user?.id], exact: true });
      if (success) toast.success(typeof success === "function" ? success(data, variables) : success);
    },
    onError: (error) => toast.error(message(error, failure)),
  });
}

export const useCreatePlaylist = () =>
  usePlaylistMutation((body) => client.post("/api/playlists", body).then((r) => r.data), {
    success: (data) => `Created "${data.name}"`,
    failure: "Couldn't create the playlist",
  });

export const useUpdatePlaylist = () =>
  usePlaylistMutation(({ id, ...body }) => client.patch(`/api/playlists/${id}`, body).then((r) => r.data), {
    failure: "Couldn't update the playlist",
  });

export const useDeletePlaylist = () =>
  usePlaylistMutation(({ id }) => client.delete(`/api/playlists/${id}`).then(() => null), {
    success: "Playlist deleted",
    failure: "Couldn't delete the playlist",
  });

export const useAddToPlaylist = () =>
  usePlaylistMutation(
    ({ id, songId, songDetails }) => client.post(`/api/playlists/${id}/songs`, { songId, songDetails }).then((r) => r.data),
    { success: (data) => `Added to "${data.name}"`, failure: "Couldn't add the song" }
  );

export const useRemoveFromPlaylist = () =>
  usePlaylistMutation(
    ({ id, songId }) => client.delete(`/api/playlists/${id}/songs/${songId}`).then((r) => r.data),
    { success: "Removed from playlist", failure: "Couldn't remove the song" }
  );
