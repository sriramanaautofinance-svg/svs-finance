import { View, Text, StyleSheet, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { storage } from "@/src/utils/storage";
import { C, F, S } from "@/src/theme";
import Emblem from "@/src/components/Emblem";
import TornEdge from "@/src/components/TornEdge";

export default function Settings() {
  const router = useRouter();

  const lockNow = async () => {
    await storage.secureRemove("svs_pin_verified");
    router.replace("/");
  };

  const changePin = async () => {
    await storage.secureRemove("svs_pin_verified");
    router.replace({ pathname: "/pin", params: { mode: "setup" } });
  };

  return (
    <SafeAreaView style={styles.wrap} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Emblem size={40} />
          <View style={{ marginLeft: S.md, flex: 1 }}>
            <Text style={styles.brand}>Settings</Text>
            <Text style={styles.tagline}>App preferences</Text>
          </View>
        </View>
      </View>
      <TornEdge />

      <View style={{ padding: S.lg }}>
        <Text style={styles.section}>Security</Text>
        <View style={styles.card}>
          <Row icon="lock-closed-outline" label="Lock now" onPress={lockNow} testID="lock-now" />
          <View style={styles.sep} />
          <Row icon="keypad-outline" label="Change passcode" onPress={changePin} testID="change-pin" />
        </View>

        <Text style={styles.section}>About</Text>
        <View style={styles.card}>
          <View style={styles.about}>
            <Text style={styles.aboutTitle}>SVS Finance — Lending Register</Text>
            <Text style={styles.aboutSub}>Money lending & vehicle loan tracker</Text>
            <Text style={styles.aboutVersion}>Version 1.0.0</Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

function Row({ icon, label, onPress, testID }: any) {
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: C.paper2 }]}>
      <Ionicons name={icon} size={18} color={C.green} />
      <Text style={styles.rowText}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.paper },
  header: { backgroundColor: C.paper2, paddingHorizontal: S.lg, paddingTop: S.sm, paddingBottom: S.md },
  headerTop: { flexDirection: "row", alignItems: "center" },
  brand: { fontFamily: F.display, fontSize: 20, color: C.green },
  tagline: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginTop: 1 },
  section: { fontFamily: F.semibold, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: S.sm, marginTop: S.md },
  card: { backgroundColor: C.paper2, borderWidth: 1, borderColor: C.line, borderRadius: 4 },
  row: { flexDirection: "row", alignItems: "center", padding: S.md, gap: 12 },
  rowText: { flex: 1, fontFamily: F.medium, fontSize: 14, color: C.ink },
  sep: { height: 1, backgroundColor: C.line, marginHorizontal: S.md },
  about: { padding: S.lg, alignItems: "center" },
  aboutTitle: { fontFamily: F.display, fontSize: 18, color: C.green },
  aboutSub: { fontFamily: F.regular, fontSize: 12, color: C.muted, marginTop: 4 },
  aboutVersion: { fontFamily: F.medium, fontSize: 11, color: C.muted, marginTop: S.sm },
});
