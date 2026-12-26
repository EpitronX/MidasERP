"use client";

import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float } from "@react-three/drei";
import type { Mesh } from "three";
import { BackSide, MathUtils } from "three";

// Suit le curseur : légère parallaxe/inclinaison, en plus du flottement
// (Float). Jamais de rotation complète sur un axe (pas de texte porté
// par l'objet, donc pas de risque de lecture à l'envers).
function ObjetSuiviSouris() {
  const ref = useRef<Mesh>(null);
  useFrame(({ pointer }) => {
    if (!ref.current) return;
    ref.current.rotation.y = MathUtils.lerp(ref.current.rotation.y, pointer.x * 0.6, 0.06);
    ref.current.rotation.x = MathUtils.lerp(ref.current.rotation.x, -pointer.y * 0.4, 0.06);
  });

  return (
    <mesh ref={ref}>
      <torusKnotGeometry args={[1, 0.34, 220, 32]} />
      <meshPhysicalMaterial
        thickness={1.2}
        roughness={0.08}
        transmission={1}
        ior={1.4}
        metalness={0}
        clearcoat={1}
        clearcoatRoughness={0.1}
        envMapIntensity={2.2}
        color="#ff2e63"
      />
    </mesh>
  );
}

// Rendu 3D réel (WebGL, Three.js) : effet de verre avec réfraction et
// grossissement véritables (MeshTransmissionMaterial), impossible à
// obtenir avec un simple flou CSS. Réservé à la vitrine créative
// (palier payant, D7) : importé en dynamique, sans SSR, pour ne pas
// peser sur le reste de l'application.
export default function SceneCreative() {
  return (
    <Canvas
      camera={{ position: [0, 0, 4.2], fov: 38 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      style={{ width: "100%", height: "100%" }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 2]} intensity={1.4} color="#ff6b8d" />
      <directionalLight position={[-3, -2, 2]} intensity={0.8} color="#e8903a" />
      <Suspense fallback={null}>
        <Float speed={1.4} rotationIntensity={0.25} floatIntensity={1.1}>
          <ObjetSuiviSouris />
        </Float>
        {/* Environnement procédural (aucune texture téléchargée) : le
            verre a quelque chose à réfracter sans dépendre d'un CDN
            externe, plus fiable et plus rapide qu'un preset distant. */}
        <Environment resolution={256} background={false}>
          <mesh scale={12}>
            <sphereGeometry args={[1, 16, 16]} />
            <meshBasicMaterial color="#2a211a" side={BackSide} toneMapped={false} />
          </mesh>
          <mesh position={[3, 2.5, 3]} scale={5}>
            <planeGeometry />
            <meshBasicMaterial color="#ff4d7d" toneMapped={false} />
          </mesh>
          <mesh position={[-3, -1.5, 3]} scale={4}>
            <planeGeometry />
            <meshBasicMaterial color="#ffb347" toneMapped={false} />
          </mesh>
          <mesh position={[0, 3, -3]} scale={5}>
            <planeGeometry />
            <meshBasicMaterial color="#a78bfa" toneMapped={false} />
          </mesh>
          <mesh position={[0, -3, 3]} scale={4}>
            <planeGeometry />
            <meshBasicMaterial color="#fff3e6" toneMapped={false} />
          </mesh>
        </Environment>
      </Suspense>
    </Canvas>
  );
}
