import React, { useState, useEffect, useMemo } from "react";
import ReactPlayer from "react-player";
import { useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { playPause, playSong, stopSong, toggleMaximize, nextSong, prevSong } from "../redux/slices/playSong"; // Import actions
import Slider from '@mui/material/Slider';
import CircularProgress from '@mui/material/CircularProgress';
import { searchSongs } from "../redux/slices/searchSong";
import LyricsPanel from "./LyricsPanel";
import { prefetchLyrics } from "../hooks/useLyrics";
import { attach, canProcess, detach, ensureAudioContext, getGraph, isWired } from "../audio/vocalReducer";

import { useNavigate } from "react-router-dom";


import {
  Maximize2,
  Mic2,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  Pause,
  ArrowDownToLine
} from "lucide-react"

const MusicPlayer = () => {

  const { error } = useSelector((state) => state.playSong);
  const navigate = useNavigate();

  const playerRef = useRef(null);
  const dispatch = useDispatch();

  // useEffect(() => {
  //   if (error) {
  //     navigate("/error", {
  //       state: {
  //         message: error, status: status
  //       }
  //     });
  //   }
  // }, [error, navigate]);

  const [volume, setVolume] = useState(30);
  const [foundSong, setFoundSong] = useState(null);
  const [position, setPosition] = useState(0);
  const [playerDuration, setPlayerDuration] = useState(0);
  const [showLyrics, setShowLyrics] = useState(false);
  const [karaokeOn, setKaraokeOn] = useState(false);
  const [vocalLevel, setVocalLevel] = useState(() => {
    const saved = Number(localStorage.getItem("vocalLevel"));
    return Number.isFinite(saved) && localStorage.getItem("vocalLevel") !== null ? saved : 15;
  });
  const [playerKey, setPlayerKey] = useState(0);

  const { searchResults } = useSelector((state) => state.search);



  const currentSong = useSelector((state) => state.playSong?.currentSong);
  const status = useSelector((state) => state.playSong?.status);
  const maximize = useSelector((state) => state.playSong?.maximize);
  const currentIndex = useSelector((state) => state.playSong?.currentIndex);

  const playlistItems = useSelector((state) => state.playSong?.playlist);

  const image = currentSong?.songDetails?.album?.images?.[0]?.url
  const title = currentSong?.songDetails?.name
  const artist = currentSong?.songDetails?.artists?.[0]?.name



  const handleToggleMaximize = () => { dispatch(toggleMaximize()); };

  // Lyrics open in the full-screen view (instead of the album art).
  const handleToggleLyrics = () => {
    const next = !showLyrics;
    setShowLyrics(next);
    if (next && !maximize) dispatch(toggleMaximize());
  };

  // Read the audio element's clock directly so lyrics never wait for onProgress.
  const getTimeSec = () => playerRef.current?.getCurrentTime?.() || 0;
  const seekToSeconds = (sec) => {
    setPosition(sec);
    playerRef.current?.seekTo(sec, "seconds");
  };

  // ---- Karaoke: turn the vocals down (see audio/vocalReducer.js) ----
  const songUrl = currentSong?.url || "";
  const processable = canProcess(songUrl);
  const getMediaElement = () => {
    const el = playerRef.current?.getInternalPlayer?.();
    return el instanceof HTMLMediaElement ? el : null;
  };

  // Only CORS-enabled audio (Cloudinary) can be processed; the browser would
  // play anything else silently once it runs through the audio graph.
  const playerConfig = useMemo(
    () => ({ file: { attributes: processable ? { crossOrigin: "anonymous" } : {} } }),
    [processable]
  );

  // A song that can't be processed must not reuse an audio element that is
  // already routed through the vocal reducer, so give it a fresh element.
  useEffect(() => {
    const el = getMediaElement();
    if (el && isWired(el) && !processable) {
      detach(el);
      setPlayerKey((k) => k + 1);
    }
  }, [songUrl]);

  // Apply the karaoke switch and vocal level to the current audio element.
  useEffect(() => {
    if (!songUrl) return undefined;
    let timer;
    let tries = 0;
    const apply = () => {
      const el = getMediaElement();
      if (!el) {
        if (tries++ < 25) timer = setTimeout(apply, 200); // player still mounting
        return;
      }
      if (karaokeOn && processable) {
        const graph = attach(el);
        graph?.setVocalLevel(vocalLevel / 100);
        graph?.setEnabled(true);
      } else {
        getGraph(el)?.setEnabled(false);
      }
    };
    apply();
    return () => clearTimeout(timer);
  }, [karaokeOn, vocalLevel, songUrl, processable, playerKey]);

  const handleToggleKaraoke = () => {
    ensureAudioContext(); // must start inside the click (browser autoplay rules)
    setKaraokeOn((on) => !on);
  };
  const handleVocalLevel = (level) => {
    setVocalLevel(level);
    localStorage.setItem("vocalLevel", String(level));
  };

  // Have the next song's lyrics ready before it starts.
  useEffect(() => {
    const next = playlistItems?.[currentIndex + 1];
    const nextId = next?.songDetails?.id || next?.track?.id;
    if (nextId) prefetchLyrics(nextId);
  }, [playlistItems, currentIndex]);

  const handlePlayPause = () => {
    dispatch(playPause());
  };
  const handleNextSong = () => {
    if (!playlistItems || playlistItems.length === 0) return; // Ensure playlist exists

    if (currentIndex < playlistItems.length - 1) {
      let songId = playlistItems[currentIndex + 1]?.songDetails?.id;
      let songUrl = playlistItems[currentIndex + 1]?.songDetails?.external_urls?.spotify;

      // Fallback if songDetails is missing
      if (!songId) {
        songId = playlistItems[currentIndex + 1]?.track?.id;
        songUrl = playlistItems[currentIndex + 1]?.track?.external_urls?.spotify;

      }

      if (songId && status !== "loading") {
        dispatch(nextSong());

        dispatch(playSong({ songId, songUrl }))
          .catch((error) => {
            alert("Error playing the song.");
            console.error("Error playing the song:", error);
          });
      }
    }
  };

  const handlePrevSong = () => {
    if (currentIndex > 0) {

      let songId = playlistItems[currentIndex - 1]?.songDetails?.id;
      let songUrl = playlistItems[currentIndex - 1]?.songDetails?.external_urls?.spotify;
      if (!songId) {
        songId = playlistItems[currentIndex + 1]?.track?.id;
        songUrl = playlistItems[currentIndex + 1]?.track?.external_urls?.spotify;

      }
      if (songId && status !== "loading") {
        dispatch(prevSong());

        dispatch(playSong({ songId, songUrl }))
          .catch((error) => {
            alert("Error playing the song.");
            console.error("Error playing the song:", error);
          });
      }

    }

  }
  const handleDownload = () => {
    if (!currentSong?.url) return;

    const link = document.createElement("a");
    link.href = currentSong.url;
    link.setAttribute("download", title || "song.mp3");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSeek = (_, value) => {
    setPosition(value);
    if (playerRef.current) {
      playerRef.current.seekTo(value, "minutes"); // ✅ Move playback position
    }
  };

  const formatTime = (seconds) => {
    if (!seconds) return "0:00";
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs < 10 ? "0" : ""}${secs}`;
  };


  return (
    <>
      <div className={`border-t border-neutral-800 bg-black p-5  ${maximize ? "fixed top-0 left-0 h-screen w-full" : "min-h-[15vh] fixed bottom-0 left-0 w-full  "
        }`}
      >
        <div className={`${maximize ? "flex flex-col items-center justify-center gap-2 w-full" : "hidden"}`} >
          <div className="w-full md:h-[85vh] flex items-center justify-center">
            {showLyrics && maximize ? (
              <div className="w-full h-[75vh]">
                <LyricsPanel
                  songId={currentSong?.songId}
                  getTimeSec={getTimeSec}
                  onSeek={seekToSeconds}
                  vocal={{
                    available: processable,
                    enabled: karaokeOn,
                    level: vocalLevel,
                    onToggle: handleToggleKaraoke,
                    onLevel: handleVocalLevel,
                  }}
                />
              </div>
            ) : (
            <img
              src={image || "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D "}
              alt="Now Playing"
              className="w-full h-[75vh] object-contain"
            />
            )}
          </div>

          <div className={`${maximize ? "flex flex-col w-full h-[10vh] md:hidden" : "hidden"}`}>
            <div className="font-medium text-white">{title}</div>
            <div className="text-sm text-neutral-400">{artist}</div>
          </div>
        </div>

        <div className="flex md:grid grid-cols-3 items-center gap-4">
          <div className={`hidden md:flex items-center gap-4`}>
            <img
              src={image || "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D "}
              alt="Now Playing"
              width={56}
              height={56}
              className="rounded"
            />
            <div>
              <div className="font-medium text-white">{title}</div>
              <div className="text-sm text-neutral-400">{artist}</div>
            </div>
          </div>
          <div className="flex w-full h-full flex-col items-center gap-2 ">
            <div className="flex items-center gap-4">
              <button>
                <Shuffle className="h-5 w-5 text-neutral-400" />
              </button>
              <button>
                <SkipBack className="h-5 w-5 text-neutral-400" onClick={handlePrevSong} />
              </button>
              {status === "loading" ? (<CircularProgress className="h-5 w-5" />) : status === "playing" ? (
                <button className="bg-white rounded-full p-2" onClick={handlePlayPause}>
                  <Pause className="h-5 w-5 text-black" fill="black" />
                </button>) : (
                <button className="bg-white rounded-full p-2" onClick={handlePlayPause}>
                  <Play className="h-5 w-5 text-black" fill="black" />
                </button>
              )}

              <button onClick={handleNextSong} >
                <SkipForward className="h-5 w-5 text-neutral-400" />
              </button>
              <button>
                <Repeat className="h-5 w-5 text-neutral-400" />
              </button>
            </div>
            <div className="w-full flex gap-3 items-center">
              <div className="text-xs text-neutral-400">{formatTime(position)}</div>
              <Slider
                aria-label="time-indicator"
                size="small"
                value={position}
                min={0}
                step={1}
                max={playerDuration}
                onChange={handleSeek}
                sx={(t) => ({
                  color: 'white',
                  height: 4,
                  '& .MuiSlider-thumb': {
                    width: 8,
                    height: 8,
                    '&:hover, &.Mui-focusVisible': {
                      boxShadow: `0px 0px 0px 8px ${'rgb(0 0 0 / 16%)'}`,
                      ...t.applyStyles('dark', {
                        boxShadow: `0px 0px 0px 8px ${'rgb(255 255 255 / 16%)'}`,
                      }),
                    },
                    '&.Mui-active': {
                      width: 20,
                      height: 20,
                    },
                  },
                  '& .MuiSlider-rail': {
                    opacity: 0.28,
                  },
                  ...t.applyStyles('dark', {
                    color: '#fff',
                  }),
                })}
              />
              <div className="text-xs text-neutral-400">{formatTime(playerDuration)}</div>
              <Mic2 className={`md:hidden flex h-5 w-5 hover:text-white ${showLyrics ? "text-green-500" : "text-neutral-400"}`} onClick={handleToggleLyrics} />
              <Maximize2 className="md:hidden flex h-5 w-5 text-neutral-400 hover:text-white" onClick={handleToggleMaximize} />

            </div>
          </div>
          <div className={`hidden md:flex w-full justify-center items-center gap-4`}>
            <Mic2 className={`h-5 w-5 hover:text-white cursor-pointer ${showLyrics ? "text-green-500" : "text-neutral-400"}`} onClick={handleToggleLyrics} />
            <ArrowDownToLine className="h-5 w-5 text-neutral-400 hover:text-white" onClick={handleDownload} />
            <div className="flex items-center gap-3">
              <Volume2 className="h-5 w-5 text-neutral-400" />

              <Slider
                aria-label="Volume"
                value={volume}
                onChange={(e, newValue) => setVolume(newValue)}
                sx={(t) => ({
                  color: 'white',
                  width: 150,
                  '& .MuiSlider-track': {
                    border: 'none',
                  },
                  '& .MuiSlider-thumb': {
                    width: 14,
                    height: 14,
                    backgroundColor: '#fff',
                    '&::before': {
                      boxShadow: '0 4px 8px rgba(0,0,0,0.4)',
                    },
                    '&:hover, &.Mui-focusVisible, &.Mui-active': {
                      boxShadow: 'none',
                    },
                  },
                  ...t.applyStyles('dark', {
                    color: '#fff',
                  }),
                })}
              />
            </div>
            <Maximize2 className="h-5 w-5 text-neutral-400 hover:text-white" onClick={handleToggleMaximize} />
          </div>
        </div>
      </div>

      {/* ReactPlayer stays mounted */}
      <div className="hidden">
        <ReactPlayer
          key={playerKey}
          ref={playerRef}
          config={playerConfig}
          url={currentSong?.url || ""}
          playing={status === "playing"} // Redux controls playing
          controls={true}
          width="0"
          height="0"
          volume={volume / 100}
          onProgress={({ playedSeconds }) => setPosition(playedSeconds)}
          onDuration={(duration) => setPlayerDuration(duration)}
          onEnded={handleNextSong}

        />
      </div>
    </>

  );
};

export default MusicPlayer;
