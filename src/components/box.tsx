import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Edges } from "@react-three/drei";
import { useMemo, useRef } from "react";

function Cube({ yRotationDirBool = true }: { yRotationDirBool: boolean }) {
  const meshRef = useRef();

  useFrame((state) => {
    const time = state.clock.elapsedTime * 1000; // ms, to match your code
    // meshRef.current.rotation.x = time / 2000
    meshRef.current.rotation.y = ((yRotationDirBool ? 1 : -1) * time) / 2000;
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
  yRotationDirBool = true,
  topBottomPerspBool = true,
}: {
  yRotationDirBool: boolean;
  topBottomPerspBool: boolean;
}) {
  return (
    <Canvas
      camera={{
        fov: 75,
        near: 0.1,
        far: 1000,
        position: [0, (topBottomPerspBool ? 1 : -1) * 0.9, 2],
      }}
      style={{ width: "100%", height: "200px" }}
    >
      <Cube yRotationDirBool={yRotationDirBool} />
      {/* <OrbitControls /> */}
    </Canvas>
  );
}
