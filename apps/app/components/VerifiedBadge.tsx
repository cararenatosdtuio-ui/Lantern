import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function VerifiedBadge({ size = 15 }: { size?: number }) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }]}>
      <Ionicons name="checkmark" size={size * 0.72} color="#FFFFFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: "#1686F5",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 5,
    flexShrink: 0
  }
});
