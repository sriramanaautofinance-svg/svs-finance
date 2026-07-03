import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { C, F } from "../theme";

const MAP: Record<string, { color: string; label: string }> = {
  paid: { color: C.sage, label: "PAID" },
  due: { color: C.brass, label: "DUE" },
  overdue: { color: C.rose, label: "OVERDUE" },
};

export default function StatusStamp({ status, small = false }: { status: string; small?: boolean }) {
  const s = MAP[status] || MAP.due;
  return (
    <View
      style={[
        styles.wrap,
        {
          borderColor: s.color,
          transform: [{ rotate: "-8deg" }],
          paddingHorizontal: small ? 6 : 10,
          paddingVertical: small ? 2 : 4,
        },
      ]}
    >
      <Text style={[styles.text, { color: s.color, fontSize: small ? 9 : 11 }]}>{s.label}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1.5,
    alignSelf: "flex-start",
    backgroundColor: "transparent",
  },
  text: { fontFamily: F.bold, letterSpacing: 1.5 },
});
