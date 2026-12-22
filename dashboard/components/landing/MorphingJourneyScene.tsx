"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

export type JourneyStep = 0 | 1 | 2 | 3;

const ZERO_TARGET = new THREE.Vector3(0, 0.1, 0);

function createRoomTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#17171C";
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = "rgba(243,241,236,0.18)";
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 476, 220);

    ctx.fillStyle = "#8F8B84";
    ctx.font = "600 22px monospace";
    ctx.textAlign = "center";
    ctx.fillText("ROOM CODE", 256, 86);

    ctx.fillStyle = "#F3F1EC";
    ctx.font = "700 58px monospace";
    ctx.fillText("MYST-4K9P", 256, 160);

    ctx.fillStyle = "#E86A28";
    ctx.fillRect(196, 194, 120, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createFriendFrontTexture(
  name: string,
  diet: "VEG" | "NON-VEG"
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 172;
  const ctx = canvas.getContext("2d");
  const isVeg = diet === "VEG";

  if (ctx) {
    ctx.fillStyle = isVeg ? "#F3F1EC" : "#E86A28";
    ctx.fillRect(0, 0, 256, 172);

    ctx.strokeStyle = "rgba(10,10,12,0.12)";
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, 232, 148);

    ctx.fillStyle = "#0A0A0C";
    ctx.font = "700 38px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(name, 128, 86);

    ctx.font = "700 20px monospace";
    ctx.fillStyle = "rgba(10,10,12,0.72)";
    ctx.fillText(diet, 128, 126);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createPaidBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 172;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#19191F";
    ctx.fillRect(0, 0, 256, 172);

    ctx.strokeStyle = "#E86A28";
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, 232, 148);

    ctx.fillStyle = "#F3F1EC";
    ctx.font = "700 44px monospace";
    ctx.textAlign = "center";
    ctx.fillText("₹299", 128, 84);

    ctx.fillStyle = "#E86A28";
    ctx.font = "700 22px monospace";
    ctx.fillText("PAID", 128, 126);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createCafeSlabTexture(
  rating: string,
  subtitle: string,
  winner: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 340;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = winner ? "#1D1816" : "#18181D";
    ctx.fillRect(0, 0, 256, 340);

    ctx.strokeStyle = winner ? "#E86A28" : "rgba(243,241,236,0.12)";
    ctx.lineWidth = winner ? 8 : 3;
    ctx.strokeRect(14, 14, 228, 312);

    ctx.fillStyle = winner ? "#E86A28" : "#6E6B65";
    ctx.font = "700 66px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(rating, 128, 142);

    ctx.fillStyle = winner ? "#F3F1EC" : "#6E6B65";
    ctx.font = "700 24px monospace";
    ctx.fillText(subtitle, 128, 210);

    if (winner) {
      ctx.fillStyle = "#E86A28";
      ctx.fillRect(58, 246, 140, 42);
      ctx.fillStyle = "#0A0A0C";
      ctx.font = "700 20px monospace";
      ctx.fillText("LOCKED ?", 128, 274);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createQrPassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 420;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#16161B";
    ctx.fillRect(0, 0, 320, 420);

    ctx.strokeStyle = "#E86A28";
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, 296, 396);

    ctx.fillStyle = "#E86A28";
    ctx.font = "700 16px monospace";
    ctx.textAlign = "center";
    ctx.fillText("TABLE PASS · ₹0 DUE", 160, 56);

    // Crisp white-bone QR plate
    const qx = 60;
    const qy = 82;
    const qSize = 200;
    ctx.fillStyle = "#F3F1EC";
    ctx.fillRect(qx, qy, qSize, qSize);

    ctx.fillStyle = "#0A0A0C";
    const pad = 18;
    const cell = 11;
    const drawFinder = (gx: number, gy: number) => {
      const px = qx + pad + gx * cell;
      const py = qy + pad + gy * cell;
      ctx.fillRect(px, py, cell * 4, cell * 4);
      ctx.fillStyle = "#F3F1EC";
      ctx.fillRect(px + cell * 0.7, py + cell * 0.7, cell * 2.6, cell * 2.6);
      ctx.fillStyle = "#0A0A0C";
      ctx.fillRect(px + cell * 1.35, py + cell * 1.35, cell * 1.3, cell * 1.3);
    };

    drawFinder(0, 0);
    drawFinder(11, 0);
    drawFinder(0, 11);

    const modules = [
      [5, 0], [7, 0], [9, 1], [6, 2], [8, 3], [5, 3],
      [0, 5], [2, 5], [4, 5], [6, 5], [8, 5], [10, 5], [12, 5], [14, 5],
      [1, 6], [5, 6], [9, 6], [11, 6], [13, 6],
      [0, 7], [3, 7], [4, 7], [7, 7], [10, 7], [14, 7],
      [2, 8], [6, 8], [9, 8], [12, 8], [13, 8],
      [5, 11], [7, 11], [10, 11], [13, 11], [14, 11],
      [6, 12], [8, 12], [11, 12], [13, 12],
      [5, 13], [9, 13], [12, 13], [14, 13],
      [6, 14], [9, 14], [11, 14], [13, 14],
    ];
    for (const [gx, gy] of modules) {
      ctx.fillRect(qx + pad + gx * cell, qy + pad + gy * cell, cell * 0.88, cell * 0.88);
    }
    ctx.fillStyle = "#E86A28";
    ctx.fillRect(qx + pad + 6.5 * cell, qy + pad + 6.5 * cell, cell * 1.7, cell * 1.7);

    ctx.fillStyle = "#F3F1EC";
    ctx.font = "700 28px monospace";
    ctx.fillText("MYST-4K9P", 160, 336);

    ctx.fillStyle = "#8F8B84";
    ctx.font = "500 15px sans-serif";
    ctx.fillText("2 Veg · 2 Non-Veg · 4 Seats", 160, 368);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createPassBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 420;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#141418";
    ctx.fillRect(0, 0, 320, 420);

    ctx.strokeStyle = "rgba(243,241,236,0.18)";
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 284, 384);

    ctx.fillStyle = "#E86A28";
    ctx.font = "700 58px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("₹0", 160, 198);

    ctx.fillStyle = "#F3F1EC";
    ctx.font = "700 20px monospace";
    ctx.fillText("LEFT TO PAY", 160, 240);

    ctx.fillStyle = "#8F8B84";
    ctx.font = "500 15px monospace";
    ctx.fillText("4 / 4 SHARES SETTLED", 160, 280);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const FRIEND_SPECS = [
  { name: "Aarav", diet: "VEG" as const, invitePos: [-1.92, 0.50, 0.12] as [number, number, number] },
  { name: "Rohan", diet: "VEG" as const, invitePos: [-1.92, -0.50, 0.12] as [number, number, number] },
  { name: "Sneha", diet: "NON-VEG" as const, invitePos: [1.92, 0.50, 0.12] as [number, number, number] },
  { name: "Meera", diet: "NON-VEG" as const, invitePos: [1.92, -0.50, 0.12] as [number, number, number] },
];

const VENUE_SPECS = [
  { rating: "4.0★", subtitle: "TOO FAR", winner: false, x: -1.65 },
  { rating: "4.6★", subtitle: "MATCHED", winner: true, x: 0 },
  { rating: "4.1★", subtitle: "FULL", winner: false, x: 1.65 },
];

function MorphingChoreography({ step }: { step: JourneyStep }) {
  const stageRef = useRef<THREE.Group>(null);
  const roomRef = useRef<THREE.Group>(null);
  const friendRefs = useRef<(THREE.Group | null)[]>([]);
  const venueRefs = useRef<(THREE.Group | null)[]>([]);
  const passRef = useRef<THREE.Group>(null);
  const stepStartRef = useRef(0);
  const lastStepRef = useRef<JourneyStep>(step);

  const roomTex = useMemo(() => createRoomTileTexture(), []);
  const paidTex = useMemo(() => createPaidBackTexture(), []);
  const qrTex = useMemo(() => createQrPassTexture(), []);
  const passBackTex = useMemo(() => createPassBackTexture(), []);

  const friendTextures = useMemo(
    () => FRIEND_SPECS.map((f) => createFriendFrontTexture(f.name, f.diet)),
    []
  );
  const venueTextures = useMemo(
    () => VENUE_SPECS.map((v) => createCafeSlabTexture(v.rating, v.subtitle, v.winner)),
    []
  );

  useEffect(() => {
    return () => {
      roomTex.dispose();
      paidTex.dispose();
      qrTex.dispose();
      passBackTex.dispose();
      friendTextures.forEach((t) => t.dispose());
      venueTextures.forEach((t) => t.dispose());
    };
  }, [roomTex, paidTex, qrTex, passBackTex, friendTextures, venueTextures]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (lastStepRef.current !== step) {
      lastStepRef.current = step;
      stepStartRef.current = t;
    }
    const elapsed = t - stepStartRef.current;

    if (stageRef.current) {
      stageRef.current.position.y = Math.sin(t * 1.1) * 0.04;
    }

    // 1. Room Tile (hero of Step 01, fades cleanly afterwards)
    if (roomRef.current) {
      const active = step === 0;
      const k = active ? 0.095 : 0.2;
      const s = THREE.MathUtils.lerp(roomRef.current.scale.x, active ? 1.06 : 0.001, k);
      roomRef.current.scale.setScalar(s);
      roomRef.current.position.y = THREE.MathUtils.lerp(
        roomRef.current.position.y,
        active ? 0.04 : -0.6,
        k
      );
      roomRef.current.rotation.y = Math.sin(t * 0.9) * 0.07;
      roomRef.current.visible = s > 0.05;
    }

    // 2. Friend Tokens (present in Step 01, tucked in 02, flip -> stack in 03, compress into pass in 04)
    const payPhase = step === 2 && elapsed > 1.75; // flips first, then snaps into a stack!
    friendRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      let tx = 0;
      let ty = 0;
      let tz = 0;
      let rx = 0;
      let ry = 0;
      let targetScale = 1;

      if (step === 0) {
        const spec = FRIEND_SPECS[idx];
        tx = spec.invitePos[0];
        ty = spec.invitePos[1] + Math.sin(t * 1.6 + idx) * 0.04;
        tz = spec.invitePos[2];
        ry = idx < 2 ? 0.14 : -0.14;
      } else if (step === 1) {
        // Neat bottom spectator row while café slabs compete above
        tx = (idx - 1.5) * 1.08;
        ty = -1.1;
        tz = 0.25;
        rx = -0.35;
        targetScale = 0.72;
      } else if (step === 2) {
        if (!payPhase) {
          // Staggered 180° flip revealing ₹299 PAID
          const flipped = elapsed > 0.25 + idx * 0.22;
          tx = (idx - 1.5) * 1.2;
          ty = 0.1 + Math.sin(t * 1.8 + idx) * 0.03;
          tz = 0.1;
          ry = flipped ? Math.PI : 0;
          targetScale = 1.0;
        } else {
          // Snap flush into one stacked paid pass slab, tilted clearly toward camera
          tx = 0;
          ty = (idx - 1.5) * 0.15;
          tz = 0.08;
          rx = -Math.PI / 2 + 0.56;
          ry = Math.PI + 0.16;
          targetScale = 1.38;
        }
      } else {
        // Compressed behind/inside the standing QR pass in Step 04
        tx = 0;
        ty = -0.2;
        tz = -0.2;
        targetScale = 0.001;
      }

      grp.position.x = THREE.MathUtils.lerp(grp.position.x, tx, 0.085);
      grp.position.y = THREE.MathUtils.lerp(grp.position.y, ty, 0.085);
      grp.position.z = THREE.MathUtils.lerp(grp.position.z, tz, 0.085);
      grp.rotation.x = THREE.MathUtils.lerp(grp.rotation.x, rx, 0.085);
      grp.rotation.y = THREE.MathUtils.lerp(grp.rotation.y, ry, 0.09);
      const s = THREE.MathUtils.lerp(grp.scale.x, targetScale, 0.09);
      grp.scale.setScalar(s);
      grp.visible = s > 0.03;
    });

    // 3. Three Cafe Slabs (Step 02 only: decoys slide away after 0.85s leaving winner locked!)
    const lockWinner = step === 1 && elapsed > 0.85;
    venueRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      const spec = VENUE_SPECS[idx];
      let tx = spec.x;
      let ty = 0.28;
      let tz = 0;
      let targetScale = 0.001;

      if (step === 1) {
        if (spec.winner) {
          tx = 0;
          ty = lockWinner ? 0.36 + Math.sin(t * 2) * 0.03 : 0.28;
          tz = lockWinner ? 0.25 : 0;
          targetScale = lockWinner ? 1.12 : 0.96;
        } else {
          tx = lockWinner ? spec.x * 1.65 : spec.x;
          ty = lockWinner ? -0.15 : 0.28;
          tz = lockWinner ? -0.9 : 0;
          targetScale = lockWinner ? 0.45 : 0.92;
        }
      }

      const k = step === 1 ? 0.085 : 0.2;
      grp.position.x = THREE.MathUtils.lerp(grp.position.x, tx, k);
      grp.position.y = THREE.MathUtils.lerp(grp.position.y, ty, k);
      grp.position.z = THREE.MathUtils.lerp(grp.position.z, tz, k);
      const s = THREE.MathUtils.lerp(grp.scale.x, targetScale, k);
      grp.scale.setScalar(s);
      grp.visible = s > 0.05;
    });

    // 4. Unified Standing QR Table Pass (Step 04 hero!)
    if (passRef.current) {
      const active = step === 3;
      const s = THREE.MathUtils.lerp(passRef.current.scale.x, active ? 1 : 0.001, 0.085);
      passRef.current.scale.setScalar(s);
      passRef.current.position.y = THREE.MathUtils.lerp(
        passRef.current.position.y,
        active ? 0.1 + Math.sin(t * 1.5) * 0.04 : -0.4,
        0.08
      );
      passRef.current.rotation.y = active ? Math.sin(t * 0.7) * 0.22 : Math.PI * 0.65;
      passRef.current.visible = s > 0.03;
    }
  });

  return (
    <group ref={stageRef}>
      {/* CENTER ROOM CODE TILE */}
      <group ref={roomRef} position={[0, 0.05, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.1, 1.05, 0.14]} />
          <meshStandardMaterial color="#18181E" roughness={0.48} metalness={0.42} />
        </mesh>
        <mesh position={[0, 0, 0.072]}>
          <planeGeometry args={[2.02, 0.98]} />
          <meshBasicMaterial map={roomTex} />
        </mesh>
        <mesh position={[0, 0, -0.072]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.02, 0.98]} />
          <meshStandardMaterial color="#16161B" roughness={0.65} metalness={0.3} />
        </mesh>
      </group>

      {/* 4 FRIEND TOKENS (front = Veg/Non-Veg name, back = ₹299 PAID) */}
      {FRIEND_SPECS.map((f, idx) => (
        <group
          key={f.name}
          position={f.invitePos}
          rotation={[0, idx < 2 ? 0.12 : -0.12, 0]}
          ref={(el) => {
            friendRefs.current[idx] = el;
          }}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.05, 0.68, 0.085]} />
            <meshStandardMaterial
              color={f.diet === "VEG" ? "#D8D4CC" : "#B85220"}
              roughness={0.45}
              metalness={0.28}
            />
          </mesh>
          <mesh position={[0, 0, 0.044]}>
            <planeGeometry args={[1.0, 0.64]} />
            <meshBasicMaterial map={friendTextures[idx]} />
          </mesh>
          <mesh position={[0, 0, -0.044]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.0, 0.64]} />
            <meshBasicMaterial map={paidTex} />
          </mesh>
        </group>
      ))}

      {/* 3 CAFÉ CANDIDATE SLABS */}
      {VENUE_SPECS.map((v, idx) => (
        <group
          key={v.rating}
          ref={(el) => {
            venueRefs.current[idx] = el;
          }}
          scale={0.001}
          visible={false}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.22, 1.62, 0.14]} />
            <meshStandardMaterial
              color={v.winner ? "#2A201B" : "#1B1B21"}
              roughness={0.55}
              metalness={v.winner ? 0.35 : 0.15}
            />
          </mesh>
          <mesh position={[0, 0, 0.072]}>
            <planeGeometry args={[1.16, 1.56]} />
            <meshBasicMaterial map={venueTextures[idx]} />
          </mesh>
          {v.winner && (
            <mesh position={[0, 0, -0.002]}>
              <boxGeometry args={[1.28, 1.68, 0.075]} />
              <meshStandardMaterial
                color="#E86A28"
                emissive="#E86A28"
                emissiveIntensity={0.28}
                roughness={0.32}
                metalness={0.5}
              />
            </mesh>
          )}
        </group>
      ))}

      {/* UNIFIED STANDING QR TABLE PASS */}
      <group ref={passRef} scale={0.001} visible={false}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.92, 2.52, 0.12]} />
          <meshStandardMaterial color="#18181E" roughness={0.34} metalness={0.62} />
        </mesh>
        <mesh position={[0, 0, -0.002]}>
          <boxGeometry args={[1.98, 2.58, 0.06]} />
          <meshStandardMaterial
            color="#E86A28"
            emissive="#E86A28"
            emissiveIntensity={0.28}
            roughness={0.32}
            metalness={0.5}
          />
        </mesh>
        <mesh position={[0, 0, 0.062]}>
          <planeGeometry args={[1.84, 2.42]} />
          <meshBasicMaterial map={qrTex} />
        </mesh>
        <mesh position={[0, 0, -0.062]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.84, 2.42]} />
          <meshBasicMaterial map={passBackTex} />
        </mesh>
      </group>
    </group>
  );
}

export function MorphingJourneyScene({
  step,
  onContextLost,
}: {
  step: JourneyStep;
  onContextLost?: () => void;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0.4, 0.5, 5.95], fov: 35, near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.15;
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onContextLost?.();
        });
      }}
      className="h-full w-full touch-pan-y"
    >
      <hemisphereLight args={["#EFECE4", "#1A1A22", 1.0]} />
      <directionalLight
        position={[5, 8, 6]}
        intensity={1.9}
        color="#FFF7EB"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-6, 3, -5]} intensity={0.7} color="#B8B1A5" />

      <MorphingChoreography step={step} />

      <ContactShadows
        position={[0, -1.48, 0]}
        opacity={0.45}
        scale={10}
        blur={2.8}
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
        minPolarAngle={Math.PI / 3.0}
        maxPolarAngle={Math.PI / 1.75}
      />
    </Canvas>
  );
}
