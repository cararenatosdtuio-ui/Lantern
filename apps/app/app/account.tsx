import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import VerifiedBadge from "../components/VerifiedBadge";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
type Profile={id:string;username:string;email:string;display_name?:string|null;bio:string;role:string;created_at:string;verified_at?:string|null};

export default function AccountScreen(){
 const router=useRouter();
 const [token,setToken]=useState("");
 const [profile,setProfile]=useState<Profile|null>(null);
 const [displayName,setDisplayName]=useState("");
 const [bio,setBio]=useState("");
 const [busy,setBusy]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 useEffect(()=>{
  let active=true;
  AsyncStorage.getItem("lantern.auth.token").then(async saved=>{
   if(!active)return;
   if(!saved){setBusy(false);return;}
   setToken(saved);
   const response=await fetch(API+"/api/v1/me",{headers:{Authorization:"Bearer "+saved}});
   const data=await response.json();
   if(!response.ok)throw new Error(data.message||data.error||"프로필을 불러오지 못했어요.");
   if(active){const p=data.user as Profile;setProfile(p);setDisplayName(p.display_name||p.username);setBio(p.bio||"");}
  }).catch(e=>{if(active)setError(e.message||"프로필을 불러오지 못했어요.");}).finally(()=>{if(active)setBusy(false);});
  return()=>{active=false;};
 },[]);
 async function save(){
  if(!token)return;
  if(displayName.trim().length<1||displayName.trim().length>32){setError("표시 이름은 1~32자로 입력해 주세요.");return;}
  if(bio.length>300){setError("소개는 300자 이내로 작성해 주세요.");return;}
  setSaving(true);setError("");
  try{
   const response=await fetch(API+"/api/v1/me",{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({displayName:displayName.trim(),bio})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.message||data.error||"프로필을 저장하지 못했어요.");
   setProfile((current)=>current?{...current,...data.user}:data.user);Alert.alert("저장 완료","프로필이 LANTERN 계정에 저장됐어요.");
  }catch(e:any){setError(e.message||"프로필을 저장하지 못했어요.");}
  finally{setSaving(false);}
 }
 async function logout(){
  await AsyncStorage.multiRemove(["lantern.auth.token","lantern.auth.user"]);
  setToken("");setProfile(null);router.replace("/" as never);
 }
 return <SafeAreaView style={s.safe}>
  <View style={s.header}><Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable><Text style={s.brand}>LANTERN <Text style={s.accent}>ACCOUNT</Text></Text><View style={{width:60}}/></View>
  <ScrollView contentContainerStyle={s.content}>
   <Text style={s.eyebrow}>YOUR ACCOUNT</Text><Text style={s.title}>내 계정</Text><Text style={s.subtitle}>프로필과 LANTERN 서비스 설정을 한곳에서 관리하세요.</Text>
   {busy?<View style={s.loading}><ActivityIndicator color="#B98AFF"/><Text style={s.note}>계정 정보를 불러오는 중...</Text></View>:!token||!profile?<View style={s.panel}><Text style={s.panelTitle}>로그인이 필요해요.</Text><Text style={s.note}>계정에 로그인하면 프로필과 제작물을 관리할 수 있어요.</Text><Pressable style={s.primary} onPress={()=>router.push("/auth" as never)}><Text style={s.primaryText}>로그인 / 회원가입</Text></Pressable></View>:<>
    <View style={s.hero}>
     <View style={s.avatar}><Text style={s.avatarLetter}>{(profile.display_name||profile.username||"L").slice(0,1).toUpperCase()}</Text></View>
     <View style={{flex:1}}><View style={{flexDirection:"row",alignItems:"center"}}><Text style={s.display}>{profile.display_name||profile.username}</Text>{(profile.verified_at||profile.role==="developer"||profile.role==="admin")&&<VerifiedBadge size={17}/>}</View><Text style={s.handle}>@{profile.username}</Text><Text style={s.role}>{profile.role==="developer"?"LANTERN DEVELOPER":"LANTERN MEMBER"}</Text></View>
    </View>
    <View style={s.panel}>
     <Text style={s.panelTitle}>프로필 편집</Text>
     <Text style={s.label}>표시 이름</Text><TextInput value={displayName} onChangeText={setDisplayName} maxLength={32} style={s.input} placeholder="표시 이름" placeholderTextColor="#81788F"/>
     <Text style={s.label}>자기소개</Text><TextInput value={bio} onChangeText={setBio} maxLength={300} multiline style={[s.input,s.multiline]} placeholder="나를 소개해 보세요." placeholderTextColor="#81788F"/>
     <Text style={s.counter}>{bio.length}/300</Text>
     <Pressable style={[s.primary,saving&&s.disabled]} onPress={save} disabled={saving}><Text style={s.primaryText}>{saving?"저장 중...":"프로필 저장"}</Text></Pressable>
    </View>
    <View style={s.panel}>
     <Text style={s.panelTitle}>서비스 바로가기</Text>
     {([["/groups","그룹","그룹 생성 · 10 LC"],["/studio","LANTERN Studio","월드 제작과 편집"],["/avatar","아바타 스튜디오","프리셋과 색상 변경"],["/market","크리에이터 마켓","아이템 등록과 보관함"],["/friends","친구","플레이어 검색과 친구 요청"],["/community","커뮤니티","게시글과 댓글"],["/wallet","LC 지갑","잔액과 충전 내역"],["/settings","보안 설정","비밀번호 변경"]] as const).map(([path,label,detail])=><Pressable key={path} onPress={()=>router.push(path as never)} style={s.linkRow}><View style={{flex:1}}><Text style={s.linkTitle}>{label}</Text><Text style={s.note}>{detail}</Text></View><Text style={s.arrow}>›</Text></Pressable>)}
    </View>
    {(profile.role==="developer"||profile.role==="admin")&&<View style={s.panel}><Text style={s.panelTitle}>개발자 도구</Text><Pressable onPress={()=>router.push("/admin" as never)} style={s.linkRow}><View style={{flex:1}}><Text style={s.linkTitle}>운영자 센터</Text><Text style={s.note}>충전 주문 · 신고 · 계정 정지 및 삭제</Text></View><Text style={s.arrow}>›</Text></Pressable></View>}
    <View style={s.panel}>
     <Text style={s.panelTitle}>계정 정보</Text>
     <View style={s.infoRow}><Text style={s.infoLabel}>이메일</Text><Text style={s.infoValue}>{profile.email}</Text></View>
     <View style={s.infoRow}><Text style={s.infoLabel}>가입일</Text><Text style={s.infoValue}>{new Date(profile.created_at).toLocaleDateString()}</Text></View>
     <Pressable style={s.logout} onPress={logout}><Text style={s.logoutText}>로그아웃</Text></Pressable>
    </View>
   </>}
   {!!error&&<Text style={s.error}>{error}</Text>}
   <Text style={s.footer}>LANTERN ACCOUNT · ONE ACCOUNT, ALL YOUR WORLDS</Text>
  </ScrollView>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#090810"},header:{height:64,paddingHorizontal:18,borderBottomWidth:1,borderColor:"#282235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},back:{color:"#BDA0F4",fontWeight:"800"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:1.5},accent:{color:"#B98AFF"},
 content:{width:"100%",maxWidth:850,alignSelf:"center",padding:20,paddingBottom:60},eyebrow:{color:"#B98AFF",fontSize:10,fontWeight:"900",letterSpacing:3,marginTop:12},title:{color:"#FFF",fontSize:33,fontWeight:"900",marginTop:8},subtitle:{color:"#A49BAF",marginTop:8,marginBottom:24,lineHeight:20},
 hero:{flexDirection:"row",alignItems:"center",gap:16,backgroundColor:"#211A2B",borderWidth:1,borderColor:"#4B395E",borderRadius:15,padding:18,marginBottom:16},avatar:{width:64,height:64,borderRadius:22,backgroundColor:"#493461",alignItems:"center",justifyContent:"center"},avatarLetter:{color:"#F0E5FF",fontSize:28,fontWeight:"900"},display:{color:"#FFF",fontSize:18,fontWeight:"900"},handle:{color:"#A89DB3",fontSize:11,marginTop:4},role:{color:"#C6A7EE",fontSize:8,fontWeight:"900",letterSpacing:1.3,marginTop:8},
 panel:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:15,padding:18,marginBottom:15},panelTitle:{color:"#F4EEFC",fontSize:16,fontWeight:"900",marginBottom:12},label:{color:"#D6C8E4",fontSize:10,fontWeight:"800",marginTop:13,marginBottom:6},input:{backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3A3048",borderRadius:9,padding:12,color:"#FFF"},multiline:{minHeight:90,textAlignVertical:"top"},counter:{color:"#84798F",fontSize:9,textAlign:"right",marginTop:5},primary:{backgroundColor:"#A77BEA",padding:14,borderRadius:9,alignItems:"center",marginTop:14},primaryText:{color:"#170F23",fontWeight:"900"},disabled:{opacity:.5},note:{color:"#91889E",fontSize:10,lineHeight:17},linkRow:{flexDirection:"row",alignItems:"center",paddingVertical:12,borderTopWidth:1,borderColor:"#30283B"},linkTitle:{color:"#E9E0F1",fontSize:12,fontWeight:"900"},arrow:{color:"#C6A7EE",fontSize:22,paddingHorizontal:5},infoRow:{flexDirection:"row",justifyContent:"space-between",gap:10,paddingVertical:10,borderTopWidth:1,borderColor:"#30283B"},infoLabel:{color:"#93899F",fontSize:10},infoValue:{color:"#E5DDEC",fontSize:10,fontWeight:"700"},logout:{padding:13,borderWidth:1,borderColor:"#704351",borderRadius:9,alignItems:"center",marginTop:14},logoutText:{color:"#F0A5B3",fontWeight:"900",fontSize:11},loading:{minHeight:250,alignItems:"center",justifyContent:"center",gap:12},error:{color:"#FF9999",marginTop:12},footer:{color:"#625B70",fontSize:9,textAlign:"center",letterSpacing:1,marginTop:25}
});
