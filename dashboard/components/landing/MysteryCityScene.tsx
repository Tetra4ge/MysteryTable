"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

export type CityPreviewMode = "sealed" | "revealed";
export type LandmarkId = "campus" | "cafe" | "seal" | "route" | "scenes" | null;

interface CityBlockSpec {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  tone: "dark" | "mid" | "light";
  hasCap?: boolean;
  hasWindows?: boolean;
}

const CAMPUS_POS: [number, number] = [-2.35, 1.95];
const CAFE_POS: [number, number] = [1.85, -1.35];
const SCENES_POS: [number, number] = [3.05, 0.72];
const SEAL_CENTER: [number, number] = [1.55, -1.1];

const CITY_BLOCKS: CityBlockSpec[] = [
  // Northwest residential cluster
  { id: "nw-1", x: -3.15, z: -2.9, w: 1.05, d: 0.9, h: 0.62, tone: "dark" },
  { id: "nw-2", x: -1.9, z: -2.85, w: 0.95, d: 1.05, h: 0.98, tone: "mid", hasCap: true, hasWindows: true },
  { id: "nw-3", x: -3.2, z: -1.65, w: 0.9, d: 1.0, h: 1.32, tone: "light", hasCap: true, hasWindows: true },
  { id: "nw-4", x: -1.8, z: -1.55, w: 1.1, d: 0.85, h: 0.68, tone: "dark" },
  { id: "nw-5", x: -0.5, z: -2.95, w: 0.85, d: 0.8, h: 0.82, tone: "mid" },
  { id: "nw-6", x: -0.4, z: -1.75, w: 0.9, d: 1.0, h: 0.56, tone: "dark" },

  // Northeast cluster (enclosed by sealed zone)
  { id: "ne-1", x: 0.85, z: -2.95, w: 0.95, d: 0.85, h: 0.66, tone: "mid" },
  { id: "ne-2", x: 2.05, z: -2.9, w: 1.0, d: 0.82, h: 1.02, tone: "light", hasCap: true, hasWindows: true },
  { id: "ne-3", x: 3.25, z: -2.8, w: 0.85, d: 0.98, h: 0.78, tone: "mid" },
  { id: "ne-4", x: 0.72, z: -1.4, w: 0.76, d: 0.92, h: 0.76, tone: "dark", hasWindows: true },
  { id: "ne-5", x: 3.15, z: -1.45, w: 0.92, d: 1.05, h: 1.14, tone: "mid", hasCap: true, hasWindows: true },
  { id: "ne-6", x: 1.6, z: -0.15, w: 0.85, d: 0.78, h: 0.52, tone: "dark" },
  { id: "ne-7", x: 2.75, z: -0.25, w: 0.72, d: 0.68, h: 0.58, tone: "mid" },

  // Central avenue spine
  { id: "c-1", x: -2.95, z: -0.2, w: 1.15, d: 0.86, h: 0.88, tone: "mid", hasCap: true, hasWindows: true },
  { id: "c-2", x: -1.45, z: -0.15, w: 1.0, d: 0.92, h: 0.66, tone: "dark" },
  { id: "c-3", x: -0.15, z: -0.1, w: 0.88, d: 0.88, h: 1.24, tone: "light", hasCap: true, hasWindows: true },

  // Southwest & South around Campus Hub
  { id: "sw-1", x: -3.4, z: 1.1, w: 0.68, d: 0.95, h: 0.54, tone: "dark" },
  { id: "sw-2", x: -0.82, z: 1.25, w: 0.85, d: 0.92, h: 0.82, tone: "mid", hasWindows: true },
  { id: "sw-3", x: -3.28, z: 3.1, w: 0.88, d: 0.7, h: 0.46, tone: "dark" },
  { id: "sw-4", x: -0.95, z: 2.95, w: 1.15, d: 0.82, h: 0.72, tone: "mid" },

  // Southeast blocks
  { id: "se-1", x: 0.55, z: 1.18, w: 0.95, d: 0.85, h: 0.96, tone: "light", hasCap: true, hasWindows: true },
  { id: "se-2", x: 1.85, z: 1.25, w: 0.92, d: 0.82, h: 0.62, tone: "dark" },
  { id: "se-3", x: 0.65, z: 2.75, w: 1.1, d: 0.95, h: 0.66, tone: "dark" },
  { id: "se-4", x: 2.05, z: 2.78, w: 0.92, d: 0.88, h: 1.0, tone: "mid", hasCap: true, hasWindows: true },
  { id: "se-5", x: 3.25, z: 2.55, w: 0.82, d: 1.05, h: 0.7, tone: "dark" },
];

const TONE_HEX: Record<CityBlockSpec["tone"], string> = {
  dark: "#22222A",
  mid: "#2B2B35",
  light: "#343440",
};

const CAFE_COLOR_REVEALED = new THREE.Color("#E86A28");
const CAFE_COLOR_SEALED = new THREE.Color("#363642");
const CAFE_BASE_REVEALED = new THREE.Color("#3A2B24");
const CAFE_BASE_SEALED = new THREE.Color("#2B2B35");
const DEFAULT_CAMERA_POS = new THREE.Vector3(6.9, 5.2, 7.6);
const DEFAULT_TARGET = new THREE.Vector3(0.0, 0.42, 0.0);
const REVEALED_TARGET = new THREE.Vector3(0.45, 0.58, -0.18);

function createQrCanvasTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#F3F1EC";
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = "#0A0A0C";
    const pad = 26;
    const cell = 14;
    const drawFinder = (gx: number, gy: number) => {
      const px = pad + gx * cell;
      const py = pad + gy * cell;
      ctx.fillRect(px, py, cell * 4, cell * 4);
      ctx.fillStyle = "#F3F1EC";
      ctx.fillRect(px + cell * 0.7, py + cell * 0.7, cell * 2.6, cell * 2.6);
      ctx.fillStyle = "#0A0A0C";
      ctx.fillRect(px + cell * 1.35, py + cell * 1.35, cell * 1.3, cell * 1.3);
    };

    drawFinder(0, 0);
    drawFinder(10, 0);
    drawFinder(0, 10);

    const pattern = [
      [5, 0], [7, 0], [8, 1], [6, 2], [5, 3], [8, 3],
      [0, 5], [2, 5], [4, 5], [6, 5], [7, 5], [9, 5], [11, 5], [13, 5],
      [1, 6], [5, 6], [8, 6], [10, 6], [12, 6],
      [0, 7], [3, 7], [4, 7], [7, 7], [9, 7], [13, 7],
      [2, 8], [6, 8], [8, 8], [11, 8], [12, 8],
      [5, 10], [7, 10], [9, 10], [12, 10], [13, 10],
      [6, 11], [8, 11], [10, 11], [13, 11],
      [5, 12], [9, 12], [11, 12], [12, 12],
      [6, 13], [8, 13], [10, 13], [13, 13],
    ];
    for (const [gx, gy] of pattern) {
      ctx.fillRect(pad + gx * cell, pad + gy * cell, cell * 0.88, cell * 0.88);
    }

    ctx.fillStyle = "#E86A28";
    ctx.fillRect(pad + 6 * cell, pad + 6 * cell, cell * 1.6, cell * 1.6);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function createPassBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#16161B";
    ctx.fillRect(0, 0, 256, 320);

    ctx.strokeStyle = "rgba(243,241,236,0.16)";
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 220, 284);

    ctx.fillStyle = "#E86A28";
    ctx.fillRect(36, 42, 46, 8);

    ctx.fillStyle = "#F3F1EC";
    ctx.font = "600 22px monospace";
    ctx.fillText("MYST-4K9P", 36, 168);

    ctx.fillStyle = "#8F8B84";
    ctx.font = "500 14px sans-serif";
    ctx.fillText("ALL-INCLUSIVE PASS", 36, 198);
    ctx.fillText("₹299 • ₹0 DUE", 36, 222);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createSealStampTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#E86A28";
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = "rgba(10,10,12,0.28)";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 102, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#0A0A0C";
    ctx.font = "700 124px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", size / 2, size / 2 + 8);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function BuildingEdges({ w, h, d }: { w: number; h: number; d: number }) {
  const edgesGeo = useMemo(() => {
    const box = new THREE.BoxGeometry(w, h, d);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [w, h, d]);

  useEffect(() => () => edgesGeo.dispose(), [edgesGeo]);

  return (
    <lineSegments geometry={edgesGeo} position={[0, h / 2, 0]}>
      <lineBasicMaterial color="#C8C3BA" transparent opacity={0.14} />
    </lineSegments>
  );
}

function StreetSlab() {
  const streetLines = useMemo(() => [-2.55, -0.75, 0.72, 2.38], []);

  return (
    <group>
      {/* Floating architectural plinth */}
      <mesh position={[0, -0.26, 0]} receiveShadow>
        <boxGeometry args={[8.6, 0.44, 8.2]} />
        <meshStandardMaterial color="#18181E" roughness={0.78} metalness={0.16} />
      </mesh>

      {/* Recessed charcoal deck */}
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <boxGeometry args={[8.25, 0.04, 7.85]} />
        <meshStandardMaterial color="#141419" roughness={0.9} metalness={0.08} />
      </mesh>

      {/* Warm brushed-bronze bottom rim trim */}
      <mesh position={[0, -0.47, 0]}>
        <boxGeometry args={[8.68, 0.032, 8.28]} />
        <meshStandardMaterial color="#4A433B" roughness={0.5} metalness={0.48} />
      </mesh>

      {/* Main urban avenues */}
      {[-0.95, 0.55, 2.1].map((z) => (
        <mesh key={`road-h-${z}`} position={[0, 0.005, z]} receiveShadow>
          <boxGeometry args={[8.12, 0.009, 0.3]} />
          <meshStandardMaterial color="#23232C" roughness={0.92} />
        </mesh>
      ))}
      {[-1.25, 0.12, 2.6].map((x) => (
        <mesh key={`road-v-${x}`} position={[x, 0.005, 0]} receiveShadow>
          <boxGeometry args={[0.3, 0.009, 7.72]} />
          <meshStandardMaterial color="#23232C" roughness={0.92} />
        </mesh>
      ))}

      {/* Crisp bone hairline lane dividers */}
      {streetLines.map((pos) => (
        <group key={`grid-${pos}`}>
          <mesh position={[0, 0.012, pos]}>
            <boxGeometry args={[7.9, 0.003, 0.012]} />
            <meshBasicMaterial color="#59554E" transparent opacity={0.48} />
          </mesh>
          <mesh position={[pos, 0.012, 0]}>
            <boxGeometry args={[0.012, 0.003, 7.5]} />
            <meshBasicMaterial color="#59554E" transparent opacity={0.48} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CityBlocks() {
  return (
    <group>
      {CITY_BLOCKS.map((b) => (
        <group key={b.id} position={[b.x, 0, b.z]}>
          <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial
              color={TONE_HEX[b.tone]}
              roughness={0.76}
              metalness={0.1}
            />
          </mesh>

          <BuildingEdges w={b.w} h={b.h} d={b.d} />

          {b.hasWindows && (
            <mesh position={[0, b.h * 0.62, 0]}>
              <boxGeometry args={[b.w + 0.012, 0.036, b.d + 0.012]} />
              <meshStandardMaterial
                color="#8E8477"
                emissive="#E86A28"
                emissiveIntensity={0.09}
                roughness={0.45}
              />
            </mesh>
          )}

          {b.hasCap && (
            <mesh position={[0, b.h + 0.045, 0]} castShadow receiveShadow>
              <boxGeometry args={[b.w * 0.58, 0.09, b.d * 0.58]} />
              <meshStandardMaterial
                color="#3B3B47"
                roughness={0.72}
                metalness={0.18}
              />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

function CampusLandmark({
  hoveredId,
  onHover,
}: {
  hoveredId: LandmarkId;
  onHover: (id: LandmarkId) => void;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const hovered = hoveredId === "campus";

  useFrame(({ clock }) => {
    if (!ringRef.current) return;
    const pulse = 1 + Math.sin(clock.getElapsedTime() * 1.8) * 0.06;
    ringRef.current.scale.set(pulse, pulse, 1);
  });

  return (
    <group
      position={[CAMPUS_POS[0], 0, CAMPUS_POS[1]]}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover("campus");
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Campus courtyard base */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[1.48, 0.06, 1.38]} />
        <meshStandardMaterial color="#2D2C32" roughness={0.78} metalness={0.12} />
      </mesh>

      {/* Twin-wing architectural campus hall */}
      <mesh position={[-0.25, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.78, 0.96]} />
        <meshStandardMaterial color="#3A3840" roughness={0.68} metalness={0.15} />
      </mesh>
      <mesh position={[0.32, 0.28, 0.14]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.5, 0.66]} />
        <meshStandardMaterial color="#44424A" roughness={0.68} metalness={0.15} />
      </mesh>

      {/* Crisp bone roof crown */}
      <mesh position={[-0.25, 0.83, 0]}>
        <boxGeometry args={[0.77, 0.04, 1.01]} />
        <meshStandardMaterial color="#F3F1EC" roughness={0.35} metalness={0.22} />
      </mesh>

      {/* Subtle bone pulsing ring */}
      <mesh ref={ringRef} position={[0, 0.072, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 0.83, 48]} />
        <meshBasicMaterial color="#F3F1EC" transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>

      {/* Slender beacon stem + pin head */}
      <mesh position={[-0.25, 1.24, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.78, 12]} />
        <meshStandardMaterial color="#F3F1EC" roughness={0.35} metalness={0.45} />
      </mesh>
      <mesh position={[-0.25, 1.66, 0]}>
        <sphereGeometry args={[0.09, 24, 24]} />
        <meshStandardMaterial
          color="#F3F1EC"
          emissive="#F3F1EC"
          emissiveIntensity={hovered ? 0.65 : 0.28}
          roughness={0.22}
        />
      </mesh>
    </group>
  );
}

function MysteryCafeLandmark({
  revealed,
  onHover,
}: {
  revealed: boolean;
  onHover: (id: LandmarkId) => void;
}) {
  const glowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pointLightRef = useRef<THREE.PointLight>(null);
  const qrGroupRef = useRef<THREE.Group>(null);
  const baseMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const qrTexture = useMemo(() => createQrCanvasTexture(), []);
  const passBackTexture = useMemo(() => createPassBackTexture(), []);
  useEffect(() => {
    return () => {
      qrTexture.dispose();
      passBackTexture.dispose();
    };
  }, [qrTexture, passBackTexture]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (glowMatRef.current) {
      glowMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        glowMatRef.current.emissiveIntensity,
        revealed ? 1.15 : 0,
        0.07
      );
      glowMatRef.current.color.lerp(
        revealed ? CAFE_COLOR_REVEALED : CAFE_COLOR_SEALED,
        0.07
      );
    }

    if (baseMatRef.current) {
      baseMatRef.current.color.lerp(
        revealed ? CAFE_BASE_REVEALED : CAFE_BASE_SEALED,
        0.06
      );
    }

    if (pointLightRef.current) {
      pointLightRef.current.intensity = THREE.MathUtils.lerp(
        pointLightRef.current.intensity,
        revealed ? 4.2 : 0,
        0.07
      );
    }

    if (qrGroupRef.current) {
      const targetY = revealed ? 1.48 + Math.sin(t * 2.1) * 0.045 : 0.45;
      const targetScale = revealed ? 1 : 0.01;
      qrGroupRef.current.position.y = THREE.MathUtils.lerp(
        qrGroupRef.current.position.y,
        targetY,
        0.08
      );
      const s = THREE.MathUtils.lerp(qrGroupRef.current.scale.x, targetScale, 0.09);
      qrGroupRef.current.scale.setScalar(s);
      qrGroupRef.current.rotation.y = Math.sin(t * 0.55) * 0.14 - 0.35;
      qrGroupRef.current.visible = s > 0.04;
    }
  });

  return (
    <group
      position={[CAFE_POS[0], 0, CAFE_POS[1]]}
      onPointerOver={(e) => {
        if (!revealed) return;
        e.stopPropagation();
        onHover("cafe");
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Café lot plinth */}
      <mesh position={[0, 0.025, 0]} receiveShadow>
        <boxGeometry args={[1.26, 0.05, 1.18]} />
        <meshStandardMaterial color="#2C2725" roughness={0.82} />
      </mesh>

      {/* Main boutique café volume (matches neighborhood when sealed) */}
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.0, 0.78, 0.94]} />
        <meshStandardMaterial
          ref={baseMatRef}
          color="#2B2B35"
          roughness={0.68}
          metalness={0.14}
        />
      </mesh>
      <BuildingEdges w={1.0} h={0.78} d={0.94} />

      {/* Rooftop terrace lip & glowing awning */}
      <mesh position={[0, 0.84, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.08, 0.065, 1.02]} />
        <meshStandardMaterial
          ref={glowMatRef}
          color="#363642"
          emissive="#E86A28"
          emissiveIntensity={0}
          roughness={0.38}
          metalness={0.22}
        />
      </mesh>

      {/* Warm clerestory window band when revealed */}
      {revealed && (
        <mesh position={[0, 0.62, 0]}>
          <boxGeometry args={[1.02, 0.14, 0.96]} />
          <meshStandardMaterial
            color="#F3F1EC"
            emissive="#E86A28"
            emissiveIntensity={0.8}
            roughness={0.2}
          />
        </mesh>
      )}

      {/* Localized warm architectural wash on unlock */}
      <pointLight
        ref={pointLightRef}
        position={[0, 1.4, 0]}
        color="#E86A28"
        intensity={0}
        distance={5.5}
        decay={2}
      />

      {/* Double-sided brushed-obsidian QR Table Pass slab */}
      <group ref={qrGroupRef} position={[0, 0.45, 0]} scale={0.01} visible={false}>
        <mesh castShadow>
          <boxGeometry args={[0.78, 0.96, 0.048]} />
          <meshStandardMaterial color="#18181D" roughness={0.3} metalness={0.72} />
        </mesh>
        <mesh position={[0, 0, -0.002]}>
          <boxGeometry args={[0.815, 0.995, 0.024]} />
          <meshStandardMaterial
            color="#E86A28"
            emissive="#E86A28"
            emissiveIntensity={0.32}
            roughness={0.3}
            metalness={0.5}
          />
        </mesh>
        {/* Front QR face */}
        <mesh position={[0, 0.06, 0.026]}>
          <planeGeometry args={[0.62, 0.62]} />
          <meshBasicMaterial map={qrTexture} />
        </mesh>
        <mesh position={[0, -0.35, 0.026]}>
          <planeGeometry args={[0.56, 0.055]} />
          <meshBasicMaterial color="#F3F1EC" />
        </mesh>
        {/* Back engraved pass face (visible when orbiting behind!) */}
        <mesh position={[0, 0, -0.026]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.74, 0.92]} />
          <meshBasicMaterial map={passBackTexture} />
        </mesh>
      </group>
    </group>
  );
}

function MysterySealDome({
  revealed,
  onHover,
}: {
  revealed: boolean;
  onHover: (id: LandmarkId) => void;
}) {
  const domeGroupRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const outerRingMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const discMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const skirtMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const stampTexture = useMemo(() => createSealStampTexture(), []);
  useEffect(() => () => stampTexture.dispose(), [stampTexture]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (domeGroupRef.current) {
      const targetY = revealed ? 2.75 : 0.04;
      const targetScale = revealed ? 0.56 : 1.0;
      domeGroupRef.current.position.y = THREE.MathUtils.lerp(
        domeGroupRef.current.position.y,
        targetY,
        0.055
      );
      const sx = THREE.MathUtils.lerp(domeGroupRef.current.scale.x, targetScale, 0.06);
      domeGroupRef.current.scale.set(sx, 1, sx);
      domeGroupRef.current.visible = !revealed || domeGroupRef.current.position.y < 2.6;
    }

    if (discMatRef.current) {
      discMatRef.current.opacity = THREE.MathUtils.lerp(
        discMatRef.current.opacity,
        revealed ? 0 : 0.24,
        0.07
      );
    }

    if (skirtMatRef.current) {
      skirtMatRef.current.opacity = THREE.MathUtils.lerp(
        skirtMatRef.current.opacity,
        revealed ? 0 : 0.08,
        0.07
      );
    }

    if (outerRingMatRef.current) {
      outerRingMatRef.current.opacity = THREE.MathUtils.lerp(
        outerRingMatRef.current.opacity,
        revealed ? 0 : 0.8,
        0.07
      );
    }

    if (pulseRingRef.current) {
      const p = (t * 0.45) % 1;
      const scale = 0.28 + p * 1.55;
      pulseRingRef.current.scale.set(scale, scale, 1);
      const mat = pulseRingRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = revealed ? 0 : (1 - p) * 0.58;
    }
  });

  return (
    <group
      ref={domeGroupRef}
      position={[SEAL_CENTER[0], 0.04, SEAL_CENTER[1]]}
      onPointerOver={(e) => {
        if (revealed) return;
        e.stopPropagation();
        onHover("seal");
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Translucent vertical frosted enclosure skirt */}
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[1.95, 1.95, 1.38, 64, 1, true]} />
        <meshBasicMaterial
          ref={skirtMatRef}
          color="#F3F1EC"
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Top frosted glass horizontal veil */}
      <mesh position={[0, 1.41, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.95, 64]} />
        <meshPhysicalMaterial
          ref={discMatRef}
          color="#F3F1EC"
          roughness={0.38}
          metalness={0.05}
          transparent
          opacity={0.24}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Outer crisp terracotta boundary ring */}
      <mesh position={[0, 1.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.9, 1.97, 64]} />
        <meshBasicMaterial
          ref={outerRingMatRef}
          color="#E86A28"
          transparent
          opacity={0.8}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Ground-level zone border */}
      <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.88, 1.96, 64]} />
        <meshBasicMaterial color="#E86A28" transparent opacity={revealed ? 0 : 0.45} />
      </mesh>

      {/* Expanding radar pulse ring inside top veil */}
      <mesh ref={pulseRingRef} position={[0, 1.43, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.1, 48]} />
        <meshBasicMaterial color="#E86A28" transparent opacity={0.45} side={THREE.DoubleSide} />
      </mesh>

      {/* Pure 3D terracotta wax-seal disc with CanvasTexture '?' stamp */}
      <group position={[0, 1.49, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.3, 0.32, 0.085, 36]} />
          <meshStandardMaterial
            color="#E86A28"
            emissive="#E86A28"
            emissiveIntensity={0.22}
            roughness={0.38}
            metalness={0.2}
          />
        </mesh>
        <mesh position={[0, 0.044, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.29, 36]} />
          <meshBasicMaterial map={stampTexture} />
        </mesh>
      </group>
    </group>
  );
}

function RouteArc({
  revealed,
  onHover,
}: {
  revealed: boolean;
  onHover: (id: LandmarkId) => void;
}) {
  const pulseBeadRef = useRef<THREE.Mesh>(null);
  const tubeMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const { curve, geometry } = useMemo(() => {
    const start = new THREE.Vector3(CAMPUS_POS[0] - 0.25, 1.66, CAMPUS_POS[1]);
    const end = new THREE.Vector3(CAFE_POS[0] - 0.35, 0.9, CAFE_POS[1] + 0.35);
    const mid = start.clone().lerp(end, 0.5);
    mid.y = 2.85;
    const c = new THREE.CatmullRomCurve3([start, mid, end]);
    const g = new THREE.TubeGeometry(c, 52, 0.026, 12, false);
    return { curve: c, geometry: g };
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ clock }) => {
    if (tubeMatRef.current) {
      tubeMatRef.current.opacity = THREE.MathUtils.lerp(
        tubeMatRef.current.opacity,
        revealed ? 0.94 : 0,
        0.07
      );
    }

    if (pulseBeadRef.current) {
      const t = (clock.getElapsedTime() * 0.42) % 1;
      curve.getPointAt(t, pulseBeadRef.current.position);
      pulseBeadRef.current.visible = revealed;
    }
  });

  return (
    <group
      onPointerOver={(e) => {
        if (!revealed) return;
        e.stopPropagation();
        onHover("route");
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "auto";
      }}
    >
      <mesh geometry={geometry}>
        <meshBasicMaterial ref={tubeMatRef} color="#E86A28" transparent opacity={0} />
      </mesh>
      <mesh ref={pulseBeadRef} visible={false}>
        <sphereGeometry args={[0.072, 16, 16]} />
        <meshBasicMaterial color="#F3F1EC" />
      </mesh>
    </group>
  );
}

function ScenesBeacon({
  revealed,
  hoveredId,
  onHover,
}: {
  revealed: boolean;
  hoveredId: LandmarkId;
  onHover: (id: LandmarkId) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const hovered = hoveredId === "scenes";

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    const s = THREE.MathUtils.lerp(groupRef.current.scale.x, revealed ? 1 : 0.01, 0.07);
    groupRef.current.scale.setScalar(s);
    groupRef.current.position.y = 0.78 + Math.sin(t * 2.4) * 0.05;
    groupRef.current.visible = s > 0.05;
  });

  return (
    <group
      ref={groupRef}
      position={[SCENES_POS[0], 0.78, SCENES_POS[1]]}
      scale={0.01}
      visible={false}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover("scenes");
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "auto";
      }}
    >
      <mesh rotation={[0, Math.PI / 4, Math.PI / 4]}>
        <octahedronGeometry args={[0.15, 0]} />
        <meshStandardMaterial
          color="#F3F1EC"
          emissive="#F3F1EC"
          emissiveIntensity={hovered ? 0.65 : 0.3}
          roughness={0.28}
          metalness={0.45}
        />
      </mesh>
      <mesh position={[0, -0.36, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 0.66, 10]} />
        <meshStandardMaterial color="#B5B0A8" roughness={0.5} />
      </mesh>
    </group>
  );
}

function CameraRig({
  controlsRef,
  zoomCommand,
  onZoomHandled,
  revealed,
  userInteracted,
}: {
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  zoomCommand: "in" | "out" | "reset" | null;
  onZoomHandled: () => void;
  revealed: boolean;
  userInteracted: boolean;
}) {
  const { camera } = useThree();
  const desiredDistRef = useRef<number | null>(null);
  const resetActiveRef = useRef(false);

  useEffect(() => {
    if (!zoomCommand) return;
    const controls = controlsRef.current;
    if (!controls) {
      onZoomHandled();
      return;
    }

    if (zoomCommand === "reset") {
      resetActiveRef.current = true;
      desiredDistRef.current = null;
    } else {
      const currentDist = camera.position.distanceTo(controls.target);
      desiredDistRef.current = THREE.MathUtils.clamp(
        currentDist + (zoomCommand === "in" ? -1.8 : 1.8),
        6.5,
        15.0
      );
      resetActiveRef.current = false;
    }
    onZoomHandled();
  }, [zoomCommand, camera, controlsRef, onZoomHandled]);

  useFrame(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (resetActiveRef.current) {
      camera.position.lerp(DEFAULT_CAMERA_POS, 0.08);
      controls.target.lerp(DEFAULT_TARGET, 0.08);
      controls.update();
      if (camera.position.distanceTo(DEFAULT_CAMERA_POS) < 0.04) {
        resetActiveRef.current = false;
      }
      return;
    }

    if (desiredDistRef.current !== null) {
      const dir = camera.position.clone().sub(controls.target).normalize();
      const targetPos = controls.target.clone().add(dir.multiplyScalar(desiredDistRef.current));
      camera.position.lerp(targetPos, 0.12);
      controls.update();
      if (Math.abs(camera.position.distanceTo(controls.target) - desiredDistRef.current) < 0.05) {
        desiredDistRef.current = null;
      }
      return;
    }

    if (!userInteracted) {
      controls.target.lerp(revealed ? REVEALED_TARGET : DEFAULT_TARGET, 0.03);
      controls.update();
    }
  });

  return null;
}

export interface MysteryCitySceneProps {
  mode: CityPreviewMode;
  zoomCommand: "in" | "out" | "reset" | null;
  onZoomHandled: () => void;
  onHoverLandmark?: (id: LandmarkId) => void;
  onContextLost?: () => void;
}

export function MysteryCityScene({
  mode,
  zoomCommand,
  onZoomHandled,
  onHoverLandmark,
  onContextLost,
}: MysteryCitySceneProps) {
  const revealed = mode === "revealed";
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [hoveredId, setHoveredId] = useState<LandmarkId>(null);
  const [userInteracted, setUserInteracted] = useState(false);

  const handleHover = (id: LandmarkId) => {
    setHoveredId(id);
    onHoverLandmark?.(id);
  };

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [6.9, 5.2, 7.6], fov: 34, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.15;
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onContextLost?.();
        });
      }}
      className="h-full w-full touch-pan-y"
    >
      <color attach="background" args={["#0A0A0C"]} />
      <fog attach="fog" args={["#0A0A0C", 15, 32]} />

      {/* Crisp studio architectural lighting */}
      <hemisphereLight args={["#E8E4DC", "#191922", 0.92]} />
      <directionalLight
        position={[7.5, 11, 6]}
        intensity={1.95}
        color="#FAF5EC"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={2}
        shadow-camera-far={24}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-8, 6, -6]} intensity={0.78} color="#BFB9AE" />

      <group position={[0, -0.1, 0]}>
        <StreetSlab />
        <CityBlocks />
        <CampusLandmark hoveredId={hoveredId} onHover={handleHover} />
        <MysteryCafeLandmark revealed={revealed} onHover={handleHover} />
        <MysterySealDome revealed={revealed} onHover={handleHover} />
        <RouteArc revealed={revealed} onHover={handleHover} />
        <ScenesBeacon
          revealed={revealed}
          hoveredId={hoveredId}
          onHover={handleHover}
        />
      </group>

      <ContactShadows
        position={[0, -0.58, 0]}
        opacity={0.58}
        scale={16}
        blur={2.4}
        far={5}
        color="#000000"
      />

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.055}
        enablePan={false}
        enableZoom={false}
        autoRotate={!userInteracted && !hoveredId}
        autoRotateSpeed={0.35}
        minPolarAngle={Math.PI / 5.4}
        maxPolarAngle={Math.PI / 2.38}
        minDistance={6.5}
        maxDistance={15.0}
        onStart={() => setUserInteracted(true)}
      />

      <CameraRig
        controlsRef={controlsRef}
        zoomCommand={zoomCommand}
        onZoomHandled={onZoomHandled}
        revealed={revealed}
        userInteracted={userInteracted}
      />
    </Canvas>
  );
}
