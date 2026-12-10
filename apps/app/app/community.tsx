import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import VerifiedBadge from "../components/VerifiedBadge";

const API = process.env.EXPO_PUBLIC_API_URL || "https://lantern-api-tir3.onrender.com";
type Post = { id:string; body:string; created_at:string; author_id:string; username:string; display_name?:string; author_verified_at?:string|null; author_role?:string; comment_count:number };
type Comment = {id:string;body:string;created_at:string;author_id:string;username:string;display_name?:string};
export default function CommunityScreen(){
  const router=useRouter();
  const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [token,setToken]=useState(""); const [userId,setUserId]=useState("");
  const [posts,setPosts]=useState<Post[]>([]); const [body,setBody]=useState(""); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  const [expandedPost,setExpandedPost]=useState<string|null>(null); const [comments,setComments]=useState<Record<string,Comment[]>>({}); const [commentDrafts,setCommentDrafts]=useState<Record<string,string>>({}); const [commentBusy,setCommentBusy]=useState<string|null>(null);
  const request=useCallback(async(path:string,method="GET",payload?:unknown,bearer=token)=>{
    const response=await fetch(API+path,{method,headers:{"Content-Type":"application/json",...(bearer?{Authorization:"Bearer "+bearer}:{})},...(payload!==undefined?{body:JSON.stringify(payload)}:{})});
    const data=await response.json(); if(!response.ok)throw new Error(data.message||data.error||"요청에 실패했어요."); return data;
  },[token]);
  const load=useCallback(async(bearer=token)=>{const data=await request("/api/v1/community/feed","GET",undefined,bearer);setPosts(data.items||[]);},[request,token]);
  useEffect(()=>{let active=true;Promise.all([AsyncStorage.getItem("lantern.auth.token"),AsyncStorage.getItem("lantern.auth.user")]).then(([savedToken,savedUser])=>{if(!active||!savedToken)return;setToken(savedToken);if(savedUser){try{setUserId(JSON.parse(savedUser).id||"");}catch{}}}).catch(e=>{if(active)setError(e.message||"계정 정보를 불러오지 못했어요.");});return()=>{active=false;};},[]);
  useEffect(()=>{if(token)load().catch(e=>setError(e.message));},[token,load]);
  async function login(){setBusy(true);setError("");try{const d=await request("/api/v1/auth/login","POST",{email,password},"");setUserId(d.user.id);setToken(d.token);await AsyncStorage.setItem("lantern.auth.token",d.token);await AsyncStorage.setItem("lantern.auth.user",JSON.stringify(d.user));await load(d.token);}catch(e:any){setError(e.message||"로그인에 실패했어요.");}finally{setBusy(false);}}
  async function publish(){if(!body.trim())return;setBusy(true);setError("");try{await request("/api/v1/community/posts","POST",{body:body.trim()});setBody("");await load();}catch(e:any){setError(e.message||"게시하지 못했어요.");}finally{setBusy(false);}}
  async function remove(post:Post){try{await request("/api/v1/community/posts/"+post.id,"DELETE");setPosts(p=>p.filter(x=>x.id!==post.id));}catch(e:any){Alert.alert("삭제 실패",e.message);}}
  async function report(post:Post){try{await request("/api/v1/reports","POST",{targetType:"post",targetId:post.id,reason:"other",details:"커뮤니티 게시물 신고"});Alert.alert("신고 접수","운영팀 검토 대기열에 전달했어요.");}catch(e:any){Alert.alert("신고 실패",e.message);}}
  async function block(post:Post){try{await request("/api/v1/users/"+post.author_id+"/block","POST",{});setPosts(p=>p.filter(x=>x.author_id!==post.author_id));}catch(e:any){Alert.alert("차단 실패",e.message);}}
  async function toggleComments(post:Post){
    if(expandedPost===post.id){setExpandedPost(null);return;}
    setExpandedPost(post.id);
    if(comments[post.id])return;
    try{const data=await request("/api/v1/community/posts/"+post.id+"/comments");setComments(p=>({...p,[post.id]:data.items||[]}));}
    catch(e:any){setError(e.message||"댓글을 불러오지 못했어요.");}
  }
  async function addComment(post:Post){
    const draft=(commentDrafts[post.id]||"").trim();if(!draft||commentBusy)return;
    setCommentBusy(post.id);setError("");
    try{
      const data=await request("/api/v1/community/posts/"+post.id+"/comments","POST",{body:draft});
      const created:Comment={...data.comment,author_id:userId,username:"나"};
      setComments(p=>({...p,[post.id]:[...(p[post.id]||[]),created]}));
      setCommentDrafts(p=>({...p,[post.id]:""}));
      setPosts(p=>p.map(x=>x.id===post.id?{...x,comment_count:x.comment_count+1}:x));
    }catch(e:any){setError(e.message||"댓글을 등록하지 못했어요.");}
    finally{setCommentBusy(null);}
  }
  return <SafeAreaView style={s.safe}>
    <View style={s.header}><Pressable onPress={()=>router.back()}><Text style={s.back}>‹ 돌아가기</Text></Pressable><Text style={s.brand}>LANTERN <Text style={s.accent}>COMMUNITY</Text></Text><View style={{width:70}}/></View>
    <ScrollView contentContainerStyle={s.content}>
      <Text style={s.kicker}>CREATORS CONNECT</Text><Text style={s.title}>커뮤니티</Text><Text style={s.sub}>제작물을 공유하고 다른 크리에이터와 이야기해 보세요.</Text>
      {!token?<View style={s.panel}><Text style={s.panelTitle}>로그인</Text><TextInput style={s.input} value={email} onChangeText={setEmail} placeholder="이메일 또는 사용자 이름" placeholderTextColor="#777" autoCapitalize="none" keyboardType="default"/><TextInput style={s.input} value={password} onChangeText={setPassword} placeholder="비밀번호" placeholderTextColor="#777" secureTextEntry/><Pressable style={s.primary} onPress={login} disabled={busy}><Text style={s.primaryText}>로그인하고 커뮤니티 보기</Text></Pressable></View>:<>
      <View style={s.panel}><Text style={s.panelTitle}>새 게시물</Text><TextInput style={[s.input,s.multiline]} value={body} onChangeText={setBody} placeholder="크리에이터들과 나눌 이야기를 작성하세요..." placeholderTextColor="#777" multiline maxLength={3000}/><View style={s.row}><Text style={s.hint}>{body.length}/3000</Text><Pressable style={s.primarySmall} onPress={publish} disabled={busy||!body.trim()}><Text style={s.primaryText}>게시하기</Text></Pressable></View></View>
      <View style={s.row}><Text style={s.panelTitle}>최신 게시물</Text><Pressable onPress={()=>load().catch(e=>setError(e.message))}><Text style={s.action}>새로고침 ↻</Text></Pressable></View>
      {posts.map(post=><View key={post.id} style={s.post}>
        <View style={s.row}><View style={s.avatar}><Text style={s.avatarText}>{(post.display_name||post.username||"?").slice(0,1).toUpperCase()}</Text></View><View style={{flex:1}}><View style={{flexDirection:"row",alignItems:"center",gap:4}}><Text style={s.author}>{post.display_name||post.username}</Text>{(post.author_verified_at||post.author_role==="developer"||post.author_role==="admin")&&<VerifiedBadge size={14}/>}</View><Text style={s.date}>{new Date(post.created_at).toLocaleString()}</Text></View><Pressable onPress={()=>toggleComments(post)}><Text style={s.comments}>댓글 {post.comment_count||0} · {expandedPost===post.id?"닫기":"보기"}</Text></Pressable></View>
        <Text style={s.postBody}>{post.body}</Text>
        <View style={s.actions}>{post.author_id===userId? <Pressable onPress={()=>remove(post)}><Text style={s.action}>내 게시물 삭제</Text></Pressable>:null}<Pressable onPress={()=>report(post)}><Text style={s.action}>신고</Text></Pressable><Pressable onPress={()=>block(post)}><Text style={s.danger}>작성자 차단</Text></Pressable></View>
        {expandedPost===post.id&&<View style={s.commentBox}>
          {(comments[post.id]||[]).map(comment=><View key={comment.id} style={s.commentItem}><Text style={s.commentAuthor}>{comment.display_name||comment.username}</Text><Text style={s.commentBody}>{comment.body}</Text></View>)}
          {(comments[post.id]||[]).length===0&&<Text style={s.hint}>첫 댓글을 남겨보세요.</Text>}
          <View style={s.commentComposer}><TextInput style={s.commentInput} value={commentDrafts[post.id]||""} onChangeText={value=>setCommentDrafts(p=>({...p,[post.id]:value}))} placeholder="댓글 작성..." placeholderTextColor="#81788F" maxLength={1200}/><Pressable style={s.commentSend} onPress={()=>addComment(post)} disabled={commentBusy===post.id||!(commentDrafts[post.id]||"").trim()}><Text style={s.commentSendText}>등록</Text></Pressable></View>
        </View>}
      </View>)}
      {posts.length===0&&<Text style={s.hint}>아직 게시물이 없어요. 첫 글을 작성해 보세요!</Text>}
      </>}
      {!!error&&<Text style={s.error}>{error}</Text>}{busy&&<ActivityIndicator color="#B98AFF" style={{margin:14}}/>}
    </ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:"#090810"},header:{height:64,paddingHorizontal:18,borderBottomWidth:1,borderColor:"#282235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},back:{color:"#BDA0F4",fontWeight:"700"},brand:{color:"#F8F5FF",fontWeight:"900",letterSpacing:1},accent:{color:"#B98AFF"},content:{width:"100%",maxWidth:850,alignSelf:"center",padding:20,paddingBottom:60},kicker:{color:"#B98AFF",fontSize:10,fontWeight:"900",letterSpacing:3,marginTop:12},title:{color:"#FFF",fontSize:34,fontWeight:"900",marginTop:8},sub:{color:"#A49BAF",marginTop:8,marginBottom:24},panel:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#30253F",borderRadius:16,padding:18,marginBottom:20},panelTitle:{color:"#F5F0FF",fontSize:16,fontWeight:"900",marginBottom:12},input:{backgroundColor:"#0C0A12",borderWidth:1,borderColor:"#3A3048",borderRadius:10,padding:13,color:"#FFF",marginTop:10},multiline:{minHeight:100,textAlignVertical:"top",marginBottom:12},primary:{backgroundColor:"#A77BEA",padding:14,borderRadius:10,alignItems:"center",marginTop:14},primarySmall:{backgroundColor:"#A77BEA",paddingHorizontal:16,paddingVertical:11,borderRadius:9},primaryText:{color:"#170F23",fontWeight:"900"},row:{flexDirection:"row",alignItems:"center",gap:12},hint:{color:"#8F879C",fontSize:12,lineHeight:19,flex:1},action:{color:"#C49BFF",fontSize:11,fontWeight:"800"},post:{backgroundColor:"#15111F",borderWidth:1,borderColor:"#30253F",borderRadius:14,padding:16,marginBottom:12},avatar:{width:34,height:34,borderRadius:17,backgroundColor:"#39284E",alignItems:"center",justifyContent:"center"},avatarText:{color:"#E9D8FF",fontWeight:"900"},author:{color:"#FFF",fontWeight:"900",fontSize:13},date:{color:"#81798D",fontSize:10,marginTop:3},comments:{color:"#C6A4EE",fontSize:10,fontWeight:"800"},commentBox:{marginTop:14,paddingTop:12,borderTopWidth:1,borderColor:"#30283B"},commentItem:{paddingVertical:8,borderBottomWidth:1,borderColor:"#292331"},commentAuthor:{color:"#BDA0F4",fontSize:10,fontWeight:"900",marginBottom:3},commentBody:{color:"#DDD5E8",fontSize:12,lineHeight:18},commentComposer:{flexDirection:"row",alignItems:"center",gap:7,marginTop:10},commentInput:{flex:1,minWidth:0,backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3A3048",borderRadius:8,padding:10,color:"#FFF",fontSize:12},commentSend:{backgroundColor:"#A77BEA",paddingHorizontal:13,paddingVertical:10,borderRadius:8},commentSendText:{color:"#170F23",fontSize:10,fontWeight:"900"},postBody:{color:"#E9E3F2",fontSize:14,lineHeight:22,marginTop:16},actions:{flexDirection:"row",gap:18,marginTop:16,paddingTop:12,borderTopWidth:1,borderColor:"#30283B"},danger:{color:"#FF9999",fontSize:11,fontWeight:"800"},error:{color:"#FF8B8B",marginTop:12}});
