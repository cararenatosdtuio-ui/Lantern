import { useCallback,useEffect,useMemo,useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ActivityIndicator,Alert,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import StudioViewport,{type SceneObject as ViewportObject,type TransformMode} from "../components/StudioViewport";
import WorldRuntime,{type RuntimeObject} from "../components/WorldRuntime";

const API=process.env.EXPO_PUBLIC_API_URL||"https://lantern-api-tir3.onrender.com";
type PrimitiveType="Baseplate"|"Block"|"Sphere"|"Cylinder"|"Cone"|"Wedge"|"Plane"|"Spawn"|"Light";
type SceneObject={id:string;type:PrimitiveType;name:string;x:number;y:number;z:number;sx:number;sy:number;sz:number;rx:number;ry:number;rz:number;color:string;roughness?:number;metalness?:number;opacity?:number};
type World={id:string;title:string;description:string;genre:string;visibility:"public"|"private";status:string};
type Revision={id:string;version:number;label:string;created_at:string};
const insertTools:{name:PrimitiveType;label:string;icon:string;color:string}[]=[
 {name:"Block",label:"블록",icon:"▰",color:"#8B72C8"},{name:"Sphere",label:"구체",icon:"●",color:"#5C9FE8"},
 {name:"Cylinder",label:"원기둥",icon:"▮",color:"#56B88A"},{name:"Cone",label:"원뿔",icon:"▲",color:"#E8A45B"},
 {name:"Wedge",label:"쐐기",icon:"◢",color:"#D77F9A"},{name:"Plane",label:"평면",icon:"▱",color:"#8B9AAB"},
 {name:"Spawn",label:"스폰",icon:"⌖",color:"#56B88A"},{name:"Light",label:"조명",icon:"☼",color:"#E8C66A"}
];
const colorChoices=["#8B72C8","#5C9FE8","#56B88A","#E8A45B","#D77F9A","#E8C66A","#F2F0F6","#303746","#E45A5A","#4D3F31"];
const materials=[{name:"무광",roughness:.92,metalness:0,opacity:1},{name:"금속",roughness:.24,metalness:.86,opacity:1},{name:"유리",roughness:.08,metalness:.05,opacity:.42}];
const makeId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const starterScene=():SceneObject[]=>[
 {id:"lantern-baseplate",type:"Baseplate",name:"Baseplate",x:0,y:-.5,z:0,sx:512,sy:1,sz:512,rx:0,ry:0,rz:0,color:"#607D91",roughness:.9,metalness:0,opacity:1},
 {id:"lantern-spawn",type:"Spawn",name:"SpawnLocation",x:0,y:.12,z:0,sx:6,sy:.24,sz:6,rx:0,ry:0,rz:0,color:"#45D39A",roughness:.65,metalness:.05,opacity:1},
 {id:"lantern-world-light",type:"Light",name:"WorldLight",x:8,y:18,z:6,sx:1,sy:1,sz:1,rx:0,ry:0,rz:0,color:"#FFE6B5",roughness:.3,metalness:0,opacity:1}
];
function makeObject(type:PrimitiveType,n:number):SceneObject{
 const tool=insertTools.find(item=>item.name===type);
 const size=type==="Block"||type==="Wedge"||type==="Plane"?[4,1,2]
  :type==="Cylinder"?[2,1,2]:type==="Spawn"?[6,.24,6]:[2,2,2];
 const [sx,sy,sz]=size;
 return {id:makeId(),type,name:type==="Spawn"?"SpawnLocation":(tool?.label||type)+" "+n,
  x:0,y:type==="Spawn"?.12:type==="Plane"?.02:sy/2,z:0,
  sx,sy,sz,rx:0,ry:0,rz:0,color:tool?.color||"#8B72C8",roughness:.58,metalness:.08,opacity:1};
}

export default function StudioScreen(){
 useEffect(()=>{
  if(Platform.OS!=="web"||typeof document==="undefined")return;
  document.title="LANTERN Studio";
  let link=document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if(!link){link=document.createElement("link");link.rel="icon";document.head.appendChild(link);}
  link.type="image/svg+xml";link.href="/studio-icon.svg";
 },[]);
 const router=useRouter();const {width}=useWindowDimensions();const compact=width<920;
 const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [token,setToken]=useState("");
 const [projects,setProjects]=useState<World[]>([]);const [world,setWorld]=useState<World|null>(null);
 const [objects,setObjects]=useState<SceneObject[]>([]);const [selected,setSelected]=useState<string|null>(null);
 const [revisions,setRevisions]=useState<Revision[]>([]);const [mode,setMode]=useState<TransformMode>("translate");
 const [title,setTitle]=useState("나의 첫 번째 월드");const [description,setDescription]=useState("LANTERN Studio에서 만든 나만의 세계");
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [saved,setSaved]=useState(false);
 const [preview,setPreview]=useState(false);const [testRig,setTestRig]=useState<"R6"|"R15">("R6");const [showHistory,setShowHistory]=useState(false);const [snapEnabled,setSnapEnabled]=useState(true);const [moveSnap,setMoveSnap]=useState(1);const [sizeSnap,setSizeSnap]=useState(1);const [rotateSnap,setRotateSnap]=useState(15);

 useEffect(()=>{let active=true;AsyncStorage.getItem("lantern.auth.token").then(async savedToken=>{
  if(!active||!savedToken)return;setToken(savedToken);
  const response=await fetch(API+"/api/v1/worlds/mine",{headers:{Authorization:"Bearer "+savedToken}});
  const data=await response.json();if(!response.ok)throw new Error(data.message||data.error||"프로젝트를 불러오지 못했어요.");
  if(active)setProjects(data.items||[]);
 }).catch(e=>{if(active)setError(e.message||"계정 정보를 불러오지 못했어요.");});
 return()=>{active=false;};},[]);
 const request=useCallback(async(path:string,method="GET",body?:unknown,authToken=token)=>{
  const response=await fetch(API+path,{method,headers:{"Content-Type":"application/json",...(authToken?{Authorization:"Bearer "+authToken}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const data=await response.json();if(!response.ok)throw new Error(data.message||data.error||"요청에 실패했어요.");return data;
 },[token]);
 async function loadProjects(authToken=token){const data=await request("/api/v1/worlds/mine","GET",undefined,authToken);setProjects(data.items||[]);}
 async function signIn(){
  setBusy(true);setError("");
  try{const data=await request("/api/v1/auth/login","POST",{email:email.trim(),password},"");
   await AsyncStorage.setItem("lantern.auth.token",data.token);
   if(data.user)await AsyncStorage.setItem("lantern.auth.user",JSON.stringify(data.user));
   setToken(data.token);await loadProjects(data.token);
  }catch(e:any){setError(e.message||"로그인에 실패했어요.");}finally{setBusy(false);}
 }
 async function createProject(){
  if(title.trim().length<3){setError("게임 이름을 3자 이상 입력해 주세요.");return;}
  setBusy(true);setError("");
  try{const data=await request("/api/v1/worlds","POST",{title:title.trim(),description,genre:"ADVENTURE",visibility:"private"});
   const created=data.world as World;setProjects(items=>[created,...items]);setWorld(created);
   setObjects(starterScene());setSelected("lantern-baseplate");setRevisions([]);setPreview(false);setSaved(true);
  }catch(e:any){setError(e.message||"프로젝트를 만들지 못했어요.");}finally{setBusy(false);}
 }
 async function openProject(item:World){
  setBusy(true);setError("");
  try{const data=await request("/api/v1/worlds/"+item.id+"/build");
   const loaded=(data.scene?.objects||[]).map((o:SceneObject)=>({...o,rx:o.rx??0,ry:o.ry??0,rz:o.rz??0,roughness:o.roughness??.58,metalness:o.metalness??.08,opacity:o.opacity??1}));
   const scene=loaded.length?loaded:starterScene();
   setWorld(item);setTitle(item.title);setDescription(item.description||"");setObjects(scene);setSelected(scene[0]?.id||null);setPreview(false);setSaved(loaded.length>0);
   const history=await request("/api/v1/worlds/"+item.id+"/revisions");setRevisions(history.items||[]);
  }catch(e:any){setError(e.message||"프로젝트를 열지 못했어요.");}finally{setBusy(false);}
 }
 async function save(){
  if(!world)return;setBusy(true);setError("");
  try{const data=await request("/api/v1/worlds/"+world.id+"/revisions","POST",{label:"Studio 저장",scene:{version:1,objects}});
   setRevisions(items=>[data.revision,...items].slice(0,50));setSaved(true);Alert.alert("저장 완료","현재 3D 월드를 새 버전으로 저장했어요.");
  }catch(e:any){setError(e.message||"저장에 실패했어요.");}finally{setBusy(false);}
 }
 async function publish(){
  if(!world)return;if(!objects.some(item=>item.type==="Baseplate")){setError("월드 바닥이 없어요. 베이스플레이트를 추가해 주세요.");return;}
  setBusy(true);setError("");
  try{const snapshot=await request("/api/v1/worlds/"+world.id+"/revisions","POST",{label:"공개 버전",scene:{version:1,objects}});
   setRevisions(items=>[snapshot.revision,...items].slice(0,50));
   await request("/api/v1/worlds/"+world.id,"PATCH",{title,description,visibility:"public"});
   await request("/api/v1/worlds/"+world.id+"/publish","POST",{});
   const next={...world,title,description,visibility:"public" as const,status:"published"};
   setWorld(next);setProjects(items=>items.map(item=>item.id===world.id?next:item));setSaved(true);setPreview(false);
   Alert.alert("게시 완료","베이스플레이트와 현재 씬을 저장하고 월드를 공개했어요.");
  }catch(e:any){setError(e.message||"게시할 수 없어요.");}finally{setBusy(false);}
 }
 function add(type:PrimitiveType){
  if(type==="Baseplate"){const existing=objects.find(item=>item.type==="Baseplate");if(existing){setSelected(existing.id);return;}}
  const item=makeObject(type,objects.length+1);setObjects(items=>[...items,item]);setSelected(item.id);setSaved(false);setPreview(false);
 }
 function update(patch:Partial<SceneObject>){if(!selected)return;setObjects(items=>items.map(item=>item.id===selected?{...item,...patch}:item));setSaved(false);}
 const active=objects.find(item=>item.id===selected);
 useEffect(()=>{
  if(Platform.OS!=="web"||typeof window==="undefined")return;
  const onKeyDown=(event:KeyboardEvent)=>{
   const target=event.target as HTMLElement|null;
   if(target&&["INPUT","TEXTAREA"].includes(target.tagName))return;
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="s"){event.preventDefault();if(world&&!busy)void save();return;}
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="d"){event.preventDefault();duplicate();return;}
   if(event.key==="Delete"||event.key==="Backspace"){if(active){event.preventDefault();removeSelected();}return;}
   if(event.key==="1")setMode("translate");
   else if(event.key==="2")setMode("rotate");
   else if(event.key==="3")setMode("scale");
  };
  window.addEventListener("keydown",onKeyDown);
  return()=>window.removeEventListener("keydown",onKeyDown);
 },[world,busy,active]);
 function duplicate(){
  if(!active)return;const copy={...active,id:makeId(),name:active.name+" 복사",x:active.x+4,z:active.z+4};
  setObjects(items=>[...items,copy]);setSelected(copy.id);setSaved(false);
 }
 function removeSelected(){
  if(!active)return;if(active.type==="Baseplate"){setError("기본 베이스플레이트는 삭제할 수 없어요.");return;}
  setObjects(items=>items.filter(item=>item.id!==active.id));setSelected(null);setSaved(false);
 }
 const applyTransform=useCallback((id:string,patch:Partial<SceneObject>)=>{
  const next={...patch};
  if(snapEnabled){
   (["x","y","z"] as const).forEach(key=>{const value=next[key];if(typeof value==="number")next[key]=Math.round(value/moveSnap)*moveSnap as never;});
   (["sx","sy","sz"] as const).forEach(key=>{const value=next[key];if(typeof value==="number")next[key]=Math.max(sizeSnap,Math.round(value/sizeSnap)*sizeSnap) as never;});
   const angleStep=rotateSnap*Math.PI/180;
   (["rx","ry","rz"] as const).forEach(key=>{const value=next[key];if(typeof value==="number")next[key]=Math.round(value/angleStep)*angleStep as never;});
  }
  setObjects(items=>items.map(item=>item.id===id?{...item,...next}:item));setSaved(false);
 },[snapEnabled,moveSnap,sizeSnap,rotateSnap]);
 const sortedObjects=useMemo(()=>[...objects].sort((a,b)=>(a.type==="Baseplate"?-1:b.type==="Baseplate"?1:a.name.localeCompare(b.name))),[objects]);
 const action=(label:string,onPress:()=>void,primary=false,disabled=false)=><Pressable onPress={onPress} disabled={disabled||busy} style={[s.actionButton,primary&&s.actionPrimary,(disabled||busy)&&s.disabled]}><Text style={[s.actionText,primary&&s.actionPrimaryText]}>{label}</Text></Pressable>;

 return <SafeAreaView style={s.safe}>
  <View style={s.appHeader}>
   <Pressable onPress={()=>world?setWorld(null):router.back()} style={s.brandArea}>
    <View style={s.brandMark}><Text style={s.brandMarkText}>✦</Text></View>
    <View><Text style={s.brand}>LANTERN STUDIO</Text><Text style={s.brandCaption}>WORLD CREATION</Text></View>
   </Pressable>
   <View style={s.headerRight}>
    {world?<View style={s.saveState}><View style={[s.statusDot,{backgroundColor:saved?"#4FC78D":"#E9B45C"}]}/><Text style={s.saveStateText}>{saved?"저장됨":"저장 필요"}</Text></View>:<Text style={s.headerBeta}>CREATOR BETA</Text>}
    <Pressable onPress={()=>router.replace("/" as never)} style={s.homeButton}><Text style={s.homeButtonText}>홈으로</Text></Pressable>
   </View>
  </View>
  {!token?<ScrollView contentContainerStyle={s.loginWrap}>
   <View style={s.loginCard}><Text style={s.eyebrow}>LANTERN CREATOR</Text><Text style={s.loginTitle}>나만의 3D 세계를 만들어 보세요.</Text>
    <Text style={s.bodyText}>계정에 로그인하면 프로젝트를 저장하고 여러 기기에서 이어서 편집할 수 있어요.</Text>
    <TextInput style={s.input} value={email} onChangeText={setEmail} placeholder="이메일 또는 사용자 이름" placeholderTextColor="#80768D" autoCapitalize="none"/>
    <TextInput style={s.input} value={password} onChangeText={setPassword} placeholder="비밀번호" placeholderTextColor="#80768D" secureTextEntry onSubmitEditing={signIn}/>
    {!!error&&<Text style={s.error}>{error}</Text>}
    <Pressable onPress={signIn} disabled={busy} style={[s.bigPrimary,busy&&s.disabled]}><Text style={s.bigPrimaryText}>{busy?"로그인 중...":"로그인하고 Studio 열기"}</Text></Pressable>
    <Pressable onPress={()=>router.push("/auth" as never)} style={s.authLink}><Text style={s.authLinkText}>계정이 없나요? 회원가입</Text></Pressable>
   </View>
  </ScrollView>:!world?<ScrollView contentContainerStyle={s.dashboard}>
   <View style={s.dashboardIntro}><View><Text style={s.eyebrow}>YOUR CREATOR SPACE</Text><Text style={s.dashboardTitle}>제작 프로젝트</Text><Text style={s.bodyText}>새 프로젝트는 베이스플레이트와 스폰 지점이 준비된 상태로 시작합니다.</Text></View><View style={s.projectCount}><Text style={s.projectCountNumber}>{projects.length}</Text><Text style={s.projectCountLabel}>PROJECTS</Text></View></View>
   <View style={s.dashboardGrid}>
    <View style={s.createCard}><View style={s.createIcon}><Text style={s.createIconText}>＋</Text></View><Text style={s.cardHeading}>새로운 월드 만들기</Text><Text style={s.bodyText}>기본 베이스플레이트에서 시작하거나 직접 오브젝트를 배치하세요.</Text>
     <Text style={s.fieldLabel}>월드 이름</Text><TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="나의 첫 번째 월드" placeholderTextColor="#80768D" maxLength={60}/>
     <Text style={s.fieldLabel}>설명</Text><TextInput style={[s.input,s.multiline]} value={description} onChangeText={setDescription} placeholder="월드 설명" placeholderTextColor="#80768D" multiline maxLength={2000}/>
     {!!error&&<Text style={s.error}>{error}</Text>}
     <Pressable style={[s.bigPrimary,busy&&s.disabled]} onPress={createProject} disabled={busy||title.trim().length<3}><Text style={s.bigPrimaryText}>＋ Baseplate로 시작</Text></Pressable>
    </View>
    <View style={s.projectsCard}><View style={s.cardTop}><Text style={s.cardHeading}>내 프로젝트</Text><Pressable onPress={()=>loadProjects().catch(e=>setError(e.message))}><Text style={s.linkText}>새로고침 ↻</Text></Pressable></View>
     {projects.length===0?<View style={s.emptyProjects}><Text style={s.emptyGlyph}>▱</Text><Text style={s.emptyTitle}>아직 프로젝트가 없어요.</Text><Text style={s.bodyText}>첫 월드를 만들면 여기에 표시됩니다.</Text></View>:projects.map(item=><Pressable key={item.id} onPress={()=>openProject(item)} style={s.projectRow}>
      <View style={s.projectThumb}><Text style={s.projectThumbText}>▦</Text></View>
      <View style={{flex:1}}><Text style={s.projectName}>{item.title}</Text><Text style={s.projectMeta}>{item.genre} · {item.status==="published"?"공개됨":"비공개 초안"}</Text></View><Text style={s.openLink}>열기 ›</Text>
     </Pressable>)}
    </View>
   </View>
  </ScrollView>:<>
   <View style={s.projectBar}>
    <View style={{flex:1,minWidth:120}}><TextInput style={s.projectNameInput} value={title} onChangeText={value=>{setTitle(value);setSaved(false);}}/><Text style={s.projectMeta}>{objects.length}개 오브젝트 · {world.status==="published"?"공개 월드":"비공개 초안"}</Text></View>
    <View style={s.projectActions}>
     {action(preview?"편집으로":"▶ 테스트",()=>setPreview(value=>!value))}
     {action("저장",save)}
     {action("게시",publish,true)}
    </View>
   </View>
   <View style={[s.workspace,{flexDirection:compact?"column":"row"}]}>
    <View style={[s.toolbox,{width:compact?"100%":210}]}>
     <View style={s.panelHeader}><Text style={s.panelTitle}>도구상자</Text><Text style={s.panelHint}>INSERT</Text></View>
     <View style={s.toolGrid}>{insertTools.map(item=><Pressable key={item.name} onPress={()=>add(item.name)} style={s.toolTile}><Text style={[s.toolGlyph,{color:item.color}]}>{item.icon}</Text><Text style={s.toolLabel}>{item.label}</Text></Pressable>)}</View>
     <View style={s.panelDivider}/>
     <View style={s.panelHeader}><Text style={s.panelTitle}>탐색기</Text><Text style={s.panelHint}>{objects.length}</Text></View>
     <ScrollView style={s.explorerList} nestedScrollEnabled>{sortedObjects.map(item=><Pressable key={item.id} onPress={()=>{setSelected(item.id);setPreview(false);}} style={[s.explorerRow,selected===item.id&&s.explorerSelected]}>
      <Text style={s.explorerIcon}>{item.type==="Baseplate"?"▱":item.type==="Spawn"?"⌖":item.type==="Light"?"☼":"◇"}</Text><Text numberOfLines={1} style={s.explorerName}>{item.name}</Text>
     </Pressable>)}</ScrollView>
    </View>
    <View style={s.centerPanel}>
     <View style={s.viewportHeader}><View><Text style={s.viewportTitle}>{preview?"월드 테스트":"3D 작업 공간"}</Text><Text style={s.panelHint}>{preview?"캐릭터 이동 · 카메라 회전":"드래그로 장면 회전 · 오브젝트 선택"}</Text></View>
      {!preview&&<View style={s.transformTools}>
       <Pressable onPress={()=>setSnapEnabled(value=>!value)} style={[s.transformButton,snapEnabled&&s.transformActive]}><Text style={[s.transformLabel,snapEnabled&&s.transformLabelActive]}>{snapEnabled?"SNAP ON":"SNAP OFF"}</Text></Pressable>
       <Pressable onPress={()=>setMoveSnap(value=>[.25,.5,1,2,4][([.25,.5,1,2,4].indexOf(value)+1)%5])} style={s.transformButton}><Text style={s.transformLabel}>이동 {moveSnap} stud</Text></Pressable>
       <Pressable onPress={()=>setSizeSnap(value=>[.25,.5,1,2,4][([.25,.5,1,2,4].indexOf(value)+1)%5])} style={s.transformButton}><Text style={s.transformLabel}>크기 {sizeSnap} stud</Text></Pressable>
       <Pressable onPress={()=>setRotateSnap(value=>[5,15,30,45,90][([5,15,30,45,90].indexOf(value)+1)%5])} style={s.transformButton}><Text style={s.transformLabel}>회전 {rotateSnap}°</Text></Pressable>
       {(["translate","rotate","scale"] as TransformMode[]).map(item=><Pressable key={item} onPress={()=>setMode(item)} style={[s.transformButton,mode===item&&s.transformActive]}><Text style={[s.transformLabel,mode===item&&s.transformLabelActive]}>{item==="translate"?"이동 도구":item==="rotate"?"회전 도구":"크기 도구"}</Text></Pressable>)}
      </View>}
      {preview&&<View style={s.transformTools}>
       <Text style={s.panelHint}>테스트 리그</Text>
       {(["R6","R15"] as const).map(rig=><Pressable key={rig} onPress={()=>setTestRig(rig)} style={[s.transformButton,testRig===rig&&s.transformActive]}><Text style={[s.transformLabel,testRig===rig&&s.transformLabelActive]}>{rig}</Text></Pressable>)}
      </View>}
     </View>
     <View style={s.viewportWrap}>{preview?<WorldRuntime objects={objects as RuntimeObject[]} avatarRig={testRig}/>:<StudioViewport objects={objects as ViewportObject[]} selected={selected} onSelect={setSelected} mode={mode} onTransform={applyTransform}/>}</View>
     <View style={s.viewportFooter}><Text style={s.panelHint}>우클릭 드래그: 카메라 회전 · 좌클릭: 선택/편집 · 휠: 줌</Text><Text style={s.panelHint}>스터드 단위 · Ctrl+S 저장</Text></View>
    </View>
    <View style={[s.inspector,{width:compact?"100%":250}]}>
     <View style={s.panelHeader}><Text style={s.panelTitle}>속성</Text>{active&&<Text style={s.panelHint}>{active.type.toUpperCase()}</Text>}</View>
     {active?<ScrollView style={s.inspectorScroll} nestedScrollEnabled>
      <Text style={s.fieldLabel}>이름</Text><TextInput value={active.name} onChangeText={name=>update({name})} style={s.input} placeholderTextColor="#80768D"/>
      <Text style={s.fieldLabel}>색상</Text><View style={s.colorGrid}>{colorChoices.map(color=><Pressable key={color} onPress={()=>update({color})} style={[s.colorSwatch,{backgroundColor:color},active.color===color&&s.colorSelected]}/>)}</View>
      <Text style={s.fieldLabel}>재질</Text><View style={s.materialList}>{materials.map(material=><Pressable key={material.name} onPress={()=>update({roughness:material.roughness,metalness:material.metalness,opacity:material.opacity})} style={[s.materialButton,(active.roughness??.58)===material.roughness&&s.materialSelected]}><Text style={s.materialText}>{material.name}</Text></Pressable>)}</View>
      <Text style={s.sectionDivider}>변환</Text>
      {(["x","y","z","sx","sy","sz","rx","ry","rz"] as const).map(key=><View key={key} style={s.propertyRow}>
       <Text style={s.propertyLabel}>{({x:"위치 X (stud)",y:"위치 Y (stud)",z:"위치 Z (stud)",sx:"크기 X (stud)",sy:"크기 Y (stud)",sz:"크기 Z (stud)",rx:"회전 X",ry:"회전 Y",rz:"회전 Z"} as Record<string,string>)[key]}</Text>
       <View style={s.stepper}><Pressable onPress={()=>update({[key]:active[key]-1})} style={s.stepButton}><Text style={s.stepText}>−</Text></Pressable><Text style={s.propertyValue}>{key[0]==="r"?(active[key]*180/Math.PI).toFixed(0)+"°":active[key].toFixed(1)}</Text><Pressable onPress={()=>update({[key]:active[key]+1})} style={s.stepButton}><Text style={s.stepText}>＋</Text></Pressable></View>
      </View>)}
      <View style={s.objectActions}><Pressable onPress={duplicate} style={s.smallButton}><Text style={s.smallButtonText}>복제</Text></Pressable><Pressable onPress={removeSelected} style={s.smallButton}><Text style={s.smallButtonText}>삭제</Text></Pressable></View>
     </ScrollView>:<Text style={s.bodyText}>탐색기에서 오브젝트를 선택하면 속성을 편집할 수 있어요.</Text>}
    </View>
   </View>
   <View style={s.bottomBar}><Pressable onPress={()=>setShowHistory(value=>!value)}><Text style={s.linkText}>버전 기록 {showHistory?"⌃":"⌄"}</Text></Pressable><Text style={s.panelHint}>{saved?"모든 변경 사항이 저장되었습니다.":"변경 사항을 저장하세요."}</Text><Text style={s.panelHint}>{world.status==="published"?"PUBLIC":"PRIVATE DRAFT"}</Text></View>
   {showHistory&&<ScrollView horizontal style={s.historyPanel}>{revisions.length?revisions.slice(0,12).map(revision=><Pressable key={revision.id} style={s.historyItem} onPress={async()=>{
    setBusy(true);setError("");try{await request("/api/v1/worlds/"+world.id+"/revisions/"+revision.id+"/restore","POST",{});const data=await request("/api/v1/worlds/"+world.id+"/build");const restored=data.scene?.objects||starterScene();setObjects(restored);setSelected(restored[0]?.id||null);const history=await request("/api/v1/worlds/"+world.id+"/revisions");setRevisions(history.items||[]);setSaved(true);Alert.alert("복원 완료","선택한 버전을 복원했어요.");}catch(e:any){setError(e.message||"복원하지 못했어요.");}finally{setBusy(false);}
   }}><Text style={s.historyName}>버전 {revision.version}</Text><Text style={s.historyDate}>{new Date(revision.created_at).toLocaleDateString()}</Text></Pressable>):<Text style={s.bodyText}>아직 저장된 버전이 없습니다.</Text>}</ScrollView>}
  </>}
  {!!error&&<View style={s.errorBar}><Text style={s.error}>{error}</Text><Pressable onPress={()=>setError("")}><Text style={s.errorClose}>닫기</Text></Pressable></View>}
  {busy&&<View pointerEvents="none" style={s.busyCover}><ActivityIndicator color="#D1B5F5"/><Text style={s.busyText}>처리 중...</Text></View>}
 </SafeAreaView>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#090810"},appHeader:{height:62,paddingHorizontal:16,backgroundColor:"#100D17",borderBottomWidth:1,borderColor:"#2A2235",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
 brandArea:{flexDirection:"row",alignItems:"center",gap:10},brandMark:{width:34,height:34,borderRadius:10,backgroundColor:"#38264E",borderWidth:1,borderColor:"#76579A",alignItems:"center",justifyContent:"center"},brandMarkText:{color:"#E7D6FF",fontSize:18,fontWeight:"900"},brand:{color:"#F7F1FF",fontSize:12,fontWeight:"900",letterSpacing:1.8},brandCaption:{color:"#8D7A9F",fontSize:7,letterSpacing:1.6,marginTop:3},headerRight:{flexDirection:"row",alignItems:"center",gap:12},headerBeta:{color:"#A98CCB",fontSize:9,fontWeight:"900",letterSpacing:1.2},saveState:{flexDirection:"row",alignItems:"center",gap:6},statusDot:{width:7,height:7,borderRadius:5},saveStateText:{color:"#B9ADC7",fontSize:9,fontWeight:"800"},homeButton:{paddingHorizontal:10,paddingVertical:8},homeButtonText:{color:"#C9A9F1",fontSize:9,fontWeight:"900"},
 dashboard:{width:"100%",maxWidth:1180,alignSelf:"center",padding:22,paddingBottom:60},dashboardIntro:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:20,marginBottom:24},eyebrow:{color:"#B98AFF",fontSize:9,fontWeight:"900",letterSpacing:2},dashboardTitle:{color:"#F7F1FF",fontSize:30,fontWeight:"900",marginTop:7},bodyText:{color:"#9F95AA",fontSize:11,lineHeight:18,marginTop:7},projectCount:{minWidth:76,alignItems:"center",backgroundColor:"#171220",borderWidth:1,borderColor:"#332742",padding:12,borderRadius:12},projectCountNumber:{color:"#E5D4FA",fontSize:23,fontWeight:"900"},projectCountLabel:{color:"#857A92",fontSize:7,fontWeight:"900",letterSpacing:1},dashboardGrid:{flexDirection:"row",flexWrap:"wrap",gap:16,alignItems:"stretch"},createCard:{flexGrow:1,flexBasis:330,backgroundColor:"#15111F",borderWidth:1,borderColor:"#3A2C4B",borderRadius:16,padding:19},projectsCard:{flexGrow:1,flexBasis:400,backgroundColor:"#15111F",borderWidth:1,borderColor:"#342744",borderRadius:16,padding:19},createIcon:{width:38,height:38,borderRadius:12,backgroundColor:"#34264A",alignItems:"center",justifyContent:"center"},createIconText:{color:"#DCC7FA",fontSize:23,fontWeight:"500"},cardHeading:{color:"#F4EDFC",fontSize:15,fontWeight:"900"},fieldLabel:{color:"#C9B7DF",fontSize:9,fontWeight:"900",marginTop:16,marginBottom:6},input:{backgroundColor:"#0B0911",borderWidth:1,borderColor:"#3B304A",borderRadius:9,padding:12,color:"#F7F2FC",fontSize:11,marginTop:10},multiline:{minHeight:74,textAlignVertical:"top"},bigPrimary:{backgroundColor:"#A77BEA",padding:14,borderRadius:9,alignItems:"center",marginTop:16},bigPrimaryText:{color:"#1B1226",fontSize:11,fontWeight:"900"},cardTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:12},linkText:{color:"#C9A9F1",fontSize:10,fontWeight:"900"},emptyProjects:{alignItems:"center",justifyContent:"center",padding:28,borderWidth:1,borderColor:"#30263C",borderStyle:"dashed",borderRadius:12},emptyGlyph:{color:"#8F75B1",fontSize:32},emptyTitle:{color:"#E8DDF4",fontSize:12,fontWeight:"900",marginTop:8},projectRow:{flexDirection:"row",alignItems:"center",gap:11,paddingVertical:13,borderTopWidth:1,borderColor:"#2D2438"},projectThumb:{width:42,height:42,borderRadius:10,backgroundColor:"#2B2138",alignItems:"center",justifyContent:"center"},projectThumbText:{color:"#D3B7F1",fontSize:20},projectName:{color:"#F1EAF8",fontSize:11,fontWeight:"900"},projectMeta:{color:"#8E839B",fontSize:8,marginTop:4},openLink:{color:"#C9A9F1",fontSize:9,fontWeight:"900"},
 loginWrap:{flexGrow:1,alignItems:"center",justifyContent:"center",padding:20},loginCard:{width:"100%",maxWidth:520,backgroundColor:"#15111F",borderWidth:1,borderColor:"#3A2C4B",borderRadius:18,padding:22},loginTitle:{color:"#F7F1FF",fontSize:24,fontWeight:"900",marginTop:9,marginBottom:4},authLink:{alignSelf:"center",padding:12},authLinkText:{color:"#C5A5EC",fontSize:10,fontWeight:"800"},
 projectBar:{minHeight:72,paddingHorizontal:15,paddingVertical:10,backgroundColor:"#100D17",borderBottomWidth:1,borderColor:"#2A2235",flexDirection:"row",alignItems:"center",gap:14},projectNameInput:{color:"#F6F0FC",fontSize:14,fontWeight:"900",padding:0},projectActions:{flexDirection:"row",alignItems:"center",gap:7,flexWrap:"wrap"},actionButton:{backgroundColor:"#211A2B",borderWidth:1,borderColor:"#48365C",borderRadius:8,paddingHorizontal:13,paddingVertical:10,alignItems:"center",justifyContent:"center"},actionPrimary:{backgroundColor:"#A77BEA",borderColor:"#A77BEA"},actionText:{color:"#E0D2EF",fontSize:9,fontWeight:"900"},actionPrimaryText:{color:"#1D1428"},disabled:{opacity:.48},
 workspace:{flex:1,minHeight:400,gap:1,backgroundColor:"#292232"},toolbox:{backgroundColor:"#120F19",borderRightWidth:1,borderColor:"#30263C",padding:12,minHeight:190},centerPanel:{flex:1,minWidth:0,backgroundColor:"#090810",padding:12},inspector:{backgroundColor:"#120F19",borderLeftWidth:1,borderColor:"#30263C",padding:12,minHeight:170},panelHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:11},panelTitle:{color:"#EBE2F5",fontSize:11,fontWeight:"900"},panelHint:{color:"#83788F",fontSize:8,fontWeight:"800"},toolGrid:{flexDirection:"row",flexWrap:"wrap",gap:6},toolTile:{width:"31%",minWidth:54,minHeight:54,alignItems:"center",justifyContent:"center",backgroundColor:"#1B1524",borderWidth:1,borderColor:"#332742",borderRadius:8,padding:5},toolGlyph:{fontSize:17,fontWeight:"900"},toolLabel:{color:"#B9AEC6",fontSize:8,fontWeight:"800",marginTop:4},panelDivider:{height:1,backgroundColor:"#30263C",marginVertical:13},explorerList:{maxHeight:420},explorerRow:{flexDirection:"row",alignItems:"center",gap:7,paddingHorizontal:8,paddingVertical:8,borderRadius:6},explorerSelected:{backgroundColor:"#352747"},explorerIcon:{color:"#C8A9F1",fontSize:13,width:16,textAlign:"center"},explorerName:{color:"#C9C0D3",fontSize:9,flex:1},viewportHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:9,marginBottom:10},viewportTitle:{color:"#F0E9F8",fontSize:12,fontWeight:"900"},transformTools:{flexDirection:"row",gap:5},transformButton:{paddingHorizontal:10,paddingVertical:7,backgroundColor:"#1A1422",borderWidth:1,borderColor:"#3A2C4B",borderRadius:7},transformActive:{backgroundColor:"#48345F",borderColor:"#A77BEA"},transformLabel:{color:"#9C91A9",fontSize:8,fontWeight:"900"},transformLabelActive:{color:"#F1E5FF"},viewportWrap:{flex:1,minHeight:500},viewportFooter:{flexDirection:"row",justifyContent:"space-between",paddingTop:8},inspectorScroll:{flex:1},colorGrid:{flexDirection:"row",flexWrap:"wrap",gap:8},colorSwatch:{width:22,height:22,borderRadius:6,borderWidth:1,borderColor:"#FFFFFF33"},colorSelected:{borderWidth:3,borderColor:"#F5E9FF"},materialList:{flexDirection:"row",flexWrap:"wrap",gap:5},materialButton:{paddingHorizontal:8,paddingVertical:7,backgroundColor:"#211A2B",borderRadius:6,borderWidth:1,borderColor:"#3D304D"},materialSelected:{borderColor:"#B98AFF",backgroundColor:"#38284B"},materialText:{color:"#D4C6E4",fontSize:8,fontWeight:"900"},sectionDivider:{color:"#9B8AAE",fontSize:9,fontWeight:"900",marginTop:18,marginBottom:3},propertyRow:{minHeight:38,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderColor:"#292132"},propertyLabel:{color:"#9F95AA",fontSize:8},stepper:{flexDirection:"row",alignItems:"center",gap:6},stepButton:{width:22,height:23,borderRadius:5,backgroundColor:"#292033",alignItems:"center",justifyContent:"center"},stepText:{color:"#D4B9F1",fontSize:13,fontWeight:"900"},propertyValue:{color:"#E6DDF0",fontSize:9,minWidth:36,textAlign:"center",fontVariant:["tabular-nums"]},objectActions:{flexDirection:"row",gap:7,marginTop:16},smallButton:{flex:1,padding:9,alignItems:"center",backgroundColor:"#2A2038",borderWidth:1,borderColor:"#48365C",borderRadius:7},smallButtonText:{color:"#D9C5EF",fontSize:9,fontWeight:"900"},bottomBar:{height:35,backgroundColor:"#100D17",borderTopWidth:1,borderColor:"#30263C",paddingHorizontal:13,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},historyPanel:{maxHeight:70,backgroundColor:"#15111F",paddingHorizontal:12},historyItem:{padding:10,borderRadius:8,borderWidth:1,borderColor:"#3B2E4C",marginRight:8,justifyContent:"center"},historyName:{color:"#E9DEF4",fontSize:9,fontWeight:"900"},historyDate:{color:"#8B8096",fontSize:8,marginTop:4},error:{color:"#FF9B9B",fontSize:10,flex:1},errorBar:{flexDirection:"row",alignItems:"center",gap:10,backgroundColor:"#321C27",padding:9},errorClose:{color:"#FFD8E0",fontSize:9,fontWeight:"900"},busyCover:{position:"absolute",top:62,left:0,right:0,bottom:0,backgroundColor:"#09081044",alignItems:"center",justifyContent:"center"},busyText:{color:"#E8DDF4",fontSize:10,marginTop:8}
});
