import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { toast } from "react-toastify";
import client, { restoreSession } from "../../api/client";

const errorMessage = (error, fallback) =>
  error.response?.data?.message || error.response?.data?.error || fallback;

// Restore the session on page load (uses the httpOnly session cookie, so this
// works after both password and Google sign-in). Name kept for existing callers.
export const googleAuth = createAsyncThunk("auth/restore", async (_, { rejectWithValue }) => {
  try {
    const data = await restoreSession();
    return { user: data.user };
  } catch {
    return rejectWithValue(null); // simply not logged in
  }
});

export const logout = createAsyncThunk("auth/logout", async (_, { extra }) => {
  await extra?.releasePlayback?.(); // other devices then show the song as paused, not playing here
  try {
    await client.post("/auth/logout");
  } catch {
    // even if the server can't be reached, forget the session locally
  }
  return null;
});

export const register = createAsyncThunk("auth/register", async (formData, { rejectWithValue }) => {
  try {
    const { data } = await client.post("/auth/register", formData);
    toast.success("Registration successful!");
    return { user: data.user };
  } catch (error) {
    const message =
      error.response?.status === 409 ? "User already exists. Try logging in." : errorMessage(error, "Registration failed");
    toast.error(message);
    return rejectWithValue(message);
  }
});

export const login = createAsyncThunk("auth/login", async ({ email, password }, { rejectWithValue }) => {
  try {
    const { data } = await client.post("/auth/login", { email, password });
    toast.success("Login successful!");
    return { user: data.user };
  } catch (error) {
    const message = errorMessage(error, "Login failed");
    toast.error(message);
    return rejectWithValue(message);
  }
});

const auth = createSlice({
  name: "auth",
  initialState: {
    userDoc: null, // { user: { id, name, email, image, role } }
    status: "idle", // idle until the first session check finishes
    error: null,
  },
  reducers: {
    // Called when an API call finds the session gone.
    sessionChanged: (state, action) => {
      state.userDoc = action.payload ? { user: action.payload } : null;
    },
  },
  extraReducers: (builder) => {
    const pending = (state) => {
      state.status = "loading";
      state.error = null;
    };
    const signedIn = (state, action) => {
      state.status = "succeeded";
      state.userDoc = action.payload;
    };
    const failed = (state, action) => {
      state.status = "failed";
      state.error = action.payload || null;
    };
    builder
      .addCase(googleAuth.pending, pending)
      .addCase(googleAuth.fulfilled, signedIn)
      .addCase(googleAuth.rejected, (state) => {
        state.status = "failed";
        state.userDoc = null;
      })
      .addCase(register.pending, pending)
      .addCase(register.fulfilled, signedIn)
      .addCase(register.rejected, failed)
      .addCase(login.pending, pending)
      .addCase(login.fulfilled, signedIn)
      .addCase(login.rejected, failed)
      .addCase(logout.fulfilled, (state) => {
        state.status = "signedOut"; // not "idle": that means the first check hasn't finished
        state.userDoc = null;
      });
  },
});

export const { sessionChanged } = auth.actions;
export const selectUser = (state) => state.auth?.userDoc?.user || null;
export const selectIsAdmin = (state) => state.auth?.userDoc?.user?.role === "admin";
export default auth.reducer;
