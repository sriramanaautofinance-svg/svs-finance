import { useCallback, useState } from "react";
import { View, Text, StyleSheet, TextInput, Pressable, ScrollView, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { C, F, S } from "@/src/theme";

export default function ManageUsers() {
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const list = await api.listUsers();
      setUsers(list);
    } catch {}
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const create = async () => {
    setErr("");
    if (!username.trim() || password.length < 4) {
      setErr("Enter a username and a password of at least 4 characters");
      return;
    }
    setBusy(true);
    try {
      await api.createUser(username.trim(), password);
      setUsername("");
      setPassword("");
      await load();
    } catch (e: any) {
      setErr(e.message?.includes("400") ? "Username taken or invalid" : "Failed to create user");
    } finally {
      setBusy(false);
    }
  };

  const remove = (u: any) => {
    Alert.alert("Delete collector?", `Remove ${u.username}? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api.deleteUser(u.id);
          await load();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.wrap} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}>
          <Text style={styles.title}>Manage collectors</Text>
          <Pressable testID="close-manage" onPress={() => router.back()} style={styles.close}>
            <Ionicons name="close" size={22} color={C.ink} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.section}>Add a new collector</Text>
          <View style={styles.card}>
            <Text style={styles.label}>Username</Text>
            <TextInput
              testID="new-user-username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholder="e.g. ravi"
              placeholderTextColor={C.muted}
              style={styles.input}
            />
            <Text style={[styles.label, { marginTop: S.md }]}>Password</Text>
            <TextInput
              testID="new-user-password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="At least 4 characters"
              placeholderTextColor={C.muted}
              style={styles.input}
            />
            {err ? <Text style={styles.err}>{err}</Text> : null}
            <Pressable
              testID="create-user"
              onPress={create}
              disabled={busy}
              style={({ pressed }) => [styles.btn, pressed && { opacity: 0.9 }, busy && { opacity: 0.6 }]}
            >
              <Text style={styles.btnText}>{busy ? "Creating…" : "Add collector"}</Text>
            </Pressable>
          </View>

          <Text style={styles.section}>Users ({users.length})</Text>
          <View style={styles.card}>
            {users.map((u, i) => (
              <View key={u.id} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: C.lineSoft }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{u.username}</Text>
                  <Text style={styles.roleBadge}>{u.role.toUpperCase()}</Text>
                </View>
                {u.role !== "owner" ? (
                  <Pressable testID={`delete-user-${u.id}`} onPress={() => remove(u)} style={styles.iconBtn}>
                    <Ionicons name="trash-outline" size={18} color={C.rose} />
                  </Pressable>
                ) : (
                  <Text style={styles.ownerNote}>You</Text>
                )}
              </View>
            ))}
            {users.length === 0 && <Text style={styles.emptyText}>No users yet.</Text>}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.paper },
  header: {
    padding: S.lg, backgroundColor: C.paper2, borderBottomWidth: 1, borderBottomColor: C.line,
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  },
  title: { fontFamily: F.display, fontSize: 20, color: C.green },
  close: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  section: { fontFamily: F.semibold, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: S.sm, marginTop: S.md },
  card: { backgroundColor: C.paper2, borderWidth: 1, borderColor: C.line, borderRadius: 4, padding: S.md },
  label: { fontFamily: F.medium, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  input: { borderBottomWidth: 1, borderBottomColor: C.brass, fontFamily: F.regular, fontSize: 15, color: C.ink, paddingVertical: 8 },
  err: { color: C.rose, fontFamily: F.medium, marginTop: 10, fontSize: 12 },
  btn: { marginTop: S.md, height: 44, borderRadius: 4, backgroundColor: C.green, alignItems: "center", justifyContent: "center" },
  btnText: { fontFamily: F.semibold, fontSize: 14, color: C.paper },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: S.sm },
  name: { fontFamily: F.semibold, fontSize: 14, color: C.ink },
  roleBadge: { fontFamily: F.medium, fontSize: 10, color: C.muted, letterSpacing: 1, marginTop: 2 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  ownerNote: { fontFamily: F.medium, fontSize: 11, color: C.brass, textTransform: "uppercase", letterSpacing: 1 },
  emptyText: { fontFamily: F.regular, fontSize: 13, color: C.muted, textAlign: "center", padding: S.md },
});
