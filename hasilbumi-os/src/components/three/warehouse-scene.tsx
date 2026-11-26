"use client";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Grid, Html, OrbitControls } from "@react-three/drei";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { StockRow } from "@/lib/analytics";
import { num } from "@/lib/format";

const SACK = { w: 0.5, h: 0.3, d: 0.36 };
const COLS = 3;
const ROWS = 2;
const PER_LAYER = COLS * ROWS;
const STACK_GAP = 2.1;
const WH_GAP = 1.6;
const sackGeo = new RoundedBoxGeometry(SACK.w, SACK.h, SACK.d, 2, 0.07);

/** Berapa kotak yang digambar: 1 kotak = 1 karung, atau beberapa karung bila stok sangat banyak. */
function boxesFor(sacks: number) {
  const s = Math.max(0, sacks);
  const unit = Math.max(1, Math.ceil(s / (PER_LAYER * 12))); // maks ±12 lapis agar tetap proporsional
  return { count: Math.ceil(s / unit), unit };
}

function Stack({
  row,
  position,
  selected,
  onSelect,
}: {
  row: StockRow;
  position: [number, number, number];
  selected: boolean;
  onSelect: (r: StockRow) => void;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const group = useRef<THREE.Group>(null);
  const grow = useRef(0);
  const { invalidate } = useThree();
  const { count, unit } = boxesFor(row.sacks);
  const layers = Math.ceil(count / PER_LAYER);
  const height = layers * SACK.h;
  const color = useMemo(() => new THREE.Color(row.color), [row.color]);
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, emissive: color, emissiveIntensity: 0.08 }),
    [color],
  );

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const layer = Math.floor(i / PER_LAYER);
      const k = i % PER_LAYER;
      const cx = (k % COLS) - (COLS - 1) / 2;
      const cz = Math.floor(k / COLS) - (ROWS - 1) / 2;
      const jitter = ((i * 9301 + 49297) % 233280) / 233280 - 0.5;
      o.position.set(cx * (SACK.w + 0.04) + jitter * 0.04, SACK.h / 2 + layer * SACK.h, cz * (SACK.d + 0.04));
      o.rotation.set(0, jitter * 0.18 + (layer % 2 ? 0.05 : -0.05), 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      tint.copy(color).multiplyScalar(0.86 + ((i * 7) % 10) / 55);
      m.setColorAt(i, tint);
    }
    m.count = count;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    grow.current = 0;
    invalidate();
  }, [count, color, invalidate]);

  useFrame((_, dt) => {
    if (!group.current) return;
    material.emissiveIntensity = THREE.MathUtils.lerp(material.emissiveIntensity, selected ? 0.45 : 0.08, 0.15);
    if (grow.current < 1) {
      grow.current = Math.min(1, grow.current + dt * 1.6);
      const e = 1 - Math.pow(1 - grow.current, 3);
      group.current.scale.y = Math.max(0.001, e);
      invalidate();
    } else if (Math.abs(material.emissiveIntensity - (selected ? 0.45 : 0.08)) > 0.01) invalidate();
  });

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(row);
  };

  return (
    <group position={position}>
      {/* alas palet */}
      <mesh position={[0, 0.03, 0]} onClick={click}>
        <boxGeometry args={[COLS * 0.56 + 0.2, 0.06, ROWS * 0.42 + 0.2]} />
        <meshStandardMaterial color={selected ? "#9be15d" : "#3b2f1d"} emissive={selected ? "#9be15d" : "#000"} emissiveIntensity={selected ? 0.6 : 0} />
      </mesh>
      <group ref={group} position={[0, 0.06, 0]}>
        {count > 0 && <instancedMesh ref={ref} args={[sackGeo, material, count]} onClick={click} />}
      </group>
      <Html position={[0, height + 0.45, 0]} center distanceFactor={9} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div
          style={{
            whiteSpace: "nowrap",
            padding: "3px 8px",
            borderRadius: 10,
            fontSize: 12,
            fontWeight: 700,
            background: selected ? "rgba(155,225,93,.9)" : "rgba(5,12,8,.75)",
            color: selected ? "#06120a" : "#e9f5ec",
            border: "1px solid rgba(155,225,93,.4)",
          }}
        >
          {row.commodityName} · {num(row.sacks)} krg{unit > 1 ? ` (1▢=${unit})` : ""}
        </div>
      </Html>
    </group>
  );
}

function WarehouseFloor({ name, width, x, onClick }: { name: string; width: number; x: number; onClick?: () => void }) {
  return (
    <group position={[x, 0, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} onClick={onClick}>
        <planeGeometry args={[width, 3.2]} />
        <meshStandardMaterial color="#0d1a12" transparent opacity={0.85} />
      </mesh>
      {/* garis neon tepi lantai */}
      <lineSegments position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <edgesGeometry args={[new THREE.PlaneGeometry(width, 3.2)]} />
        <lineBasicMaterial color="#9be15d" transparent opacity={0.7} />
      </lineSegments>
      <Html position={[0, 0.02, 1.95]} center distanceFactor={10} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div style={{ whiteSpace: "nowrap", fontSize: 13, fontWeight: 800, color: "#e8c15a", textShadow: "0 0 8px rgba(232,193,90,.6)" }}>🏚️ {name}</div>
      </Html>
    </group>
  );
}

function CameraFit({ span }: { span: number }) {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const aspect = size.width / size.height;
    const halfFov = ((42 / 2) * Math.PI) / 180;
    const dist = Math.max(7, (span / 2 / (Math.tan(halfFov) * Math.min(aspect, 1.6))) * 1.1 + 2);
    camera.position.set(dist * 0.18, dist * 0.5, dist * 0.85);
    camera.lookAt(0, 0.6, 0);
    camera.updateProjectionMatrix();
  }, [camera, size, span]);
  return null;
}

export default function WarehouseScene({
  stock,
  selectedKey,
  onSelect,
}: {
  stock: StockRow[];
  selectedKey: string | null;
  onSelect: (r: StockRow | null) => void;
}) {
  const [ready, setReady] = useState(false);
  const layout = useMemo(() => {
    const byW = new Map<string, StockRow[]>();
    for (const r of stock.filter((r) => r.sacks > 0 || r.netKg > 0)) byW.set(r.warehouseId, [...(byW.get(r.warehouseId) ?? []), r]);
    const groups = [...byW.values()].map((rows) => ({ name: rows[0].warehouseName, rows, width: Math.max(1, rows.length) * STACK_GAP + 0.4 }));
    // susun gudang dalam grid (HP = layar tegak, jadi jangan satu baris panjang)
    const n = groups.length;
    const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3;
    const rowsN = Math.ceil(n / cols);
    const cellW = Math.max(...groups.map((g) => g.width), 1) + WH_GAP;
    const cellD = 3.2 + 2.6;
    const placed = groups.map((g, i) => {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const inRow = Math.min(cols, n - r * cols);
      return { ...g, x: (c - (inRow - 1) / 2) * cellW, z: (r - (rowsN - 1) / 2) * cellD };
    });
    return { placed, span: Math.max(cols * cellW, rowsN * cellD * 0.8) };
  }, [stock]);

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.6]}
      gl={{ antialias: true, powerPreference: "low-power", alpha: true }}
      camera={{ fov: 42, near: 0.1, far: 200 }}
      onCreated={() => setReady(true)}
      onPointerMissed={() => onSelect(null)}
      style={{ touchAction: "none", opacity: ready ? 1 : 0, transition: "opacity .6s" }}
    >
      <CameraFit span={layout.span} />
      <hemisphereLight args={["#eaffd8", "#0b1a10", 0.9]} />
      <directionalLight position={[5, 9, 6]} intensity={1.4} color="#fff3d6" />
      <pointLight position={[-6, 3, -3]} intensity={18} color="#9be15d" distance={18} />
      <Grid
        position={[0, -0.001, 0]}
        args={[60, 60]}
        cellSize={0.5}
        cellThickness={0.5}
        cellColor="#16301f"
        sectionSize={2.5}
        sectionThickness={1}
        sectionColor="#2f6b3c"
        fadeDistance={28}
        fadeStrength={1.5}
        infiniteGrid
      />
      {layout.placed.map((g) => (
        <group key={g.name} position={[0, 0, g.z]}>
          <WarehouseFloor name={g.name} width={g.width} x={g.x} />
          {g.rows.map((r, i) => (
            <Stack
              key={r.warehouseId + r.commodityId}
              row={r}
              position={[g.x - g.width / 2 + 0.2 + STACK_GAP / 2 + i * STACK_GAP, 0, 0]}
              selected={selectedKey === r.warehouseId + "|" + r.commodityId}
              onSelect={onSelect}
            />
          ))}
        </group>
      ))}
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.12}
        minDistance={3}
        maxDistance={40}
        maxPolarAngle={Math.PI / 2.15}
        target={[0, 0.6, 0]}
      />
    </Canvas>
  );
}
