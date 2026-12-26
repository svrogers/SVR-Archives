import { Canvas, useFrame } from "@react-three/fiber";
import { Edges } from "@react-three/drei";
import { useRef } from "react";
import type { Mesh } from "three";

function Cube({ xRotationDirBool = true, yRotationDirBool = true }: { xRotationDirBool: boolean; yRotationDirBool: boolean }) {
  const meshRef = useRef<Mesh>(null);

  useFrame((state) => {
    if (!meshRef.current) return;
    const time = state.clock.elapsedTime * 1000; // ms, to match your code
    // meshRef.current.rotation.x = time / 2000
    meshRef.current.rotation.y = ((yRotationDirBool ? 1 : -1) * time) / 2000;
    meshRef.current.rotation.x = ((xRotationDirBool ? 1 : -1) * time) / 10000;
  });

  return (
    <mesh ref={meshRef} position={[0, 0, 0]}>
      <boxGeometry args={[1, 1, 1]} />
      <Edges color="white" linewidth={4} />
      <meshBasicMaterial color="#000000" transparent opacity={0} />
      {}
    </mesh>
  );
}

export default function TheCube({
  xRotationDirBool = true,
  yRotationDirBool = true,
  topBottomPerspBool = true,
  size = 200,
}: {
  xRotationDirBool?: boolean;
  yRotationDirBool?: boolean;
  topBottomPerspBool?: boolean;
  /** Width and height of the canvas, in px. */
  size?: number;
}) {
  return (
    <Canvas
      camera={{
        fov: 50,
        near: 0.1,
        far: 1000,
        position: [0, (topBottomPerspBool ? 1 : -1) * 0.4, 2],
      }}
      // alpha + no clear colour = only the cube is drawn; the page shows through.
      gl={{ alpha: true }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      style={{ width: `${size}px`, height: `${size}px`, background: "transparent" }}
    >
      <Cube xRotationDirBool={xRotationDirBool} yRotationDirBool={yRotationDirBool} />
    </Canvas>
  );
}
