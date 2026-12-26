import React from "react";
import CircularProgress from "@mui/material/CircularProgress";
import useInfiniteScroll from "../hooks/useInfiniteScroll";

// Goes after an infinite list: loads the next page when scrolled into view,
// shows a spinner while it loads, and a retry button if it failed.
export default function LoadMore({ query, endText }) {
  const { hasNextPage, isFetchingNextPage, fetchNextPage, isFetchNextPageError } = query;
  const ref = useInfiniteScroll(() => fetchNextPage(), !!hasNextPage && !isFetchingNextPage && !isFetchNextPageError);

  return (
    <div ref={ref} className="flex justify-center py-6 text-sm text-neutral-500 min-h-16">
      {isFetchingNextPage ? (
        <CircularProgress size={26} sx={{ color: "#a3a3a3" }} />
      ) : isFetchNextPageError ? (
        <button
          onClick={() => fetchNextPage()}
          className="px-4 py-2 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white"
        >
          Couldn&apos;t load more. Retry
        </button>
      ) : !hasNextPage && endText ? (
        <span>{endText}</span>
      ) : null}
    </div>
  );
}
