import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import client from "../api/client";
import Avatar from "../components/Avatar";
import { useAuth } from "../context/AuthContext";
import { usePlayer } from "../context/PlayerContext";
import { colors, fonts } from "../theme";

const formatDate = (value) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : null;
};

// Who's signed in, and how.
export default function AccountScreen({ navigation }) {
  const { user, isAdmin, logout } = useAuth();
  const { remote } = usePlayer();
  const details = useQuery({
    queryKey: ["me", user?.id],
    enabled: !!user,
    queryFn: () => client.get("/auth/me").then((r) => r.data?.user),
  });
  const info = details.data || user || {};
  const rows = [
    ["Name", info.name],
    ["Email", info.email],
    ["Signs in with", info.provider === "google" ? "Google" : info.provider === "email" ? "Email and password" : null],
    ["Member since", formatDate(info.createdAt)],
    ["Account type", isAdmin ? "Admin" : "Listener"],
  ].filter(([, value]) => value);

  return (
    <SafeAreaView style={styles.container} edges={["left", "right", "bottom"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.hero}>
          <Avatar user={info} size={110} />
          <Text style={styles.name} numberOfLines={2}>{info.name}</Text>
          {remote?.live && remote.isPlaying && !remote.thisDevice ? (
            <Text style={styles.playing}>Playing on {remote.deviceName}</Text>
          ) : null}
        </View>
        <View style={styles.list}>
          {rows.map(([label, value]) => (
            <View key={label} style={styles.row}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
        </View>
        <View style={styles.actions}>
          <TouchableOpacity style={styles.secondary} onPress={() => navigation.navigate("Recent")}>
            <Text style={styles.secondaryText}>Recently played</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.outline} onPress={logout}>
            <Text style={styles.secondaryText}>Log out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  hero: { alignItems: "center", paddingTop: 28, paddingBottom: 20, paddingHorizontal: 18, backgroundColor: "rgba(214,36,110,0.25)" },
  name: { color: "#fff", fontFamily: fonts.display, fontSize: 32, lineHeight: 44, marginTop: 14, textAlign: "center" },
  playing: { color: "#99f6e4", marginTop: 6 },
  list: { marginHorizontal: 18, marginTop: 10, borderTopWidth: 1, borderColor: "#262626" },
  row: { flexDirection: "row", paddingVertical: 14, borderBottomWidth: 1, borderColor: "#262626", gap: 12 },
  label: { color: colors.muted, width: 120 },
  value: { color: "#fff", flex: 1 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 18, marginTop: 24 },
  secondary: { backgroundColor: "#262626", borderRadius: 22, paddingHorizontal: 18, paddingVertical: 11 },
  outline: { borderWidth: 1, borderColor: "#555", borderRadius: 22, paddingHorizontal: 18, paddingVertical: 11 },
  secondaryText: { color: "#fff", fontWeight: "700" },
});
