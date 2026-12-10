import React, { useMemo } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

export type SceneObject = {
  id:string; type:"Block"|"Spawn"|"Light"; name:string;
  x:number; y:number; z:number; sx:number; sy:number; sz:number; color:string;
};
type Props = {objects:SceneObject[];selected:string|null;onSelect:(id:string|null)=>void};

export default function StudioViewport({objects,selected,onSelect}:Props){
  const {width}=useWindowDimensions();
  const scale=Math.max(.52,Math.min(1.08,(width-36)/520));
  const placed=useMemo(()=>objects.map((item)=>{
    const w=Math.max(24,Math.min(112,item.sx*13*scale));
    const h=Math.max(18,Math.min(90,item.sz*9*scale));
    const depth=Math.max(8,Math.min(48,item.sy*8*scale));
    const centerX=width*.48+(item.x-item.z)*10*scale;
    const centerY=177*scale+(item.x+item.z)*5*scale-item.y*8*scale;
    return {...item,left:Math.max(5,Math.min(width-18-w,centerX-w/2)),top:Math.max(8,Math.min(330*scale,centerY-h/2)),w,h,depth};
  }),[objects,width,scale]);
  return <View style={{flex:1,minHeight:360,backgroundColor:"#11101d",borderRadius:12,overflow:"hidden",padding:12}}>
    <View style={{position:"absolute",left:0,right:0,top:0,bottom:0,opacity:.22}}>
      {Array.from({length:8}).map((_,i)=><View key={"h"+i} style={{position:"absolute",left:0,right:0,top:30+i*42,height:1,backgroundColor:"#76648F"}}/>)}
      {Array.from({length:9}).map((_,i)=><View key={"v"+i} style={{position:"absolute",top:0,bottom:0,left:20+i*42,width:1,backgroundColor:"#76648F"}}/>)}
    </View>
    <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",zIndex:2}}>
      <Text style={{color:"#CDB5FF",fontWeight:"900",fontSize:11}}>LANTERN 3D SCENE</Text>
      <Text style={{color:"#82788F",fontSize:9}}>{objects.length} OBJECTS</Text>
    </View>
    {objects.length===0?<View style={{flex:1,alignItems:"center",justifyContent:"center"}}><Text style={{color:"#B5AABD",fontSize:12}}>오브젝트를 추가해 씬을 만들어 보세요.</Text></View>:placed.map(item=><Pressable key={item.id} onPress={()=>onSelect(item.id)} style={{position:"absolute",left:item.left,top:item.top,width:item.w,height:item.h+item.depth,borderRadius:5,alignItems:"center",justifyContent:"center",zIndex:item.y*10+10}}>
      {item.type==="Light"?<View style={{width:28,height:28,borderRadius:20,backgroundColor:item.color,borderWidth:selected===item.id?3:1,borderColor:selected===item.id?"#FFFFFF":"#FFFFFF88",shadowColor:item.color,shadowOpacity:.9,shadowRadius:15,elevation:8}}/>:
       item.type==="Spawn"?<View style={{width:item.w,height:11,borderRadius:99,backgroundColor:item.color,borderWidth:selected===item.id?3:1,borderColor:selected===item.id?"#FFFFFF":"#FFFFFF88"}}/>:
       <><View style={{position:"absolute",top:0,left:0,right:0,height:item.depth,backgroundColor:item.color,borderWidth:selected===item.id?2:1,borderColor:selected===item.id?"#FFFFFF":"#FFFFFF88",borderRadius:5,transform:[{skewX:"-25deg"}],opacity:.65}}/><View style={{width:item.w,height:item.h,backgroundColor:item.color,borderWidth:selected===item.id?3:1,borderColor:selected===item.id?"#FFFFFF":"#FFFFFF88",borderRadius:5,alignItems:"center",justifyContent:"center"}}><Text numberOfLines={1} style={{color:"#FFFFFF",fontSize:8,fontWeight:"900"}}>{item.name}</Text></View></>}
    </Pressable>)}
    <View style={{position:"absolute",bottom:10,left:12,right:12,flexDirection:"row",justifyContent:"space-between"}}><Text style={{color:"#81778F",fontSize:9}}>터치하여 오브젝트 선택</Text><Text style={{color:"#81778F",fontSize:9}}>X / Y / Z</Text></View>
  </View>;
}
