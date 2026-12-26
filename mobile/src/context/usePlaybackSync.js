import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import client from "../api/client";
import { onBeforeLogout } from "./AuthContext";

// Spotify Connect-style sync between the user's devices (this app and web tabs),
// through the server's playback state in Redis (backend controllers/playbackController.js).
// - Starting a song here makes this phone the device that plays; the others pause.
// - While another device plays, the player shows "Playing on <device>": play/pause
//   control that device, and "Play here" moves the song (position + queue) to this phone.
// - The device that plays reports its position every few seconds; the others poll,
//   fast only while it matters (each poll is a Redis read on the server).
const POLL_FAST_MS = 3000; // another device is playing: follow its progress closely
const POLL_PLAYING_MS = 5000; // playing here: notice another device taking over
const POLL_IDLE_MS = 15000; // nothing playing anywhere
const HEARTBEAT_MS = 10000;
const DEVICE_KEY = "playbackDeviceId";

let deviceIdPromise = null;
const getDeviceId = () => {
  if (!deviceIdPromise) {
    deviceIdPromise = AsyncStorage.getItem(DEVICE_KEY).then(async (id) => {
      if (id) return id;
      const created = `${Platform.OS}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      await AsyncStorage.setItem(DEVICE_KEY, created).catch(() => {});
      return created;
    });
  }
  return deviceIdPromise;
};

// Shown on the user's other devices.
const deviceName = () => {
  const kind = Platform.OS === "ios" ? (Platform.isPad ? "iPad" : "iPhone") : "Android phone";
  return Constants.deviceName || kind;
};

const songUrlOf = (songId) => `https://open.spotify.com/track/${songId}`;

// Where the other device's song is right now, in seconds.
export const remotePosition = (remote, now = Date.now()) => {
  if (!remote) return 0;
  const moving = remote.isPlaying && !remote.thisDevice;
  const pos = remote.positionSec + (moving ? (Math.max(now, remote.receivedAt) - remote.receivedAt) / 1000 : 0);
  return remote.durationSec ? Math.min(pos, remote.durationSec) : pos;
};

export function usePlaybackSync({ user, player, isPlaying, isLoading, currentSong, pendingTrack, queue, currentIndex, durationSec, playTrack }) {
  const [remote, setRemoteState] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [deviceId, setDeviceId] = useState(null);
  const remoteRef = useRef(null);
  const setRemote = (value) => {
    remoteRef.current = value;
    setRemoteState(value);
  };

  // Mutable sync state (doesn't drive rendering).
  const st = useRef({ active: false, version: 0, appliedVersion: 0, lastSent: {}, pendingStartAt: null, requestSeq: 0, takeoverSeq: 0, lastHeardAt: 0 }).current;
  const latest = useRef({});
  latest.current = { isPlaying, isLoading, currentSong, pendingTrack, queue, currentIndex, durationSec, playTrack, deviceId };

  useEffect(() => {
    getDeviceId().then(setDeviceId).catch(() => {});
  }, []);

  const getPosition = useCallback(() => {
    try {
      const t = player.currentTime;
      if (typeof t === "number" && !Number.isNaN(t)) return t;
    } catch (e) {}
    return 0;
  }, [player]);

  const applyView = useCallback(
    (view) => {
      if (!view) {
        if (remoteRef.current) setRemote(null);
        return;
      }
      st.version = view.version;
      const L = latest.current;
      const mine = view.deviceId === L.deviceId;
      const localSongId = (L.isLoading && L.pendingTrack?.songId) || L.currentSong?.songId;

      if (mine && st.active && localSongId === view.songId) {
        if (remoteRef.current) setRemote(null);
        // Another device paused, resumed or moved this one.
        if (view.updatedBy !== L.deviceId && view.version > st.appliedVersion) {
          st.appliedVersion = view.version;
          try {
            if (view.isPlaying && !L.isPlaying) player.play();
            else if (!view.isPlaying && L.isPlaying) player.pause();
            if (Math.abs(view.positionSec - getPosition()) > 2) player.seekTo(view.positionSec)?.catch?.(() => {});
          } catch (e) {}
        }
        return;
      }

      // Another device took over (or this phone played it before the app restarted).
      if (st.active) {
        st.active = false;
        st.lastSent = {};
        try {
          if (L.isPlaying) player.pause();
        } catch (e) {}
      }
      if (L.isLoading) return; // a song is starting here; it takes over once it plays
      setRemote({ ...view, thisDevice: mine, receivedAt: Date.now() });
    },
    [player, getPosition]
  );

  // Only a server answer carries a view; being offline changes nothing.
  const send = (method, body) =>
    client({ method, url: "/api/playback", data: { deviceId: latest.current.deviceId, ...body } })
      .then((res) => {
        st.lastHeardAt = Date.now();
        applyView(res.data?.data);
      })
      .catch((error) => {
        const view = error?.response?.data?.data;
        if (view !== undefined) applyView(view);
      });

  const takeOver = () => {
    const L = latest.current;
    const song = L.currentSong;
    if (!song?.songId) return;
    const details = song.songDetails || {};
    const positionSec = st.pendingStartAt ?? getPosition();
    st.pendingStartAt = null;
    st.active = true;
    st.takeoverSeq = ++st.requestSeq;
    st.lastSent = { songId: song.songId, playing: true };

    const items = (L.queue || []).map((q) => ({ songId: q.songId, title: q.title, artist: q.artist, image: q.image }));
    let index = items[L.currentIndex]?.songId === song.songId ? L.currentIndex : -1;
    if (index < 0) index = items.findIndex((q) => q.songId === song.songId);

    send("put", {
      deviceName: deviceName(),
      songId: song.songId,
      title: details.name || song.name || "",
      artist: (details.artists || []).map((a) => a.name).filter(Boolean).join(", "),
      image: details.album?.images?.[0]?.url || null,
      durationSec: L.durationSec || (details.duration_ms ? details.duration_ms / 1000 : null),
      isPlaying: true,
      positionSec,
      queue: items,
      index,
    });
  };

  // Tell the server where this phone is (only while it's the one playing).
  const reportPosition = useCallback(() => {
    if (!st.active) return;
    const L = latest.current;
    send("patch", {
      isPlaying: !!L.isPlaying,
      positionSec: getPosition(),
      durationSec: L.durationSec || undefined,
      baseVersion: st.version,
    });
  }, [getPosition, applyView]);

  // Starting / pausing / resuming here.
  useEffect(() => {
    if (!user || !deviceId || isLoading) return;
    const songId = currentSong?.songId;
    if (isPlaying && (!st.active || songId !== st.lastSent.songId)) takeOver();
    else if (st.active && isPlaying !== st.lastSent.playing) {
      st.lastSent.playing = isPlaying;
      reportPosition();
    }
  }, [user, deviceId, isPlaying, isLoading, currentSong?.songId]);

  // A song tapped here replaces the other device's song in the player.
  useEffect(() => {
    if (isLoading && remoteRef.current) setRemote(null);
  }, [isLoading]);

  // Poll (while the app is open) and heartbeat (while playing here).
  useEffect(() => {
    if (!user || !deviceId) return undefined;
    const poll = () => {
      const background = AppState.currentState !== "active";
      if (background && !(st.active && latest.current.isPlaying)) return;
      st.lastHeardAt = Date.now(); // also spaces out retries while offline
      const seq = ++st.requestSeq;
      client
        .get("/api/playback")
        .then((res) => seq > st.takeoverSeq && applyView(res.data?.data))
        .catch(() => {});
    };
    // How long to wait between polls right now.
    const pollDelay = () => {
      const r = remoteRef.current;
      if (r && r.live && r.isPlaying && !r.thisDevice) return POLL_FAST_MS;
      if (st.active && latest.current.isPlaying) return POLL_PLAYING_MS;
      return POLL_IDLE_MS;
    };
    // Checked every second (no request), so the pace follows what's playing at once.
    const pollTimer = setInterval(() => Date.now() - st.lastHeardAt >= pollDelay() && poll(), 1000);
    const heartbeatTimer = setInterval(() => {
      if (st.active && latest.current.isPlaying) reportPosition();
    }, HEARTBEAT_MS);
    const sub = AppState.addEventListener("change", (state) => state === "active" && poll());
    poll();
    return () => {
      clearInterval(pollTimer);
      clearInterval(heartbeatTimer);
      sub.remove();
    };
  }, [user, deviceId, applyView, reportPosition]);

  // Logged out: forget everything.
  useEffect(() => {
    if (user) return;
    Object.assign(st, { active: false, version: 0, appliedVersion: 0, lastSent: {}, pendingStartAt: null });
    setRemote(null);
  }, [user]);

  // Before logging out: show the song as paused on the other devices.
  useEffect(
    () =>
      onBeforeLogout(async () => {
        if (!st.active) return;
        st.active = false;
        await Promise.race([
          client
            .patch("/api/playback", {
              deviceId: latest.current.deviceId,
              isPlaying: false,
              positionSec: getPosition(),
              baseVersion: st.version,
            })
            .catch(() => {}),
          new Promise((resolve) => setTimeout(resolve, 3000)),
        ]);
      }),
    [getPosition]
  );

  // Move the other device's progress bar along.
  const moving = !!remote?.isPlaying && !remote?.thisDevice;
  useEffect(() => {
    if (!moving) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [moving]);

  // "Play here": continue the other device's song on this phone, with its queue.
  const playHere = async () => {
    const r = remoteRef.current;
    if (!r) return;
    const position = remotePosition(r);
    let queueItems = null;
    let index = -1;
    try {
      const res = await client.get("/api/playback", { params: { queue: 1 } });
      const view = res.data?.data;
      if (view?.songId === r.songId && view.queue?.[view.index]?.songId === r.songId) {
        queueItems = view.queue.map((q) => ({ ...q, songUrl: songUrlOf(q.songId) }));
        index = view.index;
      }
    } catch (e) {
      // play the song without its queue
    }
    st.pendingStartAt = position;
    setRemote(null);
    latest.current.playTrack({
      songId: r.songId,
      songUrl: songUrlOf(r.songId),
      preview: { title: r.title, artist: r.artist, image: r.image },
      queueItems,
      index,
      startAt: position,
    });
  };

  // Play/pause while another device plays: controls that device.
  const remoteTogglePlay = async () => {
    const r = remoteRef.current;
    if (!r) return;
    if (r.thisDevice || !r.live) return playHere();
    const nextPlaying = !r.isPlaying;
    const positionSec = remotePosition(r);
    setRemote({ ...r, isPlaying: nextPlaying, positionSec, receivedAt: Date.now() }); // feels instant
    try {
      const res = await client.patch("/api/playback", { deviceId: latest.current.deviceId, remote: true, isPlaying: nextPlaying, positionSec });
      applyView(res.data?.data);
    } catch (error) {
      const view = error?.response?.data?.data;
      if (view !== undefined) applyView(view);
      // That device is gone: pressing play continues the song here instead.
      if (error?.response?.data?.code === "DEVICE_GONE" && nextPlaying) playHere();
    }
  };

  return { remote, remoteNow: now, playHere, remoteTogglePlay, reportPosition };
}
