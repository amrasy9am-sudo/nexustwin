"use client";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { getEngine } from "@/lib/store";

export type TwinComponent = "bearing_block_a" | "motor_body" | "flywheel" | "coupling";
export const BINDINGS: { id: TwinComponent; label: string; prefixes: string[]; channel: string }[] = [
  { id: "bearing_block_a", label: "Drive-end bearing (A)", prefixes: ["bearing_block_a", "sensor_accel"], channel: "vel_rms_x · ISO zone" },
  { id: "motor_body", label: "Motor", prefixes: ["motor_body", "motor_band", "motor_endcap", "sensor_temp_probe"], channel: "temp_motor" },
  { id: "flywheel", label: "Flywheel / rotor", prefixes: ["flywheel", "imbalance_mass"], channel: "amp_1x (imbalance)" },
  { id: "coupling", label: "Coupling / alignment", prefixes: ["coupling"], channel: "amp_2x (misalignment)" },
];
const SPIN = ["shaft", "coupling", "flywheel", "imbalance_mass", "rpm_magnet"];
const AXIS_Y = 0.069; // shaft centre height (m) in glTF coordinates

const GREEN = new THREE.Color("#22C55E"), LIME = new THREE.Color("#84CC16"), AMBER = new THREE.Color("#F59E0B"), RED = new THREE.Color("#EF4444"), BLACK = new THREE.Color("#000");

/** Severity 0..1 per component from the live engine state. */
export function severities(assetId: string): Record<TwinComponent, number> {
  const a = getEngine().get(assetId)!;
  const r = a.last, b = a.baseline.mu;
  const vib = r.x.velRms;
  return {
    bearing_block_a: vib < 0.71 ? 0 : vib < 1.8 ? 0.25 : vib < 4.5 ? 0.6 : 1,
    motor_body: Math.max(0, Math.min(1, (r.tempMotor - 50) / 15)),
    flywheel: Math.max(0, Math.min(1, (r.x.a1x / Math.max(b.amp_1x, 0.05) - 1.3) / 2.5)),
    coupling: Math.max(0, Math.min(1, (r.x.a2x / Math.max(b.amp_2x, 0.05) - 1.4) / 2)),
  };
}
export const sevColor = (s: number) => (s <= 0.05 ? GREEN : s < 0.35 ? LIME : s < 0.75 ? AMBER : RED);

function Rig({ assetId, heatmap, selected, onSelect }: { assetId: string; heatmap: boolean; selected: TwinComponent | null; onSelect: (c: TwinComponent | null) => void }) {
  const { scene } = useGLTF("/models/nexustwin_rig.glb");
  const model = useMemo(() => {
    const root = scene.clone(true);
    const groups: Record<string, THREE.MeshStandardMaterial[]> = {};
    const owner = new Map<THREE.Object3D, TwinComponent>();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      if (m.name.startsWith("guard_panel") || m.name.startsWith("guard_top")) {
        const g = (m.material as THREE.MeshStandardMaterial).clone();
        g.transparent = true; g.opacity = 0.14; g.depthWrite = false; g.color.set("#bfe9ff"); g.roughness = 0.05;
        m.material = g; m.castShadow = false;
      }
      const bind = BINDINGS.find((b) => b.prefixes.some((p) => m.name.startsWith(p)));
      if (bind) {
        const mat = (m.material as THREE.MeshStandardMaterial).clone();
        m.material = mat;
        (groups[bind.id] ??= []).push(mat);
        owner.set(m, bind.id);
      }
    });
    const pivot = new THREE.Group();
    pivot.position.set(0, AXIS_Y, 0);
    root.add(pivot);
    root.updateMatrixWorld(true);
    const spinning: THREE.Object3D[] = [];
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh && SPIN.some((p) => o.name.startsWith(p))) spinning.push(o); });
    spinning.forEach((o) => pivot.attach(o));
    const imbalance: THREE.Object3D[] = [];
    root.traverse((o) => { if (o.name.startsWith("imbalance_mass")) imbalance.push(o); });
    return { root, groups, owner, pivot, imbalance };
  }, [scene]);

  const sev = useRef<Record<string, number>>({});
  useFrame((_, dt) => {
    const e = getEngine();
    const a = e.get(assetId);
    if (!a) return;
    const s = severities(assetId);
    for (const b of BINDINGS) {
      const target = heatmap ? sevColor(s[b.id]) : BLACK;
      const intensity = heatmap ? (s[b.id] > 0.05 ? 0.25 + 0.75 * s[b.id] : 0) : 0;
      const sel = selected === b.id ? 0.25 : 0;
      for (const m of model.groups[b.id] ?? []) {
        m.emissive.lerp(target, 0.12);
        m.emissiveIntensity += (intensity + sel - m.emissiveIntensity) * 0.12;
      }
      sev.current[b.id] = s[b.id];
    }
    const rps = a.last.rpm / 60;
    model.pivot.rotation.x += rps * 2 * Math.PI * dt * 0.05; // shown 20× slower than real
    model.imbalance.forEach((o) => (o.visible = a.model.faults.imbalanceG > 0));
  });

  const click = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    let o: THREE.Object3D | null = ev.object;
    while (o && !model.owner.has(o)) o = o.parent;
    onSelect(o ? model.owner.get(o)! : null);
  };
  return <primitive object={model.root} onClick={click} onPointerMissed={() => onSelect(null)}
    onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = "auto"; }} />;
}

export default function Twin3D(props: { assetId: string; heatmap: boolean; selected: TwinComponent | null; onSelect: (c: TwinComponent | null) => void }) {
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [0.5, 0.36, 0.62], fov: 36, near: 0.01, far: 20 }} style={{ position: "absolute", inset: 0 }}>
      <color attach="background" args={["#0A111C"]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[0.6, 1.0, 0.5]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-0.6, 0.4, -0.5]} intensity={0.6} color="#7dd3fc" />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={2} position={[0, 2, 0]} scale={[4, 4, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} color="#67e8f9" position={[-2, 0.5, -1]} scale={[3, 1, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1} position={[2, 0.5, 1]} scale={[3, 1, 1]} rotation-y={-Math.PI / 2} />
      </Environment>
      <Rig {...props} />
      <ContactShadows position={[0, 0, 0]} opacity={0.6} scale={1.2} blur={2.4} far={0.4} />
      <OrbitControls target={[0, 0.05, 0]} enableDamping minDistance={0.2} maxDistance={1.5} maxPolarAngle={Math.PI / 2.05} />
    </Canvas>
  );
}

useGLTF.preload("/models/nexustwin_rig.glb");
