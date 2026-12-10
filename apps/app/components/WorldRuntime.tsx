import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

export type RuntimeObject = {
  id: string; type: "Block" | "Spawn" | "Light"; name: string;
  x: number; y: number; z: number; sx: number; sy: number; sz: number; rx?:number; ry?:number; rz?:number; color: string;
};
type Props = { objects: RuntimeObject[] };

export default function WorldRuntime({ objects }: Props) {
  const [player, setPlayer] = useState({ x: 0, z: 0 });
  useEffect(() => { const spawn = objects.find((item) => item.type === "Spawn"); if (spawn) setPlayer({ x: spawn.x, z: spawn.z }); }, [objects]);
  const move = (dx: number, dz: number) => setPlayer((p) => ({
    x: Math.max(-30, Math.min(30, p.x + dx)),
    z: Math.max(-30, Math.min(30, p.z + dz))
  }));
  const markers = useMemo(() => objects.map((item) => ({
    ...item,
    left: Math.max(3, Math.min(88, 48 + item.x * 1.25)),
    top: Math.max(3, Math.min(82, 45 + item.z * 1.25))
  })), [objects]);
  return <View style={{ backgroundColor: "#10101b", borderRadius: 12, padding: 14 }}>
    <Text style={{ color: "#DCC8FF", fontWeight: "900", marginBottom: 8 }}>LANTERN WORLD · MOBILE PREVIEW</Text>
    <Text style={{ color: "#9A91A8", fontSize: 11, marginBottom: 12 }}>화면의 방향 버튼으로 월드 안을 이동해 보세요.</Text>
    <View style={{ height: 310, borderRadius: 10, backgroundColor: "#242236", borderWidth: 1, borderColor: "#514466", overflow: "hidden", position: "relative" }}>
      {Array.from({ length: 8 }).map((_, i) => <View key={i} style={{ position: "absolute", left: 0, right: 0, top: (i + 1) * 34, height: 1, backgroundColor: "#65577E", opacity: 0.24 }} />)}
      {Array.from({ length: 8 }).map((_, i) => <View key={"v" + i} style={{ position: "absolute", top: 0, bottom: 0, left: (i + 1) * 36, width: 1, backgroundColor: "#65577E", opacity: 0.24 }} />)}
      {markers.map((item) => <View key={item.id} style={{ position: "absolute", left: (item.left + "%") as `${number}%`, top: (item.top + "%") as `${number}%`, width: item.type === "Block" ? 22 : 14, height: item.type === "Block" ? 22 : 14, borderRadius: item.type === "Light" ? 99 : 4, backgroundColor: item.color, borderWidth: 1, borderColor: "#FFFFFF88" }} />)}
      <View style={{ position: "absolute", left: (Math.max(3, Math.min(88, 48 + player.x * 1.25)) + "%") as `${number}%`, top: (Math.max(3, Math.min(82, 45 + player.z * 1.25)) + "%") as `${number}%`, width: 20, height: 20, borderRadius: 99, backgroundColor: "#E8D7FF", borderWidth: 3, borderColor: "#8C63C4" }} />
    </View>
    <View style={{ alignItems: "center", gap: 6, marginTop: 16 }}>
      <Pressable onPress={() => move(0, -2)} style={{ width: 54, height: 42, alignItems: "center", justifyContent: "center", backgroundColor: "#342744", borderRadius: 9 }}><Text style={{ color: "#EFE4FF", fontSize: 19 }}>↑</Text></Pressable>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable onPress={() => move(-2, 0)} style={{ width: 54, height: 42, alignItems: "center", justifyContent: "center", backgroundColor: "#342744", borderRadius: 9 }}><Text style={{ color: "#EFE4FF", fontSize: 19 }}>←</Text></Pressable>
        <Pressable onPress={() => move(0, 2)} style={{ width: 54, height: 42, alignItems: "center", justifyContent: "center", backgroundColor: "#342744", borderRadius: 9 }}><Text style={{ color: "#EFE4FF", fontSize: 19 }}>↓</Text></Pressable>
        <Pressable onPress={() => move(2, 0)} style={{ width: 54, height: 42, alignItems: "center", justifyContent: "center", backgroundColor: "#342744", borderRadius: 9 }}><Text style={{ color: "#EFE4FF", fontSize: 19 }}>→</Text></Pressable>
      </View>
      <Text style={{ color: "#968AA7", fontSize: 10 }}>위치 X {player.x} · Z {player.z}</Text>
    </View>
  </View>;
}
