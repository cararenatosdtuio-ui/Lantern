import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import VerifiedBadge from "../components/VerifiedBadge";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
type Game={
  id:string;title:string;description:string;genre:string;creator:string;
  creator_verified_at?:string|null;creator_role?:string;group_name?:string|null;group_verified_at?:string|null;verified_at?:string|null;source?:"demo"|"database";
};
type Profile={id:string;username:string;display_name?:string|null;role:string;verified_at?:string|null};
const accents=[
  {bg:"#DDE8FF",fg:"#365B9B",icon:"planet"},
  {bg:"#D8F2EA",fg:"#28765B",icon:"leaf"},
  {bg:"#FFE9D5",fg:"#9D592B",icon:"car-sport"},
  {bg:"#F2E2FF",fg:"#7447A8",icon:"aperture"},
  {bg:"#FFE1E7",fg:"#A94E69",icon:"heart"},
  {bg:"#FFF0C9",fg:"#926B15",icon:"cube"}
] as const;
const genres=[
  {label:"전체",value:"",icon:"apps"},
  {label:"어드벤처",value:"ADVENTURE",icon:"compass"},
  {label:"액션",value:"ACTION",icon:"flash"},
  {label:"레이싱",value:"RACING",icon:"car-sport"},
  {label:"시뮬레이션",value:"SIMULATION",icon:"business"},
  {label:"역할극",value:"ROLEPLAY",icon:"people"},
  {label:"퍼즐",value:"PUZZLE",icon:"extension-puzzle"}
] as const;

function Logo(){
  return <View style={s.logoWrap}>
    <View style={s.logoIcon}><Ionicons name="aperture" size={19} color="#FFFFFF"/></View>
    <Text style={s.logoText}>LANTERN</Text>
  </View>;
}

function NewbieMini(){
  return <View style={s.miniAvatar}>
    <View style={s.miniHead}/>
    <View style={s.miniArms}><View style={s.miniArm}/><View style={s.miniArm}/></View>
    <View style={s.miniTorso}/>
    <View style={s.miniLegs}><View style={s.miniLeg}/><View style={s.miniLeg}/></View>
  </View>;
}

function GameCard({game,index,onPress,compact}:{game:Game;index:number;onPress:()=>void;compact:boolean}){
  const art=accents[index%accents.length];
  return <Pressable style={[s.gameCard,compact&&s.gameCardCompact]} onPress={onPress}>
    <View style={[s.gameArt,{backgroundColor:art.bg}]}>
      <View style={s.artGlow}/>
      <Ionicons name={art.icon as never} size={54} color={art.fg}/>
      {(game.creator_verified_at||game.group_verified_at||game.verified_at||game.creator_role==="developer"||game.creator_role==="admin")&&<View style={s.gameVerified}><VerifiedBadge size={14}/><Text style={s.gameVerifiedText}>{game.group_verified_at?"인증 그룹": "인증 크리에이터"}</Text></View>}
      {game.source==="demo"&&<View style={s.demoTag}><Text style={s.demoTagText}>샘플</Text></View>}
    </View>
    <View style={s.gameInfo}>
      <Text style={s.gameTitle} numberOfLines={1}>{game.title}</Text>
      <Text style={s.gameDescription} numberOfLines={2}>{game.description||"크리에이터가 만든 월드"}</Text>
      <View style={s.creatorRow}>
        <View style={s.creatorAvatar}><Text style={s.creatorAvatarText}>{(game.creator||"L").slice(0,1).toUpperCase()}</Text></View>
        <Text style={s.creatorName} numberOfLines={1}>{game.group_name||("@"+(game.creator||"creator"))}</Text>
        {(game.creator_verified_at||game.group_verified_at||game.creator_role==="developer"||game.creator_role==="admin")&&<VerifiedBadge size={12}/>}
      </View>
      <View style={s.playRow}><Text style={s.genreTag}>{game.genre}</Text><View style={s.playLabel}><Ionicons name="play" size={11} color="#7852B7"/><Text style={s.playText}>플레이</Text></View></View>
    </View>
  </Pressable>;
}

export default function Home(){
  const router=useRouter();
  const {width}=useWindowDimensions();
  const compact=width<760;
  const wide=width>=1120;
  const [query,setQuery]=useState("");
  const [genre,setGenre]=useState("");
  const [games,setGames]=useState<Game[]>([]);
  const [profile,setProfile]=useState<Profile|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  const go=(path:string)=>router.push(path as never);
  const loadGames=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const response=await fetch(API+"/api/v1/games");
      const data=await response.json();
      if(!response.ok)throw new Error(data.message||data.error||"월드 목록을 불러오지 못했어요.");
      setGames((data.items||[]).map((x:any)=>({
        id:String(x.id),title:String(x.title||"이름 없는 월드"),
        description:String(x.description||""),genre:String(x.genre||"OTHER"),
        creator:String(x.creator||"creator"),
        creator_verified_at:x.creator_verified_at||null,creator_role:x.creator_role||"user",
        group_name:x.group_name||null,group_verified_at:x.group_verified_at||null,
        verified_at:x.verified_at||null,
        source:data.source==="demo"?"demo":"database"
      })));
    }catch(e:any){setError(e.message||"월드 목록을 불러오지 못했어요.");}
    finally{setLoading(false);}
  },[]);

  useEffect(()=>{loadGames();},[loadGames]);
  useEffect(()=>{
    let active=true;
    AsyncStorage.getItem("lantern.auth.token").then(async saved=>{
      if(!active)return;
      if(!saved){setProfile(null);return;}
      const response=await fetch(API+"/api/v1/me",{headers:{Authorization:"Bearer "+saved}});
      const data=await response.json();
      if(!response.ok)throw new Error(data.message||data.error||"계정을 불러오지 못했어요.");
      if(active)setProfile(data.user as Profile);
    }).catch(()=>{if(active)setProfile(null);});
    return()=>{active=false;};
  },[]);

  const filtered=useMemo(()=>games.filter(game=>{
    const matchesGenre=!genre||game.genre===genre;
    const q=query.trim().toLowerCase();
    return matchesGenre&&(!q||game.title.toLowerCase().includes(q)||game.description.toLowerCase().includes(q)||game.creator.toLowerCase().includes(q));
  }),[games,genre,query]);

  return <SafeAreaView style={s.safe}>
    <View style={s.topbar}>
      <Pressable onPress={()=>go("/")}><Logo/></Pressable>
      <View style={s.searchBox}>
        <Ionicons name="search" size={18} color="#A69BB5"/>
        <TextInput style={s.searchInput} value={query} onChangeText={setQuery} placeholder="게임과 크리에이터 검색" placeholderTextColor="#8B8792" returnKeyType="search"/>
        {query.length>0&&<Pressable onPress={()=>setQuery("")}><Ionicons name="close-circle" size={17} color="#9994A0"/></Pressable>}
      </View>
      <View style={s.topActions}>
        <Pressable style={s.topIconButton} onPress={()=>go("/wallet")}><Ionicons name="wallet-outline" size={19} color="#D8C9EE"/></Pressable>
        {profile?<Pressable style={s.accountButton} onPress={()=>go("/account")}>
          <View style={s.topAvatar}><Text style={s.topAvatarText}>{(profile.display_name||profile.username).slice(0,1).toUpperCase()}</Text></View>
          {!compact&&<View><View style={s.topAccountNameRow}><Text style={s.topAccountName}>{profile.display_name||profile.username}</Text>{profile.verified_at&&<VerifiedBadge size={12}/>}</View><Text style={s.topHandle}>@{profile.username}</Text></View>}
        </Pressable>:<Pressable style={s.signIn} onPress={()=>go("/auth")}><Text style={s.signInText}>로그인</Text></Pressable>}
      </View>
    </View>

    <View style={s.appBody}>
      {!compact&&<View style={s.sidebar}>
        <Text style={s.sideHeading}>둘러보기</Text>
        <Pressable style={s.sideActive}><Ionicons name="home" size={19} color="#FFFFFF"/><Text style={s.sideActiveText}>홈</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>{setGenre("");setQuery("");}}><Ionicons name="compass-outline" size={19} color="#AAA0B4"/><Text style={s.sideText}>발견</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/friends")}><Ionicons name="people-outline" size={19} color="#686471"/><Text style={s.sideText}>친구</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/groups")}><Ionicons name="people-circle-outline" size={19} color="#686471"/><Text style={s.sideText}>그룹</Text></Pressable>
        <View style={s.sideDivider}/>
        <Text style={s.sideHeading}>내 콘텐츠</Text>
        <Pressable style={s.sideItem} onPress={()=>go("/avatar")}><Ionicons name="person-circle-outline" size={19} color="#686471"/><Text style={s.sideText}>아바타</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/codes")}><Ionicons name="gift-outline" size={19} color="#686471"/><Text style={s.sideText}>보상 코드</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/market")}><Ionicons name="shirt-outline" size={19} color="#686471"/><Text style={s.sideText}>마켓 / 보관함</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/account")}><Ionicons name="person-outline" size={19} color="#686471"/><Text style={s.sideText}>프로필</Text></Pressable>
        <View style={s.sideDivider}/>
        <Text style={s.sideHeading}>만들기</Text>
        <Pressable style={s.sideItem} onPress={()=>go("/studio")}><Ionicons name="cube-outline" size={19} color="#686471"/><Text style={s.sideText}>LANTERN Studio</Text></Pressable>
        <Pressable style={s.sideItem} onPress={()=>go("/community")}><Ionicons name="chatbubbles-outline" size={19} color="#686471"/><Text style={s.sideText}>커뮤니티</Text></Pressable>
        <View style={s.sidebarBottom}>
          <View style={s.sidebarBanner}><Ionicons name="sparkles" size={19} color="#8059C4"/><Text style={s.bannerTitle}>나만의 월드 만들기</Text><Text style={s.bannerText}>아이디어를 게임으로 만들어 보세요.</Text><Pressable style={s.bannerButton} onPress={()=>go("/studio")}><Text style={s.bannerButtonText}>Studio 시작</Text></Pressable></View>
          <Text style={s.copyright}>LANTERN © 2026</Text>
        </View>
      </View>}

      <ScrollView style={s.mainScroll} contentContainerStyle={s.mainContent} showsVerticalScrollIndicator={false}>
        {compact&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.mobileNav}>
          {[
            ["홈","home","/"],["친구","people-outline","/friends"],["그룹","people-circle-outline","/groups"],
            ["아바타","person-circle-outline","/avatar"],["코드","gift-outline","/codes"],["마켓","shirt-outline","/market"],["Studio","cube-outline","/studio"]
          ].map(([label,icon,path])=><Pressable key={path} style={s.mobileNavItem} onPress={()=>go(path)}><Ionicons name={icon as never} size={17} color="#C7BDD2"/><Text style={s.mobileNavText}>{label}</Text></Pressable>)}
        </ScrollView>}

        <View style={s.welcomeRow}>
          <View style={{flex:1}}>
            <Text style={s.overline}>WELCOME TO LANTERN</Text>
            <View style={s.greetingRow}><Text style={s.welcomeTitle}>{profile?(profile.display_name||profile.username)+"님, 반가워요!":"새로운 세계를 만나보세요."}</Text>{(profile?.verified_at||profile?.role==="developer"||profile?.role==="admin")&&<VerifiedBadge size={18}/>}</View>
            <Text style={s.welcomeSub}>플레이하고, 친구를 만나고, 나만의 게임을 만들어 보세요.</Text>
          </View>
          <Pressable style={s.refreshButton} onPress={loadGames}><Ionicons name="refresh" size={17} color="#C9B8E4"/><Text style={s.refreshText}>새로고침</Text></Pressable>
        </View>

        <View style={s.heroBanner}>
          <View style={s.heroTextWrap}>
            <View style={s.heroPill}><Ionicons name="sparkles" size={12} color="#EADFFF"/><Text style={s.heroPillText}>YOUR WORLD, YOUR RULES</Text></View>
            <Text style={[s.heroTitle,compact&&{fontSize:23,lineHeight:31}]}>플레이할 세계는 많고,{"\n"}만들 수 있는 건 더 많아.</Text>
            <Text style={s.heroDescription}>친구들과 모험을 시작하거나 직접 새로운 게임을 제작해 보세요.</Text>
            <View style={s.heroButtons}>
              <Pressable style={s.heroPrimary} onPress={()=>go("/studio")}><Text style={s.heroPrimaryText}>게임 만들기</Text><Ionicons name="arrow-forward" size={15} color="#FFFFFF"/></Pressable>
              <Pressable style={s.heroSecondary} onPress={()=>go("/groups")}><Text style={s.heroSecondaryText}>그룹 찾기</Text></Pressable>
            </View>
          </View>
          {!compact&&<View style={s.heroCharacter}>
            <View style={s.heroHalo}/>
            <NewbieMini/>
            <View style={s.heroFloat}><Ionicons name="game-controller" size={18} color="#EADFFF"/><Text style={s.heroFloatText}>READY TO PLAY</Text></View>
          </View>}
        </View>

        <View style={s.sectionHead}>
          <View><Text style={s.sectionEyebrow}>EXPLORE EXPERIENCES</Text><Text style={s.sectionTitle}>장르별로 둘러보기</Text></View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.genreList}>
          {genres.map(item=><Pressable key={item.value||"all"} onPress={()=>setGenre(item.value)} style={[s.genreChip,genre===item.value&&s.genreChipActive]}>
            <Ionicons name={item.icon as never} size={15} color={genre===item.value?"#FFFFFF":"#6F6A78"}/>
            <Text style={[s.genreText,genre===item.value&&s.genreTextActive]}>{item.label}</Text>
          </Pressable>)}
        </ScrollView>

        <View style={s.sectionHead}>
          <View><Text style={s.sectionEyebrow}>PICKED FOR YOU</Text><Text style={s.sectionTitle}>{query?"검색 결과":"추천 월드"}</Text></View>
          <Text style={s.resultCount}>{filtered.length}개</Text>
        </View>

        {loading?<View style={s.stateBox}><ActivityIndicator color="#8059C4"/><Text style={s.stateText}>월드를 불러오는 중...</Text></View>:
          error?<View style={s.stateBox}><Ionicons name="cloud-offline-outline" size={28} color="#A5A0AB"/><Text style={s.stateText}>{error}</Text><Pressable onPress={loadGames}><Text style={s.retryText}>다시 시도</Text></Pressable></View>:
          filtered.length>0?<View style={s.gameGrid}>
            {filtered.map((game,index)=><GameCard key={game.id} game={game} index={index} compact={compact} onPress={()=>go("/play?id="+encodeURIComponent(game.id))}/>)}
          </View>:<View style={s.emptyBox}>
            <View style={s.emptyIcon}><Ionicons name="game-controller-outline" size={30} color="#8059C4"/></View>
            <Text style={s.emptyTitle}>{games.length===0?"아직 공개된 게임이 없어요.":"검색 결과가 없어요."}</Text>
            <Text style={s.stateText}>{games.length===0?"첫 월드를 만들고 LANTERN에 공개해 보세요.":"다른 검색어나 장르를 선택해 보세요."}</Text>
            {games.length===0&&<Pressable style={s.emptyButton} onPress={()=>go("/studio")}><Text style={s.emptyButtonText}>첫 게임 만들기</Text></Pressable>}
          </View>}

        <View style={s.sectionHead}><View><Text style={s.sectionEyebrow}>MAKE IT YOURS</Text><Text style={s.sectionTitle}>내 LANTERN 공간</Text></View></View>
        <View style={s.shortcutGrid}>
          <Pressable style={s.shortcutCard} onPress={()=>go("/avatar")}><View style={[s.shortcutIcon,{backgroundColor:"#FFF0D8"}]}><Ionicons name="person" size={22} color="#AC7329"/></View><Text style={s.shortcutTitle}>아바타 꾸미기</Text><Text style={s.shortcutDesc}>뉴비 캐릭터에서 시작해 나만의 스타일을 만들어 보세요.</Text><Text style={s.shortcutLink}>아바타 열기 ›</Text></Pressable>
          <Pressable style={s.shortcutCard} onPress={()=>go("/friends")}><View style={[s.shortcutIcon,{backgroundColor:"#DDF2EA"}]}><Ionicons name="people" size={22} color="#307D5C"/></View><Text style={s.shortcutTitle}>친구 만나기</Text><Text style={s.shortcutDesc}>플레이어를 검색하고 친구 요청을 주고받으세요.</Text><Text style={s.shortcutLink}>친구 찾기 ›</Text></Pressable>
          <Pressable style={s.shortcutCard} onPress={()=>go("/groups")}><View style={[s.shortcutIcon,{backgroundColor:"#EAE2FB"}]}><Ionicons name="people-circle" size={22} color="#7551B3"/></View><Text style={s.shortcutTitle}>그룹 만들기</Text><Text style={s.shortcutDesc}>크리에이터들과 모여 그룹 월드를 함께 제작하세요.</Text><Text style={s.shortcutLink}>그룹 보기 ›</Text></Pressable>
          <Pressable style={s.shortcutCard} onPress={()=>go("/market")}><View style={[s.shortcutIcon,{backgroundColor:"#DDEBFF"}]}><Ionicons name="shirt" size={22} color="#3868A9"/></View><Text style={s.shortcutTitle}>마켓과 보관함</Text><Text style={s.shortcutDesc}>아이템을 둘러보고 내 인벤토리를 관리하세요.</Text><Text style={s.shortcutLink}>마켓 열기 ›</Text></Pressable>
        </View>

        {profile&&<View style={s.profileStrip}>
          <View style={s.profileStripAvatar}><Text style={s.profileStripLetter}>{(profile.display_name||profile.username).slice(0,1).toUpperCase()}</Text></View>
          <View style={{flex:1}}><View style={s.topAccountNameRow}><Text style={s.profileStripName}>{profile.display_name||profile.username}</Text>{profile.verified_at&&<VerifiedBadge size={14}/>}</View><Text style={s.topHandle}>@{profile.username}</Text></View>
          <Pressable onPress={()=>go("/account")} style={s.profileStripButton}><Text style={s.profileStripButtonText}>프로필 보기</Text></Pressable>
        </View>}
        <Text style={s.footer}>LANTERN · CREATE YOUR OWN WORLD</Text>
      </ScrollView>
    </View>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:"#090810"},
  topbar:{height:62,backgroundColor:"#100D17",borderBottomWidth:1,borderColor:"#282235",paddingHorizontal:16,flexDirection:"row",alignItems:"center",gap:20},
  logoWrap:{flexDirection:"row",alignItems:"center",gap:9},logoIcon:{width:34,height:34,borderRadius:11,backgroundColor:"#8158C5",alignItems:"center",justifyContent:"center"},logoText:{fontSize:16,fontWeight:"900",letterSpacing:1.2,color:"#F8F5FF"},
  searchBox:{height:39,flex:1,maxWidth:560,backgroundColor:"#1A1523",borderWidth:1,borderColor:"#342744",borderRadius:10,paddingHorizontal:12,flexDirection:"row",alignItems:"center",gap:9},
  searchInput:{flex:1,minWidth:0,color:"#F4EFF9",fontSize:12},
  topActions:{flexDirection:"row",alignItems:"center",gap:12,marginLeft:"auto"},
  topIconButton:{width:36,height:36,borderRadius:10,backgroundColor:"#211A2B",alignItems:"center",justifyContent:"center"},
  accountButton:{flexDirection:"row",alignItems:"center",gap:8},topAvatar:{width:34,height:34,borderRadius:12,backgroundColor:"#493461",alignItems:"center",justifyContent:"center"},topAvatarText:{color:"#F0E5FF",fontWeight:"900"},
  topAccountNameRow:{flexDirection:"row",alignItems:"center"},topAccountName:{fontSize:11,fontWeight:"900",color:"#F1ECF8"},topHandle:{fontSize:9,color:"#968BA3",marginTop:2},
  signIn:{backgroundColor:"#8158C5",paddingHorizontal:16,paddingVertical:10,borderRadius:9},signInText:{color:"#FFFFFF",fontSize:11,fontWeight:"900"},
  appBody:{flex:1,flexDirection:"row",backgroundColor:"#090810"},
  sidebar:{width:220,backgroundColor:"#100D17",borderRightWidth:1,borderColor:"#282235",padding:15},
  sideHeading:{color:"#82788F",fontSize:9,fontWeight:"900",letterSpacing:1.1,marginTop:16,marginBottom:8,paddingHorizontal:9},
  sideActive:{height:43,borderRadius:9,backgroundColor:"#8058C5",flexDirection:"row",alignItems:"center",gap:12,paddingHorizontal:12},
  sideActiveText:{color:"#FFFFFF",fontSize:12,fontWeight:"900"},
  sideItem:{height:43,borderRadius:9,flexDirection:"row",alignItems:"center",gap:12,paddingHorizontal:12,marginTop:2},
  sideText:{color:"#B9B0C5",fontSize:11,fontWeight:"700"},
  sideDivider:{height:1,backgroundColor:"#282235",marginVertical:9},
  sidebarBottom:{marginTop:"auto"},sidebarBanner:{backgroundColor:"#211A2B",borderWidth:1,borderColor:"#382B4A",borderRadius:12,padding:13},bannerTitle:{color:"#F0E9F8",fontSize:11,fontWeight:"900",marginTop:9},bannerText:{color:"#A49BAF",fontSize:9,lineHeight:15,marginTop:4},bannerButton:{backgroundColor:"#34264A",borderWidth:1,borderColor:"#584271",borderRadius:8,padding:9,alignItems:"center",marginTop:11},bannerButtonText:{color:"#E5D6FA",fontSize:10,fontWeight:"900"},copyright:{fontSize:8,color:"#746B80",marginTop:20,textAlign:"center"},
  mainScroll:{flex:1,backgroundColor:"#090810"},mainContent:{width:"100%",maxWidth:1280,alignSelf:"center",padding:20,paddingBottom:55},
  mobileNav:{gap:8,paddingBottom:18},mobileNavItem:{flexDirection:"row",alignItems:"center",gap:6,backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",paddingHorizontal:13,paddingVertical:9,borderRadius:10},mobileNavText:{fontSize:10,color:"#C7BDD2",fontWeight:"800"},
  welcomeRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:18},overline:{color:"#B98AFF",fontSize:9,fontWeight:"900",letterSpacing:1.7},greetingRow:{flexDirection:"row",alignItems:"center",gap:6,flexWrap:"wrap"},welcomeTitle:{fontSize:24,fontWeight:"900",color:"#F7F3FC",marginTop:5},welcomeSub:{fontSize:11,color:"#9B92A6",marginTop:5},refreshButton:{flexDirection:"row",alignItems:"center",gap:6,paddingHorizontal:11,paddingVertical:9,backgroundColor:"#211A2B",borderWidth:1,borderColor:"#3B2E4C",borderRadius:9},refreshText:{fontSize:9,color:"#D8C9EE",fontWeight:"800"},
  heroBanner:{backgroundColor:"#34264A",borderRadius:16,padding:25,flexDirection:"row",alignItems:"center",justifyContent:"space-between",overflow:"hidden",marginBottom:24,minHeight:220},
  heroTextWrap:{flex:1,maxWidth:640},heroPill:{flexDirection:"row",alignItems:"center",gap:6,alignSelf:"flex-start",backgroundColor:"#FFFFFF1E",borderRadius:20,paddingHorizontal:10,paddingVertical:6},heroPillText:{fontSize:8,color:"#EADFFF",fontWeight:"900",letterSpacing:1},
  heroTitle:{fontSize:30,lineHeight:39,fontWeight:"900",color:"#FFFFFF",marginTop:14},heroDescription:{fontSize:11,lineHeight:18,color:"#D4C9E0",marginTop:8,maxWidth:460},
  heroButtons:{flexDirection:"row",alignItems:"center",gap:9,marginTop:17},heroPrimary:{flexDirection:"row",alignItems:"center",gap:8,backgroundColor:"#8D65D0",paddingHorizontal:15,paddingVertical:11,borderRadius:9},heroPrimaryText:{fontSize:10,color:"#FFFFFF",fontWeight:"900"},heroSecondary:{paddingHorizontal:14,paddingVertical:10,borderRadius:9,borderWidth:1,borderColor:"#87769C"},heroSecondaryText:{fontSize:10,color:"#F0E9F8",fontWeight:"800"},
  heroCharacter:{width:220,height:190,alignItems:"center",justifyContent:"center",position:"relative"},heroHalo:{position:"absolute",width:175,height:175,borderRadius:100,backgroundColor:"#9D7BD1",opacity:.22},heroFloat:{position:"absolute",right:-4,bottom:9,flexDirection:"row",alignItems:"center",gap:7,backgroundColor:"#514166",borderWidth:1,borderColor:"#7B6598",paddingHorizontal:10,paddingVertical:8,borderRadius:9},heroFloatText:{fontSize:8,color:"#EDE5F6",fontWeight:"900",letterSpacing:1},
  miniAvatar:{width:100,height:138,alignItems:"center",justifyContent:"center"},miniHead:{position:"absolute",top:4,width:43,height:43,borderRadius:5,backgroundColor:"#F2C94C",zIndex:2},miniArms:{position:"absolute",top:52,width:86,flexDirection:"row",justifyContent:"space-between"},miniArm:{width:17,height:47,backgroundColor:"#F2C94C",borderRadius:3},miniTorso:{position:"absolute",top:49,width:51,height:48,borderRadius:3,backgroundColor:"#3478C9",zIndex:1},miniLegs:{position:"absolute",top:96,width:51,flexDirection:"row",justifyContent:"space-between"},miniLeg:{width:23,height:36,backgroundColor:"#31965B",borderRadius:3},
  sectionHead:{flexDirection:"row",justifyContent:"space-between",alignItems:"flex-end",marginTop:4,marginBottom:12},sectionEyebrow:{color:"#938D9B",fontSize:8,fontWeight:"900",letterSpacing:1.4},sectionTitle:{color:"#F1ECF8",fontSize:18,fontWeight:"900",marginTop:4},resultCount:{fontSize:10,color:"#9B92A6",fontWeight:"800"},
  genreList:{gap:8,paddingBottom:18},genreChip:{flexDirection:"row",alignItems:"center",gap:7,paddingHorizontal:13,paddingVertical:10,borderRadius:9,borderWidth:1,borderColor:"#3B3248",backgroundColor:"#17131F"},genreChipActive:{backgroundColor:"#8058C5",borderColor:"#8058C5"},genreText:{fontSize:10,color:"#B9B0C5",fontWeight:"800"},genreTextActive:{color:"#FFFFFF"},
  gameGrid:{flexDirection:"row",flexWrap:"wrap",gap:13},
  gameCard:{width:"31.7%",minWidth:205,maxWidth:340,backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:13,overflow:"hidden",marginBottom:3},gameCardCompact:{width:"100%",maxWidth:"100%"},
  gameArt:{height:148,alignItems:"center",justifyContent:"center",position:"relative",overflow:"hidden"},artGlow:{position:"absolute",width:140,height:140,borderRadius:80,backgroundColor:"#FFFFFF",opacity:.12,right:-40,top:-54},
  gameVerified:{position:"absolute",left:9,bottom:8,flexDirection:"row",alignItems:"center",gap:4,backgroundColor:"#211A2BEE",borderRadius:7,paddingHorizontal:7,paddingVertical:4},gameVerifiedText:{color:"#E4D9F2",fontSize:8,fontWeight:"900"},demoTag:{position:"absolute",right:9,top:9,backgroundColor:"#211A2BEE",paddingHorizontal:7,paddingVertical:4,borderRadius:6},demoTagText:{color:"#D4C7E4",fontSize:8,fontWeight:"900"},
  gameInfo:{padding:11},gameTitle:{color:"#F2EDF8",fontSize:12,fontWeight:"900"},gameDescription:{color:"#9A91A5",fontSize:9,lineHeight:14,minHeight:28,marginTop:4},
  creatorRow:{flexDirection:"row",alignItems:"center",gap:5,marginTop:9},creatorAvatar:{width:20,height:20,borderRadius:7,backgroundColor:"#382B4A",alignItems:"center",justifyContent:"center"},creatorAvatarText:{fontSize:8,fontWeight:"900",color:"#D0B6F1"},creatorName:{color:"#AAA0B4",fontSize:8,flexShrink:1},
  playRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:10},genreTag:{color:"#B6ADC0",fontSize:8,backgroundColor:"#211A2B",paddingHorizontal:7,paddingVertical:4,borderRadius:5},playLabel:{flexDirection:"row",alignItems:"center",gap:4},playText:{color:"#C8A9F1",fontSize:9,fontWeight:"900"},
  stateBox:{alignItems:"center",justifyContent:"center",gap:10,padding:28,backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:13},stateText:{color:"#9A91A5",fontSize:10,textAlign:"center",lineHeight:17},retryText:{color:"#C8A9F1",fontSize:10,fontWeight:"900"},
  emptyBox:{alignItems:"center",justifyContent:"center",padding:30,backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:13},emptyIcon:{width:58,height:58,borderRadius:18,backgroundColor:"#2A2038",alignItems:"center",justifyContent:"center",marginBottom:12},emptyTitle:{fontSize:14,fontWeight:"900",color:"#F2EDF8",marginBottom:5},emptyButton:{backgroundColor:"#8058C5",borderRadius:9,paddingHorizontal:16,paddingVertical:11,marginTop:13},emptyButtonText:{color:"#FFFFFF",fontSize:10,fontWeight:"900"},
  shortcutGrid:{flexDirection:"row",flexWrap:"wrap",gap:11},shortcutCard:{flexGrow:1,width:"48%",minWidth:175,backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:13,padding:14},shortcutIcon:{width:42,height:42,borderRadius:13,alignItems:"center",justifyContent:"center"},shortcutTitle:{fontSize:12,color:"#F0EAF7",fontWeight:"900",marginTop:11},shortcutDesc:{fontSize:9,color:"#9A91A5",lineHeight:15,marginTop:5,minHeight:30},shortcutLink:{fontSize:9,color:"#C8A9F1",fontWeight:"900",marginTop:10},
  profileStrip:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:13,padding:12,marginTop:18,flexDirection:"row",alignItems:"center",gap:10},profileStripAvatar:{width:37,height:37,borderRadius:12,backgroundColor:"#382B4A",alignItems:"center",justifyContent:"center"},profileStripLetter:{color:"#D0B6F1",fontWeight:"900"},profileStripName:{color:"#F2EDF8",fontSize:11,fontWeight:"900"},profileStripButton:{backgroundColor:"#2A2038",paddingHorizontal:12,paddingVertical:8,borderRadius:8},profileStripButtonText:{color:"#C8A9F1",fontSize:9,fontWeight:"900"},
  footer:{color:"#746B80",fontSize:8,textAlign:"center",letterSpacing:1,marginTop:28,marginBottom:10}
});
