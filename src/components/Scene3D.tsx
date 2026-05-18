import React, { useRef, useState, useMemo, useEffect, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, OrbitControls, PerspectiveCamera, Environment, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import type { Group, Mesh, Material } from 'three';

const CLOSED_URL = '/models/suitcase_closed.glb';
const OPEN_URL = '/models/suitcase_open.glb';

useGLTF.preload(CLOSED_URL);

function cloneSceneWithMaterials(scene: THREE.Object3D): THREE.Object3D {
  const cloned = scene.clone(true);
  cloned.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else {
        mesh.material = (mesh.material as Material).clone();
      }
    }
  });
  return cloned;
}

function applyOpacity(root: THREE.Object3D, opacity: number) {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && mesh.material) {
      const apply = (m: Material) => {
        m.transparent = true;
        m.opacity = opacity;
        m.depthWrite = opacity > 0.98;
      };
      if (Array.isArray(mesh.material)) mesh.material.forEach(apply);
      else apply(mesh.material as Material);
    }
  });
}

interface SuitcaseProps {
  isOpen: boolean;
  hasOpened: boolean;
  onToggle: () => void;
}

interface ClosedHalfProps {
  progressRef: React.MutableRefObject<number>;
  isOpen: boolean;
  onToggle: () => void;
}

const ClosedHalf: React.FC<ClosedHalfProps> = ({ progressRef, isOpen, onToggle }) => {
  const closedGltf = useGLTF(CLOSED_URL);
  const closedScene = useMemo(
    () => cloneSceneWithMaterials(closedGltf.scene),
    [closedGltf.scene],
  );
  const closedFit = useMemo(() => fitToUnitSphere(closedScene), [closedScene]);
  const groupRef = useRef<Group>(null);

  useFrame(() => {
    const p = progressRef.current;
    const closedOpacity = Math.max(0, 1 - p * 1.8);
    if (groupRef.current) {
      groupRef.current.visible = closedOpacity > 0.01;
      applyOpacity(groupRef.current, closedOpacity);
    }
  });

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        if (!isOpen) onToggle();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (!isOpen) document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (!isOpen) document.body.style.cursor = '';
      }}
    >
      <primitive object={closedScene} position={closedFit.center} scale={closedFit.scale} />
    </group>
  );
};

interface OpenHalfProps {
  progressRef: React.MutableRefObject<number>;
  isOpen: boolean;
  onToggle: () => void;
}

const OpenHalf: React.FC<OpenHalfProps> = ({ progressRef, isOpen, onToggle }) => {
  const openGltf = useGLTF(OPEN_URL);
  const openScene = useMemo(
    () => cloneSceneWithMaterials(openGltf.scene),
    [openGltf.scene],
  );
  const openFit = useMemo(() => fitToUnitSphere(openScene), [openScene]);
  const groupRef = useRef<Group>(null);

  useFrame(() => {
    const p = progressRef.current;
    const openOpacity = Math.max(0, Math.min(1, (p - 0.35) / 0.55));
    if (groupRef.current) {
      groupRef.current.visible = openOpacity > 0.01;
      applyOpacity(groupRef.current, openOpacity);
    }
  });

  return (
    <group ref={groupRef}>
      <group
        onClick={(e) => {
          e.stopPropagation();
          if (isOpen) onToggle();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (isOpen) document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          if (isOpen) document.body.style.cursor = '';
        }}
      >
        <primitive object={openScene} position={openFit.center} scale={openFit.scale} />
      </group>
    </group>
  );
};

interface SuitcaseRuntimeProps extends SuitcaseProps {
  progressRef: React.MutableRefObject<number>;
}

const Suitcase: React.FC<SuitcaseRuntimeProps> = ({ isOpen, hasOpened, onToggle, progressRef }) => {
  return (
    <group>
      <Suspense fallback={null}>
        <ClosedHalf progressRef={progressRef} isOpen={isOpen} onToggle={onToggle} />
      </Suspense>
      {hasOpened && (
        <Suspense fallback={null}>
          <OpenHalf progressRef={progressRef} isOpen={isOpen} onToggle={onToggle} />
        </Suspense>
      )}
    </group>
  );
};

// Fit the suitcase by its X-width and anchor its BOTTOM at local y=0.
// Using X (not max dim) keeps the closed and open models at the same body
// width, and bottom-anchoring keeps the body in place when the lid lifts —
// the lid just extends upward into +Y.
function fitToUnitSphere(obj: THREE.Object3D): { center: [number, number, number]; scale: number } {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  const center = new THREE.Vector3();
  box.getCenter(center);
  const targetWidth = 3; // suitcase body width
  const scale = targetWidth / (size.x || 1);
  return {
    center: [
      -center.x * scale,
      -box.min.y * scale, // anchor bottom at y=0
      -center.z * scale,
    ],
    scale,
  };
}

interface SceneContentProps {
  isOpen: boolean;
  hasOpened: boolean;
  onToggle: () => void;
}

const CAM_CLOSE: [number, number, number] = [0, 1.7, 5.6];
const FOV_CLOSE = 45;
// Camera target: positive X shifts suitcase LEFT in screen (to sit on the
// empty left half of the train-table background, avoiding the thermos / hat).
// Positive Y shifts suitcase DOWN in screen.
const LOOK_AT_CLOSE: [number, number, number] = [1.2, 0.05, 0];
// Uniform scale applied to the whole suitcase. < 1 makes it smaller.
const SUITCASE_SCALE = 0.8;
// World Y where the table surface sits — the suitcase's bottom is parked here.
// (Vali bottom in its local fitted frame is at y = -0.68.)
const TABLE_TOP_Y = -1.5;
// Depth offset along Z. Negative = deeper into the scene (further from camera).
const SUITCASE_Z_OFFSET = -0.5;
const SUITCASE_Y_OFFSET = TABLE_TOP_Y;

const SceneContent: React.FC<SceneContentProps> = ({ isOpen, hasOpened, onToggle }) => {
  const liftRef = useRef(0);

  useFrame((_, dt) => {
    const target = isOpen ? 1 : 0;
    liftRef.current = THREE.MathUtils.lerp(liftRef.current, target, Math.min(1, dt * 3));
  });

  return (
    <>
      <PerspectiveCamera makeDefault position={CAM_CLOSE} fov={FOV_CLOSE} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 8, 5]} intensity={1.1} castShadow />
      <directionalLight position={[-4, 3, -2]} intensity={0.35} color="#a78bfa" />
      <Suspense fallback={null}>
        <Environment preset="city" />
      </Suspense>
      <group position={[0, SUITCASE_Y_OFFSET, SUITCASE_Z_OFFSET]} scale={SUITCASE_SCALE}>
        <Suitcase
          isOpen={isOpen}
          hasOpened={hasOpened}
          onToggle={onToggle}
          progressRef={liftRef}
        />
      </group>
      <OrbitControls
        target={LOOK_AT_CLOSE}
        enableRotate={false}
        enableZoom={false}
        enablePan={false}
      />
    </>
  );
};

const LoadingOverlay: React.FC = () => {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="absolute inset-0 flex items-center justify-center text-violet-300 text-sm bg-slate-950/60 backdrop-blur-sm pointer-events-none">
      Loading 3D scene… {progress.toFixed(0)}%
    </div>
  );
};

const SCENE_BG_URL = '/bg-train-table.png';

const Scene3DComponent: React.FC = () => {
  const [isDesktop, setIsDesktop] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);

  useEffect(() => {
    const checkDesktop = () => setIsDesktop(window.innerWidth >= 640);
    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  const handleToggle = () => {
    if (!isOpen) setHasOpened(true);
    setIsOpen((v) => !v);
  };

  if (!isDesktop) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-purple-900/20 to-blue-900/20 text-violet-300 text-sm">
        3D suitcase view available on larger screens
      </div>
    );
  }

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-950">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${SCENE_BG_URL})` }}
      />

      <Canvas
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true }}
        shadows
      >
        <SceneContent
          isOpen={isOpen}
          hasOpened={hasOpened}
          onToggle={handleToggle}
        />
      </Canvas>

      <LoadingOverlay />
    </div>
  );
};

export const Scene3D = React.lazy(() =>
  Promise.resolve({ default: Scene3DComponent }),
);

export default Scene3D;
