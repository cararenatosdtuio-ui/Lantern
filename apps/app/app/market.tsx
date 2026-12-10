import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API = process.env.EXPO_PUBLIC_API_URL || "https://lantern-api-tir3.onrender.com";
type Item = { id:string; title:string; description:string; item_type:string; price_lc:number; creator:string; status?:string };
type InventoryItem = { id:string; title:string; description:string; item_type:string; purchase_price_lc:number; acquired_at:string };

const typeLabel:Record<string,string>={avatar_item:"아바타 아이템",game_pass:"게임 패스",world_asset:"월드 에셋"};

export default function MarketScreen(){
  const router=useRouter();
  const [token,setToken]=useState("");
  const [balance,setBalance]=useState<number|null>(null);
  const [items,setItems]=useState<Item[]>([]);
  const [inventory,setInventory]=useState<InventoryItem[]>([]);
  const [tab,setTab]=useState<"market"|"inventory"|"create">("market");
  const [itemType,setItemType]=useState<"avatar_item"|"game_pass"|"world_asset">("world_asset");
  const [title,setTitle]=useState("");
  const [description,setDescription]=useState("");
  const [price,setPrice]=useState("50");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");

  const request=useCallback(async(path:string,method="GET",body?:unknown)=>{
    const response=await fetch(API+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
    const data=await response.json();
    if(!response.ok)throw new Error(data.message||data.error||"요청에 실패했어요.");
    return data;
  },[token]);

  const loadMarket=useCallback(async()=>{
    const data=await request("/api/v1/market/items");
    setItems(data.items||[]);
  },[request]);

  const loadAccount=useCallback(async(bearer=token)=>{
    if(!bearer)return;
    const [walletResponse,inventoryResponse]=await Promise.all([
      fetch(API+"/api/v1/wallet",{headers:{Authorization:"Bearer "+bearer}}),
      fetch(API+"/api/v1/me/inventory",{headers:{Authorization:"Bearer "+bearer}})
    ]);
    const wallet=await walletResponse.json();const owned=await inventoryResponse.json();
    if(!walletResponse.ok)throw new Error(wallet.message||wallet.error||"지갑을 불러오지 못했어요.");
    if(!inventoryResponse.ok)throw new Error(owned.message||owned.error||"보관함을 불러오지 못했어요.");
    setBalance(Number(wallet.balance)||0);setInventory(owned.items||[]);
  },[token]);

  const reload=useCallback(async()=>{
    setBusy(true);setError("");
    try{await loadMarket();if(token)await loadAccount(token);}
    catch(e:any){setError(e.message||"마켓을 불러오지 못했어요.");}
    finally{setBusy(false);}
  },[loadMarket,loadAccount,token]);

  useEffect(()=>{let active=true;AsyncStorage.getItem("lantern.auth.token").then(async saved=>{if(!active)return;setToken(saved||"");}).catch(()=>{});return()=>{active=false;};},[]);
  useEffect(()=>{reload();},[reload]);

  async function createAndPublish(){
    const parsed=Number(price);
    if(title.trim().length<2){setError("아이템 이름을 2자 이상 입력해 주세요.");return;}
    if(!Number.isSafeInteger(parsed)||parsed<0||parsed>100000000){setError("가격은 0 이상 정수 LC로 입력해 주세요.");return;}
    setBusy(true);setError("");
    try{
      const created=await request("/api/v1/market/items","POST",{title:title.trim(),description:description.trim(),itemType,priceLc:parsed});
      await request("/api/v1/market/items/"+created.item.id+"/publish","POST",{});
      setTitle("");setDescription("");setPrice("50");setTab("market");
      await reload();
      Alert.alert("마켓 게시 완료","아이템이 LANTERN 마켓에 공개됐어요.");
    }catch(e:any){setError(e.message||"아이템을 게시하지 못했어요.");}
    finally{setBusy(false);}
  }

  async function purchase(item:Item){
    if(!token){router.push("/auth" as never);return;}
    if(item.price_lc> (balance??0)){Alert.alert("LC가 부족해요","지갑에서 LC를 충전한 뒤 다시 구매해 주세요.");return;}
    setBusy(true);setError("");
    try{
      await request("/api/v1/market/items/"+item.id+"/purchase","POST",{});
      await reload();
      Alert.alert("구매 완료",item.title+" 아이템을 보관함에 추가했어요.");
    }catch(e:any){setError(e.message||"구매하지 못했어요.");}
    finally{setBusy(false);}
  }

  return <SafeAreaView style={s.safe}>
    <View style={s.header}><Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable><Text style={s.brand}>LANTERN <Text style={s.accent}>MARKET</Text></Text><Pressable onPress={()=>router.push("/wallet" as never)}><Text style={s.wallet}>{balance===null?"LC 지갑":balance.toLocaleString()+" LC"}</Text></Pressable></View>
    <ScrollView contentContainerStyle={s.content}>
      <Text style={s.eyebrow}>CREATOR ECONOMY</Text><Text style={s.title}>크리에이터 마켓</Text><Text style={s.subtitle}>크리에이터가 만든 아이템을 발견하고, 구매하고, 직접 판매해 보세요.</Text>
      <View style={s.tabs}>
        {([["market","마켓"],["inventory","내 보관함"],["create","아이템 등록"]] as const).map(([key,label])=><Pressable key={key} onPress={()=>setTab(key)} style={[s.tab,tab===key&&s.tabActive]}><Text style={[s.tabText,tab===key&&s.tabTextActive]}>{label}</Text></Pressable>)}
      </View>
      {tab==="market"&&<>
        {items.length===0&&!busy?<View style={s.empty}><Text style={s.emptyTitle}>아직 등록된 아이템이 없어요.</Text><Text style={s.note}>첫 번째 크리에이터 아이템을 등록해 보세요.</Text><Pressable style={s.primary} onPress={()=>setTab("create")}><Text style={s.primaryText}>아이템 등록하기</Text></Pressable></View>:<View style={s.grid}>
          {items.map(item=><View key={item.id} style={s.itemCard}>
            <View style={s.itemArt}><Text style={s.itemType}>{typeLabel[item.item_type]||"크리에이터 아이템"}</Text><Text style={s.itemGlyph}>{item.item_type==="avatar_item"?"✦":item.item_type==="game_pass"?"◆":"⬡"}</Text></View>
            <Text style={s.itemTitle}>{item.title}</Text><Text style={s.itemDescription}>{item.description||"LANTERN 크리에이터가 제작한 아이템"}</Text>
            <View style={s.itemFoot}><View><Text style={s.creator}>by {item.creator}</Text><Text style={s.price}>{Number(item.price_lc).toLocaleString()} LC</Text></View>
              <Pressable style={s.buy} onPress={()=>purchase(item)} disabled={busy||inventory.some(x=>x.id===item.id)}><Text style={s.buyText}>{inventory.some(x=>x.id===item.id)?"보유 중":item.price_lc===0?"무료 받기":"구매"}</Text></Pressable>
            </View>
          </View>)}
        </View>}
      </>}
      {tab==="inventory"&&<View style={s.panel}>
        <View style={s.row}><Text style={s.sectionTitle}>내 아이템</Text><Text style={s.note}>{inventory.length}개 보유</Text></View>
        {!token?<View style={s.empty}><Text style={s.note}>로그인하면 구매한 아이템을 확인할 수 있어요.</Text><Pressable style={s.primary} onPress={()=>router.push("/auth" as never)}><Text style={s.primaryText}>로그인</Text></Pressable></View>:inventory.length===0?<Text style={s.note}>아직 보유한 아이템이 없어요.</Text>:inventory.map(item=><View key={item.id} style={s.inventoryRow}><View style={s.inventoryIcon}><Text style={s.itemGlyphSmall}>✦</Text></View><View style={{flex:1}}><Text style={s.itemTitle}>{item.title}</Text><Text style={s.note}>{typeLabel[item.item_type]||"아이템"} · {Number(item.purchase_price_lc).toLocaleString()} LC</Text></View></View>)}
      </View>}
      {tab==="create"&&<View style={s.panel}>
        <Text style={s.sectionTitle}>새 아이템 등록</Text><Text style={s.note}>아이템을 등록하면 마켓에 공개하고 다른 사용자가 LC로 구매할 수 있어요.</Text>
        <Text style={s.fieldLabel}>아이템 종류</Text>
        <View style={s.typeChoices}>{([["world_asset","월드 에셋"],["avatar_item","아바타 아이템"],["game_pass","게임 패스"]] as const).map(([key,label])=><Pressable key={key} onPress={()=>setItemType(key)} style={[s.typeChoice,itemType===key&&s.typeChoiceActive]}><Text style={[s.typeChoiceText,itemType===key&&s.typeChoiceTextActive]}>{label}</Text></Pressable>)}</View>
        <Text style={s.fieldLabel}>아이템 이름</Text><TextInput value={title} onChangeText={setTitle} placeholder="예: 별빛 검" placeholderTextColor="#82788F" style={s.input} maxLength={120}/>
        <Text style={s.fieldLabel}>설명</Text><TextInput value={description} onChangeText={setDescription} placeholder="아이템에 대한 설명" placeholderTextColor="#82788F" style={[s.input,s.multiline]} multiline maxLength={1000}/>
        <Text style={s.fieldLabel}>가격 (LC)</Text><TextInput value={price} onChangeText={setPrice} placeholder="50" placeholderTextColor="#82788F" style={s.input} keyboardType="number-pad"/>
        <Pressable style={[s.primary,(!token||busy)&&s.disabled]} onPress={createAndPublish} disabled={!token||busy}><Text style={s.primaryText}>{busy?"등록 중...":"등록하고 마켓에 게시"}</Text></Pressable>
        {!token&&<Pressable onPress={()=>router.push("/auth" as never)}><Text style={s.link}>로그인 후 아이템을 등록할 수 있어요. 로그인하기 ›</Text></Pressable>}
      </View>}
      {!!error&&<Text style={s.error}>{error}</Text>}
      {busy&&<ActivityIndicator color="#B98AFF" style={{margin:16}}/>}
      <Pressable onPress={reload} style={s.refresh}><Text style={s.link}>마켓 새로고침 ↻</Text></Pressable>
      <Text style={s.footer}>LANTERN MARKET · CREATOR TO CREATOR</Text>
    </ScrollView>
  </SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#090810"},header:{height:64,paddingHorizontal:18,borderBottomWidth:1,borderColor:"#282235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},back:{color:"#BDA0F4",fontWeight:"800"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:1.5},accent:{color:"#B98AFF"},wallet:{color:"#DCC8FF",fontSize:11,fontWeight:"900"},
 content:{width:"100%",maxWidth:1050,alignSelf:"center",padding:20,paddingBottom:60},eyebrow:{color:"#B98AFF",fontSize:10,fontWeight:"900",letterSpacing:3,marginTop:12},title:{color:"#FFF",fontSize:33,fontWeight:"900",marginTop:8},subtitle:{color:"#A49BAF",marginTop:8,marginBottom:24,lineHeight:20},
 tabs:{flexDirection:"row",gap:7,marginBottom:18,flexWrap:"wrap"},tab:{paddingHorizontal:15,paddingVertical:11,borderRadius:9,backgroundColor:"#17131D",borderWidth:1,borderColor:"#33283F"},tabActive:{backgroundColor:"#342444",borderColor:"#765798"},tabText:{color:"#A69BAF",fontWeight:"800",fontSize:11},tabTextActive:{color:"#EADFFF"},
 grid:{flexDirection:"row",flexWrap:"wrap",gap:13},itemCard:{width:"48%",minWidth:240,flexGrow:1,backgroundColor:"#17131D",borderWidth:1,borderColor:"#33283F",borderRadius:13,padding:13},itemArt:{height:120,backgroundColor:"#282039",borderRadius:10,alignItems:"center",justifyContent:"center",position:"relative",marginBottom:13},itemType:{position:"absolute",left:10,top:10,color:"#BEA4DD",fontSize:9,fontWeight:"900"},itemGlyph:{fontSize:43,color:"#DCC7F8"},itemTitle:{color:"#FFF",fontSize:15,fontWeight:"900"},itemDescription:{color:"#92899F",fontSize:10,lineHeight:16,minHeight:32,marginTop:5},itemFoot:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:14,gap:8},creator:{color:"#8D829A",fontSize:9},price:{color:"#D7B8FF",fontSize:13,fontWeight:"900",marginTop:4},buy:{backgroundColor:"#A77BEA",paddingHorizontal:13,paddingVertical:9,borderRadius:8},buyText:{color:"#170F23",fontSize:10,fontWeight:"900"},
 panel:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:15,padding:18},sectionTitle:{color:"#F4EEFC",fontSize:17,fontWeight:"900",marginBottom:8},note:{color:"#92899F",fontSize:11,lineHeight:18},row:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:12},empty:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:14,padding:30,alignItems:"center"},emptyTitle:{color:"#F4EEFC",fontWeight:"900",fontSize:15,marginBottom:8},primary:{backgroundColor:"#A77BEA",padding:13,paddingHorizontal:18,borderRadius:9,alignItems:"center",marginTop:14},primaryText:{color:"#170F23",fontWeight:"900",fontSize:11},disabled:{opacity:.5},
 inventoryRow:{flexDirection:"row",alignItems:"center",gap:12,borderTopWidth:1,borderColor:"#30283B",paddingVertical:12},inventoryIcon:{width:38,height:38,borderRadius:10,backgroundColor:"#322443",alignItems:"center",justifyContent:"center"},itemGlyphSmall:{color:"#DCC7F8",fontSize:20},
 fieldLabel:{color:"#D8CCE5",fontSize:11,fontWeight:"800",marginTop:15,marginBottom:7},typeChoices:{flexDirection:"row",gap:7,flexWrap:"wrap"},typeChoice:{padding:10,borderRadius:8,borderWidth:1,borderColor:"#40324F",backgroundColor:"#100D17"},typeChoiceActive:{backgroundColor:"#342444",borderColor:"#B98AFF"},typeChoiceText:{color:"#A69BAF",fontSize:10,fontWeight:"800"},typeChoiceTextActive:{color:"#F0E2FF"},
 input:{backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3A3048",borderRadius:9,padding:13,color:"#FFF"},multiline:{minHeight:80,textAlignVertical:"top"},link:{color:"#C8A5F2",fontWeight:"900",fontSize:11,marginTop:12},refresh:{alignItems:"center",padding:15},error:{color:"#FF9999",marginTop:14},footer:{color:"#625B70",fontSize:9,textAlign:"center",letterSpacing:1,marginTop:25}
});
