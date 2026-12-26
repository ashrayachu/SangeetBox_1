import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { API_URL } from "./config";

// Logins are server sessions (stored in Redis on the server). The app keeps the
// session token in the device's secure storage (Keychain / Keystore) and sends it
// as "Authorization: Bearer <token>". The session lasts 30 days from last use.
const SESSION_KEY = "sessionToken";
const LEGACY_REFRESH_KEY = "refreshToken"; // logins from before sessions
const MOBILE_HEADERS = { "X-Client": "mobile" }; // asks the server for the token in the body

let sessionToken = null;

export async function loadSession() {
  sessionToken = await SecureStore.getItemAsync(SESSION_KEY);
  return sessionToken;
}

export const getLegacyRefreshToken = () => SecureStore.getItemAsync(LEGACY_REFRESH_KEY);

// Store the token from a login / register / restore response.
export async function storeSession(data) {
  sessionToken = data?.token || null;
  if (sessionToken) await SecureStore.setItemAsync(SESSION_KEY, sessionToken);
  else await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
  await SecureStore.deleteItemAsync(LEGACY_REFRESH_KEY).catch(() => {});
  await AsyncStorage.removeItem("token").catch(() => {}); // very old 7-day token
}

export async function clearSession() {
  sessionToken = null;
  await SecureStore.deleteItemAsync(SESSION_KEY).catch(() => {});
  await SecureStore.deleteItemAsync(LEGACY_REFRESH_KEY).catch(() => {});
  await AsyncStorage.removeItem("token").catch(() => {});
}

const client = axios.create({ baseURL: API_URL, timeout: 30000, headers: MOBILE_HEADERS });

client.interceptors.request.use((config) => {
  if (sessionToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${sessionToken}`;
  }
  return config;
});

// Lets AuthContext log the user out when the server ends the session.
let onSessionExpired = () => {};
export const setSessionExpiredHandler = (fn) => {
  onSessionExpired = fn;
};

// A 401 means the session ended (expired, or logged out on the server).
// Being offline doesn't end it.
client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const url = error?.config?.url || "";
    if (error?.response?.status === 401 && sessionToken && !url.startsWith("/auth/")) {
      await clearSession();
      onSessionExpired();
    }
    return Promise.reject(error);
  }
);

export default client;
