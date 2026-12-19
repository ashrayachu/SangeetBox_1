import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "./config";

// Access token: short-lived, kept in memory only.
// Refresh token: long-lived, kept in the device's secure storage (Keychain / Keystore)
// and used only to get new access tokens. It rotates on every refresh.
const REFRESH_KEY = "refreshToken";
const MOBILE_HEADERS = { "X-Client": "mobile" }; // asks the server for the refresh token in the body

let accessToken = null;
export const setAccessToken = (token) => {
  accessToken = token || null;
};

export const saveRefreshToken = (token) =>
  token ? SecureStore.setItemAsync(REFRESH_KEY, token) : SecureStore.deleteItemAsync(REFRESH_KEY);
export const getRefreshToken = () => SecureStore.getItemAsync(REFRESH_KEY);

// Store both tokens from a login / register / refresh response.
export async function storeSession(data) {
  setAccessToken(data?.accessToken);
  await saveRefreshToken(data?.refreshToken || null);
  await AsyncStorage.removeItem("token").catch(() => {}); // old 7-day token from before refresh tokens
}

export async function clearSession() {
  setAccessToken(null);
  await saveRefreshToken(null).catch(() => {});
  await AsyncStorage.removeItem("token").catch(() => {});
}

const client = axios.create({ baseURL: API_URL, timeout: 30000, headers: MOBILE_HEADERS });

client.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Lets AuthContext log the user out when the session can't be renewed.
let onSessionExpired = () => {};
export const setSessionExpiredHandler = (fn) => {
  onSessionExpired = fn;
};

// One refresh at a time: requests that fail together wait for the same one.
let refreshing = null;
export function refreshSession() {
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) throw new Error("No session");
      try {
        const res = await axios.post(`${API_URL}/auth/refresh`, { refreshToken }, { headers: MOBILE_HEADERS, timeout: 30000 });
        await storeSession(res.data);
        return res.data;
      } catch (error) {
        // Only a rejected token ends the session; being offline doesn't.
        if (error?.response?.status === 401) {
          await clearSession();
          onSessionExpired();
        }
        throw error;
      }
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

// An expired access token gets refreshed once, then the request is retried.
client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.startsWith("/auth/");
    if (error?.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        await refreshSession();
        return client(original);
      } catch {
        // fall through with the original error
      }
    }
    return Promise.reject(error);
  }
);

export default client;
