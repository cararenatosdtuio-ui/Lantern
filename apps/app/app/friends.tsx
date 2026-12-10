import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import VerifiedBadge from "../components/VerifiedBadge";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
type User={id:string;username:string;display_name?:string;verified_at?:string|null;role?:string};
type FriendRow=User&{requestId:string;sender_id:string;receiver_id:string;status:"pending"|"accepted"|"declined";created_at:string};

export default function FriendsScreen(){
 const router=useRouter();const [token,setToken]=useState("");const [myId,setMyId]=useState("");const [query,setQuery]=useState("");const [results,setResults]=useState<User[]>([]);const [friends,setFriends]=useState<FriendRow[]>([]);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 const request=useCallback(async(path:string,method="GET",body?:unknown)=>{const response=await fetch(API+path,{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},...(body!==undefined?{body:JSON.stringify(body)}:{})});const data=await response.json();if(!response.ok)throw new Error(data.message||data.error||"요청에 실패했어요.");return data;},[token]);
 const loadFriends=useCallback(async()=>{if(!token)return;const data=await request("/api/v1/friends");setFriends((data.items||[]).map((x:FriendRow)=>({...x,requestId:x.id})));},[request,token]);
 useEffect(()=>{let active=true;Promise.all([AsyncStorage.getItem("lantern.auth.token"),AsyncStorage.getItem("lantern.auth.user")]).then(([saved,user])=>{if(!active)return;setToken(saved||"");if(user){try{setMyId(JSON.parse(user).id||"");}catch{}}}).catch(()=>{});return()=>{active=false;};},[]);
 useEffect(()=>{if(token)loadFriends().catch(e=>setError(e.message||"친구 목록을 불러오지 못했어요."));},[token,loadFriends]);
 async function search(){const q=query.trim();if(q.length<2){setError("사용자 이름을 2자 이상 입력해 주세요.");return;}setBusy(true);setError("");try{const data=await request("/api/v1/users/search?q="+encodeURIComponent(q));setResults(data.items||[]);}catch(e:any){setError(e.message||"검색에 실패했어요.");}finally{setBusy(false);}}
 async function send(user:User){setBusy(true);setError("");try{await request("/api/v1/friends/"+user.id,"POST",{});setResults(p=>p.filter(x=>x.id!==user.id));await loadFriends();}catch(e:any){setError(e.message||"친구 요청을 보내지 못했어요.");}finally{setBusy(false);}}
 async function respond(row:FriendRow,accept:boolean){setBusy(true);setError("");try{await request("/api/v1/friends/requests/"+row.requestId+(accept?"/accept":"/decline"),"POST",{});await loadFriends();}catch(e:any){setError(e.message||"요청을 처리하지 못했어요.");}finally{setBusy(false);}}
 const incoming=friends.filter(f=>f.status==="pending"&&f.receiver_id===myId);
 const outgoing=friends.filter(f=>f.status==="pending"&&f.sender_id===myId);
 const accepted=friends.filter(f=>f.status==="accepted");
 return <SafeAreaView style={s.safe}>
  <View style={s.header}><Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable><Text style={s.brand}>LANTERN <Text style={s.accent}>FRIENDS</Text></Text><View style={{width:60}}/></View>
  <ScrollView contentContainerStyle={s.content}>
   <Text style={s.eyebrow}>PLAY TOGETHER</Text><Text style={s.title}>친구</Text><Text style={s.subtitle}>크리에이터와 플레이어를 찾아 친구로 추가해 보세요.</Text>
   {!token?<View style={s.panel}><Text style={s.panelTitle}>로그인이 필요해요.</Text><Pressable onPress={()=>router.push("/auth" as never)} style={s.primary}><Text style={s.primaryText}>로그인하기</Text></Pressable></View>:<>
    <View style={s.panel}>
     <Text style={s.panelTitle}>플레이어 찾기</Text><View style={s.searchRow}><TextInput value={query} onChangeText={setQuery} placeholder="사용자 이름 검색" placeholderTextColor="#82788F" style={s.input} onSubmitEditing={search}/><Pressable style={s.searchButton} onPress={search} disabled={busy}><Text style={s.primaryText}>검색</Text></Pressable></View>
     {results.map(user=><View key={user.id} style={s.userRow}><View style={s.avatar}><Text style={s.avatarText}>{user.username.slice(0,1).toUpperCase()}</Text></View><View style={{flex:1}}><View style={{flexDirection:"row",alignItems:"center",gap:4}}><Text style={s.username}>{user.display_name||user.username}</Text>{(user.verified_at||user.role==="developer"||user.role==="admin")&&<VerifiedBadge size={13}/>}</View><Text style={s.note}>@{user.username}</Text></View><Pressable style={s.smallButton} onPress={()=>send(user)} disabled={busy}><Text style={s.smallButtonText}>친구 추가</Text></Pressable></View>)}
     {results.length===0&&<Text style={s.note}>사용자 이름을 검색해 보세요.</Text>}
    </View>
    {incoming.length>0&&<View style={s.panel}><Text style={s.panelTitle}>받은 친구 요청 · {incoming.length}</Text>{incoming.map(row=><View key={row.requestId} style={s.userRow}><View style={s.avatar}><Text style={s.avatarText}>{row.username.slice(0,1).toUpperCase()}</Text></View><View style={{flex:1}}><View style={{flexDirection:"row",alignItems:"center",gap:4}}><Text style={s.username}>{row.display_name||row.username}</Text>{(row.verified_at||row.role==="developer"||row.role==="admin")&&<VerifiedBadge size={13}/>}</View><Text style={s.note}>@{row.username}</Text></View><Pressable style={s.smallButton} onPress={()=>respond(row,true)} disabled={busy}><Text style={s.smallButtonText}>수락</Text></Pressable><Pressable style={s.ghostButton} onPress={()=>respond(row,false)} disabled={busy}><Text style={s.ghostText}>거절</Text></Pressable></View>)}</View>}
    <View style={s.panel}><View style={s.titleRow}><Text style={s.panelTitle}>내 친구</Text><Text style={s.note}>{accepted.length}명</Text></View>{accepted.length===0?<Text style={s.note}>아직 친구가 없어요. 플레이어를 검색해 보세요.</Text>:accepted.map(row=><View key={row.requestId} style={s.userRow}><View style={s.avatar}><Text style={s.avatarText}>{row.username.slice(0,1).toUpperCase()}</Text></View><View style={{flex:1}}><View style={{flexDirection:"row",alignItems:"center",gap:4}}><Text style={s.username}>{row.display_name||row.username}</Text>{row.verified_at&&<VerifiedBadge size={13}/>}</View><Text style={s.note}>@{row.username}</Text></View><Text style={s.accepted}>친구</Text></View>)}</View>
    {outgoing.length>0&&<View style={s.panel}><Text style={s.panelTitle}>보낸 요청 · {outgoing.length}</Text>{outgoing.map(row=><View key={row.requestId} style={s.userRow}><View style={{flex:1}}><View style={{flexDirection:"row",alignItems:"center",gap:4}}><Text style={s.username}>{row.display_name||row.username}</Text>{row.verified_at&&<VerifiedBadge size={13}/>}</View><Text style={s.note}>@{row.username}</Text></View><Text style={s.pending}>대기 중</Text></View>)}</View>}
   </>}
   {!!error&&<Text style={s.error}>{error}</Text>}{busy&&<ActivityIndicator color="#B98AFF" style={{margin:14}}/>}
   <Text style={s.footer}>LANTERN FRIENDS · FIND YOUR PARTY</Text>
  </ScrollView>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#090810"},header:{height:64,paddingHorizontal:18,borderBottomWidth:1,borderColor:"#282235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},back:{color:"#BDA0F4",fontWeight:"800"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:1.5},accent:{color:"#B98AFF"},
 content:{width:"100%",maxWidth:850,alignSelf:"center",padding:20,paddingBottom:60},eyebrow:{color:"#B98AFF",fontSize:10,fontWeight:"900",letterSpacing:3,marginTop:12},title:{color:"#FFF",fontSize:33,fontWeight:"900",marginTop:8},subtitle:{color:"#A49BAF",marginTop:8,marginBottom:24},
 panel:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:15,padding:18,marginBottom:15},panelTitle:{color:"#F4EEFC",fontSize:16,fontWeight:"900",marginBottom:12},searchRow:{flexDirection:"row",gap:8,alignItems:"center"},input:{flex:1,minWidth:0,backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3A3048",borderRadius:9,padding:12,color:"#FFF"},searchButton:{backgroundColor:"#A77BEA",paddingHorizontal:17,paddingVertical:13,borderRadius:9},primary:{backgroundColor:"#A77BEA",padding:13,borderRadius:9,alignItems:"center",marginTop:12},primaryText:{color:"#170F23",fontWeight:"900"},
 userRow:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:12,borderTopWidth:1,borderColor:"#30283B"},avatar:{width:38,height:38,borderRadius:13,backgroundColor:"#372749",alignItems:"center",justifyContent:"center"},avatarText:{color:"#EADFFF",fontWeight:"900"},username:{color:"#F0E9F8",fontWeight:"900",fontSize:12},note:{color:"#8F879C",fontSize:10,lineHeight:16},smallButton:{backgroundColor:"#A77BEA",paddingHorizontal:12,paddingVertical:9,borderRadius:8},smallButtonText:{color:"#170F23",fontSize:10,fontWeight:"900"},ghostButton:{borderWidth:1,borderColor:"#55465F",paddingHorizontal:10,paddingVertical:8,borderRadius:8},ghostText:{color:"#B9A9C8",fontWeight:"800",fontSize:10},accepted:{color:"#9AD7B0",fontSize:10,fontWeight:"900"},pending:{color:"#C5A5E9",fontSize:10,fontWeight:"800"},titleRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},error:{color:"#FF9999",marginTop:12},footer:{color:"#625B70",fontSize:9,textAlign:"center",letterSpacing:1,marginTop:24}
});
