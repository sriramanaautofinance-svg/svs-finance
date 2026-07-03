import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth-ctx";
import { C, F, S, inr } from "@/src/theme";
import Emblem from "@/src/components/Emblem";
import TornEdge from "@/src/components/TornEdge";
import StatusStamp from "@/src/components/StatusStamp";
import { BarChart, Donut } from "@/src/components/Charts";

type Loan = any;
type Dash = { total_lent: number; collected: number; outstanding: number; overdue: number; counts: any };

const FILTERS = [
  { key: "all", label: "All entries" },
  { key: "due", label: "Due" },
  { key: "overdue", label: "Overdue" },
  { key: "paid", label: "Paid" },
];

export default function Ledger() {
  const router = useRouter();
  const { role } = useAuth();
  const isOwner = role === "owner";
  const [loans, setLoans] = useState<Loan[]>([]);
  const [dash, setDash] = useState<Dash | null>(null);
  const [charts, setCharts] = useState<any>(null);
  const [showCharts, setShowCharts] = useState(false);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const listP = api.listLoans(filter, q);
      const dashP = isOwner ? api.dashboard() : Promise.resolve(null);
      const chartsP = isOwner ? api.charts().catch(() => null) : Promise.resolve(null);
      const [ls, d, ch] = await Promise.all([listP, dashP, chartsP]);
      setLoans(ls);
      setDash(d);
      setCharts(ch);
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter, q, isOwner]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const renderItem = ({ item }: { item: Loan }) => (
    <Pressable
      testID={`loan-row-${item.id}`}
      onPress={() => router.push(`/borrower/${item.id}`)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: C.paper2 }]}
    >
      <View style={{ flex: 1 }}>
        <View style={styles.rowTop}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name}
          </Text>
          <StatusStamp status={item.effective_status} small />
        </View>
        <Text style={styles.purpose} numberOfLines={1}>
          {item.purpose || "—"}
        </Text>
        <View style={styles.rowBottom}>
          <View>
            <Text style={styles.smallLabel}>Balance</Text>
            <Text style={[styles.money, item.effective_status === "overdue" && { color: C.rose }]}>
              {inr(item.balance)}
            </Text>
          </View>
          <View>
            <Text style={styles.smallLabel}>Paid</Text>
            <Text style={styles.money}>{inr(item.paid)}</Text>
          </View>
          <View>
            <Text style={styles.smallLabel}>Inst.</Text>
            <Text style={styles.money}>
              {item.instpaid}/{item.instcount}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.wrap} edges={["top"]}>
      {/* Sticky header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Emblem size={44} />
          <View style={{ marginLeft: S.md, flex: 1 }}>
            <Text style={styles.brand}>SVS Finance</Text>
            <Text style={styles.tagline}>Money Lending & Vehicle Loan Register</Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.statsRow}
        >
          <StatCard label="Total lent" value={isOwner ? inr(dash?.total_lent ?? 0) : "—"} sub={`${dash?.counts?.total ?? loans.length} accounts`} />
          {isOwner && <StatCard label="Collected" value={inr(dash?.collected ?? 0)} sub={`${dash?.counts?.paid ?? 0} fully paid`} accent={C.sage} />}
          {isOwner && <StatCard label="Outstanding" value={inr(dash?.outstanding ?? 0)} sub={`${dash?.counts?.due ?? 0} due`} accent={C.brass} />}
          {isOwner && <StatCard label="Overdue" value={inr(dash?.overdue ?? 0)} sub={`${dash?.counts?.overdue ?? 0} overdue`} accent={C.rose} />}
        </ScrollView>

        {isOwner && charts && (
          <Pressable
            testID="toggle-charts"
            onPress={() => setShowCharts((v) => !v)}
            style={styles.chartsToggle}
          >
            <Ionicons name={showCharts ? "chevron-up" : "stats-chart-outline"} size={14} color={C.green} />
            <Text style={styles.chartsToggleText}>{showCharts ? "Hide charts" : "Show trends"}</Text>
          </Pressable>
        )}

        {isOwner && showCharts && charts && (
          <View style={styles.chartsBlock}>
            <Text style={styles.chartTitle}>Monthly collections</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <BarChart data={charts.monthly_collections} labels={charts.months.map((m: string) => m.slice(5) + "/" + m.slice(2, 4))} color={C.sage} />
            </ScrollView>
            <Text style={[styles.chartTitle, { marginTop: S.md }]}>Overdue trend</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <BarChart data={charts.overdue_trend} labels={charts.months.map((m: string) => m.slice(5) + "/" + m.slice(2, 4))} color={C.rose} />
            </ScrollView>
            <Text style={[styles.chartTitle, { marginTop: S.md }]}>Payment mode</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
              <Donut
                segments={[
                  { value: charts.mode_split.Cash || 0, color: C.brass, label: "Cash" },
                  { value: charts.mode_split.NEFT || 0, color: C.green, label: "NEFT" },
                  { value: charts.mode_split.GPay || 0, color: C.sage, label: "GPay" },
                ]}
              />
              <View style={{ gap: 8 }}>
                <Legend color={C.brass} label="Cash" value={inr(charts.mode_split.Cash || 0)} />
                <Legend color={C.green} label="NEFT" value={inr(charts.mode_split.NEFT || 0)} />
                <Legend color={C.sage} label="GPay" value={inr(charts.mode_split.GPay || 0)} />
              </View>
            </View>
          </View>
        )}
      </View>
      <TornEdge />

      {/* Filter chips + search */}
      <View style={styles.controls}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {FILTERS.map((f) => {
            const active = f.key === filter;
            return (
              <Pressable
                key={f.key}
                testID={`filter-${f.key}`}
                onPress={() => setFilter(f.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={C.muted} />
          <TextInput
            testID="ledger-search"
            value={q}
            onChangeText={setQ}
            placeholder="Search borrower or vehicle"
            placeholderTextColor={C.muted}
            style={styles.searchInput}
            returnKeyType="search"
            onSubmitEditing={load}
          />
        </View>
      </View>

      <FlatList
        data={loans}
        keyExtractor={(x) => x.id}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.green} />}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>📒</Text>
              <Text style={styles.emptyTitle}>The register is empty.</Text>
              <Text style={styles.emptySub}>Add your first lending entry to start tracking.</Text>
            </View>
          ) : null
        }
      />

      <Pressable
        testID="new-entry-fab"
        onPress={() => router.push("/add-loan")}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.9 }, !isOwner && { display: "none" }]}
      >
        <Ionicons name="add" size={22} color={C.paper} />
        <Text style={styles.fabText}>New entry</Text>
      </Pressable>

      <Pressable
        testID="record-payment-fab"
        onPress={() => router.push("/record-payment")}
        style={({ pressed }) => [styles.fabSecondary, pressed && { opacity: 0.9 }, isOwner ? {} : { right: S.lg, left: undefined }]}
      >
        <Ionicons name="cash-outline" size={20} color={C.green} />
      </Pressable>
    </SafeAreaView>
  );
}

function StatCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: string }) {
  return (
    <View style={sc.card}>
      <Text style={sc.label}>{label}</Text>
      <Text style={[sc.value, accent && { color: accent }]}>{value}</Text>
      <Text style={sc.sub}>{sub}</Text>
    </View>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color }} />
      <Text style={{ fontFamily: F.medium, fontSize: 12, color: C.ink, minWidth: 48 }}>{label}</Text>
      <Text style={{ fontFamily: F.semibold, fontSize: 12, color: C.ink, fontVariant: ["tabular-nums"] }}>{value}</Text>
    </View>
  );
}

const sc = StyleSheet.create({
  card: {
    backgroundColor: C.paper,
    borderWidth: 1,
    borderColor: C.line,
    paddingVertical: S.sm,
    paddingHorizontal: S.md,
    marginRight: S.sm,
    minWidth: 140,
    borderRadius: 4,
  },
  label: { fontFamily: F.medium, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  value: { fontFamily: F.bold, fontSize: 20, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 2 },
  sub: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginTop: 2 },
});

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.paper },
  header: { backgroundColor: C.paper2, paddingHorizontal: S.lg, paddingTop: S.sm, paddingBottom: S.md },
  headerTop: { flexDirection: "row", alignItems: "center" },
  brand: { fontFamily: F.display, fontSize: 22, color: C.green },
  tagline: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginTop: 1 },
  statsRow: { paddingTop: S.md, paddingRight: S.lg },
  chartsToggle: {
    flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start",
    marginTop: S.sm, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999,
    borderWidth: 1, borderColor: C.line, backgroundColor: C.paper,
  },
  chartsToggleText: { fontFamily: F.medium, fontSize: 11, color: C.green },
  chartsBlock: {
    marginTop: S.md, padding: S.md, backgroundColor: C.paper,
    borderWidth: 1, borderColor: C.line, borderRadius: 4,
  },
  chartTitle: { fontFamily: F.semibold, fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  controls: { backgroundColor: C.paper, paddingBottom: S.sm },
  chipsRow: { paddingHorizontal: S.lg, paddingTop: S.md, gap: 8 },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.paper,
    justifyContent: "center",
    flexShrink: 0,
  },
  chipActive: { backgroundColor: C.green, borderColor: C.green },
  chipText: { fontFamily: F.medium, fontSize: 13, color: C.ink },
  chipTextActive: { color: C.paper },
  searchWrap: {
    marginHorizontal: S.lg,
    marginTop: S.sm,
    height: 40,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.paper2,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: S.md,
    gap: 8,
  },
  searchInput: { flex: 1, fontFamily: F.regular, color: C.ink, fontSize: 14, paddingVertical: 0 },
  row: { paddingVertical: S.md, paddingHorizontal: S.lg, backgroundColor: C.paper },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  name: { fontFamily: F.semibold, fontSize: 16, color: C.ink, flex: 1, marginRight: S.sm },
  purpose: { fontFamily: F.regular, fontSize: 12, color: C.muted, marginTop: 2 },
  rowBottom: { flexDirection: "row", justifyContent: "space-between", marginTop: S.sm },
  smallLabel: { fontFamily: F.medium, fontSize: 10, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  money: { fontFamily: F.semibold, fontSize: 14, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 2 },
  sep: { height: 1, backgroundColor: C.line, marginHorizontal: S.lg },
  empty: { alignItems: "center", paddingTop: 80, paddingHorizontal: S.xl },
  emptyEmoji: { fontSize: 40, marginBottom: S.md },
  emptyTitle: { fontFamily: F.semibold, fontSize: 16, color: C.ink },
  emptySub: { fontFamily: F.regular, fontSize: 13, color: C.muted, marginTop: 4, textAlign: "center" },
  fab: {
    position: "absolute",
    right: S.lg,
    bottom: 96,
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 24,
    backgroundColor: C.green,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  fabText: { color: C.paper, fontFamily: F.semibold, fontSize: 14 },
  fabSecondary: {
    position: "absolute",
    left: S.lg,
    bottom: 96,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.paper,
    borderWidth: 1.5,
    borderColor: C.brass,
    alignItems: "center",
    justifyContent: "center",
  },
});
