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

export default function RecordPayment() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [loans, setLoans] = useState<any[]>([]);
  const [entryId, setEntryId] = useState<string>(id || "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState<"Cash" | "NEFT" | "GPay">("Cash");
  const [type, setType] = useState<"regular" | "penalty" | "preclosure">("regular");
  const [note, setNote] = useState("");
  const [showPicker, setShowPicker] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const ls = await api.listLoans();
      setLoans(ls);
      if (!entryId && ls.length) setEntryId(ls[0].id);
    })();
  }, []);

  const selected = loans.find((l) => l.id === entryId);

  useEffect(() => {
    if (selected && type === "regular" && !amount) {
      setAmount(String(selected.per_installment));
    }
    if (selected && type === "preclosure") {
      setAmount(String(selected.balance));
    }
  }, [entryId, type]);

  const save = async () => {
    setErr("");
    if (!entryId) return setErr("Select a borrower");
    const amt = Number(amount);
    if (!(amt > 0)) return setErr("Enter a valid amount");
    setSaving(true);
    try {
      await api.createPayment({ entryId, amount: amt, date, mode, type, note });
      router.back();
    } catch (e: any) {
      setErr(e.message || "Failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.wrap} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}>
          <Text style={styles.title}>Record payment</Text>
          <Pressable testID="close-payment" onPress={() => router.back()} style={styles.close}>
            <Ionicons name="close" size={22} color={C.ink} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Borrower</Text>
          <Pressable testID="borrower-picker" onPress={() => setShowPicker(!showPicker)} style={styles.picker}>
            <Text style={styles.pickerText}>
              {selected ? `${selected.name} · ${selected.purpose || "—"}` : "Select borrower"}
            </Text>
            <Ionicons name={showPicker ? "chevron-up" : "chevron-down"} size={18} color={C.muted} />
          </Pressable>
          {showPicker && (
            <View style={styles.dropdown}>
              {loans.map((l) => (
                <Pressable
                  key={l.id}
                  testID={`pick-${l.id}`}
                  onPress={() => {
                    setEntryId(l.id);
                    setShowPicker(false);
                  }}
                  style={styles.dropRow}
                >
                  <Text style={styles.dropName}>{l.name}</Text>
                  <Text style={styles.dropSub}>
                    {l.purpose || "—"} · Bal {inr(l.balance)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {selected && (
            <View style={styles.summary}>
              <Text style={styles.sumLabel}>Balance</Text>
              <Text style={styles.sumVal}>{inr(selected.balance)}</Text>
              <Text style={styles.sumLabel}>Per installment</Text>
              <Text style={styles.sumVal}>{inr(selected.per_installment)}</Text>
              <Text style={styles.sumLabel}>Paid / Total</Text>
              <Text style={styles.sumVal}>
                {selected.instpaid}/{selected.instcount}
              </Text>
            </View>
          )}

          <View style={{ marginTop: S.md }}>
            <Text style={styles.label}>Amount (₹)</Text>
            <TextInput
              testID="input-amount"
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ""))}
              style={styles.input}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={C.muted}
            />
          </View>

          <View style={{ marginTop: S.md }}>
            <Text style={styles.label}>Payment date</Text>
            <TextInput
              testID="input-date"
              value={date}
              onChangeText={setDate}
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={C.muted}
            />
          </View>

          <View style={{ marginTop: S.md }}>
            <Text style={styles.label}>Mode</Text>
            <View style={styles.segment}>
              {(["Cash", "NEFT", "GPay"] as const).map((m) => (
                <Pressable
                  key={m}
                  testID={`mode-${m}`}
                  onPress={() => setMode(m)}
                  style={[styles.segBtn, mode === m && styles.segBtnActive]}
                >
                  <Text style={[styles.segTxt, mode === m && styles.segTxtActive]}>{m}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={{ marginTop: S.md }}>
            <Text style={styles.label}>Type</Text>
            <View style={styles.segment}>
              {(["regular", "penalty", "preclosure"] as const).map((t) => (
                <Pressable
                  key={t}
                  testID={`type-${t}`}
                  onPress={() => setType(t)}
                  style={[styles.segBtn, type === t && styles.segBtnActive]}
                >
                  <Text style={[styles.segTxt, type === t && styles.segTxtActive]}>
                    {t === "preclosure" ? "Pre-close" : t[0].toUpperCase() + t.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.hint}>
              {type === "regular" && "Applied to next installment(s) based on amount."}
              {type === "penalty" && "Logged separately, does not reduce loan balance."}
              {type === "preclosure" && "Marks the loan fully paid."}
            </Text>
          </View>

          <View style={{ marginTop: S.md }}>
            <Text style={styles.label}>Note (optional)</Text>
            <TextInput
              testID="input-note"
              value={note}
              onChangeText={setNote}
              style={[styles.input, { minHeight: 40 }]}
              placeholder="Any remarks..."
              placeholderTextColor={C.muted}
            />
          </View>

          {err ? <Text style={styles.err}>{err}</Text> : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable testID="cancel-payment" onPress={() => router.back()} style={[styles.footerBtn, styles.footerCancel]}>
            <Text style={styles.footerCancelText}>Cancel</Text>
          </Pressable>
          <Pressable testID="save-payment" onPress={save} disabled={saving} style={[styles.footerBtn, styles.footerSave]}>
            <Text style={styles.footerSaveText}>{saving ? "Saving…" : "Add payment"}</Text>
          </Pressable>
        </View>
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
  label: { fontFamily: F.medium, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  picker: {
    borderWidth: 1, borderColor: C.line, backgroundColor: C.paper2, borderRadius: 4,
    padding: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  },
  pickerText: { fontFamily: F.medium, fontSize: 14, color: C.ink },
  dropdown: { borderWidth: 1, borderColor: C.line, borderTopWidth: 0, backgroundColor: C.paper, maxHeight: 220 },
  dropRow: { padding: 12, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  dropName: { fontFamily: F.semibold, fontSize: 14, color: C.ink },
  dropSub: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginTop: 2 },
  summary: {
    marginTop: S.md, padding: S.md, borderWidth: 1, borderColor: C.line, backgroundColor: C.paper2, borderRadius: 4,
    flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center",
  },
  sumLabel: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginRight: 4 },
  sumVal: { fontFamily: F.bold, fontSize: 13, color: C.ink, marginRight: 12, fontVariant: ["tabular-nums"] },
  input: {
    borderWidth: 0, borderBottomWidth: 1, borderBottomColor: C.brass,
    fontFamily: F.regular, fontSize: 15, color: C.ink, paddingVertical: 8,
  },
  segment: { flexDirection: "row", borderWidth: 1, borderColor: C.line, borderRadius: 4, overflow: "hidden" },
  segBtn: { flex: 1, paddingVertical: 10, alignItems: "center", backgroundColor: C.paper2 },
  segBtnActive: { backgroundColor: C.green },
  segTxt: { fontFamily: F.medium, fontSize: 12, color: C.ink },
  segTxtActive: { color: C.paper },
  hint: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginTop: 6, fontStyle: "italic" },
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
