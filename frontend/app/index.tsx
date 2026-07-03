import { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { api } from "@/src/api";
import { useAuth } from "@/src/auth-ctx";
import { C } from "@/src/theme";

export default function Index() {
  const router = useRouter();
  const { ready, role } = useAuth();

  useEffect(() => {
    if (!ready) return;
    (async () => {
      if (role) {
        router.replace("/(tabs)");
        return;
      }
      try {
        const state = await api.setupState();
        if (!state.hasOwner) router.replace("/setup");
        else router.replace("/login");
      } catch {
        router.replace("/setup");
      }
    })();
  }, [ready, role, router]);

  return (
    <View style={{ flex: 1, backgroundColor: C.paper, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={C.green} />
    </View>
  );
}
