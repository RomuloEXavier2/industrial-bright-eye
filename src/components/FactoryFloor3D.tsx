import { useRef, useState, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, OrthographicCamera, PerspectiveCamera, Text, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

interface Machine3D {
  id: string;
  name: string;
  type: string;
  status: string;
  position: [number, number, number];
}

const STATUS_COLORS: Record<string, string> = {
  Active: '#22c55e',
  Stopped: '#ef4444',
  Setup: '#eab308',
  Maintenance: '#3b82f6',
};

function GlowingFloor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
      <planeGeometry args={[40, 30]} />
      <meshStandardMaterial color="#0a0f1a" metalness={0.8} roughness={0.4} />
    </mesh>
  );
}

function GridLines() {
  return (
    <gridHelper args={[40, 40, '#1a2744', '#111827']} position={[0, 0, 0]} />
  );
}

function MachineBlock({ machine, onClick, selected }: { machine: Machine3D; onClick: () => void; selected: boolean }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.PointLight>(null);
  const color = STATUS_COLORS[machine.status] || '#666';
  const [hovered, setHovered] = useState(false);

  useFrame(({ clock }) => {
    if (meshRef.current) {
      const t = clock.getElapsedTime();
      meshRef.current.position.y = 0.75 + Math.sin(t * 2 + machine.position[0]) * 0.03;
    }
    if (glowRef.current) {
      const t = clock.getElapsedTime();
      glowRef.current.intensity = 2 + Math.sin(t * 3) * 0.8;
    }
  });

  const scale = hovered ? 1.05 : selected ? 1.08 : 1;
  const typeHeight: Record<string, number> = { prensa: 1.8, cnc: 1.4, guilhotina: 1.2, injetora: 1.6, torno: 1.3 };
  const h = typeHeight[machine.type] || 1.5;

  return (
    <group position={machine.position}>
      <RoundedBox
        ref={meshRef}
        args={[2, h, 1.5]}
        radius={0.1}
        smoothness={4}
        scale={scale}
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        castShadow
      >
        <meshStandardMaterial
          color={color}
          metalness={0.6}
          roughness={0.3}
          emissive={color}
          emissiveIntensity={hovered ? 0.5 : 0.25}
          transparent
          opacity={0.85}
        />
      </RoundedBox>
      <pointLight ref={glowRef} position={[0, h + 0.5, 0]} color={color} intensity={2} distance={5} />
      <Text
        position={[0, h + 0.4, 0]}
        fontSize={0.25}
        color="#e5e7eb"
        anchorX="center"
        anchorY="bottom"
        font="https://fonts.gstatic.com/s/jetbrainsmono/v18/tDbY2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKxjPVmUsaaDhw.woff"
      >
        {machine.name}
      </Text>
      <Text
        position={[0, h + 0.1, 0]}
        fontSize={0.15}
        color={color}
        anchorX="center"
        anchorY="bottom"
      >
        {machine.status === 'Active' ? '● ATIVA' : machine.status === 'Stopped' ? '● PARADA' : machine.status === 'Setup' ? '● SETUP' : '● MANUTENÇÃO'}
      </Text>
      {selected && (
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.2, 1.5, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.3} />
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
  const [viewMode, setViewMode] = useState<'perspective' | 'orthographic'>('perspective');

  const positioned: Machine3D[] = useMemo(() => {
    const cols = Math.ceil(Math.sqrt(machines.length));
    return machines.map((m, i) => ({
      ...m,
      position: [
        (i % cols) * 4 - ((cols - 1) * 4) / 2,
        0,
        Math.floor(i / cols) * 4 - ((Math.ceil(machines.length / cols) - 1) * 4) / 2,
      ] as [number, number, number],
    }));
  }, [machines]);

  return (
    <div className="relative w-full h-[500px] rounded-2xl overflow-hidden border border-border/30">
      {/* View toggle buttons */}
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        <button
          onClick={() => setViewMode('perspective')}
          className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
            viewMode === 'perspective'
              ? 'bg-primary text-primary-foreground'
              : 'bg-secondary/80 text-muted-foreground hover:bg-secondary'
          } backdrop-blur-sm`}
        >
          Vista Isométrica
        </button>
        <button
          onClick={() => setViewMode('orthographic')}
          className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
            viewMode === 'orthographic'
              ? 'bg-primary text-primary-foreground'
              : 'bg-secondary/80 text-muted-foreground hover:bg-secondary'
          } backdrop-blur-sm`}
        >
          Vista de Topo
        </button>
      </div>

      <div className="absolute top-4 left-4 z-10 flex gap-3">
        {Object.entries(STATUS_COLORS).map(([status, color]) => (
          <div key={status} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }} />
            <span className="text-[10px] font-mono text-muted-foreground uppercase">
              {status === 'Active' ? 'Ativa' : status === 'Stopped' ? 'Parada' : status === 'Setup' ? 'Setup' : 'Manutenção'}
            </span>
          </div>
        ))}
      </div>

      <Canvas shadows dpr={[1, 2]} gl={{ antialias: true, alpha: false }} style={{ background: '#060a14' }}>
        {viewMode === 'perspective' ? (
          <PerspectiveCamera makeDefault position={[12, 10, 12]} fov={45} />
        ) : (
          <OrthographicCamera makeDefault position={[0, 20, 0]} zoom={30} />
        )}

        <ambientLight intensity={0.15} />
        <directionalLight position={[10, 15, 5]} intensity={0.4} castShadow shadow-mapSize={1024} />
        <pointLight position={[-8, 8, -8]} intensity={0.3} color="#6366f1" />
        <pointLight position={[8, 6, 8]} intensity={0.2} color="#06b6d4" />

        <fog attach="fog" args={['#060a14', 20, 50]} />

        <GlowingFloor />
        <GridLines />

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
          enableRotate={viewMode === 'perspective'}
          maxPolarAngle={viewMode === 'orthographic' ? 0 : Math.PI / 2.2}
          minDistance={5}
          maxDistance={30}
        />
      </Canvas>
    </div>
  );
}
