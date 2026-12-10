import React,{useCallback,useEffect,useRef} from "react";
import {GLView} from "expo-gl";
import {Platform,Text,View} from "react-native";
import * as THREE from "three";

export type SceneObject={
  id:string;type:"Baseplate"|"Block"|"Sphere"|"Cylinder"|"Cone"|"Wedge"|"Plane"|"Spawn"|"Light";name:string;
  x:number;y:number;z:number;sx:number;sy:number;sz:number;color:string;
  rx?:number;ry?:number;rz?:number;roughness?:number;metalness?:number;opacity?:number;
};
export type TransformMode="translate"|"rotate"|"scale";
type Props={
  objects:SceneObject[];selected:string|null;onSelect:(id:string|null)=>void;
  mode?:TransformMode;onTransform?:(id:string,patch:Partial<SceneObject>)=>void;
};
type NativeScene={
  gl:any;renderer:THREE.WebGLRenderer;scene:THREE.Scene;camera:THREE.PerspectiveCamera;
  group:THREE.Group;meshes:Map<string,THREE.Mesh>;frame:number;
  theta:number;phi:number;radius:number;target:THREE.Vector3;
};
type Gesture={button:number;startX:number;startY:number;lastX:number;lastY:number;objectId:string|null;moved:boolean};

function geometryFor(item:SceneObject):THREE.BufferGeometry{
  switch(item.type){
    case "Sphere":case "Light":return new THREE.SphereGeometry(.5,28,20);
    case "Cylinder":return new THREE.CylinderGeometry(.5,.5,1,28);
    case "Cone":return new THREE.ConeGeometry(.58,1,28);
    case "Wedge":return new THREE.ConeGeometry(.62,1,4);
    case "Plane":return new THREE.PlaneGeometry(1,1);
    case "Spawn":return new THREE.CylinderGeometry(.5,.5,.12,28);
    default:return new THREE.BoxGeometry(1,1,1);
  }
}

function applyObjects(native:NativeScene,objects:SceneObject[]){
  native.group.traverse(node=>{
    const drawable=node as THREE.Mesh;
    drawable.geometry?.dispose();
    const material=drawable.material;
    if(Array.isArray(material))material.forEach(part=>part.dispose());
    else material?.dispose();
  });
  native.group.clear();
  native.meshes.clear();
  for(const item of objects){
    const geometry=geometryFor(item);
    const material=new THREE.MeshStandardMaterial({
      color:item.color,roughness:item.roughness??.58,metalness:item.metalness??.08,
      transparent:(item.opacity??1)<1,opacity:item.opacity??1,
      emissive:item.type==="Light"?item.color:"#000000",
      emissiveIntensity:item.type==="Light"?.35:0,
      side:item.type==="Plane"?THREE.DoubleSide:THREE.FrontSide
    });
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(item.x,item.y,item.z);
    mesh.scale.set(Math.max(.05,item.sx),Math.max(.05,item.sy),Math.max(.05,item.sz));
    mesh.rotation.set(item.rx??0,item.ry??0,item.rz??0);
    if(item.type==="Plane")mesh.rotation.x-=Math.PI/2;
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.sceneId=item.id;
    native.group.add(mesh);native.meshes.set(item.id,mesh);
    if(item.type==="Baseplate"){
      const divisions=Math.max(4,Math.round(Math.min(item.sx,item.sz)/4));
      const plateGrid=new THREE.GridHelper(Math.min(item.sx,item.sz),divisions,0x40596D,0x7891A2);
      plateGrid.position.set(item.x,item.y+item.sy/2+.012,item.z);
      native.group.add(plateGrid);
    }
    if(item.type==="Light"){
      const lamp=new THREE.PointLight(item.color,12,14);
      lamp.position.set(0,.15,0);mesh.add(lamp);
    }
  }
}

export default function StudioViewport({objects,selected,onSelect,mode="translate",onTransform}:Props){
  const native=useRef<NativeScene|null>(null);
  const latest=useRef({objects,selected,mode,onSelect,onTransform});
  latest.current={objects,selected,mode,onSelect,onTransform};
  const gesture=useRef<Gesture|null>(null);
  const layout=useRef({width:1,height:1});
  const container=useRef<any>(null);

  const onContextCreate=useCallback((gl:any)=>{
    const canvas={
      width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
      clientWidth:gl.drawingBufferWidth,clientHeight:gl.drawingBufferHeight,style:{},
      addEventListener:()=>{},removeEventListener:()=>{},getContext:()=>gl
    };
    const renderer=new THREE.WebGLRenderer({
      canvas:canvas as unknown as HTMLCanvasElement,
      context:gl as unknown as WebGLRenderingContext,
      antialias:true
    });
    renderer.setPixelRatio(1);
    renderer.setSize(gl.drawingBufferWidth,gl.drawingBufferHeight,false);
    renderer.shadowMap.enabled=true;
    renderer.outputColorSpace=THREE.SRGBColorSpace;

    const scene=new THREE.Scene();
    scene.background=new THREE.Color("#11101D");
    const camera=new THREE.PerspectiveCamera(48,1,.1,500);
    const target=new THREE.Vector3(0,1,0);
    const state:NativeScene={
      gl,renderer,scene,camera,group:new THREE.Group(),meshes:new Map(),frame:0,
      theta:.72,phi:.52,radius:29,target
    };
    scene.add(new THREE.HemisphereLight(0xE2D8FF,0x282238,2));
    const sun=new THREE.DirectionalLight(0xFFFFFF,2.2);
    sun.position.set(12,22,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:"#242135",roughness:.95}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-.07;floor.receiveShadow=true;scene.add(floor);
    const grid=new THREE.GridHelper(100,100,"#80689D","#42394F");grid.position.y=-.05;scene.add(grid);
    scene.add(state.group);
    native.current=state;
    applyObjects(state,latest.current.objects);
    const updateCamera=()=>{
      const h=Math.cos(state.phi)*state.radius;
      camera.position.set(
        target.x+Math.sin(state.theta)*h,
        target.y+Math.sin(state.phi)*state.radius,
        target.z+Math.cos(state.theta)*h
      );
      camera.lookAt(target);
    };
    updateCamera();
    const draw=()=>{
      state.frame=requestAnimationFrame(draw);
      renderer.render(scene,camera);
      gl.endFrameEXP?.();
    };
    draw();
  },[]);

  useEffect(()=>{
    if(native.current)applyObjects(native.current,objects);
  },[objects]);

  useEffect(()=>{
    const state=native.current;
    if(!state)return;
    for(const [id,mesh] of state.meshes){
      const material=mesh.material as THREE.MeshStandardMaterial;
      material.emissive.set(id===selected?"#38234F":(mesh.userData.sceneType==="Light"?"#000000":"#000000"));
      material.emissiveIntensity=id===selected?.35:0;
    }
  },[selected,objects]);

  useEffect(()=>()=>{ 
    const state=native.current;
    if(!state)return;
    cancelAnimationFrame(state.frame);
    state.renderer.dispose();
    state.scene.traverse((node)=>{
      const item=node as THREE.Mesh;
      item.geometry?.dispose();
      const material=item.material;
      if(Array.isArray(material))material.forEach(part=>part.dispose());
      else material?.dispose();
    });
    native.current=null;
  },[]);

  useEffect(()=>{
    if(Platform.OS!=="web")return;
    const element=container.current as HTMLElement|null;
    if(!element)return;
    const updateOrbit=(state:NativeScene,dx:number,dy:number)=>{
      state.theta-=dx*.008;
      state.phi=THREE.MathUtils.clamp(state.phi+dy*.008,.08,1.42);
      const h=Math.cos(state.phi)*state.radius;
      state.camera.position.set(
        state.target.x+Math.sin(state.theta)*h,
        state.target.y+Math.sin(state.phi)*state.radius,
        state.target.z+Math.cos(state.theta)*h
      );
      state.camera.lookAt(state.target);
    };
    const updatePan=(state:NativeScene,dx:number,dy:number)=>{
      const right=new THREE.Vector3().setFromMatrixColumn(state.camera.matrix,0);
      const up=new THREE.Vector3().setFromMatrixColumn(state.camera.matrix,1);
      const amount=state.radius*.0017;
      const shift=right.multiplyScalar(-dx*amount).add(up.multiplyScalar(dy*amount));
      state.target.add(shift);state.camera.position.add(shift);state.camera.lookAt(state.target);
    };
    const onContextMenu=(event:MouseEvent)=>event.preventDefault();
    element.tabIndex=0;
    element.style.outline="none";
    const onMouseDown=(event:MouseEvent)=>{
      if(event.button!==0&&event.button!==1&&event.button!==2)return;
      const state=native.current;if(!state)return;
      event.preventDefault();
      element.focus({preventScroll:true});
      const rect=element.getBoundingClientRect();
      const x=event.clientX-rect.left,y=event.clientY-rect.top;
      layout.current={width:Math.max(rect.width,1),height:Math.max(rect.height,1)};
      let objectId:string|null=null;
      if(event.button===0){
        const pointer=new THREE.Vector2(x/Math.max(rect.width,1)*2-1,-(y/Math.max(rect.height,1)*2-1));
        const raycaster=new THREE.Raycaster();raycaster.setFromCamera(pointer,state.camera);
        const hits=raycaster.intersectObjects(Array.from(state.meshes.values()),false);
        if(hits.length)objectId=String(hits[0].object.userData.sceneId);
        latest.current.onSelect(objectId);
      }
      gesture.current={button:event.button,startX:x,startY:y,lastX:x,lastY:y,objectId,moved:false};
      if(event.button===2)element.style.cursor="grabbing";
      else if(event.button===1)element.style.cursor="move";
      else element.style.cursor=objectId?"grabbing":"default";
    };
    const onMouseMove=(event:MouseEvent)=>{
      const g=gesture.current,state=native.current;if(!g||!state)return;
      const rect=element.getBoundingClientRect();
      const x=event.clientX-rect.left,y=event.clientY-rect.top;
      const dx=x-g.lastX,dy=y-g.lastY;g.lastX=x;g.lastY=y;
      if(Math.hypot(x-g.startX,y-g.startY)>3)g.moved=true;
      if(g.button===2){updateOrbit(state,dx,dy);return;}
      if(g.button===1){updatePan(state,dx,dy);return;}
      if(g.button!==0||!g.objectId)return;
      const mesh=state.meshes.get(g.objectId);if(!mesh)return;
      if(latest.current.mode==="translate"){mesh.position.x+=dx*.035;mesh.position.z+=dy*.035;}
      else if(latest.current.mode==="rotate"){mesh.rotation.y+=dx*.012;mesh.rotation.x+=dy*.01;}
      else{
        mesh.scale.x=Math.max(.1,mesh.scale.x+dx*.018);
        mesh.scale.z=Math.max(.1,mesh.scale.z+dx*.018);
        mesh.scale.y=Math.max(.1,mesh.scale.y-dy*.018);
      }
    };
    const onMouseUp=()=>{
      const g=gesture.current,state=native.current;
      if(g?.button===0&&g.moved&&g.objectId&&state){
        const mesh=state.meshes.get(g.objectId);
        if(mesh)latest.current.onTransform?.(g.objectId,{
          x:+mesh.position.x.toFixed(3),y:+mesh.position.y.toFixed(3),z:+mesh.position.z.toFixed(3),
          sx:+mesh.scale.x.toFixed(3),sy:+mesh.scale.y.toFixed(3),sz:+mesh.scale.z.toFixed(3),
          rx:+mesh.rotation.x.toFixed(4),ry:+mesh.rotation.y.toFixed(4),rz:+mesh.rotation.z.toFixed(4)
        });
      }
      gesture.current=null;element.style.cursor="default";
    };
    const onWheel=(event:WheelEvent)=>{
      const state=native.current;if(!state)return;
      event.preventDefault();
      state.radius=THREE.MathUtils.clamp(state.radius*Math.exp(event.deltaY*.001),3,260);
      const h=Math.cos(state.phi)*state.radius;
      state.camera.position.set(
        state.target.x+Math.sin(state.theta)*h,
        state.target.y+Math.sin(state.phi)*state.radius,
        state.target.z+Math.cos(state.theta)*h
      );
      state.camera.lookAt(state.target);
    };
    const onKeyDown=(event:KeyboardEvent)=>{
      const target=event.target as HTMLElement|null;
      if(target&&["INPUT","TEXTAREA"].includes(target.tagName))return;
      const state=native.current;if(!state)return;
      const key=event.key.toLowerCase();
      if(key==="f"){
        const mesh=latest.current.selected?state.meshes.get(latest.current.selected):null;
        if(mesh){
          state.target.copy(mesh.position);
          const radius=Math.max(mesh.scale.x,mesh.scale.y,mesh.scale.z)*2.8;
          state.radius=THREE.MathUtils.clamp(radius+5,6,220);
          const h=Math.cos(state.phi)*state.radius;
          state.camera.position.set(
            state.target.x+Math.sin(state.theta)*h,
            state.target.y+Math.sin(state.phi)*state.radius,
            state.target.z+Math.cos(state.theta)*h
          );
          state.camera.lookAt(state.target);
        }
        event.preventDefault();return;
      }
      const speed=event.shiftKey?4:1;
      const forward=new THREE.Vector3();state.camera.getWorldDirection(forward);forward.y=0;forward.normalize();
      const right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();
      const shift=new THREE.Vector3();
      if(key==="w")shift.addScaledVector(forward,speed);
      else if(key==="s")shift.addScaledVector(forward,-speed);
      else if(key==="d")shift.addScaledVector(right,speed);
      else if(key==="a")shift.addScaledVector(right,-speed);
      else if(key==="e")shift.y+=speed;
      else if(key==="q")shift.y-=speed;
      else if(key===","){state.theta+=.08;}
      else if(key==="."){state.theta-=.08;}
      else return;
      state.target.add(shift);state.camera.position.add(shift);
      if(key===","||key==="."){
        const h=Math.cos(state.phi)*state.radius;
        state.camera.position.set(
          state.target.x+Math.sin(state.theta)*h,
          state.target.y+Math.sin(state.phi)*state.radius,
          state.target.z+Math.cos(state.theta)*h
        );
      }
      state.camera.lookAt(state.target);event.preventDefault();
    };
    element.addEventListener("contextmenu",onContextMenu);
    element.addEventListener("mousedown",onMouseDown);
    element.addEventListener("keydown",onKeyDown);
    element.addEventListener("wheel",onWheel,{passive:false});
    window.addEventListener("mousemove",onMouseMove);
    window.addEventListener("mouseup",onMouseUp);
    return()=>{
      element.removeEventListener("contextmenu",onContextMenu);
      element.removeEventListener("mousedown",onMouseDown);
      element.removeEventListener("keydown",onKeyDown);
      element.removeEventListener("wheel",onWheel);
      window.removeEventListener("mousemove",onMouseMove);
      window.removeEventListener("mouseup",onMouseUp);
    };
  },[]);
  
  const onLayout=(event:any)=>{
    const {width,height}=event.nativeEvent.layout;
    layout.current={width:Math.max(width,1),height:Math.max(height,1)};
    if(native.current){
      native.current.camera.aspect=layout.current.width/layout.current.height;
      native.current.camera.updateProjectionMatrix();
    }
  };

  const onTouchStart=(event:any)=>{
    const x=event.nativeEvent.locationX,y=event.nativeEvent.locationY;
    let objectId:string|null=null;
    const state=native.current;
    if(state){
      const pointer=new THREE.Vector2(x/layout.current.width*2-1,-(y/layout.current.height*2-1));
      const raycaster=new THREE.Raycaster();raycaster.setFromCamera(pointer,state.camera);
      const hits=raycaster.intersectObjects(Array.from(state.meshes.values()),false);
      if(hits.length)objectId=String(hits[0].object.userData.sceneId);
    }
    latest.current.onSelect(objectId);
    gesture.current={button:0,startX:x,startY:y,lastX:x,lastY:y,objectId,moved:false};
  };

  const onTouchMove=(event:any)=>{
    const g=gesture.current,state=native.current;
    if(!g||!state)return;
    const x=event.nativeEvent.locationX,y=event.nativeEvent.locationY;
    const dx=x-g.lastX,dy=y-g.lastY;
    g.lastX=x;g.lastY=y;
    if(Math.hypot(x-g.startX,y-g.startY)<5)return;
    g.moved=true;
    if(g.objectId){
      const mesh=state.meshes.get(g.objectId);
      if(!mesh)return;
      if(latest.current.mode==="translate"){mesh.position.x+=dx*.035;mesh.position.z+=dy*.035;}
      else if(latest.current.mode==="rotate"){mesh.rotation.y+=dx*.012;mesh.rotation.x+=dy*.01;}
      else{
        mesh.scale.x=Math.max(.1,mesh.scale.x+dx*.018);
        mesh.scale.z=Math.max(.1,mesh.scale.z+dx*.018);
        mesh.scale.y=Math.max(.1,mesh.scale.y-dy*.018);
      }
    }else{
      state.theta-=dx*.008;
      state.phi=THREE.MathUtils.clamp(state.phi+dy*.008,.08,1.35);
      const h=Math.cos(state.phi)*state.radius;
      state.camera.position.set(
        state.target.x+Math.sin(state.theta)*h,
        state.target.y+Math.sin(state.phi)*state.radius,
        state.target.z+Math.cos(state.theta)*h
      );
      state.camera.lookAt(state.target);
    }
  };

  const onTouchEnd=()=>{
    const g=gesture.current,state=native.current;
    if(g?.moved&&g.objectId&&state){
      const mesh=state.meshes.get(g.objectId);
      if(mesh)latest.current.onTransform?.(g.objectId,{
        x:+mesh.position.x.toFixed(3),y:+mesh.position.y.toFixed(3),z:+mesh.position.z.toFixed(3),
        sx:+mesh.scale.x.toFixed(3),sy:+mesh.scale.y.toFixed(3),sz:+mesh.scale.z.toFixed(3),
        rx:+mesh.rotation.x.toFixed(4),ry:+mesh.rotation.y.toFixed(4),rz:+mesh.rotation.z.toFixed(4)
      });
    }
    gesture.current=null;
  };

  return <View
    onLayout={onLayout}
    onStartShouldSetResponder={()=>true}
    onMoveShouldSetResponder={()=>Platform.OS!=="web"}
    onResponderGrant={onTouchStart}
    onResponderMove={onTouchMove}
    onResponderRelease={onTouchEnd}
    onResponderTerminate={onTouchEnd}
    style={{flex:1,minHeight:420,borderRadius:12,overflow:"hidden",backgroundColor:"#11101D"}}
  >
    <GLView style={{flex:1}} onContextCreate={onContextCreate}/>
    <View pointerEvents="none" style={{position:"absolute",left:10,top:10,backgroundColor:"#100D17CC",paddingHorizontal:9,paddingVertical:6,borderRadius:7}}>
      <Text style={{color:"#DCCBFA",fontSize:9,fontWeight:"900"}}>3D TOUCH EDITOR · {mode.toUpperCase()}</Text>
    </View>
  </View>;
}
