import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";

const API = process.env.EXPO_PUBLIC_API_URL || "https://lantern-api-tir3.onrender.com";
export default function AuthScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resetToken?: string }>();
  const [mode,setMode] = useState<"login"|"register"|"forgot"|"reset">(params.resetToken ? "reset" : "login");
  const [username,setUsername] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [newPassword,setNewPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [success,setSuccess] = useState("");
  async function submit() {
    setBusy(true); setError(""); setSuccess("");
    try {
      const endpoint = mode==="login" ? "/api/v1/auth/login" : mode==="register" ? "/api/v1/auth/register" : mode==="forgot" ? "/api/v1/auth/password-reset/request" : "/api/v1/auth/password-reset/confirm";
      const response = await fetch(API + endpoint, {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify(mode==="login"?{email:email.trim(),password}:mode==="register"?{username:username.trim(),email:email.trim(),password}:mode==="forgot"?{email:email.trim()}:{token:params.resetToken,newPassword})
      });
      const data = await response.json();
      if (!response.ok) {
        const fields = data.details?.fieldErrors || {};
        const fieldMessages = [
          ...(fields.username || []).map((v:string)=>"닉네임: "+v),
          ...(fields.email || []).map((v:string)=>"이메일: "+v),
          ...(fields.password || []).map((v:string)=>"비밀번호: "+v)
        ];
        const translated = data.error === "INVALID_INPUT" && fieldMessages.length
          ? fieldMessages.join("\\n")
          : data.error === "USERNAME_RESERVED" ? "이 닉네임은 사용할 수 없습니다."
          : data.error === "ACCOUNT_ALREADY_EXISTS" ? "이미 가입된 닉네임 또는 이메일입니다."
          : data.message || data.error || "계정 요청에 실패했어요.";
        throw new Error(translated);
      }
      if (mode==="forgot") { setSuccess(data.message || "메일함에서 재설정 링크를 확인해 주세요."); return; }
      if (mode==="reset") { setSuccess(data.message || "비밀번호가 변경됐습니다. 새 비밀번호로 로그인해 주세요."); setMode("login"); setPassword(""); setNewPassword(""); router.setParams({resetToken: undefined}); return; }
      await AsyncStorage.setItem("lantern.auth.token",data.token);
      await AsyncStorage.setItem("lantern.auth.user",JSON.stringify(data.user));
      router.replace("/");
    } catch(e:any) { setError(e.message || "네트워크 오류가 발생했어요."); }
    finally { setBusy(false); }
  }
  return <SafeAreaView style={s.safe}>
    <ScrollView contentContainerStyle={s.content}>
      <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable>
      <View style={s.brand}><Text style={s.brandText}>LANTERN</Text><Text style={s.brandSub}>YOUR WORLD STARTS HERE</Text></View>
      <View style={s.card}>
        <View style={s.tabs}>
          {(mode==="login"||mode==="register")&&<><Pressable style={[s.tab,mode==="login"&&s.tabOn]} onPress={()=>{setMode("login");setError("");}}><Text style={[s.tabText,mode==="login"&&s.tabTextOn]}>로그인</Text></Pressable>
          <Pressable style={[s.tab,mode==="register"&&s.tabOn]} onPress={()=>{setMode("register");setError("");}}><Text style={[s.tabText,mode==="register"&&s.tabTextOn]}>회원가입</Text></Pressable></>}
        </View>
        <Text style={s.title}>{mode==="login"?"다시 만나서 반가워요.":mode==="register"?"랜턴에 오신 것을 환영해요.":mode==="forgot"?"비밀번호를 잊으셨나요?":"새 비밀번호 설정"}</Text>
        <Text style={s.desc}>{mode==="forgot"?"가입한 이메일 주소로 비밀번호 재설정 링크를 보내드려요.":mode==="reset"?"이메일로 받은 링크에서 새 비밀번호를 설정하세요. 링크는 30분 동안 유효합니다.":"계정으로 로그인하면 제작물과 커뮤니티 기능을 이용할 수 있어요."}</Text>
        {mode==="register"&&<TextInput style={s.input} value={username} onChangeText={setUsername} placeholder="사용자 이름 (3~24자)" placeholderTextColor="#777" autoCapitalize="none" maxLength={24}/>}
        <TextInput style={s.input} value={email} onChangeText={setEmail} placeholder={mode==="register"||mode==="forgot"?"가입 이메일":"이메일 또는 사용자 이름"} placeholderTextColor="#777" autoCapitalize="none" keyboardType="default"/>
        {(mode==="login"||mode==="register")&&<TextInput style={s.input} value={password} onChangeText={setPassword} placeholder="비밀번호 (10자 이상)" placeholderTextColor="#777" secureTextEntry/>}
        {mode==="reset"&&<TextInput style={s.input} value={newPassword} onChangeText={setNewPassword} placeholder="새 비밀번호 (10자 이상)" placeholderTextColor="#777" secureTextEntry/>}
        {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        {!!success&&<Text accessibilityLiveRegion="polite" style={s.success}>{success}</Text>}
        <Pressable style={[s.primary,busy&&{opacity:.6}]} onPress={submit} disabled={busy||(mode!=="reset"&&!email.trim())||(mode==="login"&&!password)||(mode==="register"&&(password.length<10||username.trim().length<3))||(mode==="reset"&&newPassword.length<10)}>
          {busy?<ActivityIndicator color="#170F23"/>:<Text style={s.primaryText}>{mode==="login"?"로그인":mode==="register"?"계정 만들기":mode==="forgot"?"재설정 이메일 보내기":"새 비밀번호 저장"}</Text>}
        </Pressable>
        {mode==="login"&&<Pressable onPress={()=>{setMode("forgot");setError("");}} style={{alignSelf:"center",padding:12}}><Text style={{color:"#BDA0F4",fontWeight:"800"}}>비밀번호 찾기</Text></Pressable>}
        {(mode==="forgot"||mode==="reset")&&<Pressable onPress={()=>{setMode("login");setError("");}} style={{alignSelf:"center",padding:12}}><Text style={{color:"#BDA0F4",fontWeight:"800"}}>로그인으로 돌아가기</Text></Pressable>}
      </View>
      <Text style={s.note}>계정 정보는 LANTERN API를 통해 처리되며 비밀번호는 서버에서 해시 처리됩니다.</Text>
    </ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:"#090810"},content:{flexGrow:1,width:"100%",maxWidth:620,alignSelf:"center",padding:22,justifyContent:"center"},back:{color:"#BDA0F4",fontWeight:"800",marginBottom:36},brand:{alignItems:"center",marginBottom:30},brandText:{color:"#FFF",fontSize:30,fontWeight:"900",letterSpacing:6},brandSub:{color:"#A984E8",fontSize:9,fontWeight:"900",letterSpacing:3,marginTop:8},card:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:20,padding:22},tabs:{flexDirection:"row",backgroundColor:"#0D0A14",padding:4,borderRadius:12,marginBottom:24},tab:{flex:1,padding:12,alignItems:"center",borderRadius:9},tabOn:{backgroundColor:"#332344"},tabText:{color:"#92899F",fontWeight:"800"},tabTextOn:{color:"#EBDFFF"},title:{color:"#FFF",fontSize:23,fontWeight:"900"},desc:{color:"#A49BAF",fontSize:12,lineHeight:19,marginTop:8,marginBottom:14},input:{backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3A3048",borderRadius:10,padding:14,color:"#FFF",marginTop:10},primary:{backgroundColor:"#A77BEA",padding:15,borderRadius:10,alignItems:"center",marginTop:18},primaryText:{color:"#170F23",fontWeight:"900"},error:{color:"#FF9999",marginTop:12},success:{color:"#9BE7B0",marginTop:12,lineHeight:20},note:{color:"#6F687C",fontSize:10,lineHeight:17,textAlign:"center",marginTop:20}});
