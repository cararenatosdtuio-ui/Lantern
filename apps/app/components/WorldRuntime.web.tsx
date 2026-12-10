import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export type RuntimeObject = {
  id: string; type: "Baseplate" | "Block" | "Sphere" | "Cylinder" | "Cone" | "Wedge" | "Plane" | "Spawn" | "Light"; name: string;
  x: number; y: number; z: number; sx: number; sy: number; sz: number; rx?:number; ry?:number; rz?:number; color: string; roughness?:number;metalness?:number;opacity?:number;
};
type Props = { objects: RuntimeObject[]; avatarRig?: "R6" | "R15" };

function clearAvatar(group:THREE.Group){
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
function fillAvatar(group:THREE.Group,rig:"R6"|"R15"){
  clearAvatar(group);
  const skin="#F4D24D",shirt="#3478C9",pants="#31965B";
  const parts=rig==="R6"?[
    {name:"Torso",size:[.72,.82,.38],pos:[0,0,0],color:shirt},
    {name:"Head",size:[.48,.48,.42],pos:[0,.73,0],color:skin},
    {name:"LeftArm",size:[.2,.78,.28],pos:[-.46,0,0],color:skin},
    {name:"RightArm",size:[.2,.78,.28],pos:[.46,0,0],color:skin},
    {name:"LeftLeg",size:[.27,.72,.32],pos:[-.19,-.53,0],color:pants},
    {name:"RightLeg",size:[.27,.72,.32],pos:[.19,-.53,0],color:pants}
  ]:[
    {name:"Head",size:[.48,.48,.42],pos:[0,.78,0],color:skin},
    {name:"UpperTorso",size:[.72,.48,.38],pos:[0,.25,0],color:shirt},
    {name:"LowerTorso",size:[.72,.27,.38],pos:[0,-.11,0],color:shirt},
    {name:"LeftUpperArm",size:[.2,.39,.28],pos:[-.46,.24,0],color:skin},
    {name:"LeftLowerArm",size:[.18,.36,.26],pos:[-.46,-.15,0],color:skin},
    {name:"LeftHand",size:[.2,.17,.28],pos:[-.46,-.42,0],color:skin},
    {name:"RightUpperArm",size:[.2,.39,.28],pos:[.46,.24,0],color:skin},
    {name:"RightLowerArm",size:[.18,.36,.26],pos:[.46,-.15,0],color:skin},
    {name:"RightHand",size:[.2,.17,.28],pos:[.46,-.42,0],color:skin},
    {name:"LeftUpperLeg",size:[.27,.39,.32],pos:[-.19,-.48,0],color:pants},
    {name:"LeftLowerLeg",size:[.25,.36,.3],pos:[-.19,-.84,0],color:pants},
    {name:"LeftFoot",size:[.29,.14,.42],pos:[-.19,-1.04,.035],color:pants},
    {name:"RightUpperLeg",size:[.27,.39,.32],pos:[.19,-.48,0],color:pants},
    {name:"RightLowerLeg",size:[.25,.36,.3],pos:[.19,-.84,0],color:pants},
    {name:"RightFoot",size:[.29,.14,.42],pos:[.19,-1.04,.035],color:pants}
  ];
  for(const part of parts){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(...part.size as [number,number,number]),new THREE.MeshStandardMaterial({color:part.color,roughness:.72}));
    mesh.name=part.name;mesh.position.set(...part.pos as [number,number,number]);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  }
}

export default function WorldRuntime({ objects, avatarRig="R6" }: Props) {
  const host = useRef<any>(null);
  const latest = useRef(objects);
  latest.current = objects;
  const playerRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const el = host.current as HTMLElement | null;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#10101b");
    scene.fog = new THREE.Fog("#10101b", 42, 125);
    const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 250);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block;outline:none;touch-action:none";
    el.appendChild(renderer.domElement);

    const spawnPoint = latest.current.find((item) => item.type === "Spawn");
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 4;
    controls.maxDistance = 35;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(spawnPoint?.x ?? 0, 1, spawnPoint?.z ?? 0);

    scene.add(new THREE.HemisphereLight(0xd9d3ff, 0x30243b, 1.9));
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(8, 17, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ color: "#252236", roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    ground.receiveShadow = true;
    scene.add(ground);
    const grid = new THREE.GridHelper(100, 100, "#675a83", "#393246");
    grid.position.y = -0.045;
    scene.add(grid);

    const world = new THREE.Group();
    scene.add(world);
    const player = new THREE.Group();
    fillAvatar(player,latestRig.current);
    player.position.set(spawnPoint?.x ?? 0, 0.95, spawnPoint?.z ?? 0);
    playerRef.current=player;
    camera.position.set((spawnPoint?.x ?? 0) + 8, 8, (spawnPoint?.z ?? 0) + 11);
    playerRef.current = player;
    scene.add(player);

    const makeWorld = () => {
      while (world.children.length) {
        const item = world.children[0];
        world.remove(item);
        item.traverse((node) => {
          const mesh = node as THREE.Mesh;
          mesh.geometry?.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        });
      }
      for (const item of latest.current) {
        const isSpawn = item.type === "Spawn";
        const isLight = item.type === "Light";
        const geometry = isSpawn
          ? new THREE.CylinderGeometry(0.5,0.5,0.12,28)
          : isLight || item.type === "Sphere" ? new THREE.SphereGeometry(0.5, 28, 20)
          : item.type === "Cylinder" ? new THREE.CylinderGeometry(0.5, 0.5, 1, 28)
          : item.type === "Cone" || item.type === "Wedge" ? new THREE.ConeGeometry(0.58, 1, item.type === "Wedge" ? 4 : 28)
          : item.type === "Plane" ? new THREE.PlaneGeometry(1, 1)
          : new THREE.BoxGeometry(1, 1, 1);
        const material = new THREE.MeshStandardMaterial({
          color: item.color, roughness: item.roughness ?? 0.64, metalness:item.metalness ?? 0.05, transparent:(item.opacity ?? 1)<1, opacity:item.opacity ?? 1,
          emissive: isLight ? item.color : "#000000",
          emissiveIntensity: isLight ? 0.5 : 0
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(item.x, item.y + (isSpawn ? 0.1 : 0), item.z);
        mesh.scale.set(Math.max(0.1,item.sx),Math.max(0.1,item.sy),Math.max(0.1,item.sz));
        mesh.rotation.set(item.rx ?? 0, item.ry ?? 0, item.rz ?? 0);
        if (item.type === "Plane") mesh.rotation.x += -Math.PI / 2;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.objectId = item.id;
        world.add(mesh);
        if(item.type==="Baseplate"){
          const divisions=Math.max(4,Math.round(Math.min(item.sx,item.sz)/4));
          const plateGrid=new THREE.GridHelper(Math.min(item.sx,item.sz),divisions,"#40596D","#7891A2");
          plateGrid.position.set(item.x,item.y+item.sy/2+.012,item.z);
          const gridMaterials=Array.isArray(plateGrid.material)?plateGrid.material:[plateGrid.material];
          gridMaterials.forEach(m=>{m.transparent=true;m.opacity=.62;});
          world.add(plateGrid);
        }
        if (isLight) {
          const lamp = new THREE.PointLight(item.color, 13, 12);
          lamp.position.copy(mesh.position);
          world.add(lamp);
        }
      }
    };
    makeWorld();

    const keys = new Set<string>();
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
        keys.add(key);
      }
    };
    const up = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    const clearKeys = () => keys.clear();
    window.addEventListener("blur", clearKeys);

    const resize = () => {
      const width = Math.max(el.clientWidth, 1);
      const height = Math.max(el.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    const previousTarget = controls.target.clone();
    let jumpVelocity = 0;
    let onGround = true;
    const clock = new THREE.Clock();
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.04);
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      const move = new THREE.Vector3();
      if (keys.has("w") || keys.has("arrowup")) move.add(forward);
      if (keys.has("s") || keys.has("arrowdown")) move.sub(forward);
      if (keys.has("d") || keys.has("arrowright")) move.add(right);
      if (keys.has("a") || keys.has("arrowleft")) move.sub(right);
      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(7 * dt);
        const nextX = THREE.MathUtils.clamp(player.position.x + move.x, -70, 70);
        const nextZ = THREE.MathUtils.clamp(player.position.z + move.z, -70, 70);
        let blockedX = false, blockedZ = false;
        for (const item of latest.current) {
          if (item.type !== "Block") continue;
          const halfX = Math.max(0.1, item.sx) / 2 + 0.42;
          const halfZ = Math.max(0.1, item.sz) / 2 + 0.42;
          const overlapsY = player.position.y - 0.85 < item.y + item.sy / 2 && player.position.y + 0.85 > item.y - item.sy / 2;
          if (overlapsY && Math.abs(nextX - item.x) < halfX && Math.abs(player.position.z - item.z) < halfZ) blockedX = true;
          if (overlapsY && Math.abs(player.position.x - item.x) < halfX && Math.abs(nextZ - item.z) < halfZ) blockedZ = true;
        }
        if (!blockedX) player.position.x = nextX;
        if (!blockedZ) player.position.z = nextZ;
      }
      if (keys.has(" ") && onGround) { jumpVelocity = 7; onGround = false; }
      jumpVelocity -= 18 * dt;
      player.position.y += jumpVelocity * dt;
      if (player.position.y <= 0.95) { player.position.y = 0.95; jumpVelocity = 0; onGround = true; }
      const shift = new THREE.Vector3(player.position.x - previousTarget.x, 0, player.position.z - previousTarget.z);
      camera.position.add(shift);
      controls.target.add(shift);
      previousTarget.copy(controls.target);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clearKeys);
      controls.dispose();
      playerRef.current = null;
      scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === el) el.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => {
    if (playerRef.current) fillAvatar(playerRef.current, avatarRig);
  }, [avatarRig]);

  return <View ref={(node: any) => { host.current = node; }} style={{ flex: 1, minHeight: 390, backgroundColor: "#10101b", borderRadius: 12, overflow: "hidden" }} />;
}
