import React,{useCallback,useEffect,useRef,useState} from "react";
import {Pressable,Text,View} from "react-native";
import {GLView} from "expo-gl";
import * as THREE from "three";

export type RuntimeObject={
  id:string;type:"Baseplate"|"Block"|"Sphere"|"Cylinder"|"Cone"|"Wedge"|"Plane"|"Spawn"|"Light";name:string;
  x:number;y:number;z:number;sx:number;sy:number;sz:number;color:string;
  rx?:number;ry?:number;rz?:number;roughness?:number;metalness?:number;opacity?:number;
};
type RemotePlayer={id:string;username:string;display_name?:string|null;x:number;z:number};
type Props={objects:RuntimeObject[];avatarRig?:'R6'|'R15';remotePlayers?:RemotePlayer[];onPositionChange?:(position:{x:number;z:number})=>void};
type RuntimeScene={
  gl:any;renderer:THREE.WebGLRenderer;scene:THREE.Scene;camera:THREE.PerspectiveCamera;
  world:THREE.Group;player:THREE.Group;remotePlayers:Map<string,THREE.Group>;frame:number;
};
const geometryFor=(item:RuntimeObject):THREE.BufferGeometry=>{
  switch(item.type){
    case "Sphere":case "Light":return new THREE.SphereGeometry(.5,24,18);
    case "Cylinder":return new THREE.CylinderGeometry(.5,.5,1,24);
    case "Cone":return new THREE.ConeGeometry(.58,1,24);
    case "Wedge":return new THREE.ConeGeometry(.62,1,4);
    case "Plane":return new THREE.PlaneGeometry(1,1);
    case "Spawn":return new THREE.CylinderGeometry(.5,.5,.12,24);
    default:return new THREE.BoxGeometry(1,1,1);
  }
};
function clearGroup(group:THREE.Group){
  while(group.children.length){
    const child=group.children[0];group.remove(child);
    child.traverse(node=>{
      const mesh=node as THREE.Mesh;mesh.geometry?.dispose();
      const material=mesh.material;
      if(Array.isArray(material))material.forEach(part=>part.dispose());
      else material?.dispose();
    });
  }
}
function fillWorld(state:RuntimeScene,objects:RuntimeObject[]){
  clearGroup(state.world);
  for(const item of objects){
    const mesh=new THREE.Mesh(geometryFor(item),new THREE.MeshStandardMaterial({
      color:item.color,roughness:item.roughness??.64,metalness:item.metalness??.05,
      transparent:(item.opacity??1)<1,opacity:item.opacity??1,
      emissive:item.type==="Light"?item.color:"#000000",emissiveIntensity:item.type==="Light"?.45:0,
      side:item.type==="Plane"?THREE.DoubleSide:THREE.FrontSide
    }));
    mesh.position.set(item.x,item.y+(item.type==="Spawn"?.1:0),item.z);
    mesh.scale.set(Math.max(.1,item.sx),Math.max(.1,item.sy),Math.max(.1,item.sz));
    mesh.rotation.set(item.rx??0,item.ry??0,item.rz??0);
    if(item.type==="Plane")mesh.rotation.x-=Math.PI/2;
    mesh.castShadow=true;mesh.receiveShadow=true;state.world.add(mesh);
    if(item.type==="Baseplate"){
      const divisions=Math.max(4,Math.round(Math.min(item.sx,item.sz)/4));
      const plateGrid=new THREE.GridHelper(Math.min(item.sx,item.sz),divisions,0x40596D,0x7891A2);
      plateGrid.position.set(item.x,item.y+item.sy/2+.012,item.z);
      state.world.add(plateGrid);
    }
    if(item.type==="Light"){
      const lamp=new THREE.PointLight(item.color,12,14);lamp.position.copy(mesh.position);state.world.add(lamp);
    }
  }
}
function fillAvatar(player:THREE.Group,rig:"R6"|"R15"){
  clearGroup(player);
  const skin="#F4D24D",shirt="#3478C9",pants="#31965B";
  const parts=rig==="R6"?[
    {size:[.72,.82,.38],pos:[0,1.05,0],color:shirt},
    {size:[.48,.48,.42],pos:[0,1.72,0],color:skin},
    {size:[.2,.78,.28],pos:[-.46,1.05,0],color:skin},
    {size:[.2,.78,.28],pos:[.46,1.05,0],color:skin},
    {size:[.27,.72,.32],pos:[-.19,.32,0],color:pants},
    {size:[.27,.72,.32],pos:[.19,.32,0],color:pants}
  ]:[
    {size:[.72,.48,.38],pos:[0,1.36,0],color:shirt},
    {size:[.72,.28,.38],pos:[0,1.02,0],color:shirt},
    {size:[.48,.48,.42],pos:[0,1.78,0],color:skin},
    {size:[.2,.39,.28],pos:[-.46,1.38,0],color:skin},
    {size:[.18,.36,.26],pos:[-.46,1.0,0],color:skin},
    {size:[.2,.17,.28],pos:[-.46,.72,0],color:skin},
    {size:[.2,.39,.28],pos:[.46,1.38,0],color:skin},
    {size:[.18,.36,.26],pos:[.46,1.0,0],color:skin},
    {size:[.2,.17,.28],pos:[.46,.72,0],color:skin},
    {size:[.27,.39,.32],pos:[-.19,.68,0],color:pants},
    {size:[.25,.36,.3],pos:[-.19,.29,0],color:pants},
    {size:[.29,.14,.42],pos:[-.19,.07,.035],color:pants},
    {size:[.27,.39,.32],pos:[.19,.68,0],color:pants},
    {size:[.25,.36,.3],pos:[.19,.29,0],color:pants},
    {size:[.29,.14,.42],pos:[.19,.07,.035],color:pants}
  ];
  const material=(color:string)=>new THREE.MeshStandardMaterial({color,roughness:.72});
  for(const p of parts){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(...p.size as [number,number,number]),material(p.color));
    mesh.position.set(...p.pos as [number,number,number]);mesh.castShadow=true;mesh.receiveShadow=true;player.add(mesh);
  }
}

export default function WorldRuntime({objects,avatarRig="R6",remotePlayers=[],onPositionChange}:Props){
  const latestRig=useRef<"R6"|"R15">(avatarRig);latestRig.current=avatarRig;
  const runtime=useRef<RuntimeScene|null>(null);
  const latest=useRef(objects);latest.current=objects;
  const [position,setPosition]=useState({x:0,z:0});
  const [ready,setReady]=useState(false);

  const onContextCreate=useCallback((gl:any)=>{
    const canvas={width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,clientWidth:gl.drawingBufferWidth,clientHeight:gl.drawingBufferHeight,style:{},addEventListener:()=>{},removeEventListener:()=>{},getContext:()=>gl};
    const renderer=new THREE.WebGLRenderer({canvas:canvas as unknown as HTMLCanvasElement,context:gl as unknown as WebGLRenderingContext,antialias:true});
    renderer.setPixelRatio(1);renderer.setSize(gl.drawingBufferWidth,gl.drawingBufferHeight,false);renderer.shadowMap.enabled=true;renderer.outputColorSpace=THREE.SRGBColorSpace;
    const scene=new THREE.Scene();scene.background=new THREE.Color("#11101D");scene.fog=new THREE.Fog("#11101D",55,150);
    const camera=new THREE.PerspectiveCamera(62,gl.drawingBufferWidth/Math.max(gl.drawingBufferHeight,1),.1,350);
    const state:RuntimeScene={gl,renderer,scene,camera,world:new THREE.Group(),player:new THREE.Group(),remotePlayers:new Map(),frame:0};
    scene.add(new THREE.HemisphereLight(0xE2D8FF,0x282238,1.8));
    const sun=new THREE.DirectionalLight(0xFFFFFF,2.1);sun.position.set(10,20,12);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:"#252236",roughness:.94}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-.06;floor.receiveShadow=true;scene.add(floor);
    const grid=new THREE.GridHelper(100,100,"#675A83","#393246");grid.position.y=-.045;scene.add(grid);
    fillAvatar(state.player,latestRig.current);scene.add(state.world);scene.add(state.player);
    const spawn=latest.current.find(item=>item.type==="Spawn");
    const start={x:spawn?.x??0,z:spawn?.z??0};setPosition(start);
    state.player.position.set(start.x,0,start.z);
    camera.position.set(start.x+8,8,start.z+11);camera.lookAt(start.x,1,start.z);
    fillWorld(state,latest.current);runtime.current=state;setReady(true);
    const draw=()=>{state.frame=requestAnimationFrame(draw);renderer.render(scene,camera);gl.endFrameEXP?.();};draw();
  },[]);

  useEffect(()=>{if(runtime.current)fillWorld(runtime.current,objects);},[objects]);
  useEffect(()=>{if(runtime.current)fillAvatar(runtime.current.player,avatarRig);},[avatarRig]);
  useEffect(()=>{
    const state=runtime.current;if(!state)return;
    const active=new Set(remotePlayers.map(player=>player.id));
    for(const [id,group] of state.remotePlayers){
      if(active.has(id))continue;
      state.scene.remove(group);clearGroup(group);state.remotePlayers.delete(id);
    }
    for(const player of remotePlayers){
      let group=state.remotePlayers.get(player.id);
      if(!group){
        group=new THREE.Group();fillAvatar(group,latestRig.current);
        state.remotePlayers.set(player.id,group);state.scene.add(group);
      }
      group.position.set(player.x,0,player.z);
    }
  },[remotePlayers,avatarRig]);
  useEffect(()=>{onPositionChange?.(position);},[position,onPositionChange]);
  useEffect(()=>()=>{const state=runtime.current;if(!state)return;cancelAnimationFrame(state.frame);state.renderer.dispose();state.scene.traverse(node=>{const mesh=node as THREE.Mesh;mesh.geometry?.dispose();const material=mesh.material;if(Array.isArray(material))material.forEach(part=>part.dispose());else material?.dispose();});runtime.current=null;},[]);

  const move=useCallback((dx:number,dz:number)=>{
    const state=runtime.current;if(!state)return;
    setPosition(current=>{
      let x=THREE.MathUtils.clamp(current.x+dx,-70,70),z=THREE.MathUtils.clamp(current.z+dz,-70,70);
      for(const item of latest.current){
        if(item.type!=="Block")continue;
        const overlapsX=Math.abs(x-item.x)<Math.max(.1,item.sx)/2+.42;
        const overlapsZ=Math.abs(z-item.z)<Math.max(.1,item.sz)/2+.42;
        const overlapsY=1.0>item.y-item.sy/2&&0<item.y+item.sy/2;
        if(overlapsX&&overlapsZ&&overlapsY){x=current.x;z=current.z;break;}
      }
      const shiftX=x-current.x,shiftZ=z-current.z;
      state.player.position.set(x,0,z);
      state.camera.position.x+=shiftX;state.camera.position.z+=shiftZ;state.camera.lookAt(x,1,z);
      return {x,z};
    });
  },[]);

  useEffect(()=>{
    if(typeof window==="undefined")return;
    const onKeyDown=(event:KeyboardEvent)=>{
      const target=event.target as HTMLElement|null;
      if(target&&(target.tagName==="INPUT"||target.tagName==="TEXTAREA"||target.isContentEditable))return;
      if(event.altKey||event.ctrlKey||event.metaKey)return;
      switch(event.key.toLowerCase()){
        case "w":case "arrowup":event.preventDefault();move(0,-2);break;
        case "s":case "arrowdown":event.preventDefault();move(0,2);break;
        case "a":case "arrowleft":event.preventDefault();move(-2,0);break;
        case "d":case "arrowright":event.preventDefault();move(2,0);break;
      }
    };
    window.addEventListener("keydown",onKeyDown);
    return()=>window.removeEventListener("keydown",onKeyDown);
  },[move]);

  return <View style={{backgroundColor:"#10101B",borderRadius:12,padding:12,minHeight:430}}>
    <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:9}}>
      <Text style={{color:"#DCC8FF",fontWeight:"900",fontSize:11}}>LANTERN 3D WORLD</Text>
      <Text style={{color:"#8D83A0",fontSize:9}}>{ready?"실시간 3D":"3D 로딩 중"}</Text>
    </View>
    <View style={{height:320,borderRadius:10,overflow:"hidden",backgroundColor:"#11101D"}}>
      <GLView style={{flex:1}} onContextCreate={onContextCreate}/>
    </View>
    <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:12}}>
      <Text style={{color:"#9A91A8",fontSize:10}}>방향 패드로 R6 / R15 캐릭터를 이동하세요.</Text>
      <Text style={{color:"#BFA6E7",fontSize:9}}>X {position.x.toFixed(1)} · Z {position.z.toFixed(1)}</Text>
    </View>
    <View style={{alignItems:"center",gap:6,marginTop:10}}>
      <Pressable onPress={()=>move(0,-2)} style={controlStyle}><Text style={controlText}>↑</Text></Pressable>
      <View style={{flexDirection:"row",gap:8}}>
        <Pressable onPress={()=>move(-2,0)} style={controlStyle}><Text style={controlText}>←</Text></Pressable>
        <Pressable onPress={()=>move(0,2)} style={controlStyle}><Text style={controlText}>↓</Text></Pressable>
        <Pressable onPress={()=>move(2,0)} style={controlStyle}><Text style={controlText}>→</Text></Pressable>
      </View>
    </View>
  </View>;
}
const controlStyle={width:54,height:42,alignItems:"center" as const,justifyContent:"center" as const,backgroundColor:"#342744",borderWidth:1,borderColor:"#5B4774",borderRadius:9};
const controlText={color:"#EFE4FF",fontSize:19,fontWeight:"900" as const};
