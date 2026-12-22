"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

export type BoxTier = 199 | 299 | 399;
export type BoxHoverPart =
  | "lid"
  | "crostini"
  | "veg"
  | "nonveg"
  | "drink"
  | "mocktail"
  | "dessert"
  | "coin"
  | null;

const LID_CLOSED_POS = new THREE.Vector3(0, 0.56, 0);
const LID_OPEN_POS = new THREE.Vector3(0, 1.38, -1.52);
const ZERO_VEC = new THREE.Vector3(0, 0.08, 0);

const TIER_RIBBON_COLOR: Record<BoxTier, string> = {
  199: "#D8D4CC",
  299: "#E86A28",
  399: "#C8A474",
};

const TIER_BOX_SCALE: Record<BoxTier, [number, number, number]> = {
  199: [0.92, 0.9, 0.92],
  299: [1.0, 1.0, 1.0],
  399: [1.08, 1.06, 1.06],
};

function createLidTopTexture(tier: BoxTier): THREE.CanvasTexture {
  const w = 512;
  const h = 440;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const label =
    tier === 199
      ? "CHILL BYTE · SNACK & BREW"
      : tier === 299
        ? "SQUAD FEAST · SHARED BOX"
        : "ROOFTOP SOCIAL · 2-COURSE";

  if (ctx) {
    ctx.fillStyle = tier === 399 ? "#1B1917" : "#1C1C22";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle =
      tier === 399 ? "rgba(200, 164, 116, 0.28)" : "rgba(243, 241, 236, 0.14)";
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, w - 44, h - 44);

    // Placed cleanly far above the center ribbon
    ctx.fillStyle = "#8F8B84";
    ctx.font = "500 15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SWIGGY", w / 2, 62);

    ctx.fillStyle = "#F3F1EC";
    ctx.font = "400 36px Georgia, serif";
    ctx.fillText("MysteryTable", w / 2, 102);

    // Placed cleanly far below the center ribbon
    ctx.fillStyle = tier === 399 ? "#C8A474" : "#9E9A93";
    ctx.font = "600 15px monospace";
    ctx.fillText(label, w / 2, h - 68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createClaspTexture(tier: BoxTier): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const bg = TIER_RIBBON_COLOR[tier];
  const fg = "#0A0A0C";

  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = "rgba(10,10,12,0.28)";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 104, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.font = "700 56px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`₹${tier}`, size / 2, size / 2 - 12);

    ctx.font = "700 20px monospace";
    ctx.fillText(
      tier === 199 ? "LITE" : tier === 299 ? "SHARED" : "GRAND",
      size / 2,
      size / 2 + 34
    );
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createCoinTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#F3F1EC";
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = "#E86A28";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 104, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#0A0A0C";
    ctx.font = "700 58px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("₹0", size / 2, size / 2 - 16);

    ctx.fillStyle = "#E86A28";
    ctx.font = "700 24px monospace";
    ctx.fillText("DUE LATER", size / 2, size / 2 + 36);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function HollowBoxBase({ tier }: { tier: BoxTier }) {
  const trimColor = tier === 399 ? "#C8A474" : tier === 299 ? "#6B4E3C" : "#55534F";
  const edgeGeo = useMemo(() => {
    const box = new THREE.BoxGeometry(2.74, 0.86, 2.24);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, []);

  useEffect(() => () => edgeGeo.dispose(), [edgeGeo]);

  return (
    <group position={[0, -0.04, 0]}>
      <mesh position={[0, -0.37, 0]} receiveShadow castShadow>
        <boxGeometry args={[2.72, 0.14, 2.22]} />
        <meshStandardMaterial color="#1A1A20" roughness={0.78} metalness={0.14} />
      </mesh>
      <mesh position={[0, -0.28, 0]} receiveShadow>
        <boxGeometry args={[2.46, 0.04, 1.96]} />
        <meshStandardMaterial color="#131317" roughness={0.96} metalness={0.02} />
      </mesh>
      <mesh position={[0, 0.06, 1.05]} castShadow receiveShadow>
        <boxGeometry args={[2.72, 0.72, 0.12]} />
        <meshStandardMaterial color="#212128" roughness={0.76} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.06, -1.05]} castShadow receiveShadow>
        <boxGeometry args={[2.72, 0.72, 0.12]} />
        <meshStandardMaterial color="#212128" roughness={0.76} metalness={0.12} />
      </mesh>
      <mesh position={[-1.3, 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 0.72, 2.22]} />
        <meshStandardMaterial color="#1D1D24" roughness={0.76} metalness={0.12} />
      </mesh>
      <mesh position={[1.3, 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 0.72, 2.22]} />
        <meshStandardMaterial color="#1D1D24" roughness={0.76} metalness={0.12} />
      </mesh>
      <mesh position={[0, -0.45, 0]}>
        <boxGeometry args={[2.76, 0.032, 2.26]} />
        <meshStandardMaterial color={trimColor} roughness={0.44} metalness={0.58} />
      </mesh>
      <lineSegments geometry={edgeGeo}>
        <lineBasicMaterial color="#D6D2CA" transparent opacity={0.16} />
      </lineSegments>
      <mesh position={[-0.08, -0.22, -0.02]}>
        <boxGeometry args={[0.025, 0.09, 1.88]} />
        <meshStandardMaterial color="#2C2C36" roughness={0.85} />
      </mesh>
    </group>
  );
}

function BoxLid({
  isOpen,
  tier,
  onToggle,
  onHover,
}: {
  isOpen: boolean;
  tier: BoxTier;
  onToggle: () => void;
  onHover: (part: BoxHoverPart) => void;
}) {
  const lidRef = useRef<THREE.Group>(null);
  const topTex = useMemo(() => createLidTopTexture(tier), [tier]);
  const claspTex = useMemo(() => createClaspTexture(tier), [tier]);

  useEffect(() => () => topTex.dispose(), [topTex]);
  useEffect(() => () => claspTex.dispose(), [claspTex]);

  useFrame(() => {
    if (!lidRef.current) return;
    const targetPos = isOpen ? LID_OPEN_POS : LID_CLOSED_POS;
    const targetRotX = isOpen ? -1.08 : 0;
    const targetRotZ = isOpen ? 0.04 : 0;

    lidRef.current.position.lerp(targetPos, 0.075);
    lidRef.current.rotation.x = THREE.MathUtils.lerp(
      lidRef.current.rotation.x,
      targetRotX,
      0.075
    );
    lidRef.current.rotation.z = THREE.MathUtils.lerp(
      lidRef.current.rotation.z,
      targetRotZ,
      0.075
    );
  });

  const ribbonColor = TIER_RIBBON_COLOR[tier];

  return (
    <group
      ref={lidRef}
      position={[0, 0.56, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover("lid");
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "auto";
      }}
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[2.82, 0.3, 2.32]} />
        <meshStandardMaterial
          color={tier === 399 ? "#1B1917" : "#1D1D23"}
          roughness={0.66}
          metalness={0.2}
        />
      </mesh>

      <mesh position={[0, 0.153, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.76, 2.26]} />
        <meshStandardMaterial map={topTex} roughness={0.62} metalness={0.12} />
      </mesh>

      {/* Primary horizontal ribbon (slimmer on ₹199, signature on ₹299, brushed gold on ₹399) */}
      <mesh position={[0, 0.008, 0]} castShadow>
        <boxGeometry args={[2.86, 0.308, tier === 199 ? 0.19 : 0.24]} />
        <meshStandardMaterial
          color={ribbonColor}
          roughness={tier === 399 ? 0.34 : 0.44}
          metalness={tier === 399 ? 0.58 : 0.26}
        />
      </mesh>

      {/* Secondary cross ribbon exclusively for grand ₹399 Rooftop Social box */}
      {tier === 399 && (
        <mesh position={[0, 0.01, 0]} castShadow>
          <boxGeometry args={[0.2, 0.312, 2.36]} />
          <meshStandardMaterial
            color="#E86A28"
            roughness={0.38}
            metalness={0.32}
          />
        </mesh>
      )}

      {/* Center wax/metal seal clasp */}
      <mesh position={[0, 0.185, 0]} castShadow>
        <cylinderGeometry args={[0.35, 0.37, 0.065, 40]} />
        <meshStandardMaterial
          color={ribbonColor}
          roughness={0.32}
          metalness={tier === 399 ? 0.6 : 0.3}
        />
      </mesh>
      <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.33, 40]} />
        <meshBasicMaterial map={claspTex} />
      </mesh>
    </group>
  );
}

function useAnimatedItem(
  ref: React.RefObject<THREE.Group | null>,
  visible: boolean,
  openY: number,
  closedY: number,
  phase = 0,
  amplitude = 0.02
) {
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const bob = visible ? Math.sin(clock.getElapsedTime() * 2.0 + phase) * amplitude : 0;
    const s = THREE.MathUtils.lerp(ref.current.scale.x, visible ? 1 : 0.001, 0.09);
    ref.current.scale.setScalar(s);
    ref.current.position.y = THREE.MathUtils.lerp(
      ref.current.position.y,
      visible ? openY + bob : closedY,
      0.085
    );
    ref.current.visible = s > 0.03;
  });
}

function InteriorContents({
  isOpen,
  tier,
  onHover,
}: {
  isOpen: boolean;
  tier: BoxTier;
  onHover: (part: BoxHoverPart) => void;
}) {
  const crostiniRef = useRef<THREE.Group>(null);
  const vegRef = useRef<THREE.Group>(null);
  const nonVegRef = useRef<THREE.Group>(null);
  const drinkRef = useRef<THREE.Group>(null);
  const mocktailRef = useRef<THREE.Group>(null);
  const dessertRef = useRef<THREE.Group>(null);
  const coinRef = useRef<THREE.Group>(null);
  const interiorLightRef = useRef<THREE.PointLight>(null);

  const coinTex = useMemo(() => createCoinTexture(), []);
  useEffect(() => () => coinTex.dispose(), [coinTex]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (interiorLightRef.current) {
      interiorLightRef.current.intensity = THREE.MathUtils.lerp(
        interiorLightRef.current.intensity,
        isOpen ? (tier === 399 ? 4.8 : 3.6) : 0.15,
        0.07
      );
      interiorLightRef.current.color.set(
        tier === 399 ? "#FFD6A5" : tier === 299 ? "#F6C59F" : "#F3F1EC"
      );
    }

    if (coinRef.current) {
      coinRef.current.rotation.y = isOpen ? Math.sin(t * 0.85) * 0.22 + 0.12 : 0;
    }
  });

  // ₹199 -> single crostini snack board + cold brew + coin
  // ₹299 -> full veg bowl + non-veg bowl + cold brew + coin
  // ₹399 -> larger pasta bowl + non-veg platter + cold brew + botanical mocktail + Basque cheesecake + coin
  useAnimatedItem(crostiniRef, isOpen && tier === 199, 0.03, -0.18, 0.0, 0.018);
  useAnimatedItem(vegRef, isOpen && tier >= 299, 0.05, -0.18, 0.4, 0.018);
  useAnimatedItem(nonVegRef, isOpen && tier >= 299, 0.07, -0.18, 1.8, 0.015);
  useAnimatedItem(drinkRef, isOpen, 0.22, -0.12, 1.1, 0.012);
  useAnimatedItem(mocktailRef, isOpen && tier === 399, 0.2, -0.16, 2.5, 0.014);
  useAnimatedItem(dessertRef, isOpen && tier === 399, 0.12, -0.18, 3.2, 0.016);
  useAnimatedItem(coinRef, isOpen, 0.36, -0.16, 0.8, 0.012);

  return (
    <group>
      <pointLight
        ref={interiorLightRef}
        position={[0, 0.95, 0.12]}
        color="#F6C59F"
        intensity={0.15}
        distance={5.4}
        decay={2}
      />

      {/* ₹199 ONLY: Artisanal Crostini Wooden Board */}
      <group
        ref={crostiniRef}
        position={[-0.58, -0.18, -0.12]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (!isOpen || tier !== 199) return;
          e.stopPropagation();
          onHover("crostini");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.05, 0.08, 0.72]} />
          <meshStandardMaterial color="#8A6440" roughness={0.78} />
        </mesh>
        {/* Two toasted sourdough crostini */}
        <mesh position={[-0.24, 0.085, 0]} castShadow>
          <boxGeometry args={[0.38, 0.075, 0.42]} />
          <meshStandardMaterial color="#C89F69" roughness={0.75} />
        </mesh>
        <mesh position={[-0.24, 0.135, 0]}>
          <boxGeometry args={[0.28, 0.035, 0.3]} />
          <meshStandardMaterial color="#F3F1EC" roughness={0.5} />
        </mesh>
        <mesh position={[0.24, 0.085, 0.02]} castShadow>
          <boxGeometry args={[0.38, 0.075, 0.42]} />
          <meshStandardMaterial color="#B88753" roughness={0.75} />
        </mesh>
        <mesh position={[0.24, 0.135, 0.02]}>
          <cylinderGeometry args={[0.12, 0.12, 0.04, 18]} />
          <meshStandardMaterial color="#E86A28" roughness={0.62} />
        </mesh>
      </group>

      {/* ₹299 & ₹399: Warm Bone Veg Ceramic Bowl */}
      <group
        ref={vegRef}
        position={[-0.68, -0.18, tier === 399 ? -0.34 : -0.24]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (!isOpen || tier < 299) return;
          e.stopPropagation();
          onHover("veg");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[tier === 399 ? 0.5 : 0.44, 0.36, 0.2, 36]} />
          <meshStandardMaterial color="#F3F1EC" roughness={0.34} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.085, 0]}>
          <cylinderGeometry args={[tier === 399 ? 0.42 : 0.36, 0.33, 0.05, 32]} />
          <meshStandardMaterial
            color={tier === 399 ? "#D8B37C" : "#C9A26B"}
            roughness={0.7}
          />
        </mesh>
        <mesh position={[-0.08, 0.13, -0.04]} castShadow>
          <cylinderGeometry args={[0.14, 0.15, 0.06, 20]} />
          <meshStandardMaterial color="#EFECE4" roughness={0.4} />
        </mesh>
        <mesh position={[0.13, 0.13, 0.08]} castShadow>
          <boxGeometry args={[0.2, 0.06, 0.16]} />
          <meshStandardMaterial color="#9E7442" roughness={0.78} />
        </mesh>
      </group>

      {/* ₹299 & ₹399: Terracotta-Rimmed Non-Veg Bowl */}
      <group
        ref={nonVegRef}
        position={[0.48, -0.18, tier === 399 ? -0.38 : -0.28]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (!isOpen || tier < 299) return;
          e.stopPropagation();
          onHover("nonveg");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[tier === 399 ? 0.5 : 0.45, 0.35, 0.22, 36]} />
          <meshStandardMaterial color="#2C2826" roughness={0.42} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.11, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[tier === 399 ? 0.485 : 0.435, 0.02, 12, 36]} />
          <meshStandardMaterial
            color={tier === 399 ? "#C8A474" : "#E86A28"}
            roughness={0.32}
            metalness={tier === 399 ? 0.5 : 0.22}
          />
        </mesh>
        <mesh position={[-0.08, 0.12, -0.04]} rotation={[0.12, 0.3, 0]} castShadow>
          <boxGeometry args={[0.27, 0.09, 0.18]} />
          <meshStandardMaterial color="#B55128" roughness={0.62} />
        </mesh>
        <mesh position={[0.14, 0.12, 0.1]} rotation={[-0.08, -0.4, 0]} castShadow>
          <boxGeometry args={[0.22, 0.08, 0.16]} />
          <meshStandardMaterial color="#8F4020" roughness={0.65} />
        </mesh>
      </group>

      {/* Smoked-Glass Cold Brew (ALL tiers) */}
      <group
        ref={drinkRef}
        position={[tier === 199 ? 0.62 : 0.84, -0.12, tier === 199 ? 0.08 : 0.44]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (!isOpen) return;
          e.stopPropagation();
          onHover("drink");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh position={[0, -0.06, 0]}>
          <cylinderGeometry args={[0.19, 0.155, 0.46, 28]} />
          <meshStandardMaterial color="#3A2216" roughness={0.28} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.192, 0.19, 0.035, 28]} />
          <meshStandardMaterial color="#D8C3A5" roughness={0.65} />
        </mesh>
        <mesh castShadow>
          <cylinderGeometry args={[0.22, 0.18, 0.62, 28]} />
          <meshPhysicalMaterial
            color="#E8E4DC"
            roughness={0.18}
            metalness={0.05}
            transparent
            opacity={0.34}
          />
        </mesh>
        <mesh position={[0.04, 0.34, 0]} rotation={[0, 0, -0.16]}>
          <cylinderGeometry args={[0.014, 0.014, 0.46, 12]} />
          <meshStandardMaterial color={TIER_RIBBON_COLOR[tier]} roughness={0.3} metalness={0.65} />
        </mesh>
      </group>

      {/* ₹399 ONLY: Second Amber Craft Mocktail Glass */}
      <group
        ref={mocktailRef}
        position={[0.38, -0.16, 0.56]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (!isOpen || tier !== 399) return;
          e.stopPropagation();
          onHover("mocktail");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh position={[0, -0.08, 0]}>
          <cylinderGeometry args={[0.16, 0.135, 0.38, 28]} />
          <meshStandardMaterial
            color="#C96D2D"
            emissive="#E86A28"
            emissiveIntensity={0.18}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.164, 0.16, 0.03, 28]} />
          <meshStandardMaterial color="#F3E2C6" roughness={0.5} />
        </mesh>
        <mesh castShadow>
          <cylinderGeometry args={[0.185, 0.155, 0.5, 28]} />
          <meshPhysicalMaterial
            color="#F3F1EC"
            roughness={0.16}
            transparent
            opacity={0.32}
          />
        </mesh>
      </group>

      {/* ₹399 ONLY: Shared Burnt Basque Cheesecake */}
      <group
        ref={dessertRef}
        position={[-0.68, -0.18, 0.5]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (!isOpen || tier !== 399) return;
          e.stopPropagation();
          onHover("dessert");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.31, 0.29, 0.04, 32]} />
          <meshStandardMaterial color="#2C2C36" roughness={0.45} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.135, 0]} castShadow>
          <cylinderGeometry args={[0.21, 0.22, 0.23, 24]} />
          <meshStandardMaterial color="#E7D7BC" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.255, 0]}>
          <cylinderGeometry args={[0.21, 0.215, 0.032, 24]} />
          <meshStandardMaterial color="#5A331C" roughness={0.65} />
        </mesh>
      </group>

      {/* Double-sided ₹0 DUE LATER Coin */}
      <group
        ref={coinRef}
        position={[tier === 199 ? 0.04 : -0.02, -0.16, 0.44]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (!isOpen) return;
          e.stopPropagation();
          onHover("coin");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <group rotation={[-0.24, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.26, 0.05, 36]} />
            <meshStandardMaterial
              color={TIER_RIBBON_COLOR[tier]}
              roughness={0.32}
              metalness={0.55}
            />
          </mesh>
          <mesh position={[0, 0, 0.027]}>
            <circleGeometry args={[0.242, 36]} />
            <meshBasicMaterial map={coinTex} />
          </mesh>
          <mesh position={[0, 0, -0.027]} rotation={[0, Math.PI, 0]}>
            <circleGeometry args={[0.242, 36]} />
            <meshBasicMaterial map={coinTex} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function BoxAssembly({
  isOpen,
  tier,
  onToggle,
  onHover,
}: {
  isOpen: boolean;
  tier: BoxTier;
  onToggle: () => void;
  onHover: (part: BoxHoverPart) => void;
}) {
  const floatRef = useRef<THREE.Group>(null);
  const scaleRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (floatRef.current) {
      floatRef.current.position.y = Math.sin(t * 1.15) * 0.05;
      floatRef.current.rotation.z = Math.sin(t * 0.65) * 0.012;
    }
    if (scaleRef.current) {
      const target = TIER_BOX_SCALE[tier];
      scaleRef.current.scale.x = THREE.MathUtils.lerp(scaleRef.current.scale.x, target[0], 0.08);
      scaleRef.current.scale.y = THREE.MathUtils.lerp(scaleRef.current.scale.y, target[1], 0.08);
      scaleRef.current.scale.z = THREE.MathUtils.lerp(scaleRef.current.scale.z, target[2], 0.08);
    }
  });

  return (
    <group ref={floatRef}>
      <group ref={scaleRef}>
        <HollowBoxBase tier={tier} />
        <InteriorContents isOpen={isOpen} tier={tier} onHover={onHover} />
        <BoxLid isOpen={isOpen} tier={tier} onToggle={onToggle} onHover={onHover} />
      </group>
    </group>
  );
}

export interface MysteryBoxSceneProps {
  isOpen: boolean;
  tier: BoxTier;
  onToggleOpen: () => void;
  onHoverPart?: (part: BoxHoverPart) => void;
  onContextLost?: () => void;
}

export function MysteryBoxScene({
  isOpen,
  tier,
  onToggleOpen,
  onHoverPart,
  onContextLost,
}: MysteryBoxSceneProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [userDragged, setUserDragged] = useState(false);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [4.55, 3.55, 5.45], fov: 33, near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.18;
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onContextLost?.();
        });
      }}
      className="h-full w-full touch-pan-y"
    >
      <hemisphereLight args={["#EFECE4", "#1A1A22", 1.0]} />
      <directionalLight
        position={[5.5, 8.5, 5.5]}
        intensity={2.15}
        color="#FFF7EB"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-4.5}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-6, 4, -5]} intensity={0.85} color="#B8B1A5" />

      <BoxAssembly
        isOpen={isOpen}
        tier={tier}
        onToggle={onToggleOpen}
        onHover={(part) => onHoverPart?.(part)}
      />

      <ContactShadows
        position={[0, -0.66, 0]}
        opacity={0.55}
        scale={9}
        blur={2.5}
        far={3.5}
        color="#000000"
      />

      <OrbitControls
        ref={controlsRef}
        target={ZERO_VEC}
        enableDamping
        dampingFactor={0.055}
        enablePan={false}
        enableZoom={false}
        autoRotate={!userDragged}
        autoRotateSpeed={0.55}
        minPolarAngle={Math.PI / 5.5}
        maxPolarAngle={Math.PI / 2.25}
        onStart={() => setUserDragged(true)}
      />
    </Canvas>
  );
}
