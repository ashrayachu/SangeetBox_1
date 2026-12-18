import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import client from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const storedToken = await AsyncStorage.getItem("token");
        if (storedToken) {
          setToken(storedToken);
          const res = await client.get("/auth");
          setUser(res.data?.user || null);
        }
      } catch (e) {
        await AsyncStorage.removeItem("token");
        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email, password) => {
    const res = await client.post("/auth/login", { email, password });
    const nextToken = res.data?.token;
    if (nextToken) {
      await AsyncStorage.setItem("token", nextToken);
      setToken(nextToken);
    }
    setUser(res.data?.user || null);
    return res.data;
  };

  const register = async (username, email, password) => {
    const res = await client.post("/auth/register", { username, email, password });
    const nextToken = res.data?.token;
    if (nextToken) {
      await AsyncStorage.setItem("token", nextToken);
      setToken(nextToken);
    }
    setUser(res.data?.user || null);
    return res.data;
  };

  const logout = async () => {
    try {
      await client.get("/auth/logout");
    } catch (e) {
      // ignore; local logout still clears session
    }
    await AsyncStorage.removeItem("token");
    setToken(null);
    setUser(null);
  };

  const value = useMemo(() => ({ user, token, loading, login, register, logout }), [user, token, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
