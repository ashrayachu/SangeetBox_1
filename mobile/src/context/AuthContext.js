import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import client, { clearSession, getRefreshToken, refreshSession, setSessionExpiredHandler, storeSession } from "../api/client";

const AuthContext = createContext(null);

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
        // Restore the session with the stored refresh token.
        if (await getRefreshToken()) {
          const data = await refreshSession();
          setUser(data?.user || null);
        }
      } catch (e) {
        // 401 already cleared the session; offline just means "log in again later"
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
    try {
      const refreshToken = await getRefreshToken();
      await client.post("/auth/logout", { refreshToken }); // revokes it on the server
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
