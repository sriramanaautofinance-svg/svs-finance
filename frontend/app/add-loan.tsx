import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { C, F, S, inr, todayISO } from "@/src/theme";

type Form = {
  name: string;
  purpose: string;
  phone: string;
  loandate: string;
  principal: string;
  interest: string;
  insttype: "monthly" | "weekly";
  instcount: string;
};

export default function AddLoan() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isEdit = !!id;

  const [f, setF] = useState<Form>({
    name: "",
    purpose: "",
    phone: "",
    loandate: todayISO(),
    principal: "",
    interest: "2",
    insttype: "monthly",
    instcount: "12",
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      if (isEdit) {
        try {
          const l = await api.getLoan(id!);
          setF({
            name: l.name,
            purpose: l.purpose || "",
            phone: l.phone || "",
            loandate: l.loandate,
            principal: String(l.principal),
            interest: String(l.interest),
            insttype: l.insttype,
            instcount: String(l.instcount),
          });
        } catch {}
      }
    })();
  }, [id, isEdit]);

  const principal = Number(f.principal) || 0;
  const interest = Number(f.interest) || 0;
  const instcount = Number(f.instcount) || 1;
  const totalInterest = principal * (interest / 100) * instcount;
  const totalPayable = principal + totalInterest;
  const perInst = totalPayable / Math.max(1, instcount);

  const save = async () => {
    setErr("");
    if (!f.name.trim()) return setErr("Borrower name is required");
    if (principal <= 0) return setErr("Principal must be greater than 0");
    setSaving(true);
    try {
      const data = {
        name: f.name.trim(),
        purpose: f.purpose.trim(),
        phone: f.phone.trim(),
        loandate: f.loandate,
        principal,
        interest,
        insttype: f.insttype,
        instcount,
        status: "due",
      };
      if (isEdit) await api.updateLoan(id!, data);
      else await api.createLoan(data);
      router.back();
    } catch (e: any) {
      setErr(e.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.wrap} edges={["top"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.title}>{isEdit ? "Edit lending entry" : "New lending entry"}</Text>
          <Pressable testID="close-add-loan" onPress={() => router.back()} style={styles.close}>
            <Ionicons name="close" size={22} color={C.ink} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
          <Field label="Borrower name">
            <TextInput
              testID="input-name"
              value={f.name}
              onChangeText={(v) => setF({ ...f, name: v })}
              style={styles.input}
              placeholder="Full name"
              placeholderTextColor={C.muted}
            />
          </Field>

          <Field label="Vehicle / purpose">
            <TextInput
              testID="input-purpose"
              value={f.purpose}
              onChangeText={(v) => setF({ ...f, purpose: v })}
              style={styles.input}
              placeholder="e.g. TVS Apache RTR — TN39 AB 1234"
              placeholderTextColor={C.muted}
            />
          </Field>

          <Field label="Phone (for calls & reminders)">
            <TextInput
              testID="input-phone"
              value={f.phone}
              onChangeText={(v) => setF({ ...f, phone: v })}
              style={styles.input}
              keyboardType="phone-pad"
              placeholder="+91 98xxx xxxxx"
              placeholderTextColor={C.muted}
            />
          </Field>

          <Field label="Loan date">
            <TextInput
              testID="input-loandate"
              value={f.loandate}
              onChangeText={(v) => setF({ ...f, loandate: v })}
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={C.muted}
            />
          </Field>

          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <Field label="Principal (₹)">
                <TextInput
                  testID="input-principal"
                  value={f.principal}
                  onChangeText={(v) => setF({ ...f, principal: v.replace(/[^0-9.]/g, "") })}
                  style={styles.input}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={C.muted}
                />
              </Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Interest (% / inst.)">
                <TextInput
                  testID="input-interest"
                  value={f.interest}
                  onChangeText={(v) => setF({ ...f, interest: v.replace(/[^0-9.]/g, "") })}
                  style={styles.input}
                  keyboardType="numeric"
                  placeholderTextColor={C.muted}
                />
              </Field>
            </View>
          </View>

          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <Field label="Type">
                <View style={styles.segment}>
                  {["monthly", "weekly"].map((t) => (
                    <Pressable
                      key={t}
                      testID={`seg-${t}`}
                      onPress={() => setF({ ...f, insttype: t as any })}
                      style={[styles.segBtn, f.insttype === t && styles.segBtnActive]}
                    >
                      <Text style={[styles.segTxt, f.insttype === t && styles.segTxtActive]}>
                        {t[0].toUpperCase() + t.slice(1)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label="No. of installments">
                <TextInput
                  testID="input-instcount"
                  value={f.instcount}
                  onChangeText={(v) => setF({ ...f, instcount: v.replace(/[^0-9]/g, "") })}
                  style={styles.input}
                  keyboardType="numeric"
                  placeholderTextColor={C.muted}
                />
              </Field>
            </View>
          </View>

          <View style={styles.preview}>
            <Text style={styles.previewTitle}>Calculation preview</Text>
            <View style={styles.previewGrid}>
              <PV label="Total interest" value={inr(totalInterest)} />
              <PV label="Total payable" value={inr(totalPayable)} accent={C.green} />
              <PV label="Per installment" value={inr(perInst)} accent={C.brass} />
            </View>
          </View>

          {err ? <Text style={styles.err}>{err}</Text> : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable testID="cancel" onPress={() => router.back()} style={[styles.footerBtn, styles.footerCancel]}>
            <Text style={styles.footerCancelText}>Cancel</Text>
          </Pressable>
          <Pressable testID="save-loan" onPress={save} disabled={saving} style={[styles.footerBtn, styles.footerSave]}>
            <Text style={styles.footerSaveText}>{saving ? "Saving…" : isEdit ? "Update" : "Save entry"}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, children }: any) {
  return (
    <View style={{ marginBottom: S.md }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}
function PV({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.pvLabel}>{label}</Text>
      <Text style={[styles.pvVal, accent && { color: accent }]}>{value}</Text>
    </View>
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
  label: { fontFamily: F.medium, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  input: {
    borderWidth: 0, borderBottomWidth: 1, borderBottomColor: C.brass,
    fontFamily: F.regular, fontSize: 15, color: C.ink, paddingVertical: 8,
  },
  row2: { flexDirection: "row", gap: S.md },
  segment: { flexDirection: "row", borderWidth: 1, borderColor: C.line, borderRadius: 4, overflow: "hidden" },
  segBtn: { flex: 1, paddingVertical: 8, alignItems: "center", backgroundColor: C.paper2 },
  segBtnActive: { backgroundColor: C.green },
  segTxt: { fontFamily: F.medium, fontSize: 13, color: C.ink },
  segTxtActive: { color: C.paper },
  preview: {
    marginTop: S.lg, padding: S.md, borderWidth: 1, borderColor: C.line, backgroundColor: C.paper2, borderRadius: 4,
  },
  previewTitle: { fontFamily: F.semibold, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 },
  previewGrid: { flexDirection: "row", gap: S.md },
  pvLabel: { fontFamily: F.regular, fontSize: 10, color: C.muted },
  pvVal: { fontFamily: F.bold, fontSize: 14, color: C.ink, marginTop: 2, fontVariant: ["tabular-nums"] },
  err: { color: C.rose, fontFamily: F.medium, marginTop: S.md },
  footer: {
    flexDirection: "row", padding: S.md, gap: S.md, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.paper2,
  },
  footerBtn: { flex: 1, height: 48, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  footerCancel: { backgroundColor: C.paper, borderWidth: 1, borderColor: C.line },
  footerCancelText: { fontFamily: F.medium, color: C.ink, fontSize: 14 },
  footerSave: { backgroundColor: C.green },
  footerSaveText: { fontFamily: F.semibold, color: C.paper, fontSize: 14 },
});
