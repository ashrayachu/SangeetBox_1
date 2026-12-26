import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import client, { clearSession, getLegacyRefreshToken, loadSession, setSessionExpiredHandler, storeSession } from "../api/client";

const AuthContext = createContext(null);

// Run before logging out (e.g. the player tells the user's other devices it stopped).
const beforeLogout = new Set();
export function onBeforeLogout(fn) {
  beforeLogout.add(fn);
  return () => beforeLogout.delete(fn);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { id, name, email, image, role }
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    setSessionExpiredHandler(() => {
      queryClient.clear();
      setUser(null);
    });
    (async () => {
      try {
        // Restore the stored session. A login from before sessions (old refresh
        // token) is turned into a session by the same call.
        const token = await loadSession();
        const refreshToken = token ? null : await getLegacyRefreshToken();
        if (token || refreshToken) {
          const res = await client.post("/auth/session", refreshToken ? { refreshToken } : {});
          if (res.data?.token) await storeSession(res.data);
          setUser(res.data?.user || null);
        }
      } catch (e) {
        // A rejected session is cleared; offline just means "log in again later".
        if (e?.response?.status === 401) await clearSession();
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email, password) => {
    const res = await client.post("/auth/login", { email, password });
    await storeSession(res.data);
    setUser(res.data?.user || null);
    return res.data;
  };

  const register = async (username, email, password) => {
    const res = await client.post("/auth/register", { username, email, password });
    await storeSession(res.data);
    setUser(res.data?.user || null);
    return res.data;
  };

  const logout = async () => {
    await Promise.all([...beforeLogout].map((fn) => Promise.resolve(fn()).catch(() => {})));
    try {
      await client.post("/auth/logout"); // ends the session on the server
    } catch (e) {
      // ignore; local logout still clears the session
    }
    await clearSession();
    queryClient.clear(); // don't show this user's playlists to the next one
    setUser(null);
  };

  const value = useMemo(
    () => ({ user, isAdmin: user?.role === "admin", loading, login, register, logout }),
    [user, loading]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
