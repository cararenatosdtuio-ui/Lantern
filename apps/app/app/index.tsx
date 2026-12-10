import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import {
  ScrollView, View, Text, Pressable, TextInput, StyleSheet, ActivityIndicator,
  useWindowDimensions
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const worlds = [
  { id:"starfall", title:"STARFALL", genre:"어드벤처", subtitle:"별이 잠든 세계의 비밀을 찾아서", color:"#30245F", accent:"#B99AFF", icon:"planet", badge:"추천", shape:"planet", status:"준비 중" },
  { id:"neon-rush", title:"NEON RUSH", genre:"레이싱", subtitle:"빛의 도시를 가르는 나이트 레이스", color:"#123C4A", accent:"#62E8E1", icon:"flash", badge:"인기 장르", shape:"racing", status:"준비 중" },
  { id:"tiny-kingdom", title:"TINY KINGDOM", genre:"시뮬레이션", subtitle:"작은 땅에서 시작하는 나만의 왕국", color:"#51313E", accent:"#FFC28B", icon:"castle", badge:"창작", shape:"castle", status:"준비 중" },
  { id:"void-arena", title:"VOID ARENA", genre:"액션", subtitle:"미지의 공간에서 펼쳐지는 대결", color:"#202D4D", accent:"#83A9FF", icon:"aperture", badge:"액션", shape:"void", status:"준비 중" },
  { id:"dream-island", title:"DREAM ISLAND", genre:"소셜", subtitle:"친구와 함께 머무는 평화로운 섬", color:"#19483E", accent:"#8CE6B8", icon:"sunny", badge:"소셜", shape:"island", status:"준비 중" },
  { id:"pixel-lab", title:"PIXEL LAB", genre:"창작", subtitle:"상상한 것을 직접 실험하고 만들어봐", color:"#4B3A21", accent:"#F4D16F", icon:"cube", badge:"만들기", shape:"pixel", status:"준비 중" }
];
const categories = [
  {name:"전체",icon:"apps-outline"},
  {name:"어드벤처",icon:"compass-outline"},
  {name:"액션",icon:"flash-outline"},
  {name:"레이싱",icon:"car-sport-outline"},
  {name:"시뮬레이션",icon:"business-outline"},
  {name:"소셜",icon:"people-outline"},
  {name:"창작",icon:"color-wand-outline"}
];
const API = process.env.EXPO_PUBLIC_API_URL || "https://lantern-api-tir3.onrender.com";
type PublishedGame = typeof worlds[number] & { creator?: string };
function genreLabel(value: string) {
  switch (value) {
    case "ADVENTURE": return "어드벤처";
    case "ACTION": return "액션";
    case "RACING": return "레이싱";
    case "SIMULATION": return "시뮬레이션";
    case "ROLEPLAY": return "소셜";
    default: return "창작";
  }
}

function Brand({small=false}:{small?:boolean}) {
  return <View style={s.brand}>
    <View style={s.brandMark}><Ionicons name="aperture" size={small?19:22} color="#E8D9FF"/></View>
    {!small && <Text style={s.brandName}>LANTERN</Text>}
  </View>;
}
function Artwork({world,large=false}:{world:typeof worlds[number],large?:boolean}) {
  return <View style={[s.artwork,{backgroundColor:world.color},large&&s.artworkLarge]}>
    <View style={[s.artOrb,{backgroundColor:world.accent,opacity:.17,width:large?240:170,height:large?240:170,right:large?-20:-34,top:large?-62:-45}]}/>
    <View style={[s.artOrb,{backgroundColor:"#FFFFFF",opacity:.07,width:large?150:100,height:large?150:100,left:large?-30:-25,bottom:large?-70:-50}]}/>
    <View style={s.artTopline}><Text style={s.artEyebrow}>LANTERN ORIGINAL</Text><Ionicons name="arrow-forward" size={large?22:17} color="#FFFFFFA8"/></View>
    <View style={s.artCenter}>
      {world.shape==="planet" && <><View style={[s.planetRing,{borderColor:world.accent}]} /><View style={[s.planetCore,{backgroundColor:world.accent}]}><Ionicons name="sparkles" size={large?42:30} color="#24163B"/></View></>}
      {world.shape==="racing" && <><View style={[s.raceLine,{backgroundColor:world.accent}]} /><Ionicons name="flash" size={large?84:60} color={world.accent}/></>}
      {world.shape==="castle" && <><Ionicons name="business" size={large?94:68} color={world.accent}/><View style={[s.castleBase,{backgroundColor:world.accent}]} /></>}
      {world.shape==="void" && <><View style={[s.voidRing,{borderColor:world.accent}]} /><View style={[s.voidRing2,{borderColor:world.accent}]} /><Ionicons name="aperture" size={large?60:42} color={world.accent}/></>}
      {world.shape==="island" && <><Ionicons name="sunny" size={large?76:54} color={world.accent}/><View style={[s.islandBase,{backgroundColor:world.accent}]} /></>}
      {world.shape==="pixel" && <><Ionicons name="cube" size={large?88:62} color={world.accent}/><View style={[s.pixelDot,{backgroundColor:world.accent}]} /></>}
    </View>
    <View style={s.artBottom}><Text style={s.artTitle}>{world.title}</Text><Text style={s.artGenre}>{world.genre.toUpperCase()}</Text></View>
  </View>;
}
function SectionTitle({eyebrow,title,more,onMore}:{eyebrow?:string,title:string,more?:string,onMore?:()=>void}) {
  return <View style={s.sectionHeading}>
    <View>{eyebrow ? <Text style={s.sectionEyebrow}>{eyebrow}</Text> : null}<Text style={s.sectionTitle}>{title}</Text></View>
    {more ? <Pressable onPress={onMore} style={s.more}><Text style={s.moreText}>{more}</Text><Ionicons name="chevron-forward" size={15} color="#A99BBE"/></Pressable> : null}
  </View>;
}

export default function Home() {
  const router=useRouter();
  const [query,setQuery]=useState("");
  const [category,setCategory]=useState("전체");
  const [publishedGames,setPublishedGames]=useState<PublishedGame[]>([]);
  const [loadingGames,setLoadingGames]=useState(true);
  const [gamesError,setGamesError]=useState("");
  const {width}=useWindowDimensions();
  const compact=width<760;
  const columns=width>1180?4:width>900?3:width>620?2:1;
  const loadGames=useCallback(async()=>{
    setLoadingGames(true);setGamesError("");
    try{
      const response=await fetch(API+"/api/v1/games");
      const data=await response.json();
      if(!response.ok)throw new Error(data.message||data.error||"월드 목록을 불러오지 못했어요.");
      const items=Array.isArray(data.items)?data.items:[];
      const mapped:PublishedGame[]=data.source==="database"?items.map((item:any)=>{
        const label=genreLabel(String(item.genre||"OTHER"));
        const template=worlds.find(w=>w.genre===label)||worlds[0];
        return {...template,id:String(item.id),title:String(item.title||"이름 없는 월드"),subtitle:String(item.description||"크리에이터가 만든 새로운 월드"),genre:label,status:"공개됨",creator:String(item.creator||"Creator")};
      }):[];
      setPublishedGames(mapped);
    }catch(error:any){setGamesError(error.message||"월드 목록을 불러오지 못했어요.");setPublishedGames([]);}
    finally{setLoadingGames(false);}
  },[]);
  useEffect(()=>{loadGames();},[loadGames]);
  const filtered=useMemo(()=>publishedGames.filter(w=>(category==="전체"||w.genre===category)&&
    (w.title.toLowerCase().includes(query.toLowerCase())||w.subtitle.toLowerCase().includes(query.toLowerCase())||w.genre.includes(query))),[query,category,publishedGames]);
  const go=(path:string)=>router.push(path as never);

  return <SafeAreaView style={s.safe}>
    <View style={s.topbar}>
      <Pressable onPress={()=>go("/")}><Brand/></Pressable>
      {!compact && <View style={s.topLinks}>
        <Pressable style={[s.topLinkActive,s.topNavItem]}><Ionicons name="compass" size={15} color="#E9D9FF"/><Text style={s.topLinkActiveText}>둘러보기</Text></Pressable>
        <Pressable onPress={()=>go("/studio")} style={s.topNavItem}><Ionicons name="cube-outline" size={15} color="#AFA0C0"/><Text style={s.topLink}>제작 스튜디오</Text></Pressable>
        <Pressable onPress={()=>go("/community")} style={s.topNavItem}><Ionicons name="people-outline" size={15} color="#AFA0C0"/><Text style={s.topLink}>커뮤니티</Text></Pressable>
        <Pressable onPress={()=>go("/friends")} style={s.topNavItem}><Ionicons name="person-add-outline" size={15} color="#AFA0C0"/><Text style={s.topLink}>친구</Text></Pressable>
        <Pressable onPress={()=>go("/market")} style={s.topNavItem}><Ionicons name="storefront-outline" size={15} color="#AFA0C0"/><Text style={s.topLink}>마켓</Text></Pressable>
        <Pressable onPress={()=>go("/avatar")} style={s.topNavItem}><Ionicons name="person-circle-outline" size={15} color="#AFA0C0"/><Text style={s.topLink}>아바타</Text></Pressable>
        <Pressable onPress={()=>go("/wallet")} style={s.topNavItem}><Ionicons name="wallet-outline" size={15} color="#AFA0C0"/><Text style={s.topLink}>LC 지갑</Text></Pressable>
      </View>}
      <View style={s.topRight}>
        {!compact && <Pressable style={s.downloadLink} onPress={()=>go("/download")}><Ionicons name="download-outline" size={17} color="#C8B9DA"/><Text style={s.downloadText}>앱 다운로드</Text></Pressable>}
        <Pressable style={[s.loginButton,s.topNavItem]} onPress={()=>go("/wallet")}><Ionicons name="wallet-outline" size={15} color="#E1D6EA"/><Text style={s.loginText}>LC 지갑</Text></Pressable>
        <Pressable style={[s.loginButton,s.topNavItem]} onPress={()=>go("/account")}><Ionicons name="person-circle-outline" size={16} color="#E1D6EA"/><Text style={s.loginText}>내 계정</Text></Pressable>
        <Pressable style={[s.loginButton,s.topNavItem]} onPress={()=>go("/auth")}><Ionicons name="log-in-outline" size={16} color="#E1D6EA"/><Text style={s.loginText}>로그인</Text></Pressable>
        <Pressable style={[s.joinButton,s.topNavItem]} onPress={()=>go("/auth")}><Ionicons name="rocket-outline" size={15} color="#21152E"/><Text style={s.joinText}>무료로 시작</Text></Pressable>
      </View>
    </View>

    <View style={s.body}>
      {!compact && <View style={s.sidebar}>
        <Text style={s.sideLabel}>DISCOVER</Text>
        <Pressable style={s.sideItemActive}><Ionicons name="compass" size={19} color="#D9C1FF"/><Text style={s.sideActiveText}>홈</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>setCategory("전체")}><Ionicons name="flame-outline" size={19} color="#92889F"/><Text style={s.sideText}>지금 둘러보기</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>setCategory("소셜")}><Ionicons name="people-outline" size={19} color="#92889F"/><Text style={s.sideText}>소셜 월드</Text></Pressable>
        <View style={s.sideDivider}/>
        <Text style={s.sideLabel}>CREATE</Text>
        <Pressable style={s.sideItem} onPress={()=>go("/studio")}><Ionicons name="cube-outline" size={19} color="#92889F"/><Text style={s.sideText}>Studio 열기</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/community")}><Ionicons name="chatbubbles-outline" size={19} color="#92889F"/><Text style={s.sideText}>크리에이터</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/friends")}><Ionicons name="people-outline" size={19} color="#92889F"/><Text style={s.sideText}>친구</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/market")}><Ionicons name="storefront-outline" size={19} color="#92889F"/><Text style={s.sideText}>크리에이터 마켓</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/avatar")}><Ionicons name="person-circle-outline" size={19} color="#92889F"/><Text style={s.sideText}>아바타 스튜디오</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/wallet")}><Ionicons name="wallet-outline" size={19} color="#92889F"/><Text style={s.sideText}>LC 지갑</Text></Pressable>
        <View style={s.sidebarBottom}>
          <View style={s.sidebarPromo}><Ionicons name="rocket-outline" size={22} color="#D2B3FF"/><Text style={s.promoTitle}>너의 세계를 시작해</Text><Text style={s.promoBody}>아이디어를 월드로 만들어 보세요.</Text><Pressable onPress={()=>go("/studio")} style={s.promoButton}><Text style={s.promoButtonText}>만들기 시작</Text></Pressable></View>
          <Text style={s.sideFoot}>LANTERN © 2026</Text>
        </View>
      </View>}

      <ScrollView style={s.mainScroll} contentContainerStyle={s.mainContent} showsVerticalScrollIndicator={false}>
        <View style={s.welcomeRow}><View><Text style={s.welcomeEyebrow}>YOUR NEXT WORLD STARTS HERE</Text><Text style={s.welcomeTitle}>새로운 세계를 발견해 보세요.</Text></View><View style={s.onlinePill}><View style={s.statusDot}/><Text style={s.onlineText}>LANTERN BETA</Text></View></View>

        <View style={[s.feature,{minHeight:compact?390:340}]}>
          <View style={s.featureCopy}>
            <View style={s.featureBadge}><Ionicons name="sparkles" size={13} color="#DCC8FF"/><Text style={s.featureBadgeText}>LANTERN FEATURED</Text></View>
            <Text style={s.featureTitle}>플레이할 세계는 무한하고,{"\n"}만들 수 있는 건 더 많아.</Text>
            <Text style={s.featureDesc}>새로운 월드를 탐험하고, 친구들과 만나고,{"\n"}네가 상상한 공간을 직접 만들어 보세요.</Text>
            <View style={s.featureActions}>
              <Pressable style={s.featurePrimary} onPress={()=>go("/studio")}><Text style={s.featurePrimaryText}>월드 만들기</Text><Ionicons name="arrow-forward" size={16} color="#1C1328"/></Pressable>
              <Pressable style={s.featureSecondary} onPress={()=>go("/download")}><Text style={s.featureSecondaryText}>LANTERN 앱</Text></Pressable>
            </View>
          </View>
          <View style={s.featureVisual}>
            <View style={s.featureHalo}/><View style={s.featureCubeBack}/><View style={s.featureCube}><Ionicons name="aperture" size={compact?76:112} color="#EADFFF"/></View>
            <View style={s.featureFloat}><Ionicons name="sparkles" size={18} color="#F4D9A4"/><Text style={s.featureFloatText}>CREATE YOUR WORLD</Text></View>
          </View>
          <Text style={s.featureIndex}>01 / DISCOVER</Text>
        </View>

        <View style={s.searchBar}>
          <Ionicons name="search" size={20} color="#9C91AA"/>
          <TextInput value={query} onChangeText={setQuery} placeholder="월드, 장르 또는 키워드 검색" placeholderTextColor="#81778E" style={s.searchInput}/>
          {query.length>0 ? <Pressable onPress={()=>setQuery("")}><Ionicons name="close-circle" size={19} color="#8E829D"/></Pressable> : <Text style={s.searchHint}>SEARCH</Text>}
        </View>

        <View style={s.categoryBlock}>
          <SectionTitle eyebrow="FIND YOUR VIBE" title="관심 있는 장르를 골라보세요"/>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.categoryList}>
            {categories.map(c=><Pressable key={c.name} onPress={()=>setCategory(c.name)} style={[s.categoryPill,category===c.name&&s.categoryPillActive]}>
              <Ionicons name={c.icon as never} size={16} color={category===c.name?"#EADFFF":"#9C91AA"}/>
              <Text style={[s.categoryText,category===c.name&&s.categoryTextActive]}>{c.name}</Text>
            </Pressable>)}
          </ScrollView>
        </View>

        <View style={s.worldSection}>
          <SectionTitle eyebrow="PICKED FOR YOU" title="지금 만나볼 월드" more="전체 보기" onMore={()=>setCategory("전체")}/>
          <View style={s.worldGrid}>
            {filtered.map((w,i)=><Pressable key={w.id} onPress={()=>go("/play?id="+encodeURIComponent(w.id))} style={[s.worldCard,{width:columns===1?"100%":columns===2?"48.5%":columns===3?"31.8%":"23.8%"}]}>
              <Artwork world={w}/>
              <View style={s.worldMeta}>
                <View style={s.worldNameRow}><Text style={s.worldName}>{w.title}</Text><Ionicons name="ellipsis-horizontal" size={18} color="#887E96"/></View>
                <Text style={s.worldSubtitle}>{w.subtitle}</Text>
                <View style={s.worldFoot}><View style={s.genreBadge}><Text style={s.genreBadgeText}>{w.genre}</Text></View><Text style={s.comingSoon}>지금 플레이하기 ›</Text></View>
              </View>
            </Pressable>)}
          </View>
          {loadingGames&&<View style={s.empty}><ActivityIndicator color="#B98AFF"/><Text style={s.emptyText}>공개된 월드를 불러오는 중...</Text></View>}
          {!loadingGames&&!!gamesError&&<View style={s.empty}><Ionicons name="cloud-offline-outline" size={30} color="#766B85"/><Text style={s.emptyText}>{gamesError}</Text><Pressable onPress={()=>loadGames()}><Text style={s.moreText}>다시 불러오기 ↻</Text></Pressable></View>}
          {!loadingGames&&!gamesError&&filtered.length===0&&<View style={s.empty}><Ionicons name="planet-outline" size={30} color="#766B85"/><Text style={s.emptyText}>{publishedGames.length===0?"아직 공개된 월드가 없어요. 첫 월드를 만들어 공개해 보세요.":"검색 결과가 없습니다."}</Text></View>}
        </View>

        <View style={s.creatorBanner}>
          <View style={s.creatorIcon}><Ionicons name="construct-outline" size={27} color="#D8C1FF"/></View>
          <View style={s.creatorCopy}><Text style={s.creatorEyebrow}>BUILT BY YOU</Text><Text style={s.creatorTitle}>다음 월드의 주인공은 바로 너야.</Text><Text style={s.creatorDesc}>LANTERN Studio에서 아이디어를 3D 공간으로 만들어 보세요.</Text></View>
          <Pressable style={s.creatorButton} onPress={()=>go("/studio")}><Text style={s.creatorButtonText}>Studio 열기</Text><Ionicons name="arrow-forward" size={16} color="#21152E"/></Pressable>
        </View>
        <View style={s.footer}><Brand/><Text style={s.footerCopy}>상상은 여기서 세계가 됩니다.</Text><View style={s.footerLinks}><Pressable onPress={()=>go("/community")}><Text style={s.footerLink}>커뮤니티</Text></Pressable><Pressable onPress={()=>go("/download")}><Text style={s.footerLink}>다운로드</Text></Pressable><Pressable onPress={()=>go("/studio")}><Text style={s.footerLink}>Studio</Text></Pressable><Pressable onPress={()=>go("/account")}><Text style={s.footerLink}>내 계정</Text></Pressable></View><Text style={s.copyright}>© 2026 LANTERN. ALL RIGHTS RESERVED.</Text></View>
      </ScrollView>
    </View>
    {compact&&<View style={s.mobileNav}>
      <Pressable style={s.mobileNavItem}><Ionicons name="compass" size={21} color="#D5BCFF"/><Text style={s.mobileActive}>둘러보기</Text></Pressable>
      <Pressable style={s.mobileNavItem} onPress={()=>go("/studio")}><Ionicons name="cube-outline" size={21} color="#8E849A"/><Text style={s.mobileText}>만들기</Text></Pressable>
      <Pressable style={s.mobileNavItem} onPress={()=>go("/community")}><Ionicons name="people-outline" size={21} color="#8E849A"/><Text style={s.mobileText}>커뮤니티</Text></Pressable>
      <Pressable style={s.mobileNavItem} onPress={()=>go("/friends")}><Ionicons name="person-add-outline" size={21} color="#8E849A"/><Text style={s.mobileText}>친구</Text></Pressable>
      <Pressable style={s.mobileNavItem} onPress={()=>go("/market")}><Ionicons name="storefront-outline" size={21} color="#8E849A"/><Text style={s.mobileText}>마켓</Text></Pressable>
      <Pressable style={s.mobileNavItem} onPress={()=>go("/download")}><Ionicons name="download-outline" size={21} color="#8E849A"/><Text style={s.mobileText}>앱</Text></Pressable>
    </View>}
  </SafeAreaView>;
}

const compact = false;
const s=StyleSheet.create({
safe:{flex:1,backgroundColor:"#0D0B12"},
topbar:{height:68,paddingHorizontal:26,borderBottomWidth:1,borderBottomColor:"#282230",flexDirection:"row",alignItems:"center",justifyContent:"space-between",backgroundColor:"#100D16",gap:20},
brand:{flexDirection:"row",alignItems:"center",gap:10},brandMark:{width:34,height:34,borderRadius:11,backgroundColor:"#342347",borderWidth:1,borderColor:"#73549B",alignItems:"center",justifyContent:"center"},brandName:{color:"#F5F0FC",fontSize:17,fontWeight:"900",letterSpacing:3},
topLinks:{flex:1,flexDirection:"row",alignItems:"center",gap:20,marginLeft:34},topNavItem:{flexDirection:"row",alignItems:"center",gap:7},topLink:{color:"#A59AAD",fontSize:13,fontWeight:"700"},topLinkActive:{height:68,justifyContent:"center",borderBottomWidth:2,borderBottomColor:"#B78DEB",paddingHorizontal:4},topLinkActiveText:{color:"#E9D9FF",fontSize:13,fontWeight:"900"},topRight:{flexDirection:"row",alignItems:"center",gap:14},downloadLink:{flexDirection:"row",alignItems:"center",gap:7,paddingHorizontal:8},downloadText:{color:"#C8BBD4",fontSize:12,fontWeight:"700"},loginButton:{paddingHorizontal:12,paddingVertical:10},loginText:{color:"#E1D6EA",fontSize:12,fontWeight:"800"},joinButton:{backgroundColor:"#D4B6F5",paddingHorizontal:17,paddingVertical:11,borderRadius:9},joinText:{color:"#21152E",fontSize:12,fontWeight:"900"},
body:{flex:1,flexDirection:"row"},sidebar:{width:224,borderRightWidth:1,borderRightColor:"#282230",paddingHorizontal:17,paddingTop:27,paddingBottom:18,backgroundColor:"#100D16"},sideLabel:{color:"#746B7E",fontSize:9,fontWeight:"900",letterSpacing:2,marginHorizontal:12,marginBottom:12,marginTop:10},sideItem:{height:43,borderRadius:9,flexDirection:"row",alignItems:"center",gap:13,paddingHorizontal:12,marginBottom:4},sideItemActive:{height:43,borderRadius:9,flexDirection:"row",alignItems:"center",gap:13,paddingHorizontal:12,marginBottom:4,backgroundColor:"#30213F"},sideText:{color:"#A69BAF",fontSize:12,fontWeight:"700"},sideActiveText:{color:"#E9D9FF",fontSize:12,fontWeight:"900"},sideDivider:{height:1,backgroundColor:"#2B2433",marginVertical:17},sidebarBottom:{marginTop:"auto"},sidebarPromo:{backgroundColor:"#21182D",borderWidth:1,borderColor:"#49365D",borderRadius:13,padding:14},promoTitle:{color:"#F0E6FB",fontSize:13,fontWeight:"900",marginTop:12},promoBody:{color:"#A99DB4",fontSize:10,lineHeight:16,marginTop:5},promoButton:{backgroundColor:"#D1B1F4",borderRadius:7,paddingVertical:9,alignItems:"center",marginTop:13},promoButtonText:{color:"#241731",fontSize:11,fontWeight:"900"},sideFoot:{color:"#5F5669",fontSize:9,letterSpacing:1,marginTop:18,marginLeft:4},
mainScroll:{flex:1},mainContent:{paddingHorizontal:widthPad(30),paddingTop:28,paddingBottom:65,maxWidth:1480,width:"100%",alignSelf:"center"},
welcomeRow:{flexDirection:"row",alignItems:"flex-end",justifyContent:"space-between",gap:12,marginBottom:22},welcomeEyebrow:{color:"#A78AC8",fontSize:9,fontWeight:"900",letterSpacing:2.4,marginBottom:7},welcomeTitle:{color:"#F4EFF9",fontSize:compactFont(25),fontWeight:"900",letterSpacing:-.6},onlinePill:{flexDirection:"row",alignItems:"center",gap:7,borderWidth:1,borderColor:"#3B3343",borderRadius:30,paddingHorizontal:11,paddingVertical:7},statusDot:{width:6,height:6,borderRadius:4,backgroundColor:"#B99BEB"},onlineText:{color:"#B9AEC5",fontSize:8,fontWeight:"900",letterSpacing:1.1},
feature:{backgroundColor:"#1D1728",borderWidth:1,borderColor:"#49365E",borderRadius:18,overflow:"hidden",padding:compact?23:34,flexDirection:"row",alignItems:"center",position:"relative",marginBottom:30},featureCopy:{flex:1,zIndex:2},featureBadge:{alignSelf:"flex-start",flexDirection:"row",alignItems:"center",gap:7,backgroundColor:"#3A2A4B",paddingHorizontal:10,paddingVertical:7,borderRadius:20,marginBottom:19},featureBadgeText:{color:"#DCC8FF",fontSize:9,fontWeight:"900",letterSpacing:1.3},featureTitle:{color:"#FBF8FF",fontSize:compact?26:36,fontWeight:"900",lineHeight:compact?34:45,letterSpacing:-1.1},featureDesc:{color:"#B5AABD",fontSize:compact?11:12,lineHeight:20,marginTop:12},featureActions:{flexDirection:"row",alignItems:"center",gap:10,marginTop:22,flexWrap:"wrap"},featurePrimary:{backgroundColor:"#D4B6F5",borderRadius:8,paddingHorizontal:15,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:10},featurePrimaryText:{color:"#21152E",fontSize:11,fontWeight:"900"},featureSecondary:{borderWidth:1,borderColor:"#6A567C",borderRadius:8,paddingHorizontal:15,paddingVertical:11},featureSecondaryText:{color:"#E5D8F0",fontSize:11,fontWeight:"800"},featureVisual:{width:compact?100:300,height:compact?200:260,alignItems:"center",justifyContent:"center",marginLeft:compact?0:10},featureHalo:{position:"absolute",width:compact?125:250,height:compact?125:250,borderRadius:200,backgroundColor:"#9E6BD2",opacity:.16},featureCubeBack:{position:"absolute",width:compact?80:145,height:compact?80:145,borderRadius:30,backgroundColor:"#704E93",transform:[{rotate:"35deg"}],opacity:.6},featureCube:{width:compact?82:148,height:compact?82:148,borderRadius:30,backgroundColor:"#62417F",borderWidth:1,borderColor:"#C8A4EC",alignItems:"center",justifyContent:"center",transform:[{rotate:"-12deg"}],shadowColor:"#C7A0F0",shadowOpacity:.4,shadowRadius:28,elevation:10},featureFloat:{position:"absolute",bottom:compact?8:19,right:compact?-4:0,backgroundColor:"#332541",borderWidth:1,borderColor:"#70568A",borderRadius:9,paddingHorizontal:10,paddingVertical:9,flexDirection:"row",alignItems:"center",gap:7},featureFloatText:{color:"#E7D7F7",fontSize:8,fontWeight:"900",letterSpacing:1},featureIndex:{position:"absolute",right:18,top:17,color:"#847393",fontSize:8,fontWeight:"900",letterSpacing:2},
searchBar:{height:52,backgroundColor:"#17131D",borderWidth:1,borderColor:"#38303F",borderRadius:10,flexDirection:"row",alignItems:"center",paddingHorizontal:15,gap:12,marginBottom:34},searchInput:{flex:1,color:"#F4EFF9",fontSize:12,paddingVertical:0},searchHint:{color:"#71677B",fontSize:8,fontWeight:"900",letterSpacing:1.5},
categoryBlock:{marginBottom:30},sectionHeading:{flexDirection:"row",alignItems:"flex-end",justifyContent:"space-between",marginBottom:16},sectionEyebrow:{color:"#A88BC8",fontSize:8,fontWeight:"900",letterSpacing:2,marginBottom:6},sectionTitle:{color:"#F3EEF8",fontSize:19,fontWeight:"900",letterSpacing:-.3},more:{flexDirection:"row",alignItems:"center",gap:3,paddingVertical:5},moreText:{color:"#A99BBE",fontSize:10,fontWeight:"800"},categoryList:{gap:9,paddingBottom:2},categoryPill:{height:38,flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:14,borderRadius:9,backgroundColor:"#17131D",borderWidth:1,borderColor:"#302A38"},categoryPillActive:{backgroundColor:"#342444",borderColor:"#765798"},categoryText:{color:"#A69BAF",fontSize:11,fontWeight:"800"},categoryTextActive:{color:"#EADFFF"},
worldSection:{marginBottom:34},worldGrid:{flexDirection:"row",flexWrap:"wrap",gap:14},worldCard:{backgroundColor:"#17131D",borderRadius:12,borderWidth:1,borderColor:"#302A38",overflow:"hidden",marginBottom:2},artwork:{height:166,overflow:"hidden",padding:13,justifyContent:"space-between",position:"relative"},artworkLarge:{height:230},artOrb:{position:"absolute",borderRadius:200},artTopline:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},artEyebrow:{color:"#FFFFFF99",fontSize:8,fontWeight:"900",letterSpacing:1.5},artCenter:{position:"absolute",left:0,right:0,top:35,bottom:26,alignItems:"center",justifyContent:"center"},planetRing:{position:"absolute",width:112,height:40,borderWidth:5,borderRadius:60,transform:[{rotate:"-25deg"}]},planetCore:{width:67,height:67,borderRadius:40,alignItems:"center",justifyContent:"center"},raceLine:{position:"absolute",width:180,height:4,transform:[{rotate:"-30deg"}],opacity:.65},castleBase:{position:"absolute",width:70,height:5,bottom:13,borderRadius:3,opacity:.7},voidRing:{position:"absolute",width:100,height:100,borderWidth:2,borderRadius:60,opacity:.5},voidRing2:{position:"absolute",width:70,height:70,borderWidth:2,borderRadius:50,opacity:.7},islandBase:{position:"absolute",width:95,height:15,bottom:14,borderRadius:50,opacity:.45},pixelDot:{position:"absolute",width:13,height:13,right:3,top:10},artBottom:{flexDirection:"row",alignItems:"flex-end",justifyContent:"space-between"},artTitle:{color:"#FFFFFF",fontSize:13,fontWeight:"900",letterSpacing:1.3},artGenre:{color:"#FFFFFFB0",fontSize:8,fontWeight:"900",letterSpacing:1.2},worldMeta:{padding:13},worldNameRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:5},worldName:{color:"#F4EFF8",fontSize:12,fontWeight:"900",letterSpacing:.6},worldSubtitle:{color:"#9D93A7",fontSize:10,marginTop:7,lineHeight:15,minHeight:30},worldFoot:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:11},genreBadge:{backgroundColor:"#2D2437",borderRadius:5,paddingHorizontal:8,paddingVertical:5},genreBadgeText:{color:"#C9B3E1",fontSize:9,fontWeight:"800"},comingSoon:{color:"#82768D",fontSize:9,fontWeight:"700"},disclaimer:{color:"#6F6678",fontSize:9,marginTop:14,lineHeight:15},empty:{padding:40,alignItems:"center",gap:10},emptyText:{color:"#A69BAF",fontSize:12},
creatorBanner:{backgroundColor:"#211A2B",borderWidth:1,borderColor:"#4B395E",borderRadius:14,padding:22,flexDirection:"row",alignItems:"center",gap:16,flexWrap:"wrap"},creatorIcon:{width:52,height:52,borderRadius:14,backgroundColor:"#3A2A4B",alignItems:"center",justifyContent:"center"},creatorCopy:{flex:1,minWidth:180},creatorEyebrow:{color:"#B99AD8",fontSize:8,fontWeight:"900",letterSpacing:2,marginBottom:5},creatorTitle:{color:"#F6F0FC",fontSize:17,fontWeight:"900"},creatorDesc:{color:"#A89DB2",fontSize:10,marginTop:5},creatorButton:{backgroundColor:"#D4B6F5",paddingHorizontal:15,paddingVertical:12,borderRadius:8,flexDirection:"row",alignItems:"center",gap:9},creatorButtonText:{color:"#21152E",fontSize:10,fontWeight:"900"},
footer:{alignItems:"center",paddingTop:38,paddingBottom:15,gap:11},footerCopy:{color:"#8D8298",fontSize:10},footerLinks:{flexDirection:"row",gap:22,marginTop:7},footerLink:{color:"#AFA2BD",fontSize:10,fontWeight:"700"},copyright:{color:"#5F5668",fontSize:8,letterSpacing:1.2,marginTop:10},
mobileNav:{height:64,borderTopWidth:1,borderTopColor:"#302A38",backgroundColor:"#100D16",flexDirection:"row",justifyContent:"space-around",alignItems:"center"},mobileNavItem:{alignItems:"center",gap:4},mobileText:{color:"#8E849A",fontSize:9,fontWeight:"700"},mobileActive:{color:"#D5BCFF",fontSize:9,fontWeight:"900"}
});
function widthPad(n:number){return n;}
function compactFont(n:number){return n;}
