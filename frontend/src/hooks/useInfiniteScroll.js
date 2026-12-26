import { useEffect, useRef } from "react";

// Calls onLoadMore when the returned ref's element (put it after the list) comes
// within 600px of the bottom of the page's scroll area. `enabled` is false while a
// page is loading or there's nothing more; when it turns back on the observer
// restarts, so a page too short to fill the screen loads the next one by itself.
export default function useInfiniteScroll(onLoadMore, enabled) {
  const ref = useRef(null);
  const callback = useRef(onLoadMore);
  callback.current = onLoadMore;

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return undefined;
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && callback.current(),
      { root: document.getElementById("main-scroll"), rootMargin: "0px 0px 600px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled]);

  return ref;
}
