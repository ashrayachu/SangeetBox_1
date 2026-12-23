import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import client from "../api/client";

// AI karaoke status for a song: { status: none|queued|processing|ready|failed,
// instrumentalUrl, retryable }. The server runs Demucs on a Hugging Face Space; while a job is
// pending we check again every 5 s.
const PENDING = ["queued", "processing"];
export const isStemsPending = (status) => PENDING.includes(status);

export function useStems(songId, initial) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["stems", songId],
    queryFn: () => client.get(`/api/stems/${songId}`).then((res) => res.data),
    enabled: !!songId,
    // The /api/play response already says the status, so don't ask again right away.
    initialData: initial ? { songId, ...initial } : undefined,
    initialDataUpdatedAt: initial ? Date.now() : undefined,
    refetchInterval: (q) => (isStemsPending(q.state.data?.status) ? 5000 : false),
  });

  const mutation = useMutation({
    // The songId is passed in, so a slow answer is saved under its own song.
    mutationFn: (id) => client.post(`/api/stems/${id}`).then((res) => res.data),
    onSuccess: (data, id) => queryClient.setQueryData(["stems", id], data),
  });

  const stems = query.data || { status: "none", instrumentalUrl: null, retryable: true };

  return {
    stems,
    requesting: mutation.isPending,
    requestError: mutation.error?.response?.data?.error || null,
    requestStems: () => {
      if (songId && !mutation.isPending) mutation.mutate(songId);
    },
  };
}
