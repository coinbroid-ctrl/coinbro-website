"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { GeoArc, GeoPoint } from "@/lib/geo";

const R = 2;
export const KIND_COLOR: Record<GeoPoint["kind"], string> = {
  gudang: "#e8c15a",
  supplier: "#9be15d",
  pembeli: "#3ff5a0",
  tujuan: "#ff8a5b",
};

const toVec = (lat: number, lng: number, r = R) => {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lng + 180) * Math.PI) / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
};

/** Bola titik-titik (tanpa tekstur → ringan & tanpa unduhan peta). */
function DotSphere() {
  const geo = useMemo(() => {
    const pts: number[] = [];
    const N = 2600;
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const t = i * Math.PI * (3 - Math.sqrt(5));
      pts.push(Math.cos(t) * r * R, y * R, Math.sin(t) * r * R);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, []);
  return (
    <group>
      <mesh>
        <sphereGeometry args={[R * 0.985, 48, 48]} />
        <meshBasicMaterial color="#061209" />
      </mesh>
      <points geometry={geo}>
        <pointsMaterial color="#2f6b3c" size={0.022} sizeAttenuation />
      </points>
      <mesh>
        <sphereGeometry args={[R * 1.06, 48, 48]} />
        <meshBasicMaterial color="#9be15d" transparent opacity={0.05} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

function Arc({ arc }: { arc: GeoArc }) {
  const pts = useMemo(() => {
    const a = toVec(arc.from[0], arc.from[1]);
    const b = toVec(arc.to[0], arc.to[1]);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const lift = 1 + Math.min(0.5, a.distanceTo(b) * 0.35);
    mid.normalize().multiplyScalar(R * lift);
    return new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(40);
  }, [arc]);
  return <Line points={pts} color={arc.status === "SAMPAI" ? "#3ff5a0" : "#ff8a5b"} lineWidth={1.6} transparent opacity={0.85} dashed={arc.status !== "SAMPAI"} dashSize={0.06} gapSize={0.04} />;
}

function Spin({ target }: { target: React.RefObject<THREE.Group | null> }) {
  const { invalidate } = useThree();
  const done = useRef(false);
  useFrame((_, dt) => {
    if (!target.current || done.current) return;
    // putar halus ke arah Indonesia saat awal (berbasis waktu, aman untuk HP lambat)
    const f = toVec(-3, 120);
    const goal = Math.atan2(-f.x, f.z);
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4);
    target.current.rotation.y += (goal - target.current.rotation.y) * k;
    if (Math.abs(goal - target.current.rotation.y) < 0.002) {
      target.current.rotation.y = goal;
      done.current = true;
    }
    invalidate();
  });
  return null;
}

export default function Globe({ points, arcs, onSelect }: { points: GeoPoint[]; arcs: GeoArc[]; onSelect?: (p: GeoPoint | null) => void }) {
  const g = useRef<THREE.Group>(null);
  const [sel, setSel] = useState<string | null>(null);
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.6]}
      camera={{ position: [0, 0.2, 4.6], fov: 40 }}
      gl={{ powerPreference: "low-power", alpha: true }}
      style={{ touchAction: "none" }}
      onPointerMissed={() => {
        setSel(null);
        onSelect?.(null);
      }}
    >
      <ambientLight intensity={0.8} />
      <group ref={g} rotation={[0, 0, 0]}>
        <DotSphere />
        {arcs.map((a, i) => (
          <Arc key={i} arc={a} />
        ))}
        {points.map((p) => {
          const v = toVec(p.lat, p.lng, R * 1.01);
          const active = sel === p.id;
          return (
            <group key={p.kind + p.id} position={v}>
              <mesh
                onClick={(e) => {
                  e.stopPropagation();
                  setSel(p.id);
                  onSelect?.(p);
                }}
              >
                <sphereGeometry args={[active ? 0.04 : 0.025, 12, 12]} />
                <meshBasicMaterial color={KIND_COLOR[p.kind]} />
              </mesh>
              <mesh>
                <sphereGeometry args={[0.055, 12, 12]} />
                <meshBasicMaterial color={KIND_COLOR[p.kind]} transparent opacity={0.18} />
              </mesh>
              {active && (
                <Html center distanceFactor={6} zIndexRange={[5, 0]} position={[0, 0.18, 0]} style={{ pointerEvents: "none" }}>
                  <div style={{ whiteSpace: "nowrap", background: "rgba(5,12,8,.85)", border: `1px solid ${KIND_COLOR[p.kind]}`, color: "#fff", padding: "3px 8px", borderRadius: 8, fontSize: 12, fontWeight: 700 }}>
                    {p.name}
                  </div>
                </Html>
              )}
            </group>
          );
        })}
      </group>
      <Spin target={g} />
      <OrbitControls enablePan={false} enableDamping minDistance={2.5} maxDistance={9} rotateSpeed={0.6} />
    </Canvas>
  );
}
