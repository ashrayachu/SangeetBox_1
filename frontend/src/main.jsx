import React from 'react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import App from './App.jsx';
import { Provider } from "react-redux";
import store from "./redux/store.js";
import { onSessionChange } from "./api/client";
import { sessionChanged } from "./redux/slices/userAuth";

// After a new deploy, a tab opened before it still asks for the old build's files
// (e.g. the audio player, which is loaded only when a song starts); they no longer
// exist, so loading fails. Reload once to get the new build. The flag stops a
// reload loop if the file is missing for another reason.
const RELOAD_FLAG = "reloadedForNewBuild";
window.addEventListener("vite:preloadError", (event) => {
  if (sessionStorage.getItem(RELOAD_FLAG)) return;
  sessionStorage.setItem(RELOAD_FLAG, "1");
  event.preventDefault();
  window.location.reload();
});
setTimeout(() => sessionStorage.removeItem(RELOAD_FLAG), 10_000); // allow it again for a later deploy

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
});

// Keep Redux in step when a background token refresh renews or ends the session.
onSessionChange((user) => {
  store.dispatch(sessionChanged(user));
  if (!user) queryClient.removeQueries({ queryKey: ['playlists'] });
});

createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <QueryClientProvider client={queryClient}>
      <StrictMode>
        <App />
      </StrictMode>
    </QueryClientProvider>
  </Provider>
);
