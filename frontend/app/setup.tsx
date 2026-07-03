import { useState } from "react";
import { View, Text, StyleSheet, TextInput, Pressable, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth-ctx";
import { C, F, S } from "@/src/theme";
import Emblem from "@/src/components/Emblem";

export default function Setup() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr("");
    if (!username.trim()) return setErr("Choose a username");
    if (password.length < 4) return setErr("Password must be at least 4 characters");
    if (password !== confirm) return setErr("Passwords don't match");
    setBusy(true);
    try {
      const res = await api.setupOwner(username.trim(), password);
      await api.saveToken(res.access_token);
      await refresh();
      router.replace("/(tabs)");
    } catch (e: any) {
      setErr(e.message?.includes("400") ? "Owner already exists" : "Failed to set up");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.wrap}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
          <Emblem size={64} />
          <Text style={styles.brand}>SVS Finance</Text>
          <Text style={styles.subtitle}>Create your owner account</Text>
          <Text style={styles.note}>You{"'"}ll be the register admin. You can add field collectors later.</Text>

          <View style={styles.form}>
            <Text style={styles.label}>Username</Text>
            <TextInput
              testID="setup-username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholder="e.g. svs"
              placeholderTextColor={C.muted}
              style={styles.input}
            />

            <Text style={[styles.label, { marginTop: S.md }]}>Password</Text>
            <TextInput
              testID="setup-password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="At least 4 characters"
              placeholderTextColor={C.muted}
              style={styles.input}
            />

            <Text style={[styles.label, { marginTop: S.md }]}>Confirm password</Text>
            <TextInput
              testID="setup-confirm"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              placeholder="Repeat password"
              placeholderTextColor={C.muted}
              style={styles.input}
            />

            {err ? <Text style={styles.err}>{err}</Text> : null}

            <Pressable
              testID="setup-submit"
              onPress={submit}
              disabled={busy}
              style={({ pressed }) => [styles.btn, pressed && { opacity: 0.9 }, busy && { opacity: 0.6 }]}
            >
              <Text style={styles.btnText}>{busy ? "Creating…" : "Create owner account"}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.paper },
  inner: { flexGrow: 1, alignItems: "center", paddingTop: 48, paddingHorizontal: S.xl, paddingBottom: 40 },
  brand: { fontFamily: F.display, fontSize: 28, color: C.green, marginTop: S.md },
  subtitle: { fontFamily: F.regular, fontSize: 14, color: C.ink, marginTop: 6 },
  note: { fontFamily: F.regular, fontSize: 12, color: C.muted, marginTop: 4, textAlign: "center" },
  form: { width: "100%", maxWidth: 360, marginTop: S.xl },
  label: { fontFamily: F.medium, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  input: {
    borderWidth: 0, borderBottomWidth: 1, borderBottomColor: C.brass,
    fontFamily: F.regular, fontSize: 16, color: C.ink, paddingVertical: 10,
  },
  err: { color: C.rose, fontFamily: F.medium, marginTop: S.md, fontSize: 13 },
  btn: {
    marginTop: S.xl, height: 52, borderRadius: 4, backgroundColor: C.green,
    alignItems: "center", justifyContent: "center",
  },
  btnText: { fontFamily: F.semibold, fontSize: 15, color: C.paper },
});
