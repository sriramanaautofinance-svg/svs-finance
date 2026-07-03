import { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, Linking, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { api } from "@/src/api";
import { C, F, S, inr, formatDate, todayISO } from "@/src/theme";
import Emblem from "@/src/components/Emblem";
import TornEdge from "@/src/components/TornEdge";
import { buildReminderSlipHTML, buildCallSheetHTML } from "@/src/pdf";

export default function Contact() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [date, setDate] = useState(todayISO());
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.contactToday(date);
      setItems(res.items || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const callBorrower = (phone?: string) => {
    if (!phone) return;
    Linking.openURL(`tel:${phone}`);
  };

  const whatsappReminder = (item: any) => {
    const loan = item.loan;
    if (!loan.phone) return;
    const cleaned = loan.phone.replace(/[^0-9]/g, "");
    const msg =
      `Namaste ${loan.name}, this is a reminder from SVS Finance. ` +
      `Installment #${item.installment_no}/${loan.instcount} of ` +
      `Rs.${Math.round(item.amount).toLocaleString("en-IN")} for ${loan.purpose || "your loan"} ` +
      `is due on ${formatDate(item.due_date)}. Please arrange payment. Thank you.`;
    Linking.openURL(`https://wa.me/${cleaned}?text=${encodeURIComponent(msg)}`);
  };

  const shareReminder = async (item: any) => {
    try {
      const html = buildReminderSlipHTML(item);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf" });
    } catch (e) {}
  };

  const shareCallSheet = async () => {
    try {
      const html = buildCallSheetHTML(date, items);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf" });
    } catch (e) {}
  };

  const render = ({ item }: { item: any }) => {
    const loan = item.loan;
    const overdue = item.days_overdue > 0;
    return (
      <View testID={`contact-row-${loan.id}`} style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {loan.name}
          </Text>
          <Text style={styles.purpose} numberOfLines={1}>
            {loan.purpose || "—"} · Inst #{item.installment_no}/{loan.instcount}
          </Text>
          <View style={styles.rowBottom}>
            <Text style={[styles.amount, overdue && { color: C.rose }]}>{inr(item.amount)}</Text>
            <Text style={[styles.due, overdue && { color: C.rose }]}>
              Due {formatDate(item.due_date)}
              {overdue ? `  ·  ${item.days_overdue}d late` : ""}
            </Text>
          </View>
        </View>
        <View style={styles.actions}>
          <Pressable
            testID={`call-${loan.id}`}
            onPress={() => callBorrower(loan.phone)}
            disabled={!loan.phone}
            style={[styles.iconBtn, !loan.phone && { opacity: 0.4 }]}
          >
            <Ionicons name="call" size={18} color={C.green} />
          </Pressable>
          <Pressable
            testID={`whatsapp-${loan.id}`}
            onPress={() => whatsappReminder(item)}
            disabled={!loan.phone}
            style={[styles.iconBtn, !loan.phone && { opacity: 0.4 }]}
          >
            <Ionicons name="logo-whatsapp" size={18} color={C.sage} />
          </Pressable>
          <Pressable
            testID={`share-reminder-${loan.id}`}
            onPress={() => shareReminder(item)}
            style={styles.iconBtn}
          >
            <Ionicons name="share-outline" size={18} color={C.brass} />
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.wrap} edges={["top"]}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Emblem size={40} />
          <View style={{ marginLeft: S.md, flex: 1 }}>
            <Text style={styles.brand}>Who to Contact</Text>
            <Text style={styles.tagline}>Follow-ups due on {formatDate(date)}</Text>
          </View>
          <Pressable testID="share-callsheet" onPress={shareCallSheet} style={styles.printBtn}>
            <Ionicons name="document-text-outline" size={16} color={C.paper} />
            <Text style={styles.printBtnText}>Call sheet</Text>
          </Pressable>
        </View>
      </View>
      <TornEdge />

      <FlatList
        data={items}
        keyExtractor={(x) => x.loan.id}
        renderItem={render}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.green} />}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Ionicons name="checkmark-circle-outline" size={54} color={C.sage} />
              <Text style={styles.emptyTitle}>Nothing pending today</Text>
              <Text style={styles.emptySub}>No collections scheduled.</Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.paper },
  header: { backgroundColor: C.paper2, paddingHorizontal: S.lg, paddingTop: S.sm, paddingBottom: S.md },
  headerTop: { flexDirection: "row", alignItems: "center" },
  brand: { fontFamily: F.display, fontSize: 20, color: C.green },
  tagline: { fontFamily: F.regular, fontSize: 11, color: C.muted, marginTop: 1 },
  printBtn: {
    backgroundColor: C.brass,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  printBtnText: { color: C.paper, fontFamily: F.semibold, fontSize: 12 },
  row: { flexDirection: "row", alignItems: "center", padding: S.lg, backgroundColor: C.paper },
  name: { fontFamily: F.semibold, fontSize: 15, color: C.ink },
  purpose: { fontFamily: F.regular, fontSize: 12, color: C.muted, marginTop: 2 },
  rowBottom: { flexDirection: "row", justifyContent: "space-between", marginTop: 6, alignItems: "center" },
  amount: { fontFamily: F.bold, fontSize: 16, color: C.ink, fontVariant: ["tabular-nums"] },
  due: { fontFamily: F.medium, fontSize: 11, color: C.muted },
  actions: { flexDirection: "row", gap: 8, marginLeft: S.md },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.paper2,
  },
  sep: { height: 1, backgroundColor: C.line, marginHorizontal: S.lg },
  empty: { alignItems: "center", paddingTop: 100 },
  emptyTitle: { fontFamily: F.semibold, fontSize: 16, color: C.ink, marginTop: S.md },
  emptySub: { fontFamily: F.regular, fontSize: 13, color: C.muted, marginTop: 4 },
});
