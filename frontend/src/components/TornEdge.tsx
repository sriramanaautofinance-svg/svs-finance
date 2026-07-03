import React from "react";
import Svg, { Path } from "react-native-svg";
import { View } from "react-native";
import { C } from "../theme";

// A jagged bottom edge to simulate torn paper. Draws a paper-colored polygon
// over the background so anything above shows a torn edge.
export default function TornEdge({
  color = C.paper2,
  bgColor = C.paper,
  height = 12,
  width = 400,
}: {
  color?: string;
  bgColor?: string;
  height?: number;
  width?: number;
}) {
  const teeth = 24;
  const step = width / teeth;
  let d = `M0 0 L${width} 0 L${width} ${height} `;
  for (let i = teeth; i >= 0; i--) {
    const x = i * step;
    const y = i % 2 === 0 ? height * 0.35 : height * 0.9;
    d += `L${x} ${y} `;
  }
  d += "Z";
  return (
    <View style={{ width: "100%", height, backgroundColor: color }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <Path d={d} fill={bgColor} />
      </Svg>
    </View>
  );
}
