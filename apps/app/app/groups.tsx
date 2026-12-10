import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
type Group={id:string;name:string;description:string;verified_at?:string|null;member_count:number;is_member:boolean};
export default function GroupsScreen(){
 const router=useRouter();
 const [token,setToken]=useState("");
 const [items,setItems]=useState<Group[]>([]);
 const [name,setName]=useState("");
 const [description,setDescription]=useState("");
 const [gameTitle,setGameTitle]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [selected,setSelected]=useState<Group|null>(null);
 const call=useCallback(async(path:string,method="GET",body?:unknown)=>{
  const response=await fetch(API+path,{method,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.message||data.error||"요청에 실패했어요.");
  return data;
 },[token]);
 const load=useCallback(async()=>{
  if(!token)return;
  setBusy(true);setError("");
  try{const data=await call("/api/v1/groups");setItems(data.items||[]);}
  catch(e:any){setError(e.message||"그룹을 불러오지 못했어요.");}
  finally{setBusy(false);}
 },[call,token]);
 useEffect(()=>{AsyncStorage.getItem("lantern.auth.token").then(v=>setToken(v||"")).catch(()=>{});},[]);
 useEffect(()=>{if(token)load();},[token,load]);
 async function createGroup(){
  setBusy(true);setError("");setNotice("");
  try{const data=await call("/api/v1/groups","POST",{name,description});setName("");setDescription("");setNotice("그룹을 만들었어요. 사용 코인: "+(data.balance==="INF"?"INF":"10 LC"));await load();}
  catch(e:any){setError(e.message||"그룹 생성에 실패했어요.");}
  finally{setBusy(false);}
 }
 async function createGame(){
  if(!selected)return;
  setBusy(true);setError("");setNotice("");
  try{await call("/api/v1/groups/"+selected.id+"/worlds","POST",{title:gameTitle,description:"",genre:"OTHER",visibility:"public"});setGameTitle("");setNotice("그룹 게임 초안을 만들었어요. Studio에서 편집할 수 있어요.");}
  catch(e:any){setError(e.message||"그룹 게임 생성에 실패했어요.");}
  finally{setBusy(false);}
 }
 return <SafeAreaView style={s.safe}>
  <View style={s.header}><Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable><Text style={s.brand}>LANTERN GROUPS</Text><View style={{width:60}}/></View>
  <ScrollView contentContainerStyle={s.content}>
   <Text style={s.eyebrow}>BUILD TOGETHER</Text><Text style={s.title}>그룹</Text><Text style={s.desc}>그룹을 만들고 함께 게임을 제작하세요. 그룹 생성 비용은 10 LANTERN Coin입니다.</Text>
   {!token?<View style={s.card}><Text style={s.note}>로그인이 필요합니다.</Text><Pressable style={s.button} onPress={()=>router.push("/auth" as never)}><Text style={s.buttonText}>로그인</Text></Pressable></View>:<>
    <View style={s.card}>
     <Text style={s.section}>새 그룹 만들기 · 10 LC</Text>
     <TextInput style={s.input} value={name} onChangeText={setName} maxLength={40} placeholder="그룹 이름" placeholderTextColor="#81788F"/>
     <TextInput style={[s.input,s.multiline]} value={description} onChangeText={setDescription} maxLength={300} multiline placeholder="그룹 설명" placeholderTextColor="#81788F"/>
     <Pressable style={[s.button,(!name.trim()||busy)&&s.disabled]} disabled={!name.trim()||busy} onPress={createGroup}><Text style={s.buttonText}>그룹 생성</Text></Pressable>
    </View>
    <Text style={s.section}>그룹 목록</Text>
    {items.map(group=><View key={group.id} style={s.card}>
     <Pressable onPress={()=>setSelected(group)}><Text style={s.groupName}>{group.name}{group.verified_at?"  ":""}</Text><Text style={s.note}>{group.description||"소개가 없습니다."}</Text><Text style={s.meta}>멤버 {group.member_count}명 · {group.is_member?"가입됨":"공개 그룹"}</Text></Pressable>
     {selected?.id===group.id&&<View style={s.gameBox}><Text style={s.section}>그룹 게임 제작</Text><TextInput style={s.input} value={gameTitle} onChangeText={setGameTitle} maxLength={60} placeholder="게임 이름" placeholderTextColor="#81788F"/><Pressable style={[s.button,(!gameTitle.trim()||busy)&&s.disabled]} disabled={!gameTitle.trim()||busy} onPress={createGame}><Text style={s.buttonText}>그룹 게임 초안 만들기</Text></Pressable></View>}
    </View>)}
    {items.length===0&&!busy&&<Text style={s.note}>아직 그룹이 없습니다. 첫 그룹을 만들어 보세요.</Text>}
   </>}
   {busy&&<ActivityIndicator color="#B98AFF" style={{margin:16}}/>}
   {!!notice&&<Text style={s.success}>{notice}</Text>}{!!error&&<Text style={s.error}>{error}</Text>}
  </ScrollView>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#090810"},header:{height:64,paddingHorizontal:18,borderBottomWidth:1,borderColor:"#282235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},back:{color:"#BDA0F4",fontWeight:"800"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:1.5},
 content:{width:"100%",maxWidth:760,alignSelf:"center",padding:20,paddingBottom:60},eyebrow:{color:"#B98AFF",fontSize:10,fontWeight:"900",letterSpacing:3,marginTop:12},title:{color:"#FFF",fontSize:32,fontWeight:"900",marginTop:8},desc:{color:"#A49BAF",fontSize:12,lineHeight:20,marginTop:8,marginBottom:20},
 card:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:15,padding:17,marginBottom:12},section:{color:"#F4EEFC",fontSize:15,fontWeight:"900",marginBottom:12},input:{backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3A3048",borderRadius:9,padding:12,color:"#FFF",marginTop:9},multiline:{minHeight:72,textAlignVertical:"top"},button:{backgroundColor:"#A77BEA",padding:13,borderRadius:9,alignItems:"center",marginTop:12},buttonText:{color:"#170F23",fontWeight:"900"},disabled:{opacity:.45},groupName:{color:"#FFF",fontSize:17,fontWeight:"900"},note:{color:"#A49BAF",fontSize:11,lineHeight:18,marginTop:7},meta:{color:"#C7A8EF",fontSize:10,marginTop:8},gameBox:{marginTop:14,paddingTop:14,borderTopWidth:1,borderColor:"#3A3048"},success:{color:"#9FE2B5",marginTop:12},error:{color:"#FF9999",marginTop:12}
});
