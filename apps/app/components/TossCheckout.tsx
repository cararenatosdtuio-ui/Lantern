import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import { loadPaymentWidget, PaymentWidgetInstance } from "@tosspayments/payment-widget-sdk";

type Props = { clientKey: string; customerKey: string; orderId: string; orderName: string; amount: number; onError?: (message: string) => void };
export default function TossCheckout(props: Props) {
  const [widget, setWidget] = useState<PaymentWidgetInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    if (Platform.OS !== "web") return;
    loadPaymentWidget(props.clientKey, props.customerKey).then(async instance => {
      if (!active) return;
      await instance.renderPaymentMethods("#lantern-payment-methods", { value: props.amount, currency: "KRW" });
      await instance.renderAgreement("#lantern-payment-agreement");
      if (active) { setWidget(instance); setReady(true); }
    }).catch(error => { if (active) props.onError?.(error?.message || "토스 결제창을 불러오지 못했어요."); });
    return () => { active = false; };
  }, [props.clientKey, props.customerKey, props.amount]);
  async function pay() {
    if (!widget || typeof window === "undefined") return;
    setBusy(true);
    try {
      const base = window.location.origin;
      await widget.requestPayment({
        orderId: props.orderId,
        orderName: props.orderName,
        successUrl: base + "/payment-success",
        failUrl: base + "/wallet?payment=failed"
      });
    } catch (error: any) {
      props.onError?.(error?.message || "결제가 취소되었거나 실패했어요.");
      setBusy(false);
    }
  }
  if (Platform.OS !== "web") return <View style={{padding:14}}><Text>앱 결제는 Google Play / Apple 인앱 결제 연결 후 제공됩니다.</Text></View>;
  return <View style={{ gap: 12 }}>
    <View nativeID="lantern-payment-methods" style={{ minHeight: 180 }} />
    <View nativeID="lantern-payment-agreement" style={{ minHeight: 50 }} />
    <Pressable onPress={pay} disabled={!ready || busy} style={{backgroundColor:ready?"#A77CEB":"#51465f",padding:16,borderRadius:12,alignItems:"center"}}>
      {busy ? <ActivityIndicator color="#160D25"/> : <Text style={{color:"#160D25",fontWeight:"900"}}>{ready ? "선택한 결제수단으로 결제하기" : "결제수단 불러오는 중..."}</Text>}
    </Pressable>
    <Text style={{color:"#91899F",fontSize:11,lineHeight:17}}>카드, 계좌이체, 가상계좌, 간편결제 등은 토스페이먼츠 가맹점 계약과 활성화된 결제수단에 따라 표시됩니다.</Text>
  </View>;
}
