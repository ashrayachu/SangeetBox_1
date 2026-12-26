import { configureStore } from "@reduxjs/toolkit";
import playReducer from "./slices/playSong";
import userAuthReducer from "./slices/userAuth";
import { releasePlayback } from "../sync/playbackSync";





const store = configureStore({
  reducer: {
    playSong: playReducer,
    auth: userAuthReducer,

  },
  // Thunks get the playback sync helpers here (importing them in the auth slice
  // would make a circular import).
  middleware: (getDefault) => getDefault({ thunk: { extraArgument: { releasePlayback } } }),
});

export default store;
