import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
type Result="checking"|"success"|"failed";

export default function PaymentResultScreen(){
 const router=useRouter();
 const params=useLocalSearchParams<{paymentKey?:string;orderId?:string;amount?:string;code?:string;message?:string}>();
 const paymentKey=Array.isArray(params.paymentKey)?params.paymentKey[0]:params.paymentKey||"";
 const orderId=Array.isArray(params.orderId)?params.orderId[0]:params.orderId||"";
 const amountRaw=Array.isArray(params.amount)?params.amount[0]:params.amount||"";
 const code=Array.isArray(params.code)?params.code[0]:params.code||"";
 const providerMessage=Array.isArray(params.message)?params.message[0]:params.message||"";
 const [status,setStatus]=useState<Result>(code?"failed":"checking");
 const [message,setMessage]=useState(code?providerMessage||code:"결제 승인 결과를 확인하고 있어요.");
 const [balance,setBalance]=useState<number|null>(null);
 const [busy,setBusy]=useState(false);

 const confirm=useCallback(async()=>{
  if(code){setStatus("failed");setMessage(providerMessage||code);return;}
  if(!paymentKey||!orderId||!/^\d+$/.test(amountRaw)){setStatus("failed");setMessage("결제 확인에 필요한 주문 정보가 없어요.");return;}
  setBusy(true);setStatus("checking");setMessage("결제 승인과 LC 적립을 확인하고 있어요.");
  try{
   const token=await AsyncStorage.getItem("lantern.auth.token");
   if(!token)throw new Error("로그인이 만료됐어요. 같은 계정으로 로그인한 뒤 결제 내역을 새로고침해 주세요.");
   const response=await fetch(API+"/api/v1/wallet/toss-confirm",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({orderId,paymentKey,amount:Number(amountRaw)})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.message||data.error||"결제 승인을 확인하지 못했어요.");
   setBalance(Number(data.balance)||0);
   setStatus("success");
   setMessage(data.duplicate?"이미 처리된 결제입니다. LC 잔액을 확인해 주세요.":"결제가 승인되어 LC가 지갑에 적립됐어요.");
  }catch(e:any){setStatus("failed");setMessage(e.message||"결제 승인에 실패했어요.");}
  finally{setBusy(false);}
 },[code,providerMessage,paymentKey,orderId,amountRaw]);

 useEffect(()=>{void confirm();},[confirm]);

 return <SafeAreaView style={s.safe}>
  <ScrollView contentContainerStyle={s.content}>
   <Text style={s.brand}>LANTERN <Text style={s.accent}>PAYMENTS</Text></Text>
   <View style={s.card}>
    {status==="checking"?<ActivityIndicator size="large" color="#C8A5F2"/>:<Text style={[s.symbol,status==="success"?s.success:s.failure]}>{status==="success"?"✓":"!"}</Text>}
    <Text style={s.title}>{status==="checking"?"결제 확인 중":status==="success"?"충전 완료":"결제 확인 필요"}</Text>
    <Text style={s.message}>{message}</Text>
    {status==="success"?<>
      <Text style={s.balanceLabel}>현재 지갑 잔액</Text><Text style={s.balance}>{(balance||0).toLocaleString("ko-KR")} LC</Text>
      <Pressable style={s.primary} onPress={()=>router.replace("/wallet" as never)}><Text style={s.primaryText}>LC 지갑으로 이동</Text></Pressable>
    </>:status==="failed"?<>
      <Text style={s.note}>결제 실패 또는 네트워크 문제일 수 있어요. 같은 주문으로 다시 확인하면 중복 적립되지 않도록 처리됩니다.</Text>
      <Pressable style={s.primary} onPress={()=>void confirm()} disabled={busy}><Text style={s.primaryText}>{busy?"확인 중...":"결제 다시 확인"}</Text></Pressable>
      <Pressable style={s.secondary} onPress={()=>router.replace("/wallet" as never)}><Text style={s.secondaryText}>지갑으로 돌아가기</Text></Pressable>
    </>:null}
   </View>
   <Text style={s.foot}>결제 성공 여부는 결제사 서버 응답과 LANTERN 주문 정보를 대조해 확인합니다.</Text>
  </ScrollView>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#090810"},content:{flexGrow:1,width:"100%",maxWidth:620,alignSelf:"center",padding:22,justifyContent:"center"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:2,marginBottom:22,textAlign:"center"},accent:{color:"#B98AFF"},card:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#3A2B4B",borderRadius:18,padding:24,alignItems:"center"},symbol:{fontSize:46,fontWeight:"900",marginBottom:14},success:{color:"#9FE2B5"},failure:{color:"#FF9DA8"},title:{color:"#FFF",fontSize:23,fontWeight:"900",textAlign:"center"},message:{color:"#B4AABD",fontSize:12,lineHeight:20,textAlign:"center",marginTop:12},balanceLabel:{color:"#9B90A8",fontSize:10,marginTop:22},balance:{color:"#D9B8FF",fontSize:30,fontWeight:"900",marginTop:6},primary:{backgroundColor:"#B98AFF",borderRadius:10,padding:15,alignItems:"center",width:"100%",marginTop:22},primaryText:{color:"#170F23",fontWeight:"900"},secondary:{borderWidth:1,borderColor:"#51425E",borderRadius:10,padding:14,alignItems:"center",width:"100%",marginTop:10},secondaryText:{color:"#CDB8E3",fontWeight:"800"},note:{color:"#92899F",fontSize:10,lineHeight:17,textAlign:"center",marginTop:16},foot:{color:"#6F667D",fontSize:9,lineHeight:16,textAlign:"center",marginTop:18}
});
