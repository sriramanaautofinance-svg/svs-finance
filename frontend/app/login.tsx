import { useState } from "react";
import { View, Text, StyleSheet, TextInput, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth-ctx";
import { C, F, S } from "@/src/theme";
import Emblem from "@/src/components/Emblem";

export default function Login() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr("");
    if (!username.trim() || !password) return setErr("Enter username and password");
    setBusy(true);
    try {
      const res = await api.login(username.trim(), password);
      await api.saveToken(res.access_token);
      await refresh();
      router.replace("/(tabs)");
    } catch (e: any) {
      setErr("Invalid username or password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.wrap}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.inner}>
          <Emblem size={64} />
          <Text style={styles.brand}>SVS Finance</Text>
          <Text style={styles.subtitle}>Sign in to your lending register</Text>

          <View style={styles.form}>
            <Text style={styles.label}>Username</Text>
            <TextInput
              testID="input-username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholder="e.g. svs"
              placeholderTextColor={C.muted}
              style={styles.input}
            />

            <Text style={[styles.label, { marginTop: S.md }]}>Password</Text>
            <TextInput
              testID="input-password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••"
              placeholderTextColor={C.muted}
              style={styles.input}
            />

            {err ? <Text style={styles.err}>{err}</Text> : null}

            <Pressable
              testID="login-submit"
              onPress={submit}
              disabled={busy}
              style={({ pressed }) => [styles.btn, pressed && { opacity: 0.9 }, busy && { opacity: 0.6 }]}
            >
              <Text style={styles.btnText}>{busy ? "Signing in…" : "Sign in"}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.paper },
  inner: { flex: 1, alignItems: "center", paddingTop: 64, paddingHorizontal: S.xl },
  brand: { fontFamily: F.display, fontSize: 28, color: C.green, marginTop: S.md },
  subtitle: { fontFamily: F.regular, fontSize: 13, color: C.muted, marginTop: 6 },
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
