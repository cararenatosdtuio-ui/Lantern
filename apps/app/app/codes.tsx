import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
type Profile={username:string;role:string};
type RewardCode={id:string;code:string;reward_lc:number;created_at:string;expires_at:string;redeemed_at?:string|null;redeemed_by_username?:string|null;status?:string};

export default function CodesScreen(){
 const router=useRouter();
 const [token,setToken]=useState("");
 const [profile,setProfile]=useState<Profile|null>(null);
 const [balance,setBalance]=useState<number|string>(0);
 const [input,setInput]=useState("");
 const [reward,setReward]=useState("250");
 const [hours,setHours]=useState(24);
 const [myCodes,setMyCodes]=useState<RewardCode[]>([]);
 const [history,setHistory]=useState<RewardCode[]>([]);
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [newCode,setNewCode]=useState<RewardCode|null>(null);
 const isDeveloper=profile?.role==="developer"||profile?.role==="admin";

 const request=useCallback(async(path:string,method="GET",body?:unknown)=>{
  const response=await fetch(API+path,{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.message||data.error||"요청에 실패했어요.");
  return data;
 },[token]);

 const load=useCallback(async(authToken?:string)=>{
  const bearer=authToken||token;
  if(!bearer)return;
  const headers={Authorization:"Bearer "+bearer};
  const [me,wallet,codes]=await Promise.all([
   fetch(API+"/api/v1/me",{headers}).then(r=>r.json()),
   fetch(API+"/api/v1/wallet",{headers}).then(r=>r.json()),
   fetch(API+"/api/v1/reward-codes/history",{headers}).then(r=>r.json())
  ]);
  if(me.error)throw new Error(me.message||me.error);
  if(wallet.error)throw new Error(wallet.message||wallet.error);
  setProfile(me.user);setBalance(wallet.balance);setHistory(codes.items||[]);
  if(me.user?.role==="developer"||me.user?.role==="admin"){
   const owned=await fetch(API+"/api/v1/developer/codes",{headers}).then(r=>r.json());
   if(owned.error)throw new Error(owned.message||owned.error);
   setMyCodes(owned.items||[]);
  }else setMyCodes([]);
 },[token]);

 useEffect(()=>{let active=true;AsyncStorage.getItem("lantern.auth.token").then(async saved=>{
  if(!active)return;
  if(!saved){setBusy(false);return;}
  setToken(saved);
  const headers={Authorization:"Bearer "+saved};
  const [me,wallet,codes]=await Promise.all([
   fetch(API+"/api/v1/me",{headers}).then(r=>r.json()),
   fetch(API+"/api/v1/wallet",{headers}).then(r=>r.json()),
   fetch(API+"/api/v1/reward-codes/history",{headers}).then(r=>r.json())
  ]);
  if(me.error)throw new Error(me.message||me.error);
  if(wallet.error)throw new Error(wallet.message||wallet.error);
  if(!active)return;
  setProfile(me.user);setBalance(wallet.balance);setHistory(codes.items||[]);
  if(me.user?.role==="developer"||me.user?.role==="admin"){
   const owned=await fetch(API+"/api/v1/developer/codes",{headers}).then(r=>r.json());
   if(owned.error)throw new Error(owned.message||owned.error);
   if(active)setMyCodes(owned.items||[]);
  }
 }).catch(e=>{if(active)setError(e.message||"코드 페이지를 불러오지 못했어요.");}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[]);

 async function redeem(){
  setBusy(true);setError("");setNotice("");setNewCode(null);
  try{
   const data=await request("/api/v1/reward-codes/redeem","POST",{code:input.trim()});
   setNotice(`${data.rewardLc.toLocaleString()} LC가 지급됐어요. 현재 잔액은 ${Number(data.balance).toLocaleString()} LC예요.`);
   setInput("");
   await load();
  }catch(e:any){setError(e.message||"코드를 사용할 수 없어요.");}
  finally{setBusy(false);}
 }

 async function create(){
  const amount=Number(reward);
  if(!Number.isInteger(amount)||amount<100||amount>500){setError("보상은 100~500 LC 사이의 정수로 입력해 주세요.");return;}
  setBusy(true);setError("");setNotice("");
  try{
   const data=await request("/api/v1/developer/codes","POST",{rewardLc:amount,expiresInHours:hours});
   setNewCode(data.code);setMyCodes(items=>[data.code,...items]);
   setNotice("새 보상 코드가 발급됐어요. 코드를 복사해 사용자에게 공유하세요.");
  }catch(e:any){setError(e.message||"코드를 발급하지 못했어요.");}
  finally{setBusy(false);}
 }

 const statusLabel=(code:RewardCode)=>code.status==="redeemed"||code.redeemed_at?"사용 완료":code.status==="expired"?"기간 만료":"사용 가능";
 return <SafeAreaView style={s.safe}>
  <View style={s.header}><Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable><Text style={s.brand}>LANTERN <Text style={s.accent}>CODES</Text></Text><Pressable onPress={()=>router.push("/wallet" as never)}><Text style={s.walletLink}>LC 지갑</Text></Pressable></View>
  <ScrollView contentContainerStyle={s.content}>
   <Text style={s.eyebrow}>ONE-TIME REWARD</Text><Text style={s.title}>보상 코드</Text>
   <Text style={s.subtitle}>개발자가 발급한 코드는 가장 먼저 등록한 한 명만 사용할 수 있어요.</Text>
   {!token?<View style={s.panel}><Text style={s.panelTitle}>로그인이 필요해요</Text><Text style={s.hint}>코드를 사용하거나 발급하려면 LANTERN 계정으로 로그인해 주세요.</Text><Pressable onPress={()=>router.push("/auth" as never)} style={s.primary}><Text style={s.primaryText}>로그인하기</Text></Pressable></View>:<>
    <View style={s.balanceCard}><View><Text style={s.balanceLabel}>현재 LANTERN COIN</Text><Text style={s.balance}>{balance==="INF"?"INF":Number(balance||0).toLocaleString("ko-KR")} <Text style={s.lc}>LC</Text></Text></View><Pressable onPress={()=>router.push("/wallet" as never)} style={s.walletButton}><Text style={s.walletButtonText}>코인 구매 ›</Text></Pressable></View>
    <View style={s.panel}>
     <Text style={s.panelTitle}>코드 사용</Text><Text style={s.hint}>코드를 입력하면 선착순 1명에게만 100~500 LC가 지급됩니다. 이미 사용된 코드는 등록할 수 없어요.</Text>
     <TextInput value={input} onChangeText={setInput} autoCapitalize="characters" autoCorrect={false} placeholder="예: LANTERN-XXXXXXXXXX" placeholderTextColor="#756C82" style={s.input}/>
     <Pressable onPress={redeem} disabled={busy||!input.trim()} style={[s.primary,(busy||!input.trim())&&s.disabled]}><Text style={s.primaryText}>{busy?"처리 중...":"코드 등록하고 LC 받기"}</Text></Pressable>
    </View>
    {isDeveloper&&<View style={s.panel}>
     <Text style={s.panelTitle}>개발자 코드 발급</Text><Text style={s.hint}>발급된 코드는 전역 선착순 1회만 사용 가능하며, 보상과 만료 시간은 서버에서 고정됩니다.</Text>
     <Text style={s.fieldLabel}>지급할 LC (100~500)</Text><TextInput value={reward} onChangeText={setReward} keyboardType="number-pad" style={s.input}/>
     <Text style={s.fieldLabel}>유효 시간</Text><View style={s.hoursRow}>{[1,6,12,24,48,72].map(value=><Pressable key={value} onPress={()=>setHours(value)} style={[s.hourChip,hours===value&&s.hourChipActive]}><Text style={[s.hourText,hours===value&&s.hourTextActive]}>{value===1?"1시간":value===24?"24시간":value===72?"3일":value+"시간"}</Text></Pressable>)}</View>
     <Pressable onPress={create} disabled={busy} style={[s.primary,busy&&s.disabled]}><Text style={s.primaryText}>＋ 새 코드 발급</Text></Pressable>
     {newCode&&<View style={s.newCode}><Text style={s.newCodeLabel}>새로 발급된 코드</Text><Text selectable style={s.newCodeValue}>{newCode.code}</Text><Text style={s.hint}>{newCode.reward_lc} LC · {new Date(newCode.expires_at).toLocaleString("ko-KR")} 만료</Text><Pressable onPress={()=>Share.share({message:newCode.code})} style={s.shareButton}><Text style={s.shareText}>코드 공유</Text></Pressable></View>}
    </View>}
    {!!notice&&<View style={s.success}><Text style={s.successText}>{notice}</Text></View>}
    <View style={s.panel}>
     <Text style={s.panelTitle}>내가 사용한 코드</Text>
     {history.length===0?<Text style={s.hint}>아직 사용한 코드가 없어요.</Text>:history.map((item,index)=><View key={item.code+index} style={s.row}><View style={{flex:1}}><Text style={s.codeText}>{item.code}</Text><Text style={s.meta}>{new Date(item.redeemed_at||"").toLocaleString("ko-KR")}</Text></View><Text style={s.rewardText}>+{item.reward_lc} LC</Text></View>)}
    </View>
    {isDeveloper&&<View style={s.panel}>
     <Text style={s.panelTitle}>내가 발급한 코드</Text>
     {myCodes.length===0?<Text style={s.hint}>아직 발급한 코드가 없어요.</Text>:myCodes.map(item=><View key={item.id} style={s.row}><View style={{flex:1,minWidth:0}}><Text selectable style={s.codeText}>{item.code}</Text><Text style={s.meta}>{statusLabel(item)} · {new Date(item.expires_at).toLocaleString("ko-KR")} 만료</Text>{item.redeemed_by_username&&<Text style={s.meta}>사용자: @{item.redeemed_by_username}</Text>}</View><Text style={s.rewardText}>{item.reward_lc} LC</Text></View>)}
    </View>}
   </>}
   {!!error&&<Text style={s.error}>{error}</Text>}
   {busy&&<ActivityIndicator color="#B98AFF" style={{margin:12}}/>}
   <Text style={s.footer}>ONE CODE · ONE WINNER · LANTERN COIN</Text>
  </ScrollView>
 </SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#090810"},header:{height:64,paddingHorizontal:18,borderBottomWidth:1,borderColor:"#282235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},back:{color:"#BDA0F4",fontWeight:"800"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:1.6},accent:{color:"#B98AFF"},walletLink:{color:"#D0B5F2",fontSize:11,fontWeight:"800"},
 content:{width:"100%",maxWidth:760,alignSelf:"center",padding:20,paddingBottom:60},eyebrow:{color:"#B98AFF",fontSize:10,fontWeight:"900",letterSpacing:3,marginTop:12},title:{color:"#FFF",fontSize:34,fontWeight:"900",marginTop:8},subtitle:{color:"#A49BAF",fontSize:13,lineHeight:21,marginTop:8,marginBottom:22},
 balanceCard:{backgroundColor:"#211632",borderWidth:1,borderColor:"#67458D",borderRadius:16,padding:20,marginBottom:14,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},balanceLabel:{color:"#C7B5E3",fontSize:11},balance:{color:"#FFF",fontSize:30,fontWeight:"900",marginTop:6},lc:{color:"#C29BFF",fontSize:14},walletButton:{backgroundColor:"#342344",borderWidth:1,borderColor:"#76589A",paddingHorizontal:13,paddingVertical:10,borderRadius:9},walletButtonText:{color:"#E7D7FC",fontSize:10,fontWeight:"900"},
 panel:{backgroundColor:"#14111D",borderWidth:1,borderColor:"#30283D",borderRadius:16,padding:18,marginBottom:14},panelTitle:{color:"#FFF",fontSize:17,fontWeight:"900",marginBottom:7},hint:{color:"#91899F",fontSize:11,lineHeight:18,marginBottom:10},input:{backgroundColor:"#0B0912",borderWidth:1,borderColor:"#393047",borderRadius:9,padding:13,color:"#FFF",marginTop:7},primary:{backgroundColor:"#A77BEA",padding:14,borderRadius:9,alignItems:"center",marginTop:13},primaryText:{color:"#170F23",fontWeight:"900",fontSize:12},disabled:{opacity:.45},fieldLabel:{color:"#C9B7DF",fontSize:10,fontWeight:"900",marginTop:12},
 hoursRow:{flexDirection:"row",flexWrap:"wrap",gap:7,marginTop:9},hourChip:{paddingHorizontal:11,paddingVertical:8,borderRadius:8,backgroundColor:"#211A2B",borderWidth:1,borderColor:"#40324F"},hourChipActive:{backgroundColor:"#49335F",borderColor:"#B98AFF"},hourText:{color:"#A99DB8",fontSize:10,fontWeight:"800"},hourTextActive:{color:"#F1E5FF"},
 newCode:{marginTop:16,padding:14,borderRadius:10,backgroundColor:"#211A2B",borderWidth:1,borderColor:"#755391"},newCodeLabel:{color:"#C5A7E6",fontSize:9,fontWeight:"900",letterSpacing:1},newCodeValue:{color:"#FFF",fontSize:21,fontWeight:"900",letterSpacing:1.5,marginVertical:9},shareButton:{alignSelf:"flex-start",backgroundColor:"#3C2B50",borderRadius:8,paddingHorizontal:13,paddingVertical:9},shareText:{color:"#E8D9FB",fontWeight:"900",fontSize:10},
 row:{paddingVertical:12,borderTopWidth:1,borderColor:"#2A2433",flexDirection:"row",alignItems:"center",gap:12},codeText:{color:"#E9E1F3",fontSize:12,fontWeight:"900"},meta:{color:"#81798D",fontSize:9,marginTop:4},rewardText:{color:"#A9E2B7",fontSize:13,fontWeight:"900"},success:{padding:13,borderRadius:9,backgroundColor:"#17291F",borderWidth:1,borderColor:"#315A40",marginBottom:14},successText:{color:"#B7EDC6",fontSize:11,lineHeight:18},error:{color:"#FF9999",fontSize:11,marginBottom:16},footer:{color:"#625B70",fontSize:9,textAlign:"center",letterSpacing:1,marginTop:12}
});
