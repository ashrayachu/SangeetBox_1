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
