import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import WorldRuntime, { type RuntimeObject } from "../components/WorldRuntime";

const API = process.env.EXPO_PUBLIC_API_URL || "https://lantern-api-tir3.onrender.com";
type Game = {
  id: string; title: string; description: string; genre: string; creator?: string;
  playable?: boolean; verified_at?: string|null; concurrent_players?: number; scene_data?: { version?: number; objects?: RuntimeObject[] } | null;
};
type Message = { id: string; body: string; username: string; created_at: string };
type PresencePlayer = { id: string; username: string; display_name?: string | null; x: number; z: number };

export default function PlayScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id || "";
  const [game, setGame] = useState<Game | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [token, setToken] = useState("");
  const [avatarRig, setAvatarRig] = useState<"R6"|"R15">("R6");
  const [myName, setMyName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [remotePlayers, setRemotePlayers] = useState<PresencePlayer[]>([]);
  const positionRef = useRef({ x: 0, z: 0 });
  const sessionKey = useRef(Date.now().toString(36) + Math.random().toString(36).slice(2, 18));
  const onPositionChange = useCallback((position: { x: number; z: number }) => { positionRef.current = position; }, []);

  const loadMessages = useCallback(async (bearer: string) => {
    if (!id || !bearer) return;
    const response = await fetch(API + "/api/v1/worlds/" + encodeURIComponent(id) + "/messages", {
      headers: { Authorization: "Bearer " + bearer }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || data.error || "채팅을 불러오지 못했어요.");
    setMessages(data.items || []);
  }, [id]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem("lantern.auth.token").then(async (saved) => {
      if (!active || !saved) return;
      setToken(saved);
      const avatarResponse = await fetch(API + "/api/v1/me/avatar", { headers: { Authorization: "Bearer " + saved } });
      const avatarData = await avatarResponse.json();
      if (active && avatarResponse.ok) setAvatarRig(avatarData.avatar_data?.rig === "R15" ? "R15" : "R6");
      const rawUser = await AsyncStorage.getItem("lantern.auth.user");
      if (!active || !rawUser) return;
      try { setMyName(JSON.parse(rawUser).username || "나"); } catch { setMyName("나"); }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!id) { setError("월드 주소가 올바르지 않아요."); setBusy(false); return; }
    setBusy(true); setError("");
    fetch(API + "/api/v1/games/" + encodeURIComponent(id))
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || data.error || "월드를 찾을 수 없어요.");
        if (active) setGame(data);
      })
      .catch((e) => { if (active) setError(e.message || "월드를 불러오지 못했어요."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [id]);

  // Refresh the world detail periodically so the account-level active-player count stays current.
  useEffect(() => {
    if (!id || !game) return;
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch(API + "/api/v1/games/" + encodeURIComponent(id));
        const data = await response.json();
        if (active && response.ok) setGame(data);
      } catch {}
    };
    const timer = setInterval(refresh, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [id, !!game]);

  useEffect(() => {
    if (!token || !id) return;
    let active = true;
    const refresh = () => loadMessages(token).catch((e) => { if (active) setError(e.message || "채팅을 불러오지 못했어요."); });
    refresh();
    const timer = setInterval(refresh, 10000);
    return () => { active = false; clearInterval(timer); };
  }, [token, id, loadMessages]);

  async function sendMessage() {
    const body = message.trim();
    if (!body || !token || sending) return;
    setSending(true); setError("");
    try {
      const response = await fetch(API + "/api/v1/worlds/" + encodeURIComponent(id) + "/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ body })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || "메시지를 보내지 못했어요.");
      setMessages((items) => [...items, { ...data.message, username: myName || "나" }].slice(-100));
      setMessage("");
    } catch (e: any) {
      setError(e.message || "메시지를 보내지 못했어요.");
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    if (!token || !id || !game) return;
    const ping = () => fetch(API + "/api/v1/worlds/" + encodeURIComponent(id) + "/presence", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ sessionKey: sessionKey.current, x: positionRef.current.x, z: positionRef.current.z })
    }).catch(() => {});
    ping();
    const timer = setInterval(ping, 5000);
    return () => clearInterval(timer);
  }, [token, id, !!game]);

  useEffect(() => {
    if (!token || !id || !game) return;
    let active = true;
    const refreshPlayers = async () => {
      try {
        const response = await fetch(API + "/api/v1/worlds/" + encodeURIComponent(id) + "/presence", {
          headers: { Authorization: "Bearer " + token }
        });
        const data = await response.json();
        if (active && response.ok) setRemotePlayers(data.items || []);
      } catch {}
    };
    refreshPlayers();
    const timer = setInterval(refreshPlayers, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [token, id, !!game]);

  const objects = game?.scene_data?.objects || [];
  return <SafeAreaView style={s.safe}>
    <View style={s.header}>
      <Pressable onPress={() => router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable>
      <Text style={s.brand}>LANTERN <Text style={s.accent}>PLAY</Text></Text>
      <Pressable onPress={() => router.push("/studio" as never)}><Text style={s.studio}>Studio</Text></Pressable>
    </View>
    <ScrollView contentContainerStyle={s.content}>
      {busy ? <View style={s.loading}><ActivityIndicator color="#C7A5F2" size="large"/><Text style={s.muted}>월드를 불러오는 중...</Text></View> : error && !game ? <View style={s.panel}><Text style={s.title}>월드를 열 수 없어요.</Text><Text style={s.error}>{error}</Text><Pressable style={s.button} onPress={() => router.replace("/" as never)}><Text style={s.buttonText}>홈으로 돌아가기</Text></Pressable></View> : game ? <>
        <Text style={s.eyebrow}>NOW EXPLORING</Text>
        <Text style={s.title}>{game.title}{game.verified_at?"  ":""}</Text>
        <Text style={s.description}>{game.description || "크리에이터가 만든 LANTERN 월드입니다."}</Text>
        <View style={s.meta}><Text style={s.metaText}>{game.genre}</Text><Text style={s.metaText}>제작자 · {game.creator || "LANTERN Creator"}</Text><Text style={s.metaText}>{objects.length}개 오브젝트</Text><Text style={s.metaText}>동시 접속 {Number(game.concurrent_players||0).toLocaleString()}명 · 다른 플레이어 {remotePlayers.length}명</Text></View>
        <View style={s.gamePanel}>
          <View style={s.runtimeHeader}><Text style={s.runtimeTitle}>월드 플레이</Text><Text style={s.runtimeHint}>PC: WASD / 방향키 · Space 점프 · 드래그 회전</Text></View>
          {objects.length > 0 ? <WorldRuntime objects={objects} avatarRig={avatarRig} remotePlayers={remotePlayers} onPositionChange={onPositionChange}/> : <View style={s.empty}><Text style={s.emptyTitle}>월드에 아직 오브젝트가 없어요.</Text><Text style={s.muted}>제작자가 Studio에서 오브젝트를 추가하고 새 버전으로 저장하면 이곳에서 플레이할 수 있어요.</Text></View>}
        </View>
        <View style={s.chatPanel}>
          <View style={s.chatHeading}><Text style={s.sectionTitle}>월드 채팅</Text><Text style={s.muted}>10초마다 새 메시지 확인</Text></View>
          {!token ? <View style={s.loginNotice}><Text style={s.muted}>채팅에 참여하려면 LANTERN 계정으로 로그인해 주세요.</Text><Pressable onPress={() => router.push("/auth" as never)}><Text style={s.link}>로그인하기 ›</Text></Pressable></View> : <>
            <View style={s.messages}>
              {messages.length === 0 ? <Text style={s.muted}>첫 번째 메시지를 남겨보세요.</Text> : messages.slice(-40).map((item) => <View key={item.id} style={s.messageRow}><Text style={s.messageAuthor}>{item.username}</Text><Text style={s.messageBody}>{item.body}</Text></View>)}
            </View>
            <View style={s.composer}><TextInput value={message} onChangeText={setMessage} placeholder="월드에서 인사해 보세요..." placeholderTextColor="#81788F" style={s.input} maxLength={1000} onSubmitEditing={sendMessage}/><Pressable style={[s.sendButton, (!message.trim() || sending) && s.disabled]} onPress={sendMessage} disabled={!message.trim() || sending}><Text style={s.buttonText}>{sending ? "전송 중" : "전송"}</Text></Pressable></View>
          </>}
        </View>
        {!!error && <Text style={s.error}>{error}</Text>}
      </> : null}
      <Text style={s.footer}>LANTERN WORLD PREVIEW · CREATION BY THE COMMUNITY</Text>
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe:{flex:1,backgroundColor:"#090810"},
  header:{height:64,paddingHorizontal:18,borderBottomWidth:1,borderColor:"#282235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  back:{color:"#BDA0F4",fontWeight:"800"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:2},accent:{color:"#B98AFF"},studio:{color:"#CDB0F4",fontWeight:"800"},
  content:{width:"100%",maxWidth:1120,alignSelf:"center",padding:20,paddingBottom:60},
  eyebrow:{color:"#B98AFF",fontSize:10,fontWeight:"900",letterSpacing:3,marginTop:12},title:{color:"#FFF",fontSize:32,fontWeight:"900",marginTop:8},description:{color:"#A49BAF",fontSize:13,lineHeight:21,marginTop:8},
  meta:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:16,marginBottom:20},metaText:{color:"#D4C6E5",fontSize:10,backgroundColor:"#211A2C",borderWidth:1,borderColor:"#40324F",borderRadius:7,paddingHorizontal:10,paddingVertical:7},
  gamePanel:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:16,padding:14},runtimeHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8,marginBottom:12},runtimeTitle:{color:"#F4EEFC",fontSize:16,fontWeight:"900"},runtimeHint:{color:"#90869C",fontSize:10},
  empty:{minHeight:250,alignItems:"center",justifyContent:"center",padding:24,backgroundColor:"#10101B",borderRadius:12},emptyTitle:{color:"#E7DDF4",fontSize:15,fontWeight:"900",marginBottom:8,textAlign:"center"},muted:{color:"#92899F",fontSize:11,lineHeight:18,textAlign:"center"},
  chatPanel:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:16,padding:16,marginTop:16},chatHeading:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8},sectionTitle:{color:"#F4EEFC",fontSize:16,fontWeight:"900"},
  loginNotice:{padding:20,alignItems:"center",gap:10},link:{color:"#C9A4FF",fontWeight:"900"},messages:{maxHeight:280,minHeight:70,marginTop:12,gap:9},messageRow:{backgroundColor:"#100D17",padding:10,borderRadius:8},messageAuthor:{color:"#C6A4EE",fontSize:10,fontWeight:"900",marginBottom:4},messageBody:{color:"#E7E0EF",fontSize:12,lineHeight:18},
  composer:{flexDirection:"row",gap:8,marginTop:12,alignItems:"center"},input:{flex:1,minWidth:0,backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3A3048",borderRadius:9,padding:12,color:"#FFF"},sendButton:{backgroundColor:"#A77BEA",paddingHorizontal:16,paddingVertical:12,borderRadius:9},buttonText:{color:"#170F23",fontWeight:"900"},
  button:{backgroundColor:"#A77BEA",padding:14,borderRadius:10,alignItems:"center",marginTop:20},disabled:{opacity:.5},error:{color:"#FF9999",marginTop:12},loading:{minHeight:420,alignItems:"center",justifyContent:"center",gap:14},panel:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:16,padding:20,marginTop:50},
  footer:{color:"#625B70",fontSize:9,textAlign:"center",letterSpacing:1,marginTop:24}
});
