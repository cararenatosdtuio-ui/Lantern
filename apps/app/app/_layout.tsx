import { Stack, type ErrorBoundaryProps } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, minHeight: "100%", backgroundColor: "#0D0B12", justifyContent: "center", alignItems: "center", padding: 28 }}>
      <Text style={{ color: "#D4B6F5", fontSize: 12, fontWeight: "900", letterSpacing: 3, marginBottom: 14 }}>LANTERN</Text>
      <Text style={{ color: "#F4EFF9", fontSize: 24, fontWeight: "900", marginBottom: 10, textAlign: "center" }}>화면을 불러오지 못했어요.</Text>
      <Text style={{ color: "#B5AABD", fontSize: 13, lineHeight: 21, textAlign: "center", maxWidth: 560 }}>
        일시적인 화면 오류가 발생했습니다. 아래 버튼을 눌러 다시 불러오세요.
      </Text>
      <Text selectable style={{ color: "#82768D", fontSize: 11, lineHeight: 17, marginTop: 18, maxWidth: 680, textAlign: "center" }}>
        {error.message}
      </Text>
      <Pressable onPress={retry} style={{ marginTop: 24, borderRadius: 9, paddingHorizontal: 22, paddingVertical: 13, backgroundColor: "#D4B6F5" }}>
        <Text style={{ color: "#21152E", fontSize: 13, fontWeight: "900" }}>다시 시도</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#090810" } }} />
    </>
  );
}
