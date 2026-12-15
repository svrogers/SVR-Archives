import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Edges } from "@react-three/drei";
import { useMemo, useRef } from "react";

function Cube({ xRotationDirBool = true, yRotationDirBool = true }: { xRotationDirBool: boolean; yRotationDirBool: boolean }) {
  const meshRef = useRef();

  useFrame((state) => {
    const time = state.clock.elapsedTime * 1000; // ms, to match your code
    // meshRef.current.rotation.x = time / 2000
    meshRef.current.rotation.y = ((yRotationDirBool ? 1 : -1) * time) / 2000;
     meshRef.current.rotation.x = ((xRotationDirBool ? 1 : -1) * time) / 10000;
  });

  return (
    <mesh ref={meshRef} position={[0, 0, 0]}>
      <boxGeometry args={[1, 1, 1]} />
      <Edges color="white" linewidth={4} />
      <meshBasicMaterial color="#000000" transparent opacity={0.5} />
      {}
    </mesh>
  );
}

export default function TheCube({
  xRotationDirBool = true,
  yRotationDirBool = true,
  topBottomPerspBool = true,
}: {
  xRotationDirBool: boolean;
  yRotationDirBool: boolean;
  topBottomPerspBool: boolean;
}) {
  return (
    <Canvas
      camera={{
        fov: 50,
        near: 0.1,
        far: 1000,
        position: [0, (topBottomPerspBool ? 1 : -1) * 0.4, 2],
      }}
      style={{ height: "200px", aspectRatio: 1 }}
    >
      <Cube xRotationDirBool={xRotationDirBool} yRotationDirBool={yRotationDirBool} />
    </Canvas>
  );
}
