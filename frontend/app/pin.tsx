import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { storage } from "@/src/utils/storage";
import * as Haptics from "expo-haptics";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { api } from "@/src/api";
import { C, F, S } from "@/src/theme";
import Emblem from "@/src/components/Emblem";

export default function Pin() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode: string }>();
  const isSetup = mode === "setup";

  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [step, setStep] = useState<"enter" | "confirm">("enter");
  const [error, setError] = useState("");
  const shake = useSharedValue(0);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const doShake = () => {
    shake.value = withSequence(
      withTiming(-8, { duration: 60 }),
      withTiming(8, { duration: 60 }),
      withTiming(-6, { duration: 60 }),
      withTiming(6, { duration: 60 }),
      withTiming(0, { duration: 60 })
    );
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  };

  const active = step === "enter" ? pin : confirmPin;

  const handleDigit = async (d: string) => {
    Haptics.selectionAsync();
    setError("");
    if (active.length >= 4) return;
    const next = active + d;
    if (step === "enter") setPin(next);
    else setConfirmPin(next);

    if (next.length === 4) {
      // proceed
      setTimeout(async () => {
        if (isSetup) {
          if (step === "enter") {
            setStep("confirm");
          } else {
            if (next === pin) {
              try {
                await api.setPin(pin);
                await storage.secureSet("svs_pin_verified", "1");
                router.replace("/(tabs)");
              } catch (e: any) {
                setError("Failed to set PIN");
                doShake();
              }
            } else {
              setError("PINs don't match");
              setConfirmPin("");
              doShake();
            }
          }
        } else {
          try {
            const res = await api.verifyPin(next);
            if (res.ok) {
              await storage.secureSet("svs_pin_verified", "1");
              router.replace("/(tabs)");
            } else {
              setError("Incorrect PIN");
              setPin("");
              doShake();
            }
          } catch {
            setError("Failed to verify");
            setPin("");
            doShake();
          }
        }
      }, 120);
    }
  };

  const handleBack = () => {
    Haptics.selectionAsync();
    if (step === "enter") setPin((s) => s.slice(0, -1));
    else setConfirmPin((s) => s.slice(0, -1));
  };

  useEffect(() => setError(""), [step]);

  const title = isSetup ? (step === "enter" ? "Set Passcode" : "Confirm Passcode") : "Enter Passcode";
  const subtitle = isSetup
    ? step === "enter"
      ? "Choose a 4-digit code to lock your register"
      : "Enter it again to confirm"
    : "Unlock SVS Finance ledger";

  return (
    <SafeAreaView style={styles.wrap}>
      <View style={styles.inner}>
        <Emblem size={64} />
        <Text style={styles.brand}>SVS Finance</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        <Animated.View style={[styles.dots, shakeStyle]}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              testID={`pin-dot-${i}`}
              style={[styles.dot, i < active.length && styles.dotFilled]}
            />
          ))}
        </Animated.View>

        {error ? <Text style={styles.error}>{error}</Text> : <View style={{ height: 18 }} />}

        <View style={styles.pad}>
          {[
            ["1", "2", "3"],
            ["4", "5", "6"],
            ["7", "8", "9"],
            ["", "0", "back"],
          ].map((row, i) => (
            <View key={i} style={styles.padRow}>
              {row.map((k, j) => {
                if (k === "") return <View key={j} style={styles.key} />;
                if (k === "back")
                  return (
                    <Pressable
                      key={j}
                      testID="pin-back"
                      onPress={handleBack}
                      style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
                    >
                      <Text style={styles.keyBack}>⌫</Text>
                    </Pressable>
                  );
                return (
                  <Pressable
                    key={j}
                    testID={`pin-key-${k}`}
                    onPress={() => handleDigit(k)}
                    style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
                  >
                    <Text style={styles.keyNum}>{k}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.paper },
  inner: { flex: 1, alignItems: "center", paddingTop: S.xxl, paddingHorizontal: S.xl },
  brand: { fontFamily: F.display, fontSize: 28, color: C.green, marginTop: S.md },
  title: { fontFamily: F.semibold, fontSize: 18, color: C.ink, marginTop: S.xl },
  subtitle: { fontFamily: F.regular, fontSize: 13, color: C.muted, marginTop: S.xs, textAlign: "center" },
  dots: { flexDirection: "row", gap: 16, marginTop: S.xl },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: C.brass, backgroundColor: C.paper },
  dotFilled: { backgroundColor: C.green, borderColor: C.green },
  error: { fontFamily: F.medium, fontSize: 13, color: C.rose, marginTop: S.md, height: 18 },
  pad: { marginTop: S.lg, width: "100%", maxWidth: 320 },
  padRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: S.md },
  key: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.paper2,
    alignItems: "center",
    justifyContent: "center",
  },
  keyPressed: { backgroundColor: C.paper3 },
  keyNum: { fontFamily: F.semibold, fontSize: 26, color: C.ink },
  keyBack: { fontFamily: F.medium, fontSize: 22, color: C.muted },
});
