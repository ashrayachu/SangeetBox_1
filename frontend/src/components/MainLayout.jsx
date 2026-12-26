import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import Footer from "./Footer";
import MusicPlayer from "./MusicPlayer";
import PlaybackSync from "./PlaybackSync";
import React from "react";

// The page fills the window; only the main column scrolls, with the footer at its end.
// The player bar is the layout's last row, so pages end above it instead of under it.
// #main-scroll is the scroll container infinite lists watch (hooks/useInfiniteScroll.js).
const MainLayout = () => (
  <div className="h-dvh flex flex-col overflow-hidden bg-black">
    <Navbar />
    <div className="flex flex-1 min-h-0">
      <Sidebar />
      <main id="main-scroll" className="flex-1 min-w-0 overflow-y-auto bg-black">
        <div className="min-h-full flex flex-col">
          <div className="flex-1">
            <Outlet />
          </div>
          <Footer />
        </div>
      </main>
    </div>
    <div className="relative z-50 shrink-0">
      <MusicPlayer />
    </div>
    <PlaybackSync />
  </div>
);

export default MainLayout;
