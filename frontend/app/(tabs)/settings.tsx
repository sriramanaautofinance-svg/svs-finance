import { useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, Alert, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth-ctx";
import { C, F, S } from "@/src/theme";
import Emblem from "@/src/components/Emblem";
import TornEdge from "@/src/components/TornEdge";

export default function Settings() {
  const router = useRouter();
  const { username, role, logout } = useAuth();
  const isOwner = role === "owner";
  const [busy, setBusy] = useState<string | null>(null);

  const doLogout = async () => {
    await logout();
    router.replace("/");
  };

  const exportData = async () => {
    setBusy("export");
    try {
      const data = await api.exportBackup();
      const json = JSON.stringify(data, null, 2);
      const stamp = new Date().toISOString().slice(0, 10);
      const filename = `svs-backup-${stamp}.json`;

      if (Platform.OS === "web") {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const uri = (FileSystem as any).cacheDirectory + filename;
        await FileSystem.writeAsStringAsync(uri, json);
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/json" });
      }
    } catch (e: any) {
      Alert.alert("Export failed", e.message || "Please try again");
    } finally {
      setBusy(null);
    }
  };

  const importData = async () => {
    setBusy("import");
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: "application/json", copyToCacheDirectory: true });
      if (pick.canceled || !pick.assets?.[0]) return;
      const asset = pick.assets[0];
      let content = "";
      if (Platform.OS === "web") {
        const res = await fetch(asset.uri);
        content = await res.text();
      } else {
        content = await FileSystem.readAsStringAsync(asset.uri);
      }
      const parsed = JSON.parse(content);
      if (!parsed || (!Array.isArray(parsed.loans) && !Array.isArray(parsed.payments))) {
        throw new Error("Not a valid SVS backup file");
      }
      Alert.alert(
        "Import backup?",
        `Found ${parsed.loans?.length || 0} loans and ${parsed.payments?.length || 0} payments. Replace existing data?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Merge",
            onPress: async () => {
              const r = await api.importBackup({ loans: parsed.loans || [], payments: parsed.payments || [], replace: false });
              Alert.alert("Import done", `Merged ${r.loans} loans and ${r.payments} payments.`);
            },
          },
          {
            text: "Replace",
            style: "destructive",
            onPress: async () => {
              const r = await api.importBackup({ loans: parsed.loans || [], payments: parsed.payments || [], replace: true });
              Alert.alert("Import done", `Replaced with ${r.loans} loans and ${r.payments} payments.`);
            },
          },
        ]
      );
    } catch (e: any) {
      Alert.alert("Import failed", e.message || "Please try again");
    } finally {
      setBusy(null);
    }
  };

  return (
    <SafeAreaView style={styles.wrap} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Emblem size={40} />
          <View style={{ marginLeft: S.md, flex: 1 }}>
            <Text style={styles.brand}>Settings</Text>
            <Text style={styles.tagline}>Signed in as {username || "—"} ({role || "—"})</Text>
          </View>
        </View>
      </View>
      <TornEdge />

      <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: 40 }}>
        <Text style={styles.section}>Account</Text>
        <View style={styles.card}>
          <Row icon="log-out-outline" label="Sign out" onPress={doLogout} testID="logout" tint={C.rose} />
        </View>

        {isOwner && (
          <>
            <Text style={styles.section}>Team</Text>
            <View style={styles.card}>
              <Row icon="people-outline" label="Manage collectors" onPress={() => router.push("/manage-users")} testID="manage-users" />
            </View>

            <Text style={styles.section}>Data</Text>
            <View style={styles.card}>
              <Row
                icon="cloud-download-outline"
                label={busy === "export" ? "Exporting…" : "Export backup (.json)"}
                onPress={exportData}
                testID="export-backup"
              />
              <View style={styles.sep} />
              <Row
                icon="cloud-upload-outline"
                label={busy === "import" ? "Importing…" : "Import backup"}
                onPress={importData}
                testID="import-backup"
              />
            </View>
          </>
        )}

        <Text style={styles.section}>About</Text>
        <View style={styles.card}>
          <View style={styles.about}>
            <Text style={styles.aboutTitle}>SVS Finance — Lending Register</Text>
            <Text style={styles.aboutSub}>Money lending & vehicle loan tracker</Text>
            <Text style={styles.aboutVersion}>Version 1.1.0</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ icon, label, onPress, testID, tint }: any) {
  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: C.paper2 }]}>
      <Ionicons name={icon} size={18} color={tint || C.green} />
      <Text style={[styles.rowText, tint && { color: tint }]}>{label}</Text>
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
