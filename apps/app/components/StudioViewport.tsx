import React from "react";
import {View,Text,Pressable} from "react-native";
export type SceneObject={id:string;type:"Block"|"Spawn"|"Light";name:string;x:number;y:number;z:number;sx:number;sy:number;sz:number;color:string};
type Props={objects:SceneObject[];selected:string|null;onSelect:(id:string|null)=>void};
export default function StudioViewport({objects,selected,onSelect}:Props){return <View style={{flex:1,minHeight:280,backgroundColor:"#11101d",borderRadius:10,padding:16}}><Text style={{color:"#CDB5FF",fontWeight:"900",marginBottom:10}}>LANTERN 3D SCENE</Text><Text style={{color:"#A49BAF",marginBottom:10}}>모바일 네이티브 3D 렌더러는 다음 연결 단계입니다.</Text>{objects.map(o=><Pressable key={o.id} onPress={()=>onSelect(o.id)} style={{padding:10,backgroundColor:selected===o.id?"#39294E":"transparent"}}><Text style={{color:"#E5DDF0"}}>{o.type} · {o.name} · 위치 ({o.x}, {o.y}, {o.z})</Text></Pressable>)}</View>}
