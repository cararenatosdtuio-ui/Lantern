import { useState } from "react";
import { useRouter } from "expo-router";
import { ScrollView, View, Text, Pressable, TextInput, StyleSheet, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const games = [
  { id: "1", title: "STARFALL", genre: "ADVENTURE", players: "1.2K", color: "#38265F", mark: "✦" },
  { id: "2", title: "NEON RUSH", genre: "RACING", players: "842", color: "#173B4C", mark: "⌁" },
  { id: "3", title: "TINY KINGDOM", genre: "SIMULATION", players: "2.4K", color: "#4A2D38", mark: "♜" },
  { id: "4", title: "VOID ARENA", genre: "ACTION", players: "563", color: "#28334D", mark: "◇" }
];
const tabs = ["Discover", "Avatar", "Studio", "Community"];

export default function Home() {
  const router = useRouter();
  const [tab, setTab] = useState("Discover");
  const [query, setQuery] = useState("");
  const { width } = useWindowDimensions();
  const compact = width < 650;
  function openTab(t: string) { if (t === "Studio") { router.push("/studio"); return; } if (t === "Community") { router.push("/community"); return; } setTab(t); }
  const visible = games.filter(g => g.title.toLowerCase().includes(query.toLowerCase()) || g.genre.toLowerCase().includes(query.toLowerCase()));
  return <SafeAreaView style={s.safe}>
    <View style={s.header}>
      <View style={s.brand}><View style={s.logo}><Text style={s.logoText}>♧</Text></View><Text style={s.brandText}>LANTERN</Text></View>
      {!compact && <View style={s.nav}>{tabs.map(t => <Pressable key={t} onPress={() => openTab(t)}><Text style={[s.navText, tab === t && s.active]}>{t}</Text></Pressable>)}</View>}
      <View style={{flexDirection:"row",alignItems:"center",gap:8}}><Pressable style={s.sign} onPress={() => router.push("/auth")}><Text style={s.signText}>Account</Text></Pressable><Pressable style={s.sign} onPress={() => router.push("/settings")}><Text style={s.signText}>Settings</Text></Pressable><Pressable style={s.sign} onPress={() => router.push("/wallet")}><Text style={s.signText}>LC Wallet</Text></Pressable></View>
    </View>
    <ScrollView contentContainerStyle={s.content}>
      <View style={s.hero}>
        <Text style={s.eyebrow}>A WORLD OF YOUR OWN</Text>
        <Text style={s.headline}>Find your next{"\n"}<Text style={s.accent}>adventure.</Text></Text>
        <Text style={s.sub}>Discover worlds made by creators everywhere.</Text>
        <TextInput value={query} onChangeText={setQuery} placeholder="Search worlds and experiences..." placeholderTextColor="#777386" style={s.search}/>
        <View style={s.heroGlow}/>
      </View>
      <View style={s.sectionHead}><View><Text style={s.sectionTitle}>Featured worlds</Text><Text style={s.muted}>Explore something new today</Text></View><Text style={s.link}>VIEW ALL ↗</Text></View>
      <View style={s.grid}>{visible.map((g, i) => <Pressable key={g.id} style={[s.game, { backgroundColor: g.color, width: compact ? "100%" : "48%" }]} onPress={() => setTab("World: " + g.title)}>
        <View style={s.art}><Text style={s.artMark}>{g.mark}</Text><Text style={s.artNumber}>0{i + 1}</Text></View>
        <View style={s.gameInfo}><View><Text style={s.genre}>{g.genre}</Text><Text style={s.gameTitle}>{g.title}</Text></View><Text style={s.players}>● {g.players}</Text></View>
      </Pressable>)}</View>
      {visible.length === 0 && <Text style={s.muted}>No worlds match your search.</Text>}
      <View style={s.creator}><Text style={s.eyebrow}>MADE BY YOU</Text><Text style={s.creatorTitle}>Have an idea for a world?</Text><Text style={s.sub}>LANTERN Studio is where your imagination becomes playable.</Text><Pressable style={s.primary} onPress={() => router.push("/studio")}><Text style={s.primaryText}>Explore Studio ↗</Text></Pressable></View>
      <Text style={s.footer}>LANTERN  ·  CREATE YOUR OWN WORLD.</Text>
    </ScrollView>
    {compact && <View style={s.bottom}>{tabs.map(t => <Pressable key={t} onPress={() => openTab(t)}><Text style={[s.bottomText, tab === t && s.active]}>{t}</Text></Pressable>)}</View>}
  </SafeAreaView>;
}
const s = StyleSheet.create({
  safe:{flex:1,backgroundColor:"#090810"},header:{height:72,paddingHorizontal:22,borderBottomWidth:1,borderBottomColor:"#211D2D",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  brand:{flexDirection:"row",alignItems:"center",gap:10},logo:{width:34,height:34,borderRadius:17,backgroundColor:"#24163B",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#9B70F5"},logoText:{color:"#C5A5FF",fontSize:23},brandText:{color:"#F7F3FF",fontWeight:"900",letterSpacing:3,fontSize:16},
  nav:{flexDirection:"row",gap:28},navText:{color:"#938DA2",fontSize:13,fontWeight:"600"},active:{color:"#C29BFF"},sign:{backgroundColor:"#21172F",paddingHorizontal:17,paddingVertical:10,borderRadius:20,borderWidth:1,borderColor:"#594078"},signText:{color:"#E8D9FF",fontWeight:"700"},
  content:{padding:22,paddingBottom:70,maxWidth:1100,width:"100%",alignSelf:"center"},hero:{paddingVertical:42,paddingHorizontal:compactPad(),backgroundColor:"#141020",borderRadius:24,borderWidth:1,borderColor:"#322447",overflow:"hidden",marginBottom:38},
  eyebrow:{color:"#B78CFF",fontSize:10,fontWeight:"800",letterSpacing:3,marginBottom:13},headline:{color:"#F8F5FF",fontSize:46,fontWeight:"900",letterSpacing:-2,lineHeight:51},accent:{color:"#B98AFF"},sub:{color:"#AAA3B8",fontSize:14,marginTop:13,lineHeight:22},search:{marginTop:25,backgroundColor:"#0B0912",borderColor:"#393047",borderWidth:1,borderRadius:12,padding:15,color:"#FFF",maxWidth:460},heroGlow:{position:"absolute",width:170,height:170,borderRadius:100,backgroundColor:"#6E39A8",opacity:.12,right:-55,top:-60},
  sectionHead:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:17},sectionTitle:{color:"#F6F1FF",fontSize:22,fontWeight:"800"},muted:{color:"#817A90",fontSize:12,marginTop:5},link:{color:"#B88AFF",fontSize:10,fontWeight:"800",letterSpacing:1},
  grid:{flexDirection:"row",flexWrap:"wrap",gap:14},game:{minHeight:190,borderRadius:18,padding:17,justifyContent:"space-between",borderWidth:1,borderColor:"#FFFFFF18"},art:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},artMark:{fontSize:60,color:"#FFFFFFB8"},artNumber:{color:"#FFFFFF77",fontSize:11,fontWeight:"800"},gameInfo:{flexDirection:"row",justifyContent:"space-between",alignItems:"flex-end"},genre:{color:"#FFFFFF99",fontSize:9,fontWeight:"800",letterSpacing:2},gameTitle:{color:"#FFF",fontSize:18,fontWeight:"900",marginTop:4},players:{color:"#FFFFFFB0",fontSize:11},
  creator:{marginTop:42,padding:25,borderRadius:20,backgroundColor:"#171322",borderWidth:1,borderColor:"#332643"},creatorTitle:{color:"#FFF",fontSize:25,fontWeight:"900"},primary:{alignSelf:"flex-start",marginTop:20,backgroundColor:"#9B70E8",paddingHorizontal:18,paddingVertical:12,borderRadius:10},primaryText:{color:"#160D25",fontWeight:"900"},footer:{color:"#5E586B",fontSize:9,letterSpacing:2,textAlign:"center",marginTop:45},
  bottom:{height:62,borderTopWidth:1,borderTopColor:"#282233",backgroundColor:"#100D18",flexDirection:"row",justifyContent:"space-around",alignItems:"center"},bottomText:{color:"#898197",fontSize:10,fontWeight:"700"}
});
function compactPad(){return 24;}
