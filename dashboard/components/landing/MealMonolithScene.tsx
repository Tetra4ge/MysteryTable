"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

export type MonolithTier = 199 | 299 | 399;
export type MonolithPart =
  | "base"
  | "snack"
  | "veg"
  | "nonveg"
  | "dessert"
  | "drink"
  | "mocktail"
  | null;

const ZERO_TARGET = new THREE.Vector3(0, 0.16, 0);

const TIER_ACCENT: Record<MonolithTier, string> = {
  199: "#D8D4CC",
  299: "#E86A28",
  399: "#C8A474",
};

function createBasePlateTexture(tier: MonolithTier): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const accent = TIER_ACCENT[tier];

  if (ctx) {
    ctx.fillStyle = "#19191F";
    ctx.fillRect(0, 0, size, size);

    // Outer technical calibration ring
    ctx.strokeStyle = "rgba(243,241,236,0.16)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 224, 0, Math.PI * 2);
    ctx.stroke();

    // Accent inset ring
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 200, 0, Math.PI * 2);
    ctx.stroke();

    // Tick marks (industrial precision dial feel)
    ctx.strokeStyle = "rgba(243,241,236,0.22)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r1 = i % 3 === 0 ? 182 : 190;
      const r2 = 197;
      ctx.beginPath();
      ctx.moveTo(size / 2 + Math.cos(a) * r1, size / 2 + Math.sin(a) * r1);
      ctx.lineTo(size / 2 + Math.cos(a) * r2, size / 2 + Math.sin(a) * r2);
      ctx.stroke();
    }

    // Center typography
    ctx.fillStyle = "#8F8B84";
    ctx.font = "600 18px monospace";
    ctx.textAlign = "center";
    ctx.fillText("ALL-IN FIXED FARE", size / 2, size / 2 - 42);

    ctx.fillStyle = "#F3F1EC";
    ctx.font = "400 72px Georgia, serif";
    ctx.fillText(`₹${tier}`, size / 2, size / 2 + 18);

    ctx.fillStyle = accent;
    ctx.font = "600 17px monospace";
    ctx.fillText("GST INCLUDED · ₹0 DUE", size / 2, size / 2 + 64);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createHalfDiscGeometry(
  radius: number,
  depth: number,
  startAngle: number,
  endAngle: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, startAngle, endAngle, false);
  shape.lineTo(0, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 4,
    curveSegments: 48,
  });
  // Lay flat on XZ plane centered vertically
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -depth / 2, 0);
  return geo;
}

function MonolithStack({
  tier,
  exploded,
  pointerOffset,
  onHover,
}: {
  tier: MonolithTier;
  exploded: boolean;
  pointerOffset: React.RefObject<{ x: number; y: number }>;
  onHover: (part: MonolithPart) => void;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const baseRef = useRef<THREE.Group>(null);
  const snackRef = useRef<THREE.Group>(null);
  const vegRef = useRef<THREE.Group>(null);
  const nonVegRef = useRef<THREE.Group>(null);
  const dessertRef = useRef<THREE.Group>(null);
  const drinksRef = useRef<THREE.Group>(null);
  const mocktailRef = useRef<THREE.Group>(null);
  const keyLightRef = useRef<THREE.PointLight>(null);

  const accent = TIER_ACCENT[tier];
  const baseTex = useMemo(() => createBasePlateTexture(tier), [tier]);

  const leftHalfGeo = useMemo(
    () => createHalfDiscGeometry(1.22, 0.14, Math.PI * 0.5, Math.PI * 1.5),
    []
  );
  const rightHalfGeo = useMemo(
    () => createHalfDiscGeometry(1.22, 0.14, -Math.PI * 0.5, Math.PI * 0.5),
    []
  );

  useEffect(() => {
    return () => {
      baseTex.dispose();
    };
  }, [baseTex]);

  useEffect(() => {
    return () => {
      leftHalfGeo.dispose();
      rightHalfGeo.dispose();
    };
  }, [leftHalfGeo, rightHalfGeo]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const px = pointerOffset.current.x;
    const py = pointerOffset.current.y;
    const pointerBoost = Math.min(1, Math.hypot(px, py));
    // 0 = crisp collision-free stack, 1+ = wide museum exploded view
    const exp = exploded ? 1.0 + pointerBoost * 0.18 : pointerBoost * 0.16;

    // Subtle responsive tilt driven by mouse/trackpad
    if (rootRef.current) {
      rootRef.current.rotation.x = THREE.MathUtils.lerp(
        rootRef.current.rotation.x,
        py * 0.11,
        0.06
      );
      rootRef.current.rotation.z = THREE.MathUtils.lerp(
        rootRef.current.rotation.z,
        -px * 0.09,
        0.06
      );
      rootRef.current.position.y = Math.sin(t * 1.1) * 0.035;
    }

    if (keyLightRef.current) {
      keyLightRef.current.intensity = THREE.MathUtils.lerp(
        keyLightRef.current.intensity,
        exploded ? 2.8 : 1.0,
        0.07
      );
    }

    // 01 · Base plate (top sits at y + 0.08)
    if (baseRef.current) {
      const baseY = THREE.MathUtils.lerp(-0.76, -0.94, exp);
      baseRef.current.position.y = THREE.MathUtils.lerp(
        baseRef.current.position.y,
        baseY,
        0.085
      );
    }

    // 02 · Plates (bottom -0.09, food top +0.22)
    const plateY = THREE.MathUtils.lerp(-0.54, -0.2, exp);

    if (snackRef.current) {
      const show = tier === 199;
      const s = THREE.MathUtils.lerp(snackRef.current.scale.x, show ? 1 : 0.001, 0.1);
      snackRef.current.scale.setScalar(s);
      snackRef.current.position.y = THREE.MathUtils.lerp(
        snackRef.current.position.y,
        plateY,
        0.085
      );
      snackRef.current.visible = s > 0.03;
    }

    const showSplit = tier >= 299;
    const splitGap = showSplit ? THREE.MathUtils.lerp(0.03, 0.34, exp) : 0;

    if (vegRef.current) {
      const s = THREE.MathUtils.lerp(vegRef.current.scale.x, showSplit ? 1 : 0.001, 0.1);
      vegRef.current.scale.setScalar(s);
      vegRef.current.position.set(
        THREE.MathUtils.lerp(vegRef.current.position.x, -splitGap, 0.085),
        THREE.MathUtils.lerp(vegRef.current.position.y, plateY, 0.085),
        0
      );
      vegRef.current.visible = s > 0.03;
    }

    if (nonVegRef.current) {
      const s = THREE.MathUtils.lerp(nonVegRef.current.scale.x, showSplit ? 1 : 0.001, 0.1);
      nonVegRef.current.scale.setScalar(s);
      nonVegRef.current.position.set(
        THREE.MathUtils.lerp(nonVegRef.current.position.x, splitGap, 0.085),
        THREE.MathUtils.lerp(nonVegRef.current.position.y, plateY, 0.085),
        0
      );
      nonVegRef.current.visible = s > 0.03;
    }

    // 03 · ₹399 Dessert Slab (bottom -0.045, cheesecake top +0.358)
    if (dessertRef.current) {
      const showDessert = tier === 399;
      const s = THREE.MathUtils.lerp(
        dessertRef.current.scale.x,
        showDessert ? 1 : 0.001,
        0.095
      );
      dessertRef.current.scale.setScalar(s);
      dessertRef.current.position.x = THREE.MathUtils.lerp(
        dessertRef.current.position.x,
        showDessert ? 0 : -1.8,
        0.08
      );
      const dessertY = THREE.MathUtils.lerp(-0.24, 0.42, exp);
      dessertRef.current.position.y = THREE.MathUtils.lerp(
        dessertRef.current.position.y,
        dessertY,
        0.085
      );
      dessertRef.current.visible = s > 0.03;
    }

    // 04 · Drinks (coaster bottom at -0.343 — clears food & cheesecake in BOTH states)
    const drinkY =
      tier === 399
        ? THREE.MathUtils.lerp(0.5, 1.32, exp)
        : THREE.MathUtils.lerp(0.08, 0.84, exp);

    if (drinksRef.current) {
      drinksRef.current.position.y = THREE.MathUtils.lerp(
        drinksRef.current.position.y,
        drinkY,
        0.085
      );
      drinksRef.current.position.x = THREE.MathUtils.lerp(
        drinksRef.current.position.x,
        tier === 399 ? -0.44 : 0,
        0.085
      );
    }

    if (mocktailRef.current) {
      const showMocktail = tier === 399;
      const s = THREE.MathUtils.lerp(
        mocktailRef.current.scale.x,
        showMocktail ? 1 : 0.001,
        0.095
      );
      mocktailRef.current.scale.setScalar(s);
      mocktailRef.current.position.y = THREE.MathUtils.lerp(
        mocktailRef.current.position.y,
        drinkY,
        0.085
      );
      mocktailRef.current.position.x = THREE.MathUtils.lerp(
        mocktailRef.current.position.x,
        showMocktail ? 0.44 : 0.9,
        0.085
      );
      mocktailRef.current.visible = s > 0.03;
    }
  });

  return (
    <group ref={rootRef}>
      <pointLight
        ref={keyLightRef}
        position={[0, 1.4, 0.8]}
        color={tier === 399 ? "#FFD6A5" : "#F6C59F"}
        intensity={1.5}
        distance={6}
        decay={2}
      />

      {/* LAYER 01 · ALL-IN BASE PLATE */}
      <group
        ref={baseRef}
        position={[0, -0.78, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover("base");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        {/* Main dark anodized metal disc */}
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[1.48, 1.54, 0.16, 64]} />
          <meshStandardMaterial color="#19191F" roughness={0.5} metalness={0.45} />
        </mesh>
        {/* Metallic bevel trim ring */}
        <mesh position={[0, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.52, 0.022, 16, 64]} />
          <meshStandardMaterial color={accent} roughness={0.32} metalness={0.62} />
        </mesh>
        {/* Engraved top dial face */}
        <mesh position={[0, 0.082, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.42, 64]} />
          <meshBasicMaterial map={baseTex} />
        </mesh>
      </group>

      {/* LAYER 02A · ₹199 ONLY: SNACK PLATE */}
      <group
        ref={snackRef}
        position={[0, -0.1, 0]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (tier !== 199) return;
          e.stopPropagation();
          onHover("snack");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[1.08, 0.96, 0.12, 56]} />
          <meshStandardMaterial color="#F3F1EC" roughness={0.35} metalness={0.08} />
        </mesh>
        {/* Artisanal sourdough crostini */}
        <mesh position={[-0.26, 0.1, -0.08]} rotation={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[0.48, 0.09, 0.34]} />
          <meshStandardMaterial color="#C89F69" roughness={0.75} />
        </mesh>
        <mesh position={[-0.26, 0.16, -0.08]} rotation={[0, 0.22, 0]}>
          <boxGeometry args={[0.36, 0.04, 0.24]} />
          <meshStandardMaterial color="#EFECE4" roughness={0.48} />
        </mesh>
        <mesh position={[0.28, 0.1, 0.1]} rotation={[0, -0.3, 0]} castShadow>
          <boxGeometry args={[0.48, 0.09, 0.34]} />
          <meshStandardMaterial color="#B5844E" roughness={0.78} />
        </mesh>
        <mesh position={[0.28, 0.16, 0.1]}>
          <cylinderGeometry args={[0.13, 0.14, 0.045, 20]} />
          <meshStandardMaterial color="#E86A28" roughness={0.62} />
        </mesh>
      </group>

      {/* LAYER 02B · VEG HALF-DISC (Warm Bone Ceramic) */}
      <group
        ref={vegRef}
        position={[-0.24, -0.1, 0]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (tier < 299) return;
          e.stopPropagation();
          onHover("veg");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh geometry={leftHalfGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#F3F1EC" roughness={0.34} metalness={0.08} />
        </mesh>
        {/* Subtle artisanal veg plating */}
        <mesh position={[-0.5, 0.13, -0.15]} castShadow>
          <cylinderGeometry args={[0.24, 0.26, 0.08, 28]} />
          <meshStandardMaterial color="#D5B27C" roughness={0.7} />
        </mesh>
        <mesh position={[-0.42, 0.18, 0.22]} castShadow>
          <boxGeometry args={[0.32, 0.08, 0.24]} />
          <meshStandardMaterial color="#A37A48" roughness={0.76} />
        </mesh>
      </group>

      {/* LAYER 02C · NON-VEG HALF-DISC (Dark Slate + Accent Rim) */}
      <group
        ref={nonVegRef}
        position={[0.24, -0.1, 0]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (tier < 299) return;
          e.stopPropagation();
          onHover("nonveg");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh geometry={rightHalfGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#272422" roughness={0.44} metalness={0.2} />
        </mesh>
        {/* Thin terracotta glaze bar down the center split edge */}
        <mesh position={[0.02, 0.092, 0]}>
          <boxGeometry args={[0.035, 0.015, 2.38]} />
          <meshStandardMaterial color={accent} roughness={0.32} metalness={0.45} />
        </mesh>
        {/* Roasted spice main */}
        <mesh position={[0.48, 0.135, -0.1]} rotation={[0.08, 0.28, 0]} castShadow>
          <boxGeometry args={[0.38, 0.1, 0.28]} />
          <meshStandardMaterial color="#B55128" roughness={0.62} />
        </mesh>
        <mesh position={[0.42, 0.125, 0.34]} rotation={[-0.06, -0.35, 0]} castShadow>
          <boxGeometry args={[0.28, 0.09, 0.22]} />
          <meshStandardMaterial color="#8A3B1B" roughness={0.65} />
        </mesh>
      </group>

      {/* LAYER 03 · ₹399 ONLY: SHARED DESSERT SLAB */}
      <group
        ref={dessertRef}
        position={[0, 0.45, 0]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (tier !== 399) return;
          e.stopPropagation();
          onHover("dessert");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        {/* Dark slate pedestal slab */}
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.92, 0.96, 0.09, 52]} />
          <meshStandardMaterial color="#202026" roughness={0.48} metalness={0.38} />
        </mesh>
        <mesh position={[0, 0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.91, 0.015, 12, 52]} />
          <meshStandardMaterial color="#C8A474" roughness={0.3} metalness={0.62} />
        </mesh>
        {/* Burnt Basque Cheesecake */}
        <mesh position={[0, 0.19, 0]} castShadow>
          <cylinderGeometry args={[0.42, 0.44, 0.28, 36]} />
          <meshStandardMaterial color="#E7D7BC" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.34, 0]}>
          <cylinderGeometry args={[0.42, 0.425, 0.036, 36]} />
          <meshStandardMaterial color="#59321C" roughness={0.65} />
        </mesh>
      </group>

      {/* LAYER 04A · CRAFT COLD BREW TUMBLER */}
      <group
        ref={drinksRef}
        position={[0, 0.85, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover("drink");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        {/* Minimalist coaster */}
        <mesh position={[0, -0.32, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.36, 0.38, 0.045, 36]} />
          <meshStandardMaterial color="#222228" roughness={0.55} metalness={0.35} />
        </mesh>
        {/* Espresso liquid core */}
        <mesh position={[0, -0.06, 0]}>
          <cylinderGeometry args={[0.25, 0.21, 0.5, 32]} />
          <meshStandardMaterial color="#3A2216" roughness={0.25} metalness={0.08} />
        </mesh>
        {/* Crema meniscus */}
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.252, 0.25, 0.035, 32]} />
          <meshStandardMaterial color="#DFC9AA" roughness={0.62} />
        </mesh>
        {/* Smoked glass sleeve */}
        <mesh castShadow>
          <cylinderGeometry args={[0.28, 0.235, 0.64, 32]} />
          <meshPhysicalMaterial
            color="#EFECE4"
            roughness={0.14}
            metalness={0.05}
            transparent
            opacity={0.32}
          />
        </mesh>
        {/* Slender metal straw */}
        <mesh position={[0.05, 0.38, 0]} rotation={[0, 0, -0.15]}>
          <cylinderGeometry args={[0.015, 0.015, 0.5, 12]} />
          <meshStandardMaterial color={accent} roughness={0.28} metalness={0.7} />
        </mesh>
      </group>

      {/* LAYER 04B · ₹399 ONLY: SECOND AMBER CRAFT MOCKTAIL */}
      <group
        ref={mocktailRef}
        position={[0.42, 0.85, 0]}
        scale={0.001}
        visible={false}
        onPointerOver={(e) => {
          if (tier !== 399) return;
          e.stopPropagation();
          onHover("mocktail");
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "auto";
        }}
      >
        <mesh position={[0, -0.32, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.31, 0.33, 0.042, 36]} />
          <meshStandardMaterial color="#222228" roughness={0.55} metalness={0.35} />
        </mesh>
        <mesh position={[0, -0.09, 0]}>
          <cylinderGeometry args={[0.21, 0.18, 0.42, 32]} />
          <meshStandardMaterial
            color="#C96D2D"
            emissive="#E86A28"
            emissiveIntensity={0.2}
            roughness={0.22}
          />
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[0.215, 0.21, 0.032, 32]} />
          <meshStandardMaterial color="#F3E2C6" roughness={0.52} />
        </mesh>
        <mesh castShadow>
          <cylinderGeometry args={[0.24, 0.2, 0.54, 32]} />
          <meshPhysicalMaterial
            color="#F3F1EC"
            roughness={0.14}
            transparent
            opacity={0.3}
          />
        </mesh>
      </group>
    </group>
  );
}

export interface MealMonolithSceneProps {
  tier: MonolithTier;
  exploded: boolean;
  onHoverPart?: (part: MonolithPart) => void;
  onContextLost?: () => void;
}

export function MealMonolithScene({
  tier,
  exploded,
  onHoverPart,
  onContextLost,
}: MealMonolithSceneProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const pointerOffset = useRef({ x: 0, y: 0 });
  const [userDragged, setUserDragged] = useState(false);

  return (
    <div
      className="h-full w-full"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerOffset.current = {
          x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
          y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
        };
      }}
      onPointerLeave={() => {
        pointerOffset.current = { x: 0, y: 0 };
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [4.75, 2.7, 5.75], fov: 32, near: 0.1, far: 40 }}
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
        <hemisphereLight args={["#F3F1EC", "#1A1A22", 1.05]} />
        <directionalLight
          position={[6, 9, 5]}
          intensity={2.1}
          color="#FFF7EB"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-6, 4, -5]} intensity={0.85} color="#BFB8AC" />

        <MonolithStack
          tier={tier}
          exploded={exploded}
          pointerOffset={pointerOffset}
          onHover={(part) => onHoverPart?.(part)}
        />

        <ContactShadows
          position={[0, -1.08, 0]}
          opacity={0.55}
          scale={8.5}
          blur={2.6}
          far={4}
          color="#000000"
        />

        <OrbitControls
          ref={controlsRef}
          target={ZERO_TARGET}
          enableDamping
          dampingFactor={0.055}
          enablePan={false}
          enableZoom={false}
          autoRotate={!userDragged}
          autoRotateSpeed={0.5}
          minPolarAngle={Math.PI / 5.2}
          maxPolarAngle={Math.PI / 2.05}
          onStart={() => setUserDragged(true)}
        />
      </Canvas>
    </div>
  );
}
