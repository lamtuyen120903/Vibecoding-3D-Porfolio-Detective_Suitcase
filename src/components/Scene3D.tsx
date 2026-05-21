import React, { useRef, useState, useMemo, useEffect, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, OrbitControls, PerspectiveCamera, Environment, useProgress, Html } from '@react-three/drei';
import * as THREE from 'three';
import type { Group, Mesh, Material } from 'three';

const CLOSED_URL = '/models/suitcase_closed.glb';
const OPEN_URL = '/models/open-v2.glb';
const SCROLL_URL = '/models/scroll.glb';
// Label position offset, relative to each scroll. y is added on top of the
// scroll's height; x:left(-)/right(+), z:toward camera(+).
const SCROLL_LABEL_OFFSET: [number, number, number] = [0, 0.34, 1];

useGLTF.preload(CLOSED_URL);

// Scroll placed inside the open suitcase. Coords are in the same fitted frame
// as the open suitcase (body width ≈ 3, bottom at y = 0). Tune to taste.
const SCROLL_TARGET_WIDTH = 1.5; // world width of the scroll
const SCROLL_POS: [number, number, number] = [-1.05, 0.45, 0.1]; // x:left(-)/right(+), y:up, z:toward camera(+)
const SCROLL_ROT: [number, number, number] = [0, Math.PI / 2, 0]; // rotation in radians [x, y, z]
// Two extra scrolls placed alongside the first one inside the open suitcase.
const SCROLL_POS_2: [number, number, number] = [-0.4, 0.45, 0.1];
const SCROLL_ROT_2: [number, number, number] = [0, Math.PI / 2, 0];
const SCROLL_POS_3: [number, number, number] = [0.25, 0.45, 0.1];
const SCROLL_ROT_3: [number, number, number] = [0, Math.PI / 2, 0];
// Distinct tints (multiplied onto the base material) so each scroll differs.
const SCROLL_TINT_1 = '#c98b55'; // warm tan
const SCROLL_TINT_2 = '#9aa882'; // aged olive/green
const SCROLL_TINT_3 = '#b56b5a'; // dusty red

function cloneSceneWithMaterials(scene: THREE.Object3D, tint?: string): THREE.Object3D {
  const cloned = scene.clone(true);
  const tintColor = tint ? new THREE.Color(tint) : null;
  cloned.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && mesh.material) {
      const tame = (m: Material) => {
        const std = m as THREE.MeshStandardMaterial;
        // Kill the baked emissive glow — the GLB ships with a bright emissive
        // map that makes the case look "powered on" even in dim scenes.
        if ('emissive' in std) {
          std.emissive = new THREE.Color(0x000000);
          std.emissiveIntensity = 0;
          std.emissiveMap = null;
        }
        // Slightly desaturate + darken the base colour so it reads vintage.
        if ('color' in std && std.color) {
          std.color.multiplyScalar(0.78);
          // Optional per-instance tint so multiple scrolls look distinct.
          if (tintColor) std.color.multiply(tintColor);
        }
      };
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          const c = m.clone();
          tame(c);
          return c;
        });
      } else {
        const c = (mesh.material as Material).clone();
        tame(c);
        mesh.material = c;
      }
    }
  });
  return cloned;
}

function applyOpacity(root: THREE.Object3D, opacity: number) {
  root.traverse((o) => {
    const mesh = o as Mesh;
    // Skip invisible click hitboxes — they must stay fully transparent.
    if (mesh.userData?.isHitbox) return;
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

// Emissive glow applied on hover. `t` (0..1) scales the glow intensity.
const SCROLL_GLOW_COLOR = '#ffcf8a'; // warm gold glow
const SCROLL_GLOW_MAX = 0.9; // peak emissive intensity on full hover
function applyGlow(root: THREE.Object3D, t: number) {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.userData?.isHitbox) return;
    if (mesh.isMesh && mesh.material) {
      const apply = (m: Material) => {
        const std = m as THREE.MeshStandardMaterial;
        if ('emissive' in std && std.emissive) {
          std.emissive.set(SCROLL_GLOW_COLOR);
          std.emissiveIntensity = t * SCROLL_GLOW_MAX;
        }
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
    // Complementary smoothstep crossfade with OpenHalf: closed + open ≈ 1 at
    // every frame, so the suitcase never goes fully transparent mid-transition.
    const eased = p * p * (3 - 2 * p);
    const closedOpacity = 1 - eased;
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
    // Complement of ClosedHalf — they always sum to 1.
    const eased = p * p * (3 - 2 * p);
    const openOpacity = eased;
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

// A standalone scroll model dropped inside the open suitcase. Fades in with
// the open state, positioned via the SCROLL_* constants above.
const Scroll: React.FC<{
  progressRef: React.MutableRefObject<number>;
  isOpen: boolean;
  onClick: () => void;
  position?: [number, number, number];
  rotation?: [number, number, number];
  tint?: string;
  label?: string;
}> = ({ progressRef, isOpen, onClick, position = SCROLL_POS, rotation = SCROLL_ROT, tint, label }) => {
  const gltf = useGLTF(SCROLL_URL);
  const scene = useMemo(() => cloneSceneWithMaterials(gltf.scene, tint), [gltf.scene, tint]);
  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);
    const scale = SCROLL_TARGET_WIDTH / (size.x || 1);
    const dims: [number, number, number] = [size.x * scale, size.y * scale, size.z * scale];
    // World-aligned footprint AFTER the group rotation, so the hitbox (which
    // lives in the un-rotated outer frame) lines up with the rotated scroll.
    const m = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(rotation[0], rotation[1], rotation[2]),
    );
    const e = m.elements;
    const hx = dims[0] / 2, hy = dims[1] / 2, hz = dims[2] / 2;
    const worldDims: [number, number, number] = [
      2 * (Math.abs(e[0]) * hx + Math.abs(e[4]) * hy + Math.abs(e[8]) * hz),
      2 * (Math.abs(e[1]) * hx + Math.abs(e[5]) * hy + Math.abs(e[9]) * hz),
      2 * (Math.abs(e[2]) * hx + Math.abs(e[6]) * hy + Math.abs(e[10]) * hz),
    ];
    return {
      center: [-center.x * scale, -box.min.y * scale, -center.z * scale] as [number, number, number],
      scale,
      dims,
      worldDims,
    };
  }, [scene, rotation]);
  const groupRef = useRef<Group>(null);
  const hoverTarget = useRef(0); // 1 while pointer is over, 0 otherwise
  const glow = useRef(0); // eased current glow value
  const [showLabel, setShowLabel] = useState(false); // name shown only on hover

  useFrame((_, dt) => {
    const p = progressRef.current;
    const eased = p * p * (3 - 2 * p);
    if (groupRef.current) {
      groupRef.current.visible = eased > 0.01;
      applyOpacity(groupRef.current, eased);
      // Ease the glow toward its hover target (only when the case is open).
      const target = isOpen ? hoverTarget.current : 0;
      glow.current += (target - glow.current) * Math.min(1, dt * 10);
      applyGlow(groupRef.current, glow.current * eased);
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Visual scroll: rotation lives here so the hitbox below stays world-
          aligned and doesn't get swung sideways by the scroll's rotation. */}
      <group rotation={rotation}>
        <primitive object={scene} position={fit.center} scale={fit.scale} />
      </group>
      {/* Name label shown above the scroll only while it's hovered, so the
          three labels never overlap. Rendered as DOM (<Html>) with a high
          zIndex so it layers ON TOP of the poster's DOM overlay. */}
      {label && showLabel && (
        <Html
          position={[
            SCROLL_LABEL_OFFSET[0],
            fit.worldDims[1] + SCROLL_LABEL_OFFSET[1],
            SCROLL_LABEL_OFFSET[2],
          ]}
          center
          distanceFactor={6}
          zIndexRange={[20000000, 20000000]}
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          <div
            style={{
              fontFamily: "'Special Elite', 'Courier New', monospace",
              color: '#fbeecb',
              fontSize: 18,
              lineHeight: 1.15,
              letterSpacing: '0.04em',
              textAlign: 'center',
              whiteSpace: 'pre-line',
              width: 'max-content',
              maxWidth: 200,
              textShadow: '0 0 3px #1c1009, 0 0 9px rgba(0,0,0,0.75), 0 2px 4px rgba(0,0,0,0.9)',
            }}
          >
            {label}
          </div>
        </Html>
      )}
      {/* Invisible click hitbox: a padded box around the scroll's rotated
          footprint, pushed toward the camera (+z) so the raycaster reliably
          hits it before the case. */}
      <mesh
        userData={{ isHitbox: true }}
        position={[0, fit.worldDims[1] / 2, fit.worldDims[2] / 2 + 0.3]}
        onClick={(e) => {
          e.stopPropagation();
          if (isOpen) onClick();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (isOpen) {
            document.body.style.cursor = 'pointer';
            hoverTarget.current = 1;
            setShowLabel(true);
          }
        }}
        onPointerOut={() => {
          if (isOpen) document.body.style.cursor = '';
          hoverTarget.current = 0;
          setShowLabel(false);
        }}
      >
        <boxGeometry args={[fit.worldDims[0] * 1.15, fit.worldDims[1] * 1.4, fit.worldDims[2] + 0.6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};

interface SuitcaseRuntimeProps extends SuitcaseProps {
  progressRef: React.MutableRefObject<number>;
  onScrollClick: () => void;
  hideContents?: boolean;
}

const Suitcase: React.FC<SuitcaseRuntimeProps> = ({ isOpen, hasOpened, onToggle, progressRef, onScrollClick, hideContents }) => {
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
      {hasOpened && !hideContents && (
        <Suspense fallback={null}>
          <Scroll progressRef={progressRef} isOpen={isOpen} onClick={onScrollClick} tint={SCROLL_TINT_1} label="Automation" />
          <Scroll progressRef={progressRef} isOpen={isOpen} onClick={onScrollClick} position={SCROLL_POS_2} rotation={SCROLL_ROT_2} tint={SCROLL_TINT_2} label="Vibecoding" />
          <Scroll progressRef={progressRef} isOpen={isOpen} onClick={onScrollClick} position={SCROLL_POS_3} rotation={SCROLL_ROT_3} tint={SCROLL_TINT_3} label={"Video editing /\nVideo AI"} />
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
  onScrollClick: () => void;
  onPosterClick: () => void;
  panelOpen: boolean;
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

const SceneContent: React.FC<SceneContentProps> = ({ isOpen, hasOpened, onToggle, onScrollClick, onPosterClick, panelOpen }) => {
  const liftRef = useRef(0);

  useFrame((_, dt) => {
    const target = isOpen ? 1 : 0;
    // Fixed-duration transition: advance progress linearly so the full
    // open/close takes a fixed time regardless of frame rate (smoothstep
    // easing is applied downstream in the halves' opacity crossfade).
    const DURATION = 0; // seconds (0 = instant snap, no animation)
    const step = DURATION > 0 ? dt / DURATION : 1;
    if (liftRef.current < target) {
      liftRef.current = Math.min(target, liftRef.current + step);
    } else if (liftRef.current > target) {
      liftRef.current = Math.max(target, liftRef.current - step);
    }
  });

  return (
    <>
      <PerspectiveCamera makeDefault position={CAM_CLOSE} fov={FOV_CLOSE} />
      {/* Lighting matched to the stormy train-compartment background:
          - very low ambient with a warm brown floor (interior wood)
          - cool desaturated key from the +X side (the window with grey sea light)
          - dim warm fill from interior side
          - faint warm overhead point light, like the old cabin bulb */}
      <ambientLight intensity={0.1} color="#1f1812" />
      <directionalLight
        position={[6, 5, 4]}
        intensity={0.42}
        color="#a8b4b8"
        castShadow
      />
      <directionalLight position={[-5, 3, -2]} intensity={0.08} color="#4a2f1c" />
      <pointLight position={[0, 3.2, 0.4]} color="#c98b55" intensity={0.55} distance={5} decay={2.2} />
      <Suspense fallback={null}>
        <Environment preset="warehouse" />
      </Suspense>
      <group position={[0, SUITCASE_Y_OFFSET, SUITCASE_Z_OFFSET]} scale={SUITCASE_SCALE}>
        <Suitcase
          isOpen={isOpen}
          hasOpened={hasOpened}
          onToggle={onToggle}
          progressRef={liftRef}
          onScrollClick={onScrollClick}
          hideContents={panelOpen}
        />
        {hasOpened && !panelOpen && <Poster3D isOpen={isOpen} onClick={onPosterClick} />}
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
const WANTED_POSTER_URL = '/wanted-poster.png';
const PROFILE_IMG_URL = '/profile.jpg';
const DOSSIER_FOLDER_URL = '/dossier-folder.png';

// Inset of the folder image's blank white paper area (as % of the image box),
// where the dossier content is laid out. Tweak if text spills off the paper.
const PAPER_INSET = { top: '25%', left: '15%', width: '67%', height: '62%' };

// Detective dossier panel revealed when the WANTED poster is clicked. The
// "SECRET AGENT" folder image is the background; content sits on its paper.
const ProfileDossier: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="relative"
        style={{ height: '92vh', aspectRatio: '456 / 607', maxWidth: '95vw' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Folder background */}
        <img
          src={DOSSIER_FOLDER_URL}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-contain select-none"
          draggable={false}
        />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute right-[6%] top-[3%] z-10 flex h-8 w-8 items-center justify-center rounded-full border border-[#3a2616]/50 bg-[#e9ddc3]/90 text-lg leading-none text-[#3a2616] transition hover:bg-[#3a2616] hover:text-[#e9ddc3]"
        >
          ×
        </button>

        {/* Content laid out on the white paper area */}
        <div
          className="absolute overflow-y-auto pr-1"
          style={{
            top: PAPER_INSET.top,
            left: PAPER_INSET.left,
            width: PAPER_INSET.width,
            height: PAPER_INSET.height,
            fontFamily: "'IM Fell English', Georgia, serif",
            color: '#2a1c0e',
          }}
        >
          <div className="flex items-start gap-3">
            <div className="shrink-0 overflow-hidden rounded-sm border border-[#3a2616] shadow">
              <img src={PROFILE_IMG_URL} alt="Đặng Lam Tuyền" className="block h-24 w-20 object-cover" />
            </div>
            <div className="min-w-0">
              <h2
                className="text-xl font-bold uppercase leading-tight tracking-wide text-[#1f1610]"
                style={{ fontFamily: "'Special Elite', 'Courier New', monospace" }}
              >
                Đặng Lam Tuyền
              </h2>
              <p className="mt-1 text-[11px] italic leading-snug text-[#5e3a1e]">
                🤖 Marketing Growth · Automation (N8N) · AI Integration · E-commerce Growth · Vibe Coding
              </p>
            </div>
          </div>

          <hr className="my-2.5 border-[#3a2616]/25" />

          <p className="text-[12px] leading-relaxed">
            Tôi thiết kế các giải pháp tự động hóa thông minh giúp doanh nghiệp phát triển và loại bỏ
            quy trình thủ công. Hãy nói chuyện về automation →{' '}
            <a
              href="https://github.com/lamtuyen120903"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline decoration-[#5e3a1e]/60 hover:text-[#7a2e1e]"
            >
              github.com/lamtuyen120903
            </a>{' '}
            🚀
          </p>

          <h3 className="mt-3 text-[11px] font-bold uppercase tracking-widest text-[#5e3a1e]">
            Những gì tôi xây dựng
          </h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11.5px] leading-relaxed">
            <li>N8N automation workflows kết nối Zalo, Facebook, Telegram, và WordPress</li>
            <li>Telegram bots thu thập dữ liệu, tăng engagement khách hàng, và thúc đẩy chuyển đổi</li>
            <li>Giải pháp AI-powered: chatbots e-commerce, xử lý video, hệ thống dự đoán</li>
            <li>Business Intelligence dashboards chuyển đổi dữ liệu thành insight hành động</li>
            <li>Process automations giảm công việc thủ công 60%+ đồng thời cải thiện độ chính xác</li>
          </ul>

          <h3 className="mt-3 text-[11px] font-bold uppercase tracking-widest text-[#5e3a1e]">
            💡 Tác động
          </h3>
          <ul className="mt-1 space-y-0.5 text-[11.5px] leading-relaxed">
            <li>✓ 20+ production workflows triển khai trên nhiều nền tảng</li>
            <li>✓ Tăng 30% engagement rate thông qua smart automation</li>
            <li>✓ Phát triển cộng đồng 20% thông qua chiến lược engagement có mục tiêu</li>
            <li>✓ Tiết kiệm 60% thời gian trong các quy trình kinh doanh quan trọng</li>
          </ul>

          <hr className="my-2.5 border-[#3a2616]/25" />

          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#5e3a1e]">Liên hệ</h3>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11.5px]">
            <a
              href="https://www.linkedin.com/in/dang-lam-tuyen/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline decoration-[#5e3a1e]/60 hover:text-[#7a2e1e]"
            >
              LinkedIn
            </a>
            <a
              href="https://github.com/lamtuyen120903"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline decoration-[#5e3a1e]/60 hover:text-[#7a2e1e]"
            >
              GitHub
            </a>
            <a
              href="mailto:danglamtuyen03@gmail.com"
              className="font-semibold underline decoration-[#5e3a1e]/60 hover:text-[#7a2e1e]"
            >
              danglamtuyen03@gmail.com
            </a>
            <a
              href="tel:+84843131739"
              className="font-semibold underline decoration-[#5e3a1e]/60 hover:text-[#7a2e1e]"
            >
              +84 843131739
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Projects ──────────────────────────────────────────────────────────────
// Fill this list with the real projects (title/desc/href). The panel renders
// one card per entry; if empty it shows a "coming soon" note.
interface Project {
  title: string;
  desc: string;
  href?: string;
}
const PROJECTS: Project[] = [
  // { title: 'Tên dự án', desc: 'Mô tả ngắn', href: 'https://...' },
];

// Projects panel, opened by clicking the rolled scroll. Parchment styling.
const ProjectsPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-sm border-2 border-[#3a2616] shadow-2xl shadow-black/80"
        style={{
          background: 'linear-gradient(135deg, #efe6cf 0%, #ddcaa3 100%)',
          fontFamily: "'IM Fell English', Georgia, serif",
          color: '#2a1c0e',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-[#3a2616]/50 bg-[#e9ddc3]/90 text-lg leading-none text-[#3a2616] transition hover:bg-[#3a2616] hover:text-[#e9ddc3]"
        >
          ×
        </button>

        <div className="overflow-y-auto p-6 md:p-8">
          <h2
            className="text-2xl font-bold uppercase tracking-wide text-[#3a2616]"
            style={{ fontFamily: "'Special Elite', 'Courier New', monospace" }}
          >
            Dự án
          </h2>
          <hr className="my-4 border-[#3a2616]/30" />

          {PROJECTS.length === 0 ? (
            <p className="text-[15px] italic leading-relaxed text-[#5e3a1e]">
              Danh sách dự án đang được cập nhật…
            </p>
          ) : (
            <ul className="space-y-4">
              {PROJECTS.map((p) => (
                <li key={p.title} className="border-l-2 border-[#5e3a1e]/40 pl-3">
                  {p.href ? (
                    <a
                      href={p.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-lg font-semibold underline decoration-[#5e3a1e]/60 hover:text-[#7a2e1e]"
                    >
                      {p.title}
                    </a>
                  ) : (
                    <span className="text-lg font-semibold">{p.title}</span>
                  )}
                  <p className="mt-0.5 text-[14px] leading-relaxed">{p.desc}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

// WANTED poster anchored to a 3D point on the suitcase (drei <Html transform>)
// so it stays glued to the case and never drifts when the window is resized.
// Coords are in the same fitted suitcase frame as OpenHalf (body width ≈ 3,
// bottom at y = 0).
// Poster lies flat on the suitcase floor (face pointing up, no tilt).
// Suitcase interior: body width ≈ 3 (x: -1.5 to +1.5), floor at y ≈ 0.
// Placed right-of-centre so it doesn't overlap the scroll (scroll is at x=-0.5).
// y=0.18 keeps it just above the suitcase base mesh without clipping.
// z=-0.25 pushes it slightly toward the back wall, fully inside the footprint.
const POSTER3D_POS: [number, number, number] = [1.2, 0.2, -2]; // x: right, y: just above floor, z: back of interior
const POSTER3D_ROT: [number, number, number] = [-0.785, 0, 0]; // standing, leaning back ~45°, no side tilt
const POSTER3D_SCALE = 0.25;
const POSTER_WIDTH_PX = 150; // base pixel width of the poster artwork
// Colour grade so the poster blends into the warm, aged suitcase interior.
const POSTER_FILTER = 'sepia(0.18) saturate(0.92) brightness(0.98)';
const POSTER_BLEND = 'normal';
const POSTER_TINT = '#5e3a1e'; // suitcase dark warm brown
const POSTER_TINT_OPACITY = 0.4; // 0 = no tint, 1 = full colour wash

// Pulsing golden aura shown around the poster on hover ("tỏa sáng").
const POSTER_GLOW_KEYFRAMES = `
@keyframes posterGlowPulse {
  0%, 100% {
    box-shadow: 0 0 16px 4px rgba(255,200,120,0.55), 0 0 34px 10px rgba(255,170,70,0.30);
  }
  50% {
    box-shadow: 0 0 30px 10px rgba(255,215,140,0.95), 0 0 64px 24px rgba(255,180,90,0.55);
  }
}`;

// 3D-anchored WANTED poster. Glued to the suitcase via <Html transform>.
const Poster3D: React.FC<{ isOpen: boolean; onClick: () => void }> = ({ isOpen, onClick }) => {
  const [hovered, setHovered] = useState(false);
  return (
    <Html
      transform
      position={POSTER3D_POS}
      rotation={POSTER3D_ROT}
      scale={POSTER3D_SCALE}
      occlude={false}
      style={{ pointerEvents: 'none' }}
    >
      <style>{POSTER_GLOW_KEYFRAMES}</style>
      <button
        type="button"
        onClick={onClick}
        onMouseEnter={() => isOpen && setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        aria-label="Xem hồ sơ"
        style={{
          width: POSTER_WIDTH_PX,
          display: 'block',
          padding: 0,
          border: 0,
          background: 'transparent',
          position: 'relative',
          borderRadius: 2,
          overflow: 'visible',
          boxShadow: hovered ? undefined : '0 10px 30px rgba(0,0,0,0.6)',
          animation: hovered ? 'posterGlowPulse 1.6s ease-in-out infinite' : 'none',
          transform: hovered ? 'scale(1.05)' : 'scale(1)',
          cursor: 'pointer',
          opacity: isOpen ? 1 : 0,
          transition: 'opacity 300ms ease-out, transform 250ms ease-out',
          pointerEvents: isOpen ? 'auto' : 'none',
        }}
      >
        <img
          src={WANTED_POSTER_URL}
          alt="Wanted poster"
          style={{
            display: 'block',
            width: '100%',
            height: 'auto',
            borderRadius: 2,
            filter: POSTER_FILTER,
            mixBlendMode: POSTER_BLEND as React.CSSProperties['mixBlendMode'],
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 2,
            backgroundColor: POSTER_TINT,
            opacity: POSTER_TINT_OPACITY,
            mixBlendMode: 'multiply',
          }}
        />
      </button>
    </Html>
  );
};

const Scene3DComponent: React.FC = () => {
  const [isDesktop, setIsDesktop] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showProjects, setShowProjects] = useState(false);

  useEffect(() => {
    const checkDesktop = () => setIsDesktop(window.innerWidth >= 640);
    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  const handleOpen = () => {
    setHasOpened(true);
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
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
          onToggle={handleOpen}
          onScrollClick={() => setShowProjects(true)}
          onPosterClick={() => setShowInfo(true)}
          panelOpen={showInfo || showProjects}
        />
      </Canvas>

      {showInfo && <ProfileDossier onClose={() => setShowInfo(false)} />}
      {showProjects && <ProjectsPanel onClose={() => setShowProjects(false)} />}

      {/* Open / close trigger — one button at a time. Open runs the
          lift/crossfade animation; close reverses it. */}
      <div className="absolute inset-x-0 bottom-12 flex justify-center pointer-events-none">
        <button
          type="button"
          onClick={isOpen ? handleClose : handleOpen}
          className="pointer-events-auto rounded-full border border-violet-300/40 bg-slate-950/50 px-8 py-3 text-sm font-medium tracking-wide text-violet-100 backdrop-blur-md transition hover:border-violet-200/70 hover:bg-slate-900/70 hover:text-white"
        >
          {isOpen ? 'Đóng vali' : 'Mở vali'}
        </button>
      </div>

      <LoadingOverlay />
    </div>
  );
};

export const Scene3D = React.lazy(() =>
  Promise.resolve({ default: Scene3DComponent }),
);

export default Scene3D;
