import { useEffect, useState } from "react";
import { ActivityIndicator, SafeAreaView, Text, View, Pressable } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";

const API = process.env.EXPO_PUBLIC_API_URL || "https://lantern-api-tir3.onrender.com";
export default function PaymentSuccess() {
  const params = useLocalSearchParams<{ paymentKey?: string; orderId?: string; amount?: string }>();
  const router = useRouter();
  const [message, setMessage] = useState("결제 승인 확인 중...");
  const [ok, setOk] = useState(false);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await AsyncStorage.getItem("lantern.auth.token");
        if (!token) throw new Error("로그인 정보가 없습니다. 다시 로그인한 뒤 주문 내역을 확인해 주세요.");
        if (!params.paymentKey || !params.orderId || !params.amount || !/^[0-9]+$/.test(params.amount)) throw new Error("결제 승인 정보가 올바르지 않습니다.");
        const response = await fetch(API + "/api/v1/wallet/toss-confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
          body: JSON.stringify({ paymentKey: params.paymentKey, orderId: params.orderId, amount: Number(params.amount) })
        });
        const data = await response.json();
        if (!response.ok || !data.paid) throw new Error(data.message || data.error || "결제 승인에 실패했습니다.");
        if (active) { setOk(true); setMessage(data.duplicate ? "이미 충전 처리된 결제입니다." : data.coins.toLocaleString("ko-KR") + " LC 충전이 완료됐습니다."); }
      } catch (error: any) { if (active) setMessage(error.message || "결제 확인에 실패했습니다. 지갑 주문 내역을 새로고침해 주세요."); }
    })();
    return () => { active = false; };
  }, [params.paymentKey, params.orderId, params.amount]);
  return <SafeAreaView style={{flex:1,backgroundColor:"#090810",justifyContent:"center",padding:24}}>
    <View style={{maxWidth:520,width:"100%",alignSelf:"center",backgroundColor:"#14111D",padding:24,borderRadius:18}}>
      <Text style={{color:"#fff",fontSize:24,fontWeight:"900",marginBottom:12}}>{ok ? "충전 완료" : "결제 확인"}</Text>
      <Text style={{color:"#D5BFFF",fontSize:15,lineHeight:24}}>{message}</Text>
      <Pressable onPress={()=>router.replace("/wallet")} style={{backgroundColor:"#A77CEB",padding:15,borderRadius:10,alignItems:"center",marginTop:22}}><Text style={{color:"#160D25",fontWeight:"900"}}>지갑으로 이동</Text></Pressable>
    </View>
  </SafeAreaView>;
}
