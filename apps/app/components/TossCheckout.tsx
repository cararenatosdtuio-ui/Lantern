import React from "react";
import { Text, View } from "react-native";
type Props = { clientKey: string; customerKey: string; orderId: string; orderName: string; amount: number; onError?: (message: string) => void };
export default function TossCheckout(_props: Props) {
  return <View style={{ backgroundColor: "#15111f", borderRadius: 12, padding: 16 }}>
    <Text style={{ color: "#e5d7f8", fontWeight: "900" }}>앱 결제는 스토어 결제 연동이 필요합니다.</Text>
    <Text style={{ color: "#a99db9", fontSize: 11, marginTop: 8, lineHeight: 18 }}>Google Play Billing 또는 Apple 인앱 결제 설정이 완료되면 앱에서 LC를 충전할 수 있습니다.</Text>
  </View>;
}
