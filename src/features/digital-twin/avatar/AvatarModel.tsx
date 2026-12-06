import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, Center } from "@react-three/drei";
import type { Group } from "three";

export function AvatarModel({
  animate,
  learning,
  color,
}: {
  animate: boolean;
  learning: boolean;
  color: string;
}) {
  const root = useRef<Group>(null),
    arm = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!animate || !root.current) return;
    const t = clock.elapsedTime;
    root.current.position.y = Math.sin(t * 1.6) * 0.015;
    root.current.rotation.y = Math.sin(t * 0.45) * 0.045;
    if (arm.current)
      arm.current.rotation.z = learning
        ? -0.8 + Math.sin(t * 7) * 0.18
        : -0.14 + Math.sin(t * 1.5) * 0.035;
  });
  const skin = "#e3bba4",
    dark = "#233b62";
  return (
    <group ref={root} position={[0, 0, 0]}>
      <mesh position={[0, 0.84, 0]} scale={[1, 0.95, 0.75]}>
        <capsuleGeometry args={[0.34, 0.4, 8, 24]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.52, 0]} scale={[1, 1.1, 0.94]}>
        <sphereGeometry args={[0.37, 32, 24]} />
        <meshStandardMaterial color={skin} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.71, -0.045]} scale={[1, 0.6, 1]}>
        <sphereGeometry args={[0.378, 24, 16]} />
        <meshStandardMaterial color={dark} roughness={0.9} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.13, 1.54, 0.32]} scale={[1, 1.25, 0.7]}>
            <sphereGeometry args={[0.032, 12, 12]} />
            <meshStandardMaterial color="#193158" />
          </mesh>
          <mesh position={[s * 0.14, 1.55, 0.342]}>
            <sphereGeometry args={[0.009, 8, 8]} />
            <meshBasicMaterial color="white" />
          </mesh>
          <mesh position={[s * 0.36, 1.51, 0]}>
            <sphereGeometry args={[0.065, 16, 12]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          <mesh position={[s * 0.16, 0.28, 0]}>
            <capsuleGeometry args={[0.14, 0.28, 6, 16]} />
            <meshStandardMaterial color="#445b7e" roughness={0.8} />
          </mesh>
          <mesh position={[s * 0.16, 0.055, 0.06]} scale={[1, 0.65, 1.6]}>
            <sphereGeometry args={[0.16, 16, 12]} />
            <meshStandardMaterial color="#f6f2e7" roughness={0.8} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.4, 0.327]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.075, 0.012, 8, 20, Math.PI]} />
        <meshStandardMaterial color="#9e6257" />
      </mesh>
      <mesh position={[0, 1.49, 0.353]} scale={[1, 1.2, 1]}>
        <sphereGeometry args={[0.045, 12, 12]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      <group ref={arm} position={[-0.34, 1.03, 0]} rotation={[0, 0, -0.14]}>
        <mesh position={[-0.09, -0.22, 0]}>
          <capsuleGeometry args={[0.12, 0.25, 6, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[-0.09, -0.46, 0]}>
          <sphereGeometry args={[0.115, 16, 12]} />
          <meshStandardMaterial color={skin} />
        </mesh>
      </group>
      <group position={[0.34, 1.03, 0]} rotation={[0, 0, 0.14]}>
        <mesh position={[0.09, -0.22, 0]}>
          <capsuleGeometry args={[0.12, 0.25, 6, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[0.09, -0.46, 0]}>
          <sphereGeometry args={[0.115, 16, 12]} />
          <meshStandardMaterial color={skin} />
        </mesh>
      </group>
      <mesh position={[0, 0.92, 0.26]}>
        <sphereGeometry args={[0.07, 16, 12]} />
        <meshStandardMaterial color="#d4e4ff" roughness={0.8} />
      </mesh>
    </group>
  );
}
/** Optional reviewed, locally hosted asset. Default model is original procedural geometry. */
export function LocalAvatar({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  return (
    <Center top position={[0, 1.95, 0]}>
      <primitive object={scene.clone()} />
    </Center>
  );
}
