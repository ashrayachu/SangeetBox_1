import React from "react";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { RozhaOne_400Regular } from "@expo-google-fonts/rozha-one/400Regular";
import { NotoSerifTamil_700Bold } from "@expo-google-fonts/noto-serif-tamil/700Bold";
import { NotoSerifMalayalam_700Bold } from "@expo-google-fonts/noto-serif-malayalam/700Bold";
import { GowunBatang_700Bold } from "@expo-google-fonts/gowun-batang/700Bold";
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
import CategoryScreen from "./src/screens/CategoryScreen";
import AccountScreen from "./src/screens/AccountScreen";
import RecentScreen from "./src/screens/RecentScreen";

const Stack = createNativeStackNavigator();
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: "#000", card: "#000", text: "#fff", border: "#1f1f1f" },
};

function RootNavigator() {
  const { user, loading } = useAuth();
  // Display fonts (theme.js). If they fail to load, the app goes on with the system font.
  const [fontsLoaded, fontError] = useFonts({ RozhaOne_400Regular, NotoSerifTamil_700Bold, NotoSerifMalayalam_700Bold, GowunBatang_700Bold });

  if (loading || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, backgroundColor: "#000", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#f5a623" />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: "#000" }, headerTintColor: "#fff", headerShadowVisible: false, contentStyle: { backgroundColor: "#000" } }}>
      {user ? (
        <>
          <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Search" component={SearchScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Playlist" component={PlaylistScreen} options={({ route }) => ({ title: route.params?.name || "Playlist" })} />
          <Stack.Screen name="MyPlaylist" component={MyPlaylistScreen} options={{ title: "Playlist" }} />
          <Stack.Screen name="AllSongs" component={AllSongsScreen} options={{ title: "All songs" }} />
          <Stack.Screen name="Category" component={CategoryScreen} options={({ route }) => ({ title: route.params?.title || "Playlists" })} />
          <Stack.Screen name="Account" component={AccountScreen} options={{ title: "Account" }} />
          <Stack.Screen name="Recent" component={RecentScreen} options={{ title: "Recently played" }} />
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
