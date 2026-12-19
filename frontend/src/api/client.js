import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL;

// The access token lives only in memory (never localStorage), so injected scripts
// can't steal a long-lived credential. The refresh token is an httpOnly cookie the
// browser sends to /auth/refresh; on page load we call that to get a new access token.
let accessToken = null;
export const setAccessToken = (token) => {
  accessToken = token || null;
};
export const getAccessToken = () => accessToken;

const client = axios.create({ baseURL: API_URL, withCredentials: true });

client.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Only one refresh at a time: requests that fail together all wait for the same one.
let refreshing = null;
const sessionListeners = new Set();
export const onSessionChange = (fn) => {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
};

export function refreshSession() {
  if (!refreshing) {
    refreshing = axios
      .post(`${API_URL}/auth/refresh`, null, { withCredentials: true })
      .then((res) => {
        setAccessToken(res.data.accessToken);
        sessionListeners.forEach((fn) => fn(res.data.user));
        return res.data;
      })
      .catch((error) => {
        setAccessToken(null);
        sessionListeners.forEach((fn) => fn(null));
        throw error;
      })
      .finally(() => {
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
    const isAuthCall = original?.url?.includes("/auth/");
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        await refreshSession();
        return client(original);
      } catch {
        // fall through with the original 401
      }
    }
    return Promise.reject(error);
  }
);

export default client;
