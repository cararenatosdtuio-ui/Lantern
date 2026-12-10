import React,{useMemo} from "react";
import {Pressable,Text,View} from "react-native";
export type SceneObject={id:string;type:"Block"|"Spawn"|"Light";name:string;x:number;y:number;z:number;sx:number;sy:number;sz:number;color:string;rx?:number;ry?:number;rz?:number};
export type TransformMode="translate"|"rotate"|"scale";
type Props={objects:SceneObject[];selected:string|null;onSelect:(id:string|null)=>void;mode?:TransformMode;onTransform?:(id:string,patch:Partial<SceneObject>)=>void};
export default function StudioViewport({objects,selected,onSelect,mode="translate"}:Props){
 const placed=useMemo(()=>objects.map(o=>({...o,left:Math.max(3,Math.min(88,48+(o.x-o.z)*1.15)),top:Math.max(3,Math.min(82,45+(o.x+o.z)*.5-o.y*1.2))})),[objects]);
 return <View style={{flex:1,minHeight:360,backgroundColor:"#11101d",borderRadius:12,overflow:"hidden",padding:12}}>
  <View style={{flexDirection:"row",justifyContent:"space-between"}}><Text style={{color:"#CDB5FF",fontWeight:"900",fontSize:11}}>LANTERN MOBILE SCENE</Text><Text style={{color:"#82788F",fontSize:9}}>{mode.toUpperCase()}</Text></View>
  <View style={{flex:1,minHeight:300,marginTop:12,borderRadius:10,backgroundColor:"#1A1829",position:"relative",overflow:"hidden"}}>
   {Array.from({length:8}).map((_,i)=><View key={"h"+i} style={{position:"absolute",left:0,right:0,top:30+i*42,height:1,backgroundColor:"#76648F",opacity:.28}}/>)}
   {Array.from({length:9}).map((_,i)=><View key={"v"+i} style={{position:"absolute",top:0,bottom:0,left:20+i*42,width:1,backgroundColor:"#76648F",opacity:.28}}/>)}
   {placed.map(o=><Pressable key={o.id} onPress={()=>onSelect(o.id)} style={{position:"absolute",left:(o.left+"%") as `${number}%`,top:(o.top+"%") as `${number}%`,width:o.type==="Block"?34:20,height:o.type==="Block"?34:20,borderRadius:o.type==="Light"?99:5,backgroundColor:o.color,borderWidth:selected===o.id?3:1,borderColor:selected===o.id?"#FFF":"#FFFFFF88",alignItems:"center",justifyContent:"center"}}><Text style={{color:"#fff",fontSize:7,fontWeight:"900"}}>{o.type==="Spawn"?"S":o.type==="Light"?"L":""}</Text></Pressable>)}
  </View><Text style={{color:"#81778F",fontSize:9,marginTop:10}}>터치하여 오브젝트를 선택한 뒤 속성 패널에서 위치와 크기를 조절하세요.</Text>
 </View>;
}
