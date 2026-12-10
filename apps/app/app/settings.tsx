import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
const API=process.env.EXPO_PUBLIC_API_URL || "https://lantern-api-tir3.onrender.com";
export default function SettingsScreen(){
 const router=useRouter();const [current,setCurrent]=useState("");const [next,setNext]=useState("");const [confirm,setConfirm]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 async function changePassword(){
  setError("");
  if(next.length<10){setError("새 비밀번호는 10자 이상이어야 해요.");return;}
  if(next!==confirm){setError("새 비밀번호가 서로 일치하지 않아요.");return;}
  setBusy(true);
  try{
   const token=await AsyncStorage.getItem("lantern.auth.token");
   if(!token)throw new Error("먼저 로그인해 주세요.");
   const res=await fetch(API+"/api/v1/me/password",{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({currentPassword:current,newPassword:next})});
   const data=await res.json();if(!res.ok)throw new Error(data.error==="CURRENT_PASSWORD_INCORRECT"?"현재 비밀번호가 올바르지 않아요.":data.message||data.error||"변경에 실패했어요.");
   setCurrent("");setNext("");setConfirm("");Alert.alert("변경 완료","비밀번호가 안전하게 변경됐어요.");
  }catch(e:any){setError(e.message||"네트워크 오류");}finally{setBusy(false);}
 }
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.content}>
  <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable>
  <Text style={s.brand}>LANTERN SETTINGS</Text><Text style={s.title}>계정 보안</Text><Text style={s.desc}>비밀번호는 서버에서 해시 처리되며 원문으로 저장되지 않습니다.</Text>
  <View style={s.card}><Text style={s.section}>비밀번호 변경</Text>
   <TextInput style={s.input} value={current} onChangeText={setCurrent} placeholder="현재 비밀번호" placeholderTextColor="#777" secureTextEntry/>
   <TextInput style={s.input} value={next} onChangeText={setNext} placeholder="새 비밀번호 (10자 이상)" placeholderTextColor="#777" secureTextEntry/>
   <TextInput style={s.input} value={confirm} onChangeText={setConfirm} placeholder="새 비밀번호 확인" placeholderTextColor="#777" secureTextEntry/>
   {!!error&&<Text style={s.error}>{error}</Text>}
   <Pressable style={s.button} disabled={busy||!current||!next||!confirm} onPress={changePassword}>{busy?<ActivityIndicator color="#170F23"/>:<Text style={s.buttonText}>비밀번호 변경</Text>}</Pressable>
  </View>
 </ScrollView></SafeAreaView>
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:"#090810"},content:{flexGrow:1,width:"100%",maxWidth:620,alignSelf:"center",padding:22,justifyContent:"center"},back:{color:"#BDA0F4",fontWeight:"800",marginBottom:36},brand:{color:"#B98AFF",fontSize:11,fontWeight:"900",letterSpacing:3,marginBottom:12},title:{color:"#FFF",fontSize:28,fontWeight:"900"},desc:{color:"#A49BAF",fontSize:12,lineHeight:20,marginTop:8,marginBottom:20},card:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:18,padding:20},section:{color:"#F4EDFF",fontSize:17,fontWeight:"900",marginBottom:8},input:{backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3A3048",borderRadius:10,padding:14,color:"#FFF",marginTop:10},error:{color:"#FF9999",marginTop:12},button:{backgroundColor:"#A77BEA",padding:15,borderRadius:10,alignItems:"center",marginTop:18},buttonText:{color:"#170F23",fontWeight:"900"}});
