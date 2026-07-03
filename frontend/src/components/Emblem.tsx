import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { C, F } from "../theme";

export default function Emblem({ size = 44 }: { size?: number }) {
  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.text, { fontSize: size * 0.42 }]}>SR</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1.5,
    borderColor: C.brass,
    backgroundColor: C.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontFamily: F.display, color: C.green, letterSpacing: 1 },
});
