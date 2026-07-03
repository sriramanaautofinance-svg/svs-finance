import { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { storage } from "@/src/utils/storage";
import { api } from "@/src/api";
import { C } from "@/src/theme";

export default function Index() {
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        const state = await api.getPinState();
        const stored = await storage.secureGet("svs_pin_verified", "");
        if (!state.isSet) {
          router.replace({ pathname: "/pin", params: { mode: "setup" } });
        } else if (stored === "1") {
          router.replace("/(tabs)");
        } else {
          router.replace({ pathname: "/pin", params: { mode: "verify" } });
        }
      } catch (_e) {
        router.replace({ pathname: "/pin", params: { mode: "setup" } });
      }
    })();
  }, [router]);

  return (
    <View style={{ flex: 1, backgroundColor: C.paper, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={C.green} />
    </View>
  );
}
