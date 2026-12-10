import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
const presets=[{id:"newbie",name:"Classic Newbie",label:"뉴비"},{id:"explorer",name:"Explorer",label:"탐험가"},{id:"astronaut",name:"Astronaut",label:"우주 탐험가"},{id:"mage",name:"Mage",label:"마법사"}];
const palette=["#A77BEA","#65B7D5","#62B88F","#E9B968","#E87979","#E7DCEB","#48536E","#252334","#F29AC2","#F0D6A2"];

type Colors={body:string;accent:string;hair:string;legs:string};
const defaultColors:Colors={body:"#3478C9",accent:"#F4D24D",hair:"#8A5A35",legs:"#31965B"};
export default function AvatarScreen(){
 const router=useRouter();const [token,setToken]=useState("");const [rig,setRig]=useState<"R6"|"R15">("R6");const [preset,setPreset]=useState("newbie");const [colors,setColors]=useState<Colors>(defaultColors);const [active,setActive]=useState<keyof Colors>("body");const [busy,setBusy]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let alive=true;AsyncStorage.getItem("lantern.auth.token").then(async saved=>{if(!alive)return;setToken(saved||"");if(!saved){setBusy(false);return;}const response=await fetch(API+"/api/v1/me/avatar",{headers:{Authorization:"Bearer "+saved}});const data=await response.json();if(!response.ok)throw new Error(data.message||data.error||"아바타를 불러오지 못했어요.");const value=data.avatar_data||{};if(alive){setRig(value.rig==="R15"?"R15":"R6");setPreset(!value.preset||value.preset==="lantern-default"?"newbie":value.preset);setColors({...defaultColors,...(value.colors||{})});}}).catch(e=>{if(alive)setError(e.message||"아바타를 불러오지 못했어요.");}).finally(()=>{if(alive)setBusy(false);});return()=>{alive=false;};},[]);
 async function save(){if(!token){router.push("/auth" as never);return;}setBusy(true);setError("");try{const response=await fetch(API+"/api/v1/me/avatar",{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({version:1,rig,preset,colors})});const data=await response.json();if(!response.ok)throw new Error(data.message||data.error||"저장하지 못했어요.");Alert.alert("아바타 저장 완료","선택한 아바타 프리셋과 색상을 계정에 저장했어요.");}catch(e:any){setError(e.message||"저장하지 못했어요.");}finally{setBusy(false);}}
 const selected=presets.find(p=>p.id===preset)||presets[0];
 return <SafeAreaView style={s.safe}>
  <View style={s.header}><Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable><Text style={s.brand}>LANTERN <Text style={s.accent}>AVATAR</Text></Text><View style={{width:60}}/></View>
  <ScrollView contentContainerStyle={s.content}>
   <Text style={s.eyebrow}>YOUR IDENTITY</Text><Text style={s.title}>아바타 스튜디오</Text><Text style={s.subtitle}>LANTERN 세계에서 사용할 나만의 모습을 꾸며 보세요.</Text>
   {!token?<View style={s.panel}><Text style={s.panelTitle}>로그인이 필요해요.</Text><Text style={s.note}>아바타를 계정에 저장하려면 로그인해 주세요.</Text><Pressable onPress={()=>router.push("/auth" as never)} style={s.primary}><Text style={s.primaryText}>로그인하기</Text></Pressable></View>:<>
    <View style={s.layout}>
     <View style={s.previewPanel}>
      <Text style={s.panelEyebrow}>LIVE PREVIEW</Text><Text style={s.previewName}>{selected.name}</Text>
      <View style={s.avatarStage}>
       <View style={s.avatarShadow}/>
       {preset!=="newbie"&&<View style={[s.avatarHair,{backgroundColor:colors.hair}]} />}
       <View style={[s.avatarHead,preset==="newbie"&&s.newbieHead,{backgroundColor:colors.accent}]}>
        <View style={s.eyes}><View style={s.eye}/><View style={s.eye}/></View><View style={s.smile}/>
       </View>
       {rig==="R6"?<>
        <View style={[s.avatarBody,s.newbieBody,{backgroundColor:colors.body}]}/>
        <View style={s.avatarArms}><View style={[s.arm,s.newbiePart,{backgroundColor:colors.accent}]}/><View style={[s.arm,s.newbiePart,{backgroundColor:colors.accent}]}/></View>
        <View style={s.avatarLegs}><View style={[s.leg,s.newbiePart,{backgroundColor:colors.legs}]}/><View style={[s.leg,s.newbiePart,{backgroundColor:colors.legs}]}/></View>
       </>:<>
        <View style={[s.r15UpperTorso,{backgroundColor:colors.body}]}/><View style={[s.r15LowerTorso,{backgroundColor:colors.body}]}/>
        <View style={[s.r15ArmLeft,s.r15UpperLimb,{backgroundColor:colors.accent}]}/><View style={[s.r15ArmLowerLeft,s.r15LowerLimb,{backgroundColor:colors.accent}]}/><View style={[s.r15HandLeft,s.r15Hand,{backgroundColor:colors.accent}]}/>
        <View style={[s.r15ArmRight,s.r15UpperLimb,{backgroundColor:colors.accent}]}/><View style={[s.r15ArmLowerRight,s.r15LowerLimb,{backgroundColor:colors.accent}]}/><View style={[s.r15HandRight,s.r15Hand,{backgroundColor:colors.accent}]}/>
        <View style={[s.r15LegLeft,s.r15UpperLimb,{backgroundColor:colors.legs}]}/><View style={[s.r15LegLowerLeft,s.r15LowerLimb,{backgroundColor:colors.legs}]}/><View style={[s.r15FootLeft,s.r15Foot,{backgroundColor:colors.legs}]}/>
        <View style={[s.r15LegRight,s.r15UpperLimb,{backgroundColor:colors.legs}]}/><View style={[s.r15LegLowerRight,s.r15LowerLimb,{backgroundColor:colors.legs}]}/><View style={[s.r15FootRight,s.r15Foot,{backgroundColor:colors.legs}]}/>
       </>}
       {preset==="astronaut"&&<View style={s.helmet}/>}
       {preset==="mage"&&<View style={s.hat}><View style={s.hatBrim}/></View>}
      </View>
      <Text style={s.previewHint}>현재 선택: {selected.label}</Text>
     </View>
     <View style={s.editorPanel}>
      <Text style={s.panelTitle}>캐릭터 리그</Text>
      <View style={s.rigGrid}>
       <Pressable onPress={()=>setRig("R6")} style={[s.rigOption,rig==="R6"&&s.rigOptionActive]}><Text style={[s.rigName,rig==="R6"&&s.rigNameActive]}>R6</Text><Text style={s.rigDesc}>6개 파츠 · 클래식 블록 캐릭터</Text></Pressable>
       <Pressable onPress={()=>setRig("R15")} style={[s.rigOption,rig==="R15"&&s.rigOptionActive]}><Text style={[s.rigName,rig==="R15"&&s.rigNameActive]}>R15</Text><Text style={s.rigDesc}>15개 파츠 · 분리 관절 캐릭터</Text></Pressable>
      </View>
      <Text style={[s.panelTitle,{marginTop:24}]}>캐릭터 프리셋</Text>
      <View style={s.presetGrid}>{presets.map(p=><Pressable key={p.id} onPress={()=>setPreset(p.id)} style={[s.preset,preset===p.id&&s.presetActive]}><Text style={[s.presetName,preset===p.id&&s.presetNameActive]}>{p.label}</Text><Text style={s.presetId}>{p.name}</Text></Pressable>)}</View>
      <Text style={[s.panelTitle,{marginTop:24}]}>색상 편집</Text>
      <View style={s.colorTabs}>{([["body","상의"],["legs","바지"],["accent","피부"],["hair","머리"]] as const).map(([key,label])=><Pressable key={key} onPress={()=>setActive(key)} style={[s.colorTab,active===key&&s.colorTabActive]}><Text style={[s.colorTabText,active===key&&s.colorTabTextActive]}>{label}</Text></Pressable>)}</View>
      <View style={s.palette}>{palette.map(color=><Pressable key={color} onPress={()=>setColors(p=>({...p,[active]:color}))} style={[s.swatch,{backgroundColor:color},colors[active]===color&&s.swatchSelected]}/>)}</View>
      <Pressable style={[s.primary,busy&&s.disabled]} onPress={save} disabled={busy}><Text style={s.primaryText}>{busy?"처리 중...":"아바타 저장"}</Text></Pressable>
     </View>
    </View>
   </>}
   {!!error&&<Text style={s.error}>{error}</Text>}
   {busy&&<ActivityIndicator color="#B98AFF" style={{margin:14}}/>}
   <Text style={s.footer}>LANTERN AVATAR · YOUR LOOK, YOUR WORLD</Text>
  </ScrollView>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#090810"},header:{height:64,paddingHorizontal:18,borderBottomWidth:1,borderColor:"#282235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},back:{color:"#BDA0F4",fontWeight:"800"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:1.5},accent:{color:"#B98AFF"},
 content:{width:"100%",maxWidth:1100,alignSelf:"center",padding:20,paddingBottom:60},eyebrow:{color:"#B98AFF",fontSize:10,fontWeight:"900",letterSpacing:3,marginTop:12},title:{color:"#FFF",fontSize:33,fontWeight:"900",marginTop:8},subtitle:{color:"#A49BAF",marginTop:8,marginBottom:24,lineHeight:20},
 layout:{flexDirection:"row",flexWrap:"wrap",gap:16,alignItems:"stretch"},previewPanel:{flex:1,minWidth:260,backgroundColor:"#17131F",borderWidth:1,borderColor:"#3A2D49",borderRadius:16,padding:20,alignItems:"center",justifyContent:"center",minHeight:450},editorPanel:{flex:1,minWidth:280,backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:16,padding:20},
 panelEyebrow:{color:"#B99BEB",fontSize:9,fontWeight:"900",letterSpacing:2},previewName:{color:"#F4EEFC",fontSize:18,fontWeight:"900",marginTop:8},avatarStage:{width:230,height:300,alignItems:"center",justifyContent:"center",marginTop:12,position:"relative"},avatarShadow:{position:"absolute",bottom:20,width:142,height:18,borderRadius:99,backgroundColor:"#00000066"},avatarHair:{position:"absolute",top:47,width:91,height:37,borderTopLeftRadius:38,borderTopRightRadius:38,zIndex:3},avatarHead:{position:"absolute",top:57,width:82,height:82,borderRadius:26,zIndex:2,alignItems:"center",justifyContent:"center"},newbieHead:{borderRadius:5,width:78,height:78},newbieBody:{borderRadius:4,width:104,height:92},newbiePart:{borderRadius:3},eyes:{flexDirection:"row",gap:20,marginTop:8},eye:{width:6,height:9,borderRadius:6,backgroundColor:"#282231"},smile:{width:17,height:8,borderBottomWidth:2,borderColor:"#5C3F4D",borderRadius:10,marginTop:8},avatarBody:{position:"absolute",top:137,width:102,height:91,borderRadius:22,zIndex:2},avatarArms:{position:"absolute",top:143,width:150,flexDirection:"row",justifyContent:"space-between"},arm:{width:25,height:82,borderRadius:14},avatarLegs:{position:"absolute",top:218,width:78,flexDirection:"row",justifyContent:"space-between"},leg:{width:31,height:58,backgroundColor:"#343041",borderRadius:12},helmet:{position:"absolute",top:44,width:106,height:106,borderRadius:55,borderWidth:5,borderColor:"#C9E7FF99",backgroundColor:"#C4E2FF22",zIndex:4},hat:{position:"absolute",top:10,width:0,height:0,borderLeftWidth:38,borderRightWidth:38,borderBottomWidth:82,borderLeftColor:"transparent",borderRightColor:"transparent",borderBottomColor:"#5A3B7B",zIndex:5},hatBrim:{position:"absolute",top:72,left:-51,width:102,height:12,backgroundColor:"#8D6AB4",borderRadius:10},previewHint:{color:"#92899F",fontSize:10,marginTop:8},
 panelTitle:{color:"#F4EEFC",fontSize:16,fontWeight:"900",marginBottom:12},rigGrid:{flexDirection:"row",gap:9},rigOption:{flex:1,backgroundColor:"#100D17",borderWidth:1,borderColor:"#40324F",borderRadius:10,padding:12},rigOptionActive:{backgroundColor:"#332342",borderColor:"#A77BEA"},rigName:{color:"#D8CCE5",fontSize:16,fontWeight:"900"},rigNameActive:{color:"#F0E3FF"},rigDesc:{color:"#81788F",fontSize:9,marginTop:5},r15UpperTorso:{position:"absolute",top:137,width:96,height:48,borderRadius:4,zIndex:2},r15LowerTorso:{position:"absolute",top:185,width:96,height:30,borderRadius:4,zIndex:2},r15UpperLimb:{position:"absolute",width:23,height:39,borderRadius:4},r15LowerLimb:{position:"absolute",width:21,height:36,borderRadius:4},r15Hand:{position:"absolute",width:22,height:17,borderRadius:4},r15ArmLeft:{top:139,left:36},r15ArmLowerLeft:{top:179,left:37},r15HandLeft:{top:216,left:37},r15ArmRight:{top:139,right:36},r15ArmLowerRight:{top:179,right:37},r15HandRight:{top:216,right:37},r15LegLeft:{top:211,left:86},r15LegLowerLeft:{top:249,left:87},r15FootLeft:{position:"absolute",top:282,left:82,width:31,height:12,borderRadius:3},r15LegRight:{top:211,right:86},r15LegLowerRight:{top:249,right:87},r15FootRight:{position:"absolute",top:282,right:82,width:31,height:12,borderRadius:3},presetGrid:{flexDirection:"row",flexWrap:"wrap",gap:8},preset:{minWidth:120,flexGrow:1,backgroundColor:"#100D17",borderWidth:1,borderColor:"#40324F",borderRadius:10,padding:12},presetActive:{backgroundColor:"#332342",borderColor:"#A77BEA"},presetName:{color:"#D8CCE5",fontWeight:"900",fontSize:11},presetNameActive:{color:"#F0E3FF"},presetId:{color:"#81788F",fontSize:9,marginTop:5},
 colorTabs:{flexDirection:"row",gap:8},colorTab:{flex:1,alignItems:"center",padding:10,borderRadius:8,backgroundColor:"#100D17"},colorTabActive:{backgroundColor:"#342444"},colorTabText:{color:"#9C91AA",fontSize:11,fontWeight:"800"},colorTabTextActive:{color:"#EADFFF"},palette:{flexDirection:"row",flexWrap:"wrap",gap:11,marginTop:17},swatch:{width:34,height:34,borderRadius:18,borderWidth:2,borderColor:"#FFFFFF22"},swatchSelected:{borderColor:"#FFFFFF",borderWidth:3},
 panel:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:16,padding:20,marginTop:35},note:{color:"#92899F",fontSize:11},primary:{backgroundColor:"#A77BEA",padding:14,borderRadius:9,alignItems:"center",marginTop:24},primaryText:{color:"#170F23",fontWeight:"900"},disabled:{opacity:.5},error:{color:"#FF9999",marginTop:14},footer:{color:"#625B70",fontSize:9,textAlign:"center",letterSpacing:1,marginTop:25}
});
