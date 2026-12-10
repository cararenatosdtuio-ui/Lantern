import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import TossCheckout from "../components/TossCheckout";

const API = process.env.EXPO_PUBLIC_API_URL || "https://lantern-api-tir3.onrender.com";
const packs = [
  { code: "LC_100", baseCoins: 100, siteCoins: 120, price: "₩1,000" },
  { code: "LC_500", baseCoins: 500, siteCoins: 600, price: "₩5,000", popular: true },
  { code: "LC_1000", baseCoins: 1000, siteCoins: 1200, price: "₩10,000" }
] as const;

type Wallet = { currency: "LC"; balance: number; cashConversion: false; transfersEnabled: false };
type Transaction = { id: string; kind: string; amount: number; balance_after: number; description: string; created_at: string };
type Topup = { order: { id: string; package_code: string; amount_krw: number; coins: number; base_coins?: number; bonus_coins?: number; purchase_channel?: string; status: string }; payment: { method: string; bankName: string | null; accountNumber: string | null; accountHolder: string | null; notice: string } };
type TossTopup = { order: { id: string; amount_krw: number; coins: number; base_coins: number; bonus_coins: number }; toss: { clientKey: string; customerKey: string; orderId: string; orderName: string } };
type TopupHistory = { id: string; amount_krw: number; coins: number; base_coins?: number; bonus_coins?: number; status: string; purchase_channel: string; payment_provider?: string; created_at: string };

export default function WalletScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pending, setPending] = useState<Topup | null>(null);
  const [pendingToss, setPendingToss] = useState<TossTopup | null>(null);
  const [topups, setTopups] = useState<TopupHistory[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { let active = true; AsyncStorage.getItem("lantern.auth.token").then(async savedToken => { if (!active || !savedToken) return; setToken(savedToken); const headers={Authorization:"Bearer "+savedToken}; const [w,t,o] = await Promise.all([fetch(API+"/api/v1/wallet",{headers}).then(r=>r.json()),fetch(API+"/api/v1/wallet/transactions",{headers}).then(r=>r.json()),fetch(API+"/api/v1/wallet/topups",{headers}).then(r=>r.json())]); if (w.error) throw new Error(w.message || w.error); if(active){setWallet(w);setTransactions(t.items||[]);setTopups(o.items||[]);} }).catch(e=>{if(active)setError(e.message||"지갑 정보를 불러오지 못했어요.");}); return()=>{active=false;}; },[]);

  const request = useCallback(async (path: string, method = "GET", body?: unknown) => {
    const response = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || data.error || "요청에 실패했어요.");
    return data;
  }, [token]);

  const refresh = useCallback(async (authToken = token) => {
    const headers = { Authorization: "Bearer " + authToken };
    const [w, t, o] = await Promise.all([
      fetch(API + "/api/v1/wallet", { headers }).then(r => r.json()),
      fetch(API + "/api/v1/wallet/transactions", { headers }).then(r => r.json()),
      fetch(API + "/api/v1/wallet/topups", { headers }).then(r => r.json())
    ]);
    if (w.error) throw new Error(w.message || w.error);
    setWallet(w);
    setTransactions(t.items || []);
    setTopups(o.items || []);
  }, [token]);

  async function login() {
    setBusy(true); setError("");
    try {
      const data = await request("/api/v1/auth/login", "POST", { email, password });
      setToken(data.token);
      await AsyncStorage.setItem("lantern.auth.token",data.token);
      if(data.user) await AsyncStorage.setItem("lantern.auth.user",JSON.stringify(data.user));
      const headers = { Authorization: "Bearer " + data.token };
      const [w, t, o] = await Promise.all([
        fetch(API + "/api/v1/wallet", { headers }).then(r => r.json()),
        fetch(API + "/api/v1/wallet/transactions", { headers }).then(r => r.json()),
        fetch(API + "/api/v1/wallet/topups", { headers }).then(r => r.json())
      ]);
      if (w.error) throw new Error(w.message || w.error);
      setWallet(w); setTransactions(t.items || []); setTopups(o.items || []);
    } catch (e: any) { setError(e.message || "로그인에 실패했어요."); }
    finally { setBusy(false); }
  }

  async function createTopup(code: string) {
    setBusy(true); setError(""); setPending(null); setPendingToss(null);
    try {
      if (Platform.OS !== "web") {
        throw new Error("앱 내 디지털 코인 결제는 Google Play Billing / Apple 인앱 결제 연결 후 제공됩니다. 웹사이트 결제와 앱 결제를 혼합하지 않도록 현재 앱 충전은 잠시 잠겨 있어요.");
      }
      try {
        const data = await request("/api/v1/wallet/toss-orders", "POST", { packageCode: code });
        setPendingToss(data);
      } catch (paymentError: any) {
        if (paymentError.message !== "TOSS_PAYMENTS_NOT_CONFIGURED") throw paymentError;
        const manual = await request("/api/v1/wallet/site-topups", "POST", { packageCode: code });
        setPending(manual);
      }
      await refresh();
    } catch (e: any) { setError(e.message || "충전 주문을 만들지 못했어요."); }
    finally { setBusy(false); }
  }

  async function cancelTopup(id: string) {
    setBusy(true); setError("");
    try {
      await request("/api/v1/wallet/topups/" + id + "/cancel", "POST", {});
      await refresh();
      if (pending?.order.id === id) setPending(null);
    } catch (e: any) { setError(e.message || "주문을 취소하지 못했어요."); }
    finally { setBusy(false); }
  }

  async function reload() {
    setBusy(true);
    try { await refresh(); }
    catch (e: any) { setError(e.message || "잔액을 불러오지 못했어요."); }
    finally { setBusy(false); }
  }

  return <SafeAreaView style={s.safe}>
    <View style={s.header}>
      <Pressable onPress={() => router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable>
      <Text style={s.brand}>LANTERN COIN</Text>
      <View style={{ width: 72 }} />
    </View>
    <ScrollView contentContainerStyle={s.content}>
      <Text style={s.kicker}>YOUR DIGITAL WALLET</Text>
      <Text style={s.title}>LC 지갑</Text>
      <Text style={s.subtitle}>LANTERN 안에서 게임과 크리에이터를 응원하는 전용 코인.</Text>

      {!token ? <View style={s.panel}>
        <Text style={s.panelTitle}>로그인</Text>
        <Text style={s.hint}>계정에 로그인하면 지갑 잔액과 충전 내역을 확인할 수 있어요.</Text>
        <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="이메일 또는 사용자 이름" placeholderTextColor="#777386" keyboardType="default" style={s.input}/>
        <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="비밀번호" placeholderTextColor="#777386" style={s.input}/>
        <Pressable style={s.primary} onPress={login} disabled={busy}><Text style={s.primaryText}>{busy ? "로그인 중..." : "로그인"}</Text></Pressable>
      </View> : <>
        <View style={s.balance}>
          <Text style={s.balanceLabel}>사용 가능한 잔액</Text>
          <Text style={s.balanceAmount}>{(wallet?.balance || 0).toLocaleString("ko-KR")} <Text style={s.lc}>LC</Text></Text>
          <Pressable onPress={reload} style={s.refresh}><Text style={s.refreshText}>↻ 잔액 새로고침</Text></Pressable>
        </View>
        <View style={s.panel}>
          <Text style={s.panelTitle}>LC 충전</Text>
          {Platform.OS === "web" ? <>
            <Text style={s.hint}>웹사이트 결제는 토스페이먼츠 또는 설정된 계좌이체를 사용합니다. 웹 충전에는 기본 LC의 20%가 추가됩니다.</Text>
            {packs.map(p => <Pressable key={p.code} style={s.pack} onPress={() => createTopup(p.code)} disabled={busy}>
              <View><Text style={s.packCoins}>{p.siteCoins.toLocaleString()} LC</Text><Text style={s.packSub}>`기본 ${p.baseCoins.toLocaleString()} + 보너스 ${(p.siteCoins-p.baseCoins).toLocaleString()} LC`</Text></View>
              <View style={{alignItems:"flex-end"}}><Text style={s.packPrice}>{p.price}  ›</Text><Text style={s.bonusTag}>WEB +20%</Text></View>
            </Pressable>)}
          </> : <View style={s.storeNotice}>
            <Text style={s.storeNoticeTitle}>앱 내 결제 준비 중</Text>
            <Text style={s.hint}>Android는 Google Play Billing, iPhone은 Apple 인앱 결제를 연결한 뒤 앱 안에서 LC를 구매할 수 있어요. 앱에서는 외부 결제나 계좌이체로 디지털 코인을 판매하지 않습니다.</Text>
          </View>}
        </View>
        {pendingToss && <View style={s.panel}>
          <Text style={s.panelTitle}>토스페이먼츠 주문 준비 완료</Text>
          <Text style={s.hint}>{pendingToss.order.amount_krw.toLocaleString()}원 결제 시 {pendingToss.order.coins.toLocaleString()} LC 지급 (기본 {pendingToss.order.base_coins.toLocaleString()} + 보너스 {pendingToss.order.bonus_coins.toLocaleString()})</Text>
          <TossCheckout clientKey={pendingToss.toss.clientKey} customerKey={pendingToss.toss.customerKey} orderId={pendingToss.toss.orderId} orderName={pendingToss.toss.orderName} amount={pendingToss.order.amount_krw} onError={setError}/>
          <Pressable onPress={()=>setPendingToss(null)} style={{alignSelf:"flex-end",paddingVertical:12}}><Text style={s.refreshText}>결제 닫기</Text></Pressable>
        </View>}
        {pending && <View style={s.panel}>
          <Text style={s.panelTitle}>충전 주문 생성됨</Text>
          <Text style={s.hint}>주문번호: {pending.order.id}</Text>
          <Text style={s.bank}>{pending.payment.bankName || "입금 계좌 미설정"}</Text>
          <Text style={s.account}>{pending.payment.accountNumber || "운영자 계좌 설정 필요"}</Text>
          <Text style={s.hint}>예금주: {pending.payment.accountHolder || "-"}</Text>
          <Text style={s.hint}>{pending.order.amount_krw.toLocaleString()}원 입금 → {pending.order.coins.toLocaleString()} LC 지급</Text>
          {Number(pending.order.bonus_coins || 0) > 0 ? <Text style={s.bonusLine}>기본 {Number(pending.order.base_coins).toLocaleString()} LC + 사이트 보너스 {Number(pending.order.bonus_coins).toLocaleString()} LC</Text> : null}
          <Text style={s.warning}>{pending.payment.notice}</Text>
        </View>}
        <View style={s.panel}>
          <Text style={s.panelTitle}>충전 주문 내역</Text>
          {topups.length===0 ? <Text style={s.hint}>충전 주문이 없습니다.</Text> : topups.map(o=><View key={o.id} style={s.tx}>
            <View style={{flex:1}}><Text style={s.txTitle}>{o.amount_krw.toLocaleString()}원 · {o.coins.toLocaleString()} LC</Text><Text style={s.txDate}>{new Date(o.created_at).toLocaleString("ko-KR")} · {o.purchase_channel==="website"?"웹":"앱"}</Text></View>
            <View style={{alignItems:"flex-end"}}><Text style={[s.txAmount,o.status==="paid"?s.positive:s.negative]}>{o.status==="paid"?"충전 완료":o.status==="pending"?"입금 대기":o.status==="cancelled"?"취소됨":o.status}</Text>{o.status==="pending"&&o.payment_provider==="bank_transfer"?<Pressable onPress={()=>cancelTopup(o.id)}><Text style={s.refreshText}>주문 취소</Text></Pressable>:null}</View>
          </View>)}
        </View>
        <View style={s.panel}>
          <Text style={s.panelTitle}>최근 거래 내역</Text>
          {transactions.length === 0 ? <Text style={s.hint}>아직 거래 내역이 없어요.</Text> : transactions.map(t => <View key={t.id} style={s.tx}>
            <View style={{ flex: 1 }}><Text style={s.txTitle}>{t.description}</Text><Text style={s.txDate}>{new Date(t.created_at).toLocaleString("ko-KR")}</Text></View>
            <Text style={[s.txAmount, t.amount > 0 ? s.positive : s.negative]}>{t.amount > 0 ? "+" : ""}{t.amount.toLocaleString()} LC</Text>
          </View>)}
        </View>
      </>}
      {!!error && <Text style={s.error}>{error}</Text>}
      <View style={s.policy}><Text style={s.policyTitle}>LC 이용 정책</Text><Text style={s.policyText}>• 현금 전환 및 출금 불가{"\n"}• 다른 사용자에게 송금·양도 불가{"\n"}• LANTERN 플랫폼 내 상품에만 사용 가능{"\n"}• 충전 전 결제 금액과 주문 내용을 확인하세요.</Text></View>
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe:{flex:1,backgroundColor:"#090810"},header:{height:64,paddingHorizontal:20,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderBottomColor:"#252032"},back:{color:"#BDA0F2",fontWeight:"700"},brand:{color:"#F7F3FF",fontWeight:"900",letterSpacing:2,fontSize:12},content:{width:"100%",maxWidth:680,alignSelf:"center",padding:22,paddingBottom:60},kicker:{color:"#B78CFF",fontSize:10,fontWeight:"800",letterSpacing:3,marginTop:20},title:{color:"#FFF",fontSize:34,fontWeight:"900",marginTop:8},subtitle:{color:"#9B94A9",fontSize:13,lineHeight:21,marginTop:8,marginBottom:24},balance:{backgroundColor:"#211632",borderWidth:1,borderColor:"#67458D",borderRadius:20,padding:24,marginBottom:16},balanceLabel:{color:"#C7B5E3",fontSize:12},balanceAmount:{color:"#FFF",fontSize:42,fontWeight:"900",marginTop:12},lc:{color:"#C29BFF",fontSize:18},refresh:{alignSelf:"flex-start",marginTop:16},refreshText:{color:"#D5BFFF",fontSize:12,fontWeight:"700"},panel:{backgroundColor:"#14111D",borderWidth:1,borderColor:"#30283D",borderRadius:18,padding:20,marginBottom:16},panelTitle:{color:"#FFF",fontSize:18,fontWeight:"800",marginBottom:8},hint:{color:"#91899F",fontSize:12,lineHeight:19,marginBottom:12},input:{backgroundColor:"#0B0912",borderWidth:1,borderColor:"#393047",borderRadius:10,padding:14,color:"#FFF",marginTop:10},primary:{backgroundColor:"#A77CEB",padding:15,borderRadius:11,alignItems:"center",marginTop:14},primaryText:{color:"#160D25",fontWeight:"900"},pack:{backgroundColor:"#1B1725",borderWidth:1,borderColor:"#3B304B",padding:15,borderRadius:12,marginTop:10,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},packCoins:{color:"#FFF",fontSize:17,fontWeight:"900"},packSub:{color:"#8D849C",fontSize:9,letterSpacing:1,marginTop:3},packPrice:{color:"#C7A6FF",fontWeight:"800"},bonusTag:{color:"#9FE5B7",fontSize:10,fontWeight:"900",marginTop:5},bonusLine:{color:"#A8E6B9",fontSize:12,fontWeight:"800",marginTop:7},bank:{color:"#E2D4F9",fontWeight:"800",fontSize:14,marginTop:12},account:{color:"#FFF",fontWeight:"900",fontSize:22,marginTop:5},warning:{color:"#D9B978",fontSize:12,lineHeight:18,marginTop:12},storeNotice:{backgroundColor:"#211A2B",borderWidth:1,borderColor:"#4B395E",borderRadius:12,padding:14},storeNoticeTitle:{color:"#E9D8FF",fontSize:13,fontWeight:"900",marginBottom:8},tx:{flexDirection:"row",alignItems:"center",paddingVertical:13,borderTopWidth:1,borderTopColor:"#2A2433"},txTitle:{color:"#E9E3F2",fontSize:13,fontWeight:"700"},txDate:{color:"#81798D",fontSize:10,marginTop:5},txAmount:{fontWeight:"900",fontSize:13},positive:{color:"#9BE0B0"},negative:{color:"#E5A0A9"},policy:{padding:18,borderRadius:14,backgroundColor:"#171320",marginTop:8},policyTitle:{color:"#D9C5F8",fontWeight:"800",marginBottom:8},policyText:{color:"#91899F",fontSize:12,lineHeight:21},error:{color:"#FF9FA7",fontSize:12,marginBottom:20}
});
