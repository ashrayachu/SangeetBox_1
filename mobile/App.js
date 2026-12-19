import React from "react";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "./src/context/AuthContext";
import { PlayerProvider } from "./src/context/PlayerContext";
import LoginScreen from "./src/screens/LoginScreen";
import RegisterScreen from "./src/screens/RegisterScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import SearchScreen from "./src/screens/SearchScreen";
import PlaylistScreen from "./src/screens/PlaylistScreen";
import NowPlayingScreen from "./src/screens/NowPlayingScreen";
import MyPlaylistScreen from "./src/screens/MyPlaylistScreen";
import AllSongsScreen from "./src/screens/AllSongsScreen";

const Stack = createNativeStackNavigator();
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: "#0b0b0b", card: "#111", text: "#fff", border: "#222" },
};

function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0b0b0b", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#1db954" />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: "#111" }, headerTintColor: "#fff", contentStyle: { backgroundColor: "#0b0b0b" } }}>
      {user ? (
        <>
          <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Search" component={SearchScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Playlist" component={PlaylistScreen} options={({ route }) => ({ title: route.params?.name || "Playlist" })} />
          <Stack.Screen name="MyPlaylist" component={MyPlaylistScreen} options={{ title: "Playlist" }} />
          <Stack.Screen name="AllSongs" component={AllSongsScreen} options={{ title: "All songs" }} />
          <Stack.Screen
            name="NowPlaying"
            component={NowPlayingScreen}
            options={{ headerShown: false, animation: "slide_from_bottom", gestureDirection: "vertical" }}
          />
        </>
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <PlayerProvider>
            <NavigationContainer theme={navTheme}>
              <RootNavigator />
            </NavigationContainer>
          </PlayerProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
