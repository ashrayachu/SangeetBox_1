import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { colors } from "../theme";

// Goes under an infinite list: a spinner while the next page loads, or a retry button.
export default function ListFooter({ query }) {
  return (
    <View style={{ paddingVertical: 20, alignItems: "center", minHeight: 60 }}>
      {query.isFetchingNextPage ? (
        <ActivityIndicator color={colors.marigold} />
      ) : query.isFetchNextPageError ? (
        <TouchableOpacity onPress={() => query.fetchNextPage()} style={{ backgroundColor: "#262626", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 }}>
          <Text style={{ color: "#fff" }}>Couldn't load more. Retry</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
