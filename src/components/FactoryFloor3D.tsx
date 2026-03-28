import { useRef, useState, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const STATUS_COLORS: Record<string, string> = {
  Active: '#22c55e',
  Stopped: '#ef4444',
  Setup: '#eab308',
  Maintenance: '#3b82f6',
};

const STATUS_LABELS: Record<string, string> = {
  Active: 'ATIVA',
  Stopped: 'PARADA',
  Setup: 'SETUP',
  Maintenance: 'MANUTENÇÃO',
};

function Floor() {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[50, 35]} />
        <meshStandardMaterial color="#080d18" metalness={0.9} roughness={0.3} />
      </mesh>
      <gridHelper args={[50, 50, '#1a2744', '#0f1729']} position={[0, 0, 0]} />
    </>
  );
}

function StatusLight({ color, y }: { color: string; y: number }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      const t = clock.getElapsedTime();
      ref.current.intensity = color === '#ef4444'
        ? 1.5 + Math.sin(t * 4) * 1.5 // pulsing red
        : 3; // steady green/yellow/blue
    }
  });
  return (
    <>
      <pointLight ref={ref} position={[0, y, 0]} color={color} intensity={3} distance={6} />
      <mesh position={[0, y, 0]}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </>
  );
}

function MachineBlock({
  machine,
  onClick,
  selected,
}: {
  machine: { id: string; name: string; type: string; status: string; position: [number, number, number] };
  onClick: () => void;
  selected: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const color = STATUS_COLORS[machine.status] || '#666';
  const [hovered, setHovered] = useState(false);

  useFrame(({ clock }) => {
    if (meshRef.current) {
      meshRef.current.position.y = 0.75 + Math.sin(clock.getElapsedTime() * 1.5 + machine.position[0]) * 0.02;
    }
  });

  const heights: Record<string, number> = { prensa: 1.8, cnc: 1.4, guilhotina: 1.2, torno: 1.3, injetora: 1.6 };
  const h = heights[machine.type] || 1.5;
  const scale = hovered ? 1.06 : selected ? 1.08 : 1;

  return (
    <group position={machine.position}>
      <RoundedBox
        ref={meshRef}
        args={[2.2, h, 1.6]}
        radius={0.12}
        smoothness={4}
        scale={scale}
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        castShadow
      >
        <meshStandardMaterial
          color={color}
          metalness={0.5}
          roughness={0.35}
          emissive={color}
          emissiveIntensity={hovered ? 0.6 : 0.2}
          transparent
          opacity={0.88}
        />
      </RoundedBox>

      <StatusLight color={color} y={h + 0.6} />

      <Text
        position={[0, h + 1.0, 0]}
        fontSize={0.28}
        color="#e5e7eb"
        anchorX="center"
        anchorY="bottom"
        font="https://fonts.gstatic.com/s/jetbrainsmono/v18/tDbY2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKxjPVmUsaaDhw.woff"
      >
        {machine.name}
      </Text>
      <Text
        position={[0, h + 0.7, 0]}
        fontSize={0.18}
        color={color}
        anchorX="center"
        anchorY="bottom"
      >
        {'● ' + (STATUS_LABELS[machine.status] || machine.status)}
      </Text>

      {selected && (
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.4, 1.7, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.35} />
        </mesh>
      )}
    </group>
  );
}

interface FactoryFloor3DProps {
  machines: { id: string; name: string; type: string; status: string }[];
  onSelectMachine: (id: string) => void;
  selectedMachineId: string | null;
}

export default function FactoryFloor3D({ machines, onSelectMachine, selectedMachineId }: FactoryFloor3DProps) {
  const positioned = useMemo(() => {
    const cols = Math.ceil(Math.sqrt(machines.length));
    return machines.map((m, i) => ({
      ...m,
      position: [
        (i % cols) * 5 - ((cols - 1) * 5) / 2,
        0,
        Math.floor(i / cols) * 5 - ((Math.ceil(machines.length / cols) - 1) * 5) / 2,
      ] as [number, number, number],
    }));
  }, [machines]);

  return (
    <div className="relative w-full h-[520px] rounded-2xl overflow-hidden border border-border/30">
      <div className="absolute top-4 left-4 z-10 flex gap-3">
        {Object.entries(STATUS_COLORS).map(([status, color]) => (
          <div key={status} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }} />
            <span className="text-[10px] font-mono text-muted-foreground uppercase">
              {STATUS_LABELS[status]}
            </span>
          </div>
        ))}
      </div>

      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false }}
        camera={{ position: [14, 12, 14], fov: 42 }}
        style={{ background: '#060a14' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.2;
        }}
      >
        <ambientLight intensity={0.2} />
        <directionalLight position={[10, 15, 5]} intensity={0.5} castShadow shadow-mapSize={1024} />
        <pointLight position={[-10, 8, -8]} intensity={0.3} color="#6366f1" />
        <pointLight position={[10, 6, 8]} intensity={0.2} color="#06b6d4" />

        <fog attach="fog" args={['#060a14', 25, 55]} />

        <Floor />

        {positioned.map((m) => (
          <MachineBlock
            key={m.id}
            machine={m}
            onClick={() => onSelectMachine(m.id)}
            selected={selectedMachineId === m.id}
          />
        ))}

        <OrbitControls
          enablePan
          enableZoom
          enableRotate
          maxPolarAngle={Math.PI / 2.2}
          minDistance={6}
          maxDistance={35}
        />
      </Canvas>
    </div>
  );
}
