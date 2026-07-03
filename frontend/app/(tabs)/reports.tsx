import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { api } from "@/src/api";
import { C, F, S, inr, formatDate } from "@/src/theme";
import Emblem from "@/src/components/Emblem";
import TornEdge from "@/src/components/TornEdge";
import { buildMonthlyReportHTML } from "@/src/pdf";

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(m: string, delta: number) {
  const [y, mm] = m.split("-").map(Number);
  const d = new Date(y, mm - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(m: string) {
  const [y, mm] = m.split("-").map(Number);
  const d = new Date(y, mm - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export default function Reports() {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.monthlyReport(month);
      setData(d);
    } finally {
      setRefreshing(false);
    }
  }, [month]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const sharePDF = async () => {
    if (!data) return;
    try {
      const html = buildMonthlyReportHTML(data);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf" });
    } catch (e) {}
  };

  return (
    <SafeAreaView style={styles.wrap} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Emblem size={40} />
          <View style={{ marginLeft: S.md, flex: 1 }}>
            <Text style={styles.brand}>Monthly Report</Text>
            <Text style={styles.tagline}>{monthLabel(month)}</Text>
          </View>
          <Pressable testID="share-report" onPress={sharePDF} style={styles.printBtn}>
            <Ionicons name="share-outline" size={16} color={C.paper} />
            <Text style={styles.printBtnText}>Share PDF</Text>
          </Pressable>
        </View>
        <View style={styles.monthNav}>
          <Pressable testID="month-prev" onPress={() => setMonth(shiftMonth(month, -1))} style={styles.navBtn}>
            <Ionicons name="chevron-back" size={20} color={C.ink} />
          </Pressable>
          <Text style={styles.monthText}>{monthLabel(month)}</Text>
          <Pressable testID="month-next" onPress={() => setMonth(shiftMonth(month, 1))} style={styles.navBtn}>
            <Ionicons name="chevron-forward" size={20} color={C.ink} />
          </Pressable>
        </View>
      </View>
      <TornEdge />

      <ScrollView
        contentContainerStyle={{ padding: S.lg, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.green} />}
      >
        {data && (
          <>
            <View style={styles.summary}>
              <SummaryCard label="Collected" value={inr(data.total_collected)} accent={C.sage} />
              <SummaryCard label="Expected" value={inr(data.expected)} accent={C.brass} />
              <SummaryCard label="Penalty" value={inr(data.total_penalty)} accent={C.rose} />
            </View>

            <Text style={styles.section}>Payments received ({data.payments?.length || 0})</Text>
            <View style={styles.card}>
              {data.payments?.length ? (
                data.payments.map((p: any, i: number) => (
                  <View key={p.id} style={[styles.pRow, i > 0 && styles.rowBorder]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pName}>{p.name}</Text>
                      <Text style={styles.pMeta}>
                        {formatDate(p.date)} · {p.mode} · {p.type}
                      </Text>
                    </View>
                    <Text style={styles.pAmt}>{inr(p.amount)}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>No payments recorded this month.</Text>
              )}
            </View>

            <Text style={styles.section}>Still due ({data.who_due?.length || 0})</Text>
            <View style={styles.card}>
              {data.who_due?.length ? (
                data.who_due.map((d: any, i: number) => (
                  <View key={`${d.loan.id}-${d.n}`} style={[styles.pRow, i > 0 && styles.rowBorder]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pName}>{d.loan.name}</Text>
                      <Text style={styles.pMeta}>
                        Inst #{d.n} · due {formatDate(d.due_date)}
                      </Text>
                    </View>
                    <Text style={[styles.pAmt, { color: C.rose }]}>{inr(d.amount)}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>All caught up for this month.</Text>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <View style={styles.sumCard}>
      <Text style={styles.sumLabel}>{label}</Text>
      <Text style={[styles.sumValue, { color: accent }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.paper },
  header: { backgroundColor: C.paper2, paddingHorizontal: S.lg, paddingTop: S.sm, paddingBottom: S.md },
  headerTop: { flexDirection: "row", alignItems: "center" },
  brand: { fontFamily: F.display, fontSize: 20, color: C.green },
  tagline: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginTop: 1 },
  printBtn: {
    backgroundColor: C.brass, height: 34, paddingHorizontal: 12, borderRadius: 4,
    flexDirection: "row", alignItems: "center", gap: 6,
  },
  printBtnText: { color: C.paper, fontFamily: F.semibold, fontSize: 12 },
  monthNav: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: S.md, gap: 16 },
  navBtn: {
    width: 36, height: 36, borderRadius: 4, borderWidth: 1, borderColor: C.line,
    alignItems: "center", justifyContent: "center", backgroundColor: C.paper,
  },
  monthText: { fontFamily: F.semibold, fontSize: 15, color: C.ink, minWidth: 160, textAlign: "center" },
  summary: { flexDirection: "row", gap: S.sm, marginBottom: S.lg },
  sumCard: { flex: 1, backgroundColor: C.paper2, borderWidth: 1, borderColor: C.line, padding: S.md, borderRadius: 4 },
  sumLabel: { fontFamily: F.medium, fontSize: 10, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  sumValue: { fontFamily: F.bold, fontSize: 17, marginTop: 4, fontVariant: ["tabular-nums"] },
  section: { fontFamily: F.semibold, fontSize: 13, color: C.muted, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: S.sm, marginTop: S.md },
  card: { backgroundColor: C.paper, borderWidth: 1, borderColor: C.line, borderRadius: 4 },
  pRow: { flexDirection: "row", alignItems: "center", padding: S.md },
  rowBorder: { borderTopWidth: 1, borderTopColor: C.lineSoft },
  pName: { fontFamily: F.semibold, fontSize: 14, color: C.ink },
  pMeta: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginTop: 2 },
  pAmt: { fontFamily: F.bold, fontSize: 15, color: C.ink, fontVariant: ["tabular-nums"] },
  emptyText: { fontFamily: F.regular, fontSize: 13, color: C.muted, padding: S.lg, textAlign: "center" },
});
