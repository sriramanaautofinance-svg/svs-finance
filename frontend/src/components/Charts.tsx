import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Rect, Line, Path, Circle } from "react-native-svg";
import { C, F, inr } from "../theme";

type BarProps = {
  data: number[];
  labels: string[];
  height?: number;
  color?: string;
};

// Simple bar chart with month labels + value labels above bars
export function BarChart({ data, labels, height = 120, color = C.green }: BarProps) {
  const max = Math.max(1, ...data);
  const barWidth = 32;
  const gap = 12;
  const width = data.length * (barWidth + gap);
  const chartH = height - 34;

  return (
    <View>
      <Svg width={width} height={height}>
        {data.map((v, i) => {
          const h = max > 0 ? (v / max) * (chartH - 16) : 0;
          const x = i * (barWidth + gap);
          const y = chartH - h;
          return (
            <React.Fragment key={i}>
              <Rect x={x} y={y} width={barWidth} height={Math.max(2, h)} rx={2} fill={v > 0 ? color : C.line} />
            </React.Fragment>
          );
        })}
        <Line x1={0} y1={chartH} x2={width} y2={chartH} stroke={C.line} strokeWidth={1} />
      </Svg>
      <View style={{ flexDirection: "row", width, marginTop: 4 }}>
        {labels.map((l, i) => (
          <View key={i} style={{ width: barWidth + gap, alignItems: "center" }}>
            <Text style={styles.label}>{l}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// Donut chart for mode split
export function Donut({
  segments,
  size = 140,
  stroke = 22,
}: {
  segments: { value: number; color: string; label: string }[];
  size?: number;
  stroke?: number;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;

  let acc = 0;
  return (
    <View style={{ alignItems: "center" }}>
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cy} r={r} stroke={C.paper3} strokeWidth={stroke} fill="none" />
        {segments.map((seg, i) => {
          const frac = seg.value / total;
          const dash = frac * circumference;
          const offset = -acc * circumference;
          acc += frac;
          return (
            <Circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              stroke={seg.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${circumference}`}
              strokeDashoffset={offset}
              strokeLinecap="butt"
              fill="none"
              transform={`rotate(-90, ${cx}, ${cy})`}
            />
          );
        })}
      </Svg>
      <Text style={styles.donutTotal}>{inr(total)}</Text>
      <Text style={styles.donutLabel}>Total received</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: F.medium, fontSize: 10, color: C.muted },
  donutTotal: {
    position: "absolute", top: "42%", fontFamily: F.bold, fontSize: 15, color: C.ink, fontVariant: ["tabular-nums"],
  },
  donutLabel: { position: "absolute", top: "56%", fontFamily: F.regular, fontSize: 10, color: C.muted },
});
