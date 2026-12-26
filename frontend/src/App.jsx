import React, { useState } from "react";

import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import MainLayout from "./components/MainLayout";

import Home from "./pages/Home";
import Search from "./pages/Search";
import Playlist from "./pages/Playlist";
import Register from "./pages/Register";
import Login from "./pages/Login";
import AllTracks from "./pages/AllTracks";
import Trending from "./pages/Trending";
import Tamil from "./pages/Tamil";
import Malayalam from "./pages/Malayalam";
import Hindi from "./pages/Hindi";
import Kpop from "./pages/Kpop";
import English from "./pages/English";
import MyPlaylist from "./pages/MyPlaylist";
import Recent from "./pages/Recent";
import Account from "./pages/Account";










function App() {
  // const [maximize, setMaximize] = useState(false); // Moved state to App
  return (
    <Router>
  <ToastContainer />
  <Routes>
    <Route path="/register" element={<Register />} />
    <Route path="/login" element={<Login />} />
    <Route element={<MainLayout />}>
      <Route path="/" element={<Home />} />
      <Route path="/search" element={<Search />} />
      <Route path="/search/:query" element={<Search />} />
      <Route path="/recent" element={<Recent />} />
      <Route path="/account" element={<Account />} />
      <Route path="/playlist/:playlistId" element={<Playlist />} />
      <Route path="/my-playlist/:playlistId" element={<MyPlaylist />} />
      <Route path="/tracks" element={<AllTracks />} />
      <Route path="/trending" element={<Trending />} />
      <Route path="/tamil" element={<Tamil />} />
      <Route path="/malayalam" element={<Malayalam />} />
      <Route path="/hindi" element={<Hindi />} />
      <Route path="/kpop" element={<Kpop />} />
      <Route path="/english" element={<English />} />




    </Route>
  </Routes>
</Router>

  );
}

export default App;
