import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Linking, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth-ctx";
import { C, F, S, inr, formatDate } from "@/src/theme";
import Emblem from "@/src/components/Emblem";
import TornEdge from "@/src/components/TornEdge";
import StatusStamp from "@/src/components/StatusStamp";
import { buildBorrowerSheetHTML } from "@/src/pdf";

export default function BorrowerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { role } = useAuth();
  const isOwner = role === "owner";
  const [loan, setLoan] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api.installments(id);
      setLoan(res.loan);
      setItems(res.items);
    } catch {}
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const sharePDF = async () => {
    if (!loan) return;
    try {
      const html = buildBorrowerSheetHTML(loan, items);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf" });
    } catch {}
  };

  const call = () => {
    if (loan?.phone) Linking.openURL(`tel:${loan.phone}`);
  };

  const del = () => {
    Alert.alert("Delete loan?", `This will remove ${loan?.name} and all their payments.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api.deleteLoan(id!);
          router.back();
        },
      },
    ]);
  };

  if (!loan) return <SafeAreaView style={styles.wrap} />;

  return (
    <SafeAreaView style={styles.wrap} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable testID="back-btn" onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={22} color={C.ink} />
          </Pressable>
          <Emblem size={36} />
          <View style={{ marginLeft: S.sm, flex: 1 }}>
            <Text style={styles.brand}>Borrower Sheet</Text>
            <Text style={styles.tagline}>Loan account #{loan.id.slice(-6)}</Text>
          </View>
          <Pressable testID="share-borrower" onPress={sharePDF} style={styles.printBtn}>
            <Ionicons name="share-outline" size={16} color={C.paper} />
          </Pressable>
        </View>
      </View>
      <TornEdge />

      <ScrollView contentContainerStyle={{ padding: S.lg, paddingBottom: 40 }}>
        <View style={styles.nameRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{loan.name}</Text>
            <Text style={styles.purpose}>{loan.purpose || "—"}</Text>
            {loan.phone ? <Text style={styles.phone}>📞 {loan.phone}</Text> : null}
          </View>
          <StatusStamp status={loan.effective_status} />
        </View>

        <View style={styles.actions}>
          <Pressable testID="call-borrower" onPress={call} disabled={!loan.phone} style={[styles.actBtn, !loan.phone && { opacity: 0.4 }]}>
            <Ionicons name="call" size={16} color={C.green} />
            <Text style={styles.actText}>Call</Text>
          </Pressable>
          <Pressable testID="edit-borrower" onPress={() => router.push({ pathname: "/add-loan", params: { id: loan.id } })} style={[styles.actBtn, !isOwner && { display: "none" }]}>
            <Ionicons name="create-outline" size={16} color={C.green} />
            <Text style={styles.actText}>Edit</Text>
          </Pressable>
          <Pressable testID="pay-borrower" onPress={() => router.push({ pathname: "/record-payment", params: { id: loan.id } })} style={styles.actBtn}>
            <Ionicons name="cash-outline" size={16} color={C.green} />
            <Text style={styles.actText}>Payment</Text>
          </Pressable>
          <Pressable testID="delete-borrower" onPress={del} style={[styles.actBtn, !isOwner && { display: "none" }]}>
            <Ionicons name="trash-outline" size={16} color={C.rose} />
          </Pressable>
        </View>

        <View style={styles.grid}>
          <Cell label="Loan date" value={formatDate(loan.loandate)} />
          <Cell label="Installments" value={`${loan.insttype} · ${loan.instcount}`} />
          <Cell label="Principal" value={inr(loan.principal)} />
          <Cell label={`Interest (${loan.interest}% × ${loan.instcount})`} value={inr(loan.total_interest)} />
          <Cell label="Total payable" value={inr(loan.total_payable)} />
          <Cell label="Per installment" value={inr(loan.per_installment)} />
          <Cell label="Paid so far" value={inr(loan.paid)} accent={C.sage} />
          <Cell label="Balance" value={inr(loan.balance)} accent={loan.effective_status === "overdue" ? C.rose : C.brass} />
        </View>

        <Text style={styles.section}>Installment schedule</Text>
        <View style={styles.tableCard}>
          <View style={[styles.trow, styles.thead]}>
            <Text style={[styles.th, { width: 30 }]}>#</Text>
            <Text style={[styles.th, { flex: 1 }]}>Due date</Text>
            <Text style={[styles.th, { width: 80, textAlign: "right" }]}>Amount</Text>
            <Text style={[styles.th, { width: 80, textAlign: "right" }]}>Status</Text>
          </View>
          {items.map((it, i) => (
            <View key={it.n} style={[styles.trow, i % 2 === 1 && { backgroundColor: C.paper2 }]}>
              <Text style={[styles.td, { width: 30 }]}>{it.n}</Text>
              <Text style={[styles.td, { flex: 1 }]}>{formatDate(it.due_date)}</Text>
              <Text style={[styles.td, styles.num, { width: 80 }]}>{inr(it.amount)}</Text>
              <Text
                style={[
                  styles.td,
                  { width: 80, textAlign: "right", fontFamily: F.semibold },
                  it.status === "paid" && { color: C.sage },
                  it.status === "overdue" && { color: C.rose },
                  it.status === "due" && { color: C.brass },
                ]}
              >
                {it.status.toUpperCase()}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Cell({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <View style={styles.cell}>
      <Text style={styles.cellLabel}>{label}</Text>
      <Text style={[styles.cellVal, accent && { color: accent }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.paper },
  header: { backgroundColor: C.paper2, paddingHorizontal: S.lg, paddingTop: S.sm, paddingBottom: S.md },
  headerTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  brand: { fontFamily: F.display, fontSize: 18, color: C.green },
  tagline: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginTop: 1 },
  printBtn: { backgroundColor: C.brass, width: 36, height: 36, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  nameRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  name: { fontFamily: F.display, fontSize: 24, color: C.ink },
  purpose: { fontFamily: F.regular, fontSize: 13, color: C.muted, marginTop: 2 },
  phone: { fontFamily: F.medium, fontSize: 13, color: C.green, marginTop: 4 },
  actions: { flexDirection: "row", gap: 8, marginTop: S.md, flexWrap: "wrap" },
  actBtn: {
    flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: C.line,
    paddingHorizontal: 12, height: 36, borderRadius: 4, backgroundColor: C.paper2,
  },
  actText: { fontFamily: F.medium, fontSize: 12, color: C.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: S.lg, gap: S.sm },
  cell: {
    flexBasis: "48%", flexGrow: 1, backgroundColor: C.paper2, borderWidth: 1, borderColor: C.line,
    padding: S.md, borderRadius: 4,
  },
  cellLabel: { fontFamily: F.medium, fontSize: 10, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  cellVal: { fontFamily: F.bold, fontSize: 15, color: C.ink, marginTop: 4, fontVariant: ["tabular-nums"] },
  section: { fontFamily: F.semibold, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: S.sm, marginTop: S.xl },
  tableCard: { borderWidth: 1, borderColor: C.line, borderRadius: 4, overflow: "hidden" },
  trow: { flexDirection: "row", paddingVertical: 10, paddingHorizontal: S.md, alignItems: "center" },
  thead: { backgroundColor: C.paper3, borderBottomWidth: 1, borderBottomColor: C.line },
  th: { fontFamily: F.semibold, fontSize: 10, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  td: { fontFamily: F.regular, fontSize: 13, color: C.ink },
  num: { fontVariant: ["tabular-nums"], textAlign: "right", fontFamily: F.semibold },
});
