import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import VerifiedBadge from "../components/VerifiedBadge";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
type Group={
  id:string;name:string;description:string;owner_id?:string;owner_username?:string;
  owner_display_name?:string;verified_at?:string|null;member_count:number;is_member:boolean;my_role?:string;
};
type Member={id:string;username:string;display_name?:string|null;verified_at?:string|null;role:string};
type World={id:string;title:string;description:string;genre:string;status:string;creator:string;creator_verified_at?:string|null};

export default function GroupsScreen(){
  const router=useRouter();
  const [token,setToken]=useState("");
  const [items,setItems]=useState<Group[]>([]);
  const [selected,setSelected]=useState<Group|null>(null);
  const [members,setMembers]=useState<Member[]>([]);
  const [worlds,setWorlds]=useState<World[]>([]);
  const [name,setName]=useState("");
  const [description,setDescription]=useState("");
  const [gameTitle,setGameTitle]=useState("");
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const call=useCallback(async(path:string,method="GET",body?:unknown)=>{
    const response=await fetch(API+path,{
      method,
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
      ...(body!==undefined?{body:JSON.stringify(body)}:{})
    });
    const data=await response.json();
    if(!response.ok){
      const messages:Record<string,string>={
        INSUFFICIENT_LC:"그룹 생성에는 10 LANTERN Coin이 필요해요.",
        INVALID_GROUP:"그룹 이름은 한글·영문·숫자를 사용해 3~40자로 입력해 주세요.",
        GROUP_NAME_TAKEN:"이미 사용 중인 그룹 이름이에요.",
        GROUP_OWNER_CANNOT_LEAVE:"그룹 소유자는 바로 탈퇴할 수 없어요.",
        GROUP_PERMISSION_REQUIRED:"그룹 소유자 또는 관리자만 그룹 게임을 만들 수 있어요."
      };
      throw new Error(messages[data.error]||data.message||data.error||"요청을 처리하지 못했어요.");
    }
    return data;
  },[token]);

  const loadGroups=useCallback(async()=>{
    if(!token)return;
    const data=await call("/api/v1/groups");
    setItems(data.items||[]);
    if(selected){
      const fresh=(data.items||[]).find((g:Group)=>g.id===selected.id);
      if(fresh)setSelected(fresh);
    }
  },[call,token,selected]);

  const loadSelected=useCallback(async(groupId:string)=>{
    if(!token)return;
    const [detail,memberData,worldData]=await Promise.all([
      call("/api/v1/groups/"+groupId),
      call("/api/v1/groups/"+groupId+"/members"),
      call("/api/v1/groups/"+groupId+"/worlds")
    ]);
    setSelected(detail.group);
    setMembers(memberData.items||[]);
    setWorlds(worldData.items||[]);
  },[call,token]);

  useEffect(()=>{
    let active=true;
    AsyncStorage.getItem("lantern.auth.token").then(value=>{
      if(active)setToken(value||"");
    }).catch(()=>{if(active)setError("계정 정보를 불러오지 못했어요.");});
    return()=>{active=false;};
  },[]);

  useEffect(()=>{
    if(!token){setLoading(false);return;}
    setLoading(true);setError("");
    call("/api/v1/groups").then(data=>setItems(data.items||[]))
      .catch(e=>setError(e.message||"그룹을 불러오지 못했어요."))
      .finally(()=>setLoading(false));
  },[token,call]);

  async function openGroup(group:Group){
    setBusy(true);setError("");setNotice("");
    try{await loadSelected(group.id);}
    catch(e:any){setError(e.message||"그룹 정보를 불러오지 못했어요.");}
    finally{setBusy(false);}
  }
  async function createGroup(){
    if(name.trim().length<3){setError("그룹 이름을 3자 이상 입력해 주세요.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      const data=await call("/api/v1/groups","POST",{name:name.trim(),description:description.trim()});
      setName("");setDescription("");
      const created=data.group as Group;
      await loadGroups();
      await loadSelected(created.id);
      setNotice("그룹을 만들었어요. "+(data.balance==="INF"?"개발자 무제한 잔액":"10 LC")+
        "이 적용됐어요.");
    }catch(e:any){setError(e.message||"그룹 생성에 실패했어요.");}
    finally{setBusy(false);}
  }
  async function joinGroup(){
    if(!selected)return;
    setBusy(true);setError("");setNotice("");
    try{
      await call("/api/v1/groups/"+selected.id+"/join","POST",{});
      await loadGroups();
      await loadSelected(selected.id);
      setNotice("그룹에 가입했어요.");
    }catch(e:any){setError(e.message||"그룹에 가입하지 못했어요.");}
    finally{setBusy(false);}
  }
  async function leaveGroup(){
    if(!selected)return;
    setBusy(true);setError("");setNotice("");
    try{
      await call("/api/v1/groups/"+selected.id+"/membership","DELETE");
      const oldId=selected.id;
      setSelected(null);setMembers([]);setWorlds([]);
      await loadGroups();
      setNotice("그룹에서 탈퇴했어요.");
      setItems(p=>p.map(g=>g.id===oldId?{...g,is_member:false}:g));
    }catch(e:any){setError(e.message||"그룹에서 탈퇴하지 못했어요.");}
    finally{setBusy(false);}
  }
  async function createGame(){
    if(!selected||!gameTitle.trim())return;
    setBusy(true);setError("");setNotice("");
    try{
      await call("/api/v1/groups/"+selected.id+"/worlds","POST",{title:gameTitle.trim(),description:"",genre:"OTHER",visibility:"public"});
      setGameTitle("");
      await loadSelected(selected.id);
      setNotice("그룹 소유 월드 초안을 만들었어요. Studio에서 편집할 수 있어요.");
    }catch(e:any){setError(e.message||"그룹 게임을 만들지 못했어요.");}
    finally{setBusy(false);}
  }

  return <SafeAreaView style={s.safe}>
    <View style={s.header}>
      <Pressable style={s.backButton} onPress={()=>selected?setSelected(null):router.back()}>
        <Ionicons name="chevron-back" size={19} color="#25242B"/>
        <Text style={s.backText}>{selected?"그룹 목록":"뒤로"}</Text>
      </Pressable>
      <Text style={s.brand}>LANTERN <Text style={s.brandAccent}>GROUPS</Text></Text>
      <Pressable style={s.iconButton} onPress={()=>{setLoading(true);loadGroups().catch(e=>setError(e.message)).finally(()=>setLoading(false));}}>
        <Ionicons name="refresh" size={18} color="#33313A"/>
      </Pressable>
    </View>

    <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <View style={s.pageIntro}>
        <Text style={s.eyebrow}>PLAY · CREATE · BELONG</Text>
        <Text style={s.title}>{selected?selected.name:"커뮤니티 그룹"}</Text>
        <Text style={s.subtitle}>{selected?(selected.description||"이 그룹에서 친구들과 함께 월드를 만들어 보세요."):"같은 관심사를 가진 크리에이터들과 모여 월드를 함께 만들어 보세요."}</Text>
      </View>

      {!token?<View style={s.card}>
        <Text style={s.cardTitle}>로그인이 필요해요</Text>
        <Text style={s.muted}>그룹을 만들거나 가입하려면 LANTERN 계정으로 로그인해 주세요.</Text>
        <Pressable style={s.primary} onPress={()=>router.push("/auth" as never)}><Text style={s.primaryText}>로그인하기</Text></Pressable>
      </View>:selected?<>
        <View style={s.detailHero}>
          <View style={s.groupEmblem}><Ionicons name="people" size={29} color="#FFFFFF"/></View>
          <View style={{flex:1}}>
            <View style={s.titleRow}>
              <Text style={s.detailName}>{selected.name}</Text>
              {selected.verified_at&&<VerifiedBadge size={18}/>}
            </View>
            <Text style={s.muted}>소유자 @{selected.owner_username||"creator"} · 멤버 {selected.member_count}명</Text>
            <Text style={s.roleText}>{selected.my_role==="owner"?"그룹 소유자":selected.my_role==="admin"?"그룹 관리자":selected.is_member?"그룹 멤버":"공개 그룹"}</Text>
          </View>
        </View>
        <View style={s.actionRow}>
          {!selected.is_member?
            <Pressable style={[s.primary,s.flexButton]} onPress={joinGroup} disabled={busy}><Text style={s.primaryText}>그룹 가입</Text></Pressable>:
            selected.my_role!=="owner"?
              <Pressable style={s.secondary} onPress={leaveGroup} disabled={busy}><Text style={s.secondaryText}>그룹 탈퇴</Text></Pressable>:null}
          <Pressable style={s.secondary} onPress={()=>router.push("/studio" as never)}><Ionicons name="cube-outline" size={15} color="#37343F"/><Text style={s.secondaryText}>Studio 열기</Text></Pressable>
        </View>
        <View style={s.card}>
          <View style={s.titleRow}><Text style={s.cardTitle}>그룹 멤버</Text><Text style={s.count}>{members.length}명</Text></View>
          {members.map(member=><View key={member.id} style={s.memberRow}>
            <View style={s.memberAvatar}><Text style={s.memberAvatarText}>{(member.display_name||member.username).slice(0,1).toUpperCase()}</Text></View>
            <View style={{flex:1}}>
              <View style={s.titleRow}><Text style={s.memberName}>{member.display_name||member.username}</Text>{member.verified_at&&<VerifiedBadge size={13}/>}</View>
              <Text style={s.muted}>@{member.username}</Text>
            </View>
            <Text style={s.memberRole}>{member.role==="owner"?"소유자":member.role==="admin"?"관리자":"멤버"}</Text>
          </View>)}
        </View>
        <View style={s.card}>
          <View style={s.titleRow}><Text style={s.cardTitle}>그룹 월드</Text><Text style={s.count}>{worlds.length}개</Text></View>
          {worlds.map(world=><Pressable key={world.id} onPress={()=>router.push(("/play?id="+encodeURIComponent(world.id)) as never)} style={s.worldRow}>
            <View style={s.worldIcon}><Ionicons name="game-controller" size={20} color="#7854BD"/></View>
            <View style={{flex:1}}>
              <View style={s.titleRow}><Text style={s.memberName}>{world.title}</Text>{world.creator_verified_at&&<VerifiedBadge size={13}/>}</View>
              <Text style={s.muted}>@{world.creator} · {world.status==="published"?"공개됨":"초안"}</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color="#A6A2AE"/>
          </Pressable>)}
          {worlds.length===0&&<Text style={s.muted}>아직 그룹 월드가 없어요.</Text>}
          {selected.my_role==="owner"||selected.my_role==="admin"?<View style={s.createGameBox}>
            <Text style={s.formTitle}>그룹 게임 만들기</Text>
            <TextInput style={s.input} value={gameTitle} onChangeText={setGameTitle} maxLength={60} placeholder="새 월드 이름 (3~60자)" placeholderTextColor="#9995A1"/>
            <Pressable style={[s.primary,(!gameTitle.trim()||busy)&&s.disabled]} disabled={!gameTitle.trim()||busy} onPress={createGame}>
              <Text style={s.primaryText}>그룹 월드 생성</Text>
            </Pressable>
          </View>:null}
        </View>
      </>:<>
        <View style={s.card}>
          <View style={s.titleRow}><Text style={s.cardTitle}>새 그룹 만들기</Text><View style={s.costPill}><Text style={s.costText}>10 LC</Text></View></View>
          <Text style={s.muted}>그룹을 생성하면 본인이 소유자가 돼요. 개발자 계정은 생성 비용이 면제돼요.</Text>
          <TextInput style={s.input} value={name} onChangeText={setName} maxLength={40} placeholder="그룹 이름 (3~40자)" placeholderTextColor="#9995A1"/>
          <TextInput style={[s.input,s.multiline]} value={description} onChangeText={setDescription} maxLength={300} multiline placeholder="그룹 소개" placeholderTextColor="#9995A1"/>
          <Pressable style={[s.primary,(!name.trim()||busy)&&s.disabled]} disabled={!name.trim()||busy} onPress={createGroup}><Text style={s.primaryText}>그룹 생성하기</Text></Pressable>
        </View>
        <View style={s.sectionHeading}>
          <View><Text style={s.eyebrow}>FIND YOUR PEOPLE</Text><Text style={s.sectionTitle}>추천 그룹</Text></View>
          <Text style={s.count}>{items.length}개</Text>
        </View>
        {items.map(group=><Pressable key={group.id} style={s.groupCard} onPress={()=>openGroup(group)}>
          <View style={s.groupEmblemSmall}><Ionicons name="people" size={22} color="#7854BD"/></View>
          <View style={{flex:1}}>
            <View style={s.titleRow}><Text style={s.groupName}>{group.name}</Text>{group.verified_at&&<VerifiedBadge size={15}/>}</View>
            <Text style={s.muted} numberOfLines={2}>{group.description||"그룹 소개가 아직 없어요."}</Text>
            <Text style={s.meta}>{group.member_count}명 · {group.is_member?"가입됨":"공개 그룹"}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#A6A2AE"/>
        </Pressable>)}
        {!loading&&items.length===0&&<View style={s.empty}><Ionicons name="people-outline" size={30} color="#A49EAC"/><Text style={s.muted}>아직 그룹이 없어요. 첫 그룹을 만들어 보세요.</Text></View>}
      </>}
      {loading&&<ActivityIndicator color="#7854BD" style={{margin:20}}/>}
      {busy&&<ActivityIndicator color="#7854BD" style={{margin:14}}/>}
      {!!notice&&<Text style={s.success}>{notice}</Text>}
      {!!error&&<Text style={s.error}>{error}</Text>}
      <Text style={s.footer}>LANTERN GROUPS · BUILD WORLDS TOGETHER</Text>
    </ScrollView>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:"#F4F5F7"},
  header:{height:58,paddingHorizontal:16,backgroundColor:"#FFFFFF",borderBottomWidth:1,borderColor:"#E4E5E9",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  backButton:{flexDirection:"row",alignItems:"center",gap:2,minWidth:76},backText:{color:"#292831",fontSize:12,fontWeight:"700"},
  brand:{color:"#24222B",fontWeight:"900",letterSpacing:1.2,fontSize:13},brandAccent:{color:"#8056C7"},
  iconButton:{width:36,height:36,borderRadius:11,backgroundColor:"#F0EFF3",alignItems:"center",justifyContent:"center"},
  content:{width:"100%",maxWidth:980,alignSelf:"center",padding:18,paddingBottom:60},
  pageIntro:{marginTop:8,marginBottom:20},eyebrow:{color:"#835BC9",fontSize:9,fontWeight:"900",letterSpacing:2.2},title:{color:"#22212A",fontSize:30,fontWeight:"900",marginTop:6},subtitle:{color:"#77737F",fontSize:12,lineHeight:19,marginTop:7},
  card:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5E5EA",borderRadius:15,padding:17,marginBottom:14},
  cardTitle:{color:"#282630",fontSize:15,fontWeight:"900",marginBottom:8},muted:{color:"#85818D",fontSize:10,lineHeight:17},count:{color:"#827D8B",fontSize:10,fontWeight:"800"},
  titleRow:{flexDirection:"row",alignItems:"center",gap:3,justifyContent:"space-between"},
  costPill:{backgroundColor:"#F0EAFB",paddingHorizontal:10,paddingVertical:5,borderRadius:20},costText:{color:"#7751B5",fontSize:10,fontWeight:"900"},
  input:{backgroundColor:"#F8F8FA",borderWidth:1,borderColor:"#E4E3E9",borderRadius:9,padding:12,color:"#25232B",marginTop:10,fontSize:12},
  multiline:{minHeight:70,textAlignVertical:"top"},
  primary:{backgroundColor:"#9B70E2",padding:13,borderRadius:9,alignItems:"center",justifyContent:"center",marginTop:12},
  primaryText:{color:"#FFFFFF",fontWeight:"900",fontSize:12},disabled:{opacity:.45},
  secondary:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#DCD9E3",paddingHorizontal:15,paddingVertical:11,borderRadius:9,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:6},
  secondaryText:{color:"#37343F",fontWeight:"800",fontSize:11},flexButton:{flex:1,marginTop:0},
  sectionHeading:{flexDirection:"row",alignItems:"flex-end",justifyContent:"space-between",marginTop:7,marginBottom:11},
  sectionTitle:{color:"#292731",fontSize:19,fontWeight:"900",marginTop:4},
  groupCard:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5E5EA",borderRadius:14,padding:14,marginBottom:9,flexDirection:"row",alignItems:"center",gap:12},
  groupEmblemSmall:{width:45,height:45,borderRadius:14,backgroundColor:"#F0EAFB",alignItems:"center",justifyContent:"center"},
  groupName:{color:"#282630",fontSize:13,fontWeight:"900"},meta:{color:"#7A58B4",fontSize:10,fontWeight:"800",marginTop:6},
  detailHero:{backgroundColor:"#2F273B",borderRadius:16,padding:18,flexDirection:"row",gap:14,alignItems:"center",marginBottom:14},
  groupEmblem:{width:58,height:58,borderRadius:18,backgroundColor:"#7456A2",alignItems:"center",justifyContent:"center"},
  detailName:{color:"#FFFFFF",fontSize:19,fontWeight:"900"},roleText:{color:"#D1B9F5",fontSize:9,fontWeight:"900",marginTop:7},
  actionRow:{flexDirection:"row",gap:9,marginBottom:14,alignItems:"center"},
  memberRow:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:11,borderTopWidth:1,borderColor:"#F0EFF2"},
  memberAvatar:{width:36,height:36,borderRadius:12,backgroundColor:"#EEE7F7",alignItems:"center",justifyContent:"center"},
  memberAvatarText:{color:"#7551AE",fontWeight:"900"},memberName:{color:"#302D38",fontSize:11,fontWeight:"900"},memberRole:{color:"#817B89",fontSize:9,fontWeight:"800"},
  worldRow:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:11,borderTopWidth:1,borderColor:"#F0EFF2"},
  worldIcon:{width:40,height:40,borderRadius:12,backgroundColor:"#F0EAFB",alignItems:"center",justifyContent:"center"},
  createGameBox:{marginTop:12,paddingTop:14,borderTopWidth:1,borderColor:"#ECEBF0"},formTitle:{color:"#2E2B36",fontSize:12,fontWeight:"900"},
  empty:{alignItems:"center",gap:10,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5E5EA",borderRadius:15,padding:25,marginTop:10},
  success:{color:"#198454",fontSize:11,fontWeight:"700",marginTop:10},error:{color:"#C54848",fontSize:11,fontWeight:"700",marginTop:10},
  footer:{color:"#A3A0AA",fontSize:9,textAlign:"center",letterSpacing:1,marginTop:24}
});
