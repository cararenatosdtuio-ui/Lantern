import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";

export type SceneObject = {
  id:string; type:"Baseplate"|"Block"|"Sphere"|"Cylinder"|"Cone"|"Wedge"|"Plane"|"Spawn"|"Light"; name:string;
  x:number;y:number;z:number;sx:number;sy:number;sz:number;color:string;
  rx?:number;ry?:number;rz?:number;roughness?:number;metalness?:number;opacity?:number;
};
export type TransformMode = "translate"|"rotate"|"scale";
type Props = {
  objects:SceneObject[];selected:string|null;onSelect:(id:string|null)=>void;
  mode?:TransformMode;onTransform?:(id:string,patch:Partial<SceneObject>)=>void;
};

export default function StudioViewport({objects,selected,onSelect,mode="translate",onTransform}:Props){
  const host=useRef<any>(null);
  const latest=useRef({objects,selected,mode,onSelect,onTransform});
  latest.current={objects,selected,mode,onSelect,onTransform};

  useEffect(()=>{
    const el=host.current as HTMLElement|null;
    if(!el)return;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});}catch{return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.shadowMap.enabled=true;
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.domElement.style.cssText="width:100%;height:100%;display:block;outline:none;touch-action:none";
    el.appendChild(renderer.domElement);

    const scene=new THREE.Scene();
    scene.background=new THREE.Color("#11101d");
    const camera=new THREE.PerspectiveCamera(48,1,.1,400);
    camera.position.set(18,16,22);
    const orbit=new OrbitControls(camera,renderer.domElement);
    orbit.enableDamping=true;orbit.target.set(0,1,0);orbit.maxPolarAngle=Math.PI*.49;
    orbit.mouseButtons.LEFT=-1 as any;
    orbit.mouseButtons.MIDDLE=THREE.MOUSE.PAN;
    orbit.mouseButtons.RIGHT=THREE.MOUSE.ROTATE;
    orbit.screenSpacePanning=true;
    scene.add(new THREE.HemisphereLight(0xdcd2ff,0x292337,2));
    const sun=new THREE.DirectionalLight(0xffffff,2.2);
    sun.position.set(12,22,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:"#252236",roughness:.94}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-.06;floor.receiveShadow=true;scene.add(floor);
    const grid=new THREE.GridHelper(100,100,"#80689d","#42394f");grid.position.y=-.045;scene.add(grid);

    const content=new THREE.Group();scene.add(content);
    const byId=new Map<string,THREE.Object3D>();
    const pickables:THREE.Object3D[]=[];
    for(const item of latest.current.objects){
      const geometry=item.type==="Spawn"?new THREE.CylinderGeometry(.5,.5,.12,32)
        :item.type==="Light"||item.type==="Sphere"?new THREE.SphereGeometry(.5,28,20)
        :item.type==="Cylinder"?new THREE.CylinderGeometry(.5,.5,1,28)
        :item.type==="Cone"||item.type==="Wedge"?new THREE.ConeGeometry(.58,1, item.type==="Wedge"?4:28)
        :item.type==="Plane"?new THREE.PlaneGeometry(1,1)
        :new THREE.BoxGeometry(1,1,1);
      const material=new THREE.MeshStandardMaterial({color:item.color,roughness:item.roughness??.58,metalness:item.metalness??.08,transparent:(item.opacity??1)<1,opacity:item.opacity??1,emissive:item.type==="Light"?item.color:"#000000",emissiveIntensity:item.type==="Light"?.34:0,side:item.type==="Plane"?THREE.DoubleSide:THREE.FrontSide});
      const mesh=new THREE.Mesh(geometry,material);
      mesh.position.set(item.x,item.y,item.z);
      mesh.scale.set(item.sx,item.sy,item.sz);
      mesh.rotation.set(item.rx||0,item.ry||0,item.rz||0);
      if(item.type==="Plane")mesh.rotation.x+=-Math.PI/2;
      mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.sceneId=item.id;
      content.add(mesh);byId.set(item.id,mesh);pickables.push(mesh);
      if(item.type==="Baseplate"){
        const divisions=Math.max(4,Math.round(Math.min(item.sx,item.sz)/4));
        const plateGrid=new THREE.GridHelper(Math.min(item.sx,item.sz),divisions,"#40596D","#7891A2");
        plateGrid.position.set(item.x,item.y+item.sy/2+.012,item.z);
        const gridMaterials=Array.isArray(plateGrid.material)?plateGrid.material:[plateGrid.material];
        gridMaterials.forEach(m=>{m.transparent=true;m.opacity=.62;});
        content.add(plateGrid);
      }
      if(item.type==="Light"){const point=new THREE.PointLight(item.color,18,16);mesh.add(point);}
    }

    const gizmo=new TransformControls(camera,renderer.domElement);
    gizmo.setMode(latest.current.mode);gizmo.setSize(1.05);scene.add(gizmo.getHelper());
    const selectedMesh=latest.current.selected?byId.get(latest.current.selected):null;
    if(selectedMesh)gizmo.attach(selectedMesh);
    gizmo.addEventListener("dragging-changed",(event:any)=>{orbit.enabled=!event.value;});
    gizmo.addEventListener("mouseUp",()=>{
      const object=gizmo.object;
      const id=object?.userData.sceneId as string|undefined;
      if(!object||!id)return;
      latest.current.onTransform?.(id,{
        x:+object.position.x.toFixed(3),y:+object.position.y.toFixed(3),z:+object.position.z.toFixed(3),
        sx:+object.scale.x.toFixed(3),sy:+object.scale.y.toFixed(3),sz:+object.scale.z.toFixed(3),
        rx:+object.rotation.x.toFixed(4),ry:+object.rotation.y.toFixed(4),rz:+object.rotation.z.toFixed(4)
      });
    });

    const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
    const pick=(event:PointerEvent)=>{
      if(gizmo.dragging)return;
      const rect=renderer.domElement.getBoundingClientRect();
      pointer.set((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height*2-1));
      raycaster.setFromCamera(pointer,camera);
      const intersections=raycaster.intersectObjects(pickables,false);
      latest.current.onSelect(intersections.length?String(intersections[0].object.userData.sceneId):null);
    };
    renderer.domElement.addEventListener("pointerdown",pick);
    const focusSelected=(event:KeyboardEvent)=>{
      if(event.key.toLowerCase()!=="f")return;
      const target=event.target as HTMLElement|null;
      if(target&&["INPUT","TEXTAREA"].includes(target.tagName))return;
      const mesh=latest.current.selected?byId.get(latest.current.selected):null;
      if(!mesh)return;
      const direction=camera.position.clone().sub(orbit.target).normalize();
      const distance=Math.max(8,camera.position.distanceTo(orbit.target));
      orbit.target.copy(mesh.position);
      camera.position.copy(mesh.position).addScaledVector(direction,distance);
      camera.updateProjectionMatrix();
    };
    window.addEventListener("keydown",focusSelected);

    const resize=()=>{
      const width=Math.max(el.clientWidth,1),height=Math.max(el.clientHeight,1);
      camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);
    };
    const observer=new ResizeObserver(resize);observer.observe(el);resize();
    let frame=0;
    const animate=()=>{frame=requestAnimationFrame(animate);orbit.update();renderer.render(scene,camera);};animate();

    return()=>{
      cancelAnimationFrame(frame);observer.disconnect();
      renderer.domElement.removeEventListener("pointerdown",pick);
      window.removeEventListener("keydown",focusSelected);
      gizmo.detach();gizmo.dispose();orbit.dispose();
      scene.traverse((node)=>{
        const mesh=node as THREE.Mesh;mesh.geometry?.dispose();
        const material=mesh.material;
        if(Array.isArray(material))material.forEach(m=>m.dispose());
        else material?.dispose();
      });
      renderer.dispose();
      if(renderer.domElement.parentElement===el)el.removeChild(renderer.domElement);
    };
  },[objects,selected,mode,onSelect,onTransform]);

  return <View ref={(node:any)=>{host.current=node;}} style={{flex:1,minHeight:420,borderRadius:12,overflow:"hidden",backgroundColor:"#11101d"}}/>;
}
