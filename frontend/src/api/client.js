import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL;

// Logins are server sessions (stored in Redis). The browser keeps the session in
// an httpOnly cookie that JavaScript can't read; withCredentials sends it along.
// X-Client marks our own requests: the server refuses cookie requests that change
// something without it, which blocks cross-site request forgery.
const client = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: { "X-Client": "web" },
});

const sessionListeners = new Set();
export const onSessionChange = (fn) => {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
};
const notifySession = (user) => sessionListeners.forEach((fn) => fn(user));

// Check the session cookie on page load. Also turns a login from before sessions
// (old refresh cookie) into a session, so nobody is logged out by the switch.
export async function restoreSession() {
  const { data } = await client.post("/auth/session");
  return data;
}

// A 401 from any API call means the session ended (expired, or logged out on the server).
client.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || "";
    if (error.response?.status === 401 && !url.includes("/auth/")) notifySession(null);
    return Promise.reject(error);
  }
);

export default client;
