import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
type Order={id:string;user_id:string;username:string;email:string;package_code:string;amount_krw:number;coins:number;base_coins:number;bonus_coins:number;purchase_channel:string;payment_provider:string;status:string;created_at:string};
type Report={id:string;reporter_username:string;target_type:string;target_id:string;reason:string;details:string;status:string;created_at:string};
type UserRow={id:string;username:string;email:string;role:string;created_at:string;banned_at?:string|null};

export default function AdminScreen(){
 const router=useRouter();
 const [token,setToken]=useState("");
 const [tab,setTab]=useState<"payments"|"reports"|"accounts">("payments");
 const [orders,setOrders]=useState<Order[]>([]);
 const [reports,setReports]=useState<Report[]>([]);
 const [users,setUsers]=useState<UserRow[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");

 const call=useCallback(async(path:string,method="GET",body?:unknown)=>{
  const response=await fetch(API+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.message||data.error||"운영자 요청에 실패했어요.");
  return data;
 },[token]);

 useEffect(()=>{let active=true;AsyncStorage.getItem("lantern.auth.token").then(saved=>{if(active)setToken(saved||"");}).catch(()=>{});return()=>{active=false;};},[]);
  const loadPayments=useCallback(async()=>{
  setBusy(true);setError("");setNotice("");
  try{const data=await call("/api/v1/admin/wallet/topups?status=pending");setOrders(data.items||[]);}
  catch(e:any){setError(e.message||"충전 주문을 불러오지 못했어요.");}
  finally{setBusy(false);}
 },[call]);

 const loadReports=useCallback(async()=>{
  setBusy(true);setError("");setNotice("");
  try{const data=await call("/api/v1/admin/reports?status=open");setReports(data.items||[]);}
  catch(e:any){setError(e.message||"신고 목록을 불러오지 못했어요.");}
  finally{setBusy(false);}
 },[call]);

 const loadUsers=useCallback(async()=>{
  setBusy(true);setError("");setNotice("");
  try{const data=await call("/api/v1/admin/users");setUsers(data.items||[]);}
  catch(e:any){setError(e.message||"계정 목록을 불러오지 못했어요.");}
  finally{setBusy(false);}
 },[call]);

 async function moderateUser(user:UserRow,action:"ban"|"unban"|"delete"){
  setBusy(true);setError("");setNotice("");
  try{
   if(action==="delete")await call("/api/v1/admin/users/"+user.id,"DELETE");
   else await call("/api/v1/admin/users/"+user.id+"/ban","PATCH",{banned:action==="ban",reason:"Lantern1217 운영자 조치"});
   setNotice(action==="delete"?"계정을 삭제 처리했어요.":action==="ban"?"계정을 정지했어요.":"계정 정지를 해제했어요.");
   await loadUsers();
  }catch(e:any){setError(e.message||"계정 관리에 실패했어요.");}
  finally{setBusy(false);}
 }

 async function confirmBank(order:Order){
  if(order.payment_provider!=="bank_transfer"){setError("토스 자동결제 주문은 이 수동 입금 확인 기능에서 처리할 수 없어요.");return;}
  setBusy(true);setError("");setNotice("");
  try{await call("/api/v1/admin/wallet/topups/"+order.id+"/confirm","POST",{});setNotice(order.username+" 계정에 "+Number(order.coins).toLocaleString()+" LC를 적립했어요.");await loadPayments();}
  catch(e:any){setError(e.message||"입금 확인을 처리하지 못했어요.");}
  finally{setBusy(false);}
 }

 async function resolveReport(report:Report,hide:boolean){
  setBusy(true);setError("");setNotice("");
  try{
   if(hide&&["post","comment","world"].includes(report.target_type)){
    await call("/api/v1/admin/content/"+report.target_type+"/"+encodeURIComponent(report.target_id),"PATCH",{action:"hide",reason:"관리자 신고 검토"});
   }
   await call("/api/v1/admin/reports/"+report.id,"PATCH",{status:"resolved"});
   setNotice(hide?"콘텐츠를 숨기고 신고를 해결했어요.":"신고를 해결 처리했어요.");
   await loadReports();
  }catch(e:any){setError(e.message||"신고를 처리하지 못했어요.");}
  finally{setBusy(false);}
 }

 return <SafeAreaView style={s.safe}>
  <View style={s.header}><Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable><Text style={s.brand}>LANTERN <Text style={s.accent}>CONTROL</Text></Text><View style={{width:60}}/></View>
  <ScrollView contentContainerStyle={s.content}>
   <Text style={s.eyebrow}>OPERATIONS CONSOLE</Text><Text style={s.title}>운영자 센터</Text><Text style={s.subtitle}>실제 입금과 콘텐츠 신고를 확인하고 처리하는 내부 도구입니다.</Text>
   <View style={s.warning}><Text style={s.warningTitle}>접근 보안</Text><Text style={s.warningText}>운영자 비밀키는 이 화면의 메모리에만 보관되며 서버에만 전송됩니다. 채팅이나 저장소에 비밀키를 적지 마세요.</Text></View>
   <View style={s.panel}><Text style={s.panelTitle}>개발자 권한 세션</Text><Text style={s.note}>{token?"로그인 토큰을 확인했어요. 서버에서 개발자/관리자 역할을 다시 검증합니다.":"로그인이 필요합니다. LANTERN 개발자 계정으로 로그인해 주세요."}</Text></View>
   <View style={s.tabs}>
    <Pressable style={[s.tab,tab==="payments"&&s.tabOn]} onPress={()=>setTab("payments")}><Text style={[s.tabText,tab==="payments"&&s.tabTextOn]}>충전 주문</Text></Pressable>
    <Pressable style={[s.tab,tab==="reports"&&s.tabOn]} onPress={()=>setTab("reports")}><Text style={[s.tabText,tab==="reports"&&s.tabTextOn]}>콘텐츠 신고</Text></Pressable>
    <Pressable style={[s.tab,tab==="accounts"&&s.tabOn]} onPress={()=>setTab("accounts")}><Text style={[s.tabText,tab==="accounts"&&s.tabTextOn]}>계정 관리</Text></Pressable>
   </View>
   <View style={s.actions}>
    <Pressable style={s.primary} onPress={()=>tab==="payments"?loadPayments():tab==="reports"?loadReports():loadUsers()} disabled={busy||!token}><Text style={s.primaryText}>목록 불러오기</Text></Pressable>
   </View>
   {tab==="payments"?<>
    <Text style={s.section}>입금 대기 중인 LC 충전</Text>
    {orders.length===0?<Text style={s.empty}>대기 중인 주문이 없거나 아직 목록을 불러오지 않았어요.</Text>:orders.map(order=><View key={order.id} style={s.item}>
      <Text style={s.itemTitle}>{order.username} · {Number(order.amount_krw).toLocaleString()}원</Text>
      <Text style={s.note}>{order.email}</Text>
      <Text style={s.coins}>{Number(order.coins).toLocaleString()} LC {Number(order.bonus_coins)>0?"(웹 +20%)":""}</Text>
      <Text style={s.note}>주문 {order.id} · {order.payment_provider} · {order.purchase_channel} · {new Date(order.created_at).toLocaleString()}</Text>
      {order.payment_provider==="bank_transfer"?<Pressable style={s.confirm} onPress={()=>confirmBank(order)} disabled={busy}><Text style={s.primaryText}>실제 입금 확인 후 LC 적립</Text></Pressable>:<Text style={s.warningText}>자동 결제 주문: Toss 서버 승인 결과로만 적립하세요.</Text>}
    </View>)}
    </>:tab==="reports"?<>
    <Text style={s.section}>미해결 신고</Text>
    {reports.length===0?<Text style={s.empty}>미해결 신고가 없거나 아직 목록을 불러오지 않았어요.</Text>:reports.map(report=><View key={report.id} style={s.item}>
      <Text style={s.itemTitle}>{report.target_type.toUpperCase()} · {report.reason}</Text>
      <Text style={s.note}>신고자 {report.reporter_username} · 대상 {report.target_id}</Text>
      {!!report.details&&<Text style={s.reportBody}>{report.details}</Text>}
      <View style={s.reportActions}><Pressable style={s.confirm} onPress={()=>resolveReport(report,false)} disabled={busy}><Text style={s.primaryText}>신고 해결</Text></Pressable>{["post","comment","world"].includes(report.target_type)&&<Pressable style={s.dangerButton} onPress={()=>resolveReport(report,true)} disabled={busy}><Text style={s.dangerText}>콘텐츠 숨김 + 해결</Text></Pressable>}</View>
    </View>)}
    </>:<>
    <Text style={s.section}>계정 관리</Text>
    {users.map(user=><View key={user.id} style={s.item}>
      <Text style={s.itemTitle}>{user.username} · {user.role}</Text><Text style={s.note}>{user.email} · {new Date(user.created_at).toLocaleDateString()}</Text>
      <Text style={s.note}>{user.banned_at?"정지된 계정":"정상 계정"}</Text>
      {user.username!=="Lantern1217"&&<View style={s.reportActions}>
       {user.banned_at?<Pressable style={s.confirm} onPress={()=>moderateUser(user,"unban")} disabled={busy}><Text style={s.primaryText}>정지 해제</Text></Pressable>:<Pressable style={s.confirm} onPress={()=>moderateUser(user,"ban")} disabled={busy}><Text style={s.primaryText}>계정 정지</Text></Pressable>}
       <Pressable style={s.dangerButton} onPress={()=>moderateUser(user,"delete")} disabled={busy}><Text style={s.dangerText}>계정 삭제</Text></Pressable>
      </View>}
    </View>)}
    {users.length===0&&<Text style={s.empty}>계정 목록이 비어 있거나 아직 불러오지 않았어요.</Text>}
    </>}
   {!!notice&&<Text style={s.success}>{notice}</Text>}{!!error&&<Text style={s.error}>{error}</Text>}
   {busy&&<ActivityIndicator color="#B98AFF" style={{margin:16}}/>}
   <View style={s.payoutNotice}><Text style={s.panelTitle}>개발자 현금 정산</Text><Text style={s.note}>LC는 현금 전환 불가 정책을 유지합니다. 크리에이터 은행 정산은 별도의 수익 배분율, 본인·사업자 확인, 정산사 계약이 필요하므로 아직 자동 송금으로 처리하지 않습니다.</Text></View>
   <Text style={s.footer}>LANTERN OPERATIONS · INTERNAL USE ONLY</Text>
  </ScrollView>
 </SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#090810"},header:{height:64,paddingHorizontal:18,borderBottomWidth:1,borderColor:"#282235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},back:{color:"#BDA0F4",fontWeight:"800"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:1.5},accent:{color:"#B98AFF"},
 content:{width:"100%",maxWidth:900,alignSelf:"center",padding:20,paddingBottom:60},eyebrow:{color:"#B98AFF",fontSize:10,fontWeight:"900",letterSpacing:3,marginTop:12},title:{color:"#FFF",fontSize:33,fontWeight:"900",marginTop:8},subtitle:{color:"#A49BAF",marginTop:8,marginBottom:22,lineHeight:20},
 warning:{backgroundColor:"#2B2117",borderWidth:1,borderColor:"#69502D",borderRadius:12,padding:14,marginBottom:14},warningTitle:{color:"#F2D49A",fontWeight:"900",marginBottom:5},warningText:{color:"#C9B48E",fontSize:10,lineHeight:17},
 panel:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:15,padding:18,marginBottom:14},panelTitle:{color:"#F4EEFC",fontSize:16,fontWeight:"900",marginBottom:12},input:{backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3A3048",borderRadius:9,padding:13,color:"#FFF"},note:{color:"#92899F",fontSize:10,lineHeight:17,marginTop:6},
 tabs:{flexDirection:"row",gap:8,marginTop:8},tab:{flex:1,padding:13,backgroundColor:"#17131F",borderRadius:9,alignItems:"center",borderWidth:1,borderColor:"#33283F"},tabOn:{backgroundColor:"#342444",borderColor:"#765798"},tabText:{color:"#A69BAF",fontSize:11,fontWeight:"800"},tabTextOn:{color:"#EADFFF"},actions:{marginBottom:20},primary:{backgroundColor:"#A77BEA",padding:13,borderRadius:9,alignItems:"center"},primaryText:{color:"#170F23",fontSize:10,fontWeight:"900"},section:{color:"#EDE5F6",fontSize:16,fontWeight:"900",marginBottom:12},empty:{color:"#8F879C",fontSize:11,padding:18,backgroundColor:"#15111F",borderRadius:12},
 item:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:13,padding:15,marginBottom:10},itemTitle:{color:"#FFF",fontSize:13,fontWeight:"900"},coins:{color:"#D5B5FF",fontWeight:"900",marginTop:8},confirm:{backgroundColor:"#A77BEA",padding:11,borderRadius:8,alignItems:"center",marginTop:12},reportBody:{color:"#D8CFE3",fontSize:11,lineHeight:18,marginTop:10},reportActions:{flexDirection:"row",gap:8,flexWrap:"wrap"},dangerButton:{backgroundColor:"#482934",padding:11,borderRadius:8,alignItems:"center",marginTop:12},dangerText:{color:"#FFB8C4",fontSize:10,fontWeight:"900"},success:{color:"#9FE2B5",fontSize:12,marginTop:14},error:{color:"#FF9999",fontSize:12,marginTop:14},payoutNotice:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:13,padding:15,marginTop:20},footer:{color:"#625B70",fontSize:9,textAlign:"center",letterSpacing:1,marginTop:24}
});
