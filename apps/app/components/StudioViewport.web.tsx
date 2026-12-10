import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
export type SceneObject={id:string;type:"Block"|"Spawn"|"Light";name:string;x:number;y:number;z:number;sx:number;sy:number;sz:number;color:string};
type Props={objects:SceneObject[];selected:string|null;onSelect:(id:string|null)=>void};
export default function StudioViewport({objects,selected,onSelect}:Props){
 const host=useRef<any>(null), group=useRef<THREE.Group|null>(null), invalidate=useRef<()=>void>(()=>{});
 const latest=useRef({objects,selected,onSelect}); latest.current={objects,selected,onSelect};
 useEffect(()=>{
  const el=host.current as HTMLElement|null;if(!el)return;
  const scene=new THREE.Scene();scene.background=new THREE.Color("#11101d");scene.fog=new THREE.Fog("#11101d",45,130);
  const camera=new THREE.PerspectiveCamera(55,1,.1,300);camera.position.set(17,14,20);
  const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.domElement.style.cssText="width:100%;height:100%;display:block;outline:none;touch-action:none";el.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.set(0,1,0);controls.maxPolarAngle=Math.PI*.49;
  scene.add(new THREE.HemisphereLight(0xc9c5ff,0x30243b,2));
  const sun=new THREE.DirectionalLight(0xffffff,2.4);sun.position.set(9,18,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:"#242033",roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-.04;floor.receiveShadow=true;scene.add(floor);
  const grid=new THREE.GridHelper(100,100,"#62547d","#373047");grid.position.y=-.02;scene.add(grid);
  const content=new THREE.Group();scene.add(content);group.current=content;
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
  const handle=(e:PointerEvent)=>{const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1));ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(content.children,true).find(x=>x.object.userData.objectId);latest.current.onSelect(hit?hit.object.userData.objectId:null);};
  renderer.domElement.addEventListener("pointerdown",handle);
  const resize=()=>{const w=Math.max(el.clientWidth,1),h=Math.max(el.clientHeight,1);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);};
  const ro=new ResizeObserver(resize);ro.observe(el);resize();
  let frame=0;const animate=()=>{frame=requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);};animate();
  invalidate.current=()=>{};
  return()=>{cancelAnimationFrame(frame);ro.disconnect();renderer.domElement.removeEventListener("pointerdown",handle);controls.dispose();content.traverse(o=>{const m=o as THREE.Mesh;m.geometry?.dispose();if(Array.isArray(m.material))m.material.forEach(x=>x.dispose());else m.material?.dispose();});floor.geometry.dispose();(floor.material as THREE.Material).dispose();renderer.dispose();if(renderer.domElement.parentElement===el)el.removeChild(renderer.domElement);group.current=null;};
 },[]);
 useEffect(()=>{
  const g=group.current;if(!g)return;
  while(g.children.length){const o=g.children[0];g.remove(o);o.traverse(n=>{const m=n as THREE.Mesh;m.geometry?.dispose();if(Array.isArray(m.material))m.material.forEach(x=>x.dispose());else m.material?.dispose();});}
  for(const item of objects){
   const geometry=item.type==="Spawn"?new THREE.CylinderGeometry(Math.max(item.sx,item.sz)*.5,Math.max(item.sx,item.sz)*.5,.25,32):item.type==="Light"?new THREE.SphereGeometry(.45,20,16):new THREE.BoxGeometry(Math.max(.1,item.sx),Math.max(.1,item.sy),Math.max(.1,item.sz));
   const material=new THREE.MeshStandardMaterial({color:item.color,roughness:.62,emissive:item.type==="Light"?item.color:"#000000",emissiveIntensity:item.type==="Light"?.45:0});
   const mesh=new THREE.Mesh(geometry,material);mesh.position.set(item.x,item.y+(item.type==="Spawn"?.13:0),item.z);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.objectId=item.id;
   if(item.id===selected){const edges=new THREE.EdgesGeometry(geometry);const outline=new THREE.LineSegments(edges,new THREE.LineBasicMaterial({color:"#FFFFFF"}));mesh.add(outline);}
   g.add(mesh);
   if(item.type==="Light"){const light=new THREE.PointLight(item.color,18,14);light.position.copy(mesh.position);g.add(light);}
  }
 },[objects,selected]);
 return <View ref={(node:any)=>{host.current=node;}} style={{flex:1,minHeight:280,backgroundColor:"#11101d",borderRadius:10,overflow:"hidden"}}/>;
}
