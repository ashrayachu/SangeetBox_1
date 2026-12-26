import React, { useState } from "react";
import { Image, Text, View } from "react-native";
import { colors } from "../theme";

// The user's picture, or their initial on a colour.
export default function Avatar({ user, size = 36 }) {
  const [broken, setBroken] = useState(false);
  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (user?.image && !broken) {
    return <Image source={{ uri: user.image }} style={round} onError={() => setBroken(true)} />;
  }
  return (
    <View style={[round, { backgroundColor: colors.rani, alignItems: "center", justifyContent: "center" }]}>
      <Text style={{ color: "#fff", fontWeight: "700", fontSize: size * 0.42 }}>{initial}</Text>
    </View>
  );
}
