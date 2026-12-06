import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import { AvatarModel, LocalAvatar } from "./AvatarModel";

function Fallback() {
  return (
    <div className="avatar-fallback" role="img" aria-label="Your Shopping Twin">
      <svg viewBox="0 0 140 180" width="130" aria-hidden="true">
        <rect x="28" y="87" width="84" height="84" rx="34" fill="#4c83d6" />
        <circle cx="70" cy="56" r="37" fill="#e3bba4" />
        <path d="M34 47Q35 8 70 17Q109 13 107 49Q84 25 34 47" fill="#233b62" />
        <circle cx="57" cy="55" r="3" fill="#233b62" />
        <circle cx="83" cy="55" r="3" fill="#233b62" />
        <path
          d="M60 70Q70 81 80 70"
          fill="none"
          stroke="#9e6257"
          strokeWidth="3"
        />
      </svg>
      <p>
        Your Twin is here.
        <br />
        <small>
          3D is unavailable on this device. All profile features still work.
        </small>
      </p>
    </div>
  );
}
class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Fallback /> : this.props.children;
  }
}
export default function TwinAvatar({
  learning = false,
}: {
  learning?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true),
    [foreground, setForeground] = useState(!document.hidden),
    [failed, setFailed] = useState(false);
  const [reduced, setReduced] = useState(
    window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [color, setColor] = useState(() => {
    try {
      return localStorage.getItem("shopping-twin-avatar-color") || "#4c83d6";
    } catch {
      return "#4c83d6";
    }
  });
  const [supported] = useState(() => {
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2");
      if (!gl) return false;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return true;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    if (container.current) observer.observe(container.current);
    const visibility = () => setForeground(!document.hidden);
    document.addEventListener("visibilitychange", visibility);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReduced(mq.matches);
    mq.addEventListener("change", motion);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      mq.removeEventListener("change", motion);
    };
  }, []);
  const animate = visible && foreground && !reduced;
  const asset = import.meta.env.VITE_TWIN_AVATAR_URL as string | undefined;
  return (
    <div className="avatar-widget">
      <div
        ref={container}
        className="avatar-stage"
        aria-label="Interactive 3D Shopping Twin"
      >
        <span className="avatar-label">YOUR SHOPPING TWIN</span>
        {!supported || failed ? (
          <Fallback />
        ) : (
          <SceneBoundary>
            <Suspense
              fallback={
                <div className="avatar-loading" role="status">
                  Getting your Twin ready…
                </div>
              }
            >
              <Canvas
                camera={{ position: [0, 1.05, 4.6], fov: 32 }}
                dpr={[1, 1.5]}
                frameloop={animate ? "always" : "demand"}
                gl={{
                  antialias: true,
                  alpha: true,
                  powerPreference: "low-power",
                }}
                onCreated={({ gl }) =>
                  gl.domElement.addEventListener(
                    "webglcontextlost",
                    (e) => {
                      e.preventDefault();
                      setFailed(true);
                    },
                    { once: true },
                  )
                }
              >
                <ambientLight intensity={1.4} />
                <directionalLight position={[3, 5, 4]} intensity={2.2} />
                <hemisphereLight args={["#fff8e6", "#6884ad", 1]} />
                {asset?.startsWith("/models/") ? (
                  <LocalAvatar url={asset} />
                ) : (
                  <AvatarModel
                    animate={animate}
                    learning={learning}
                    color={color}
                  />
                )}
                <ContactShadows
                  position={[0, -0.06, 0]}
                  opacity={0.22}
                  scale={5}
                  blur={2.5}
                  far={3}
                  resolution={128}
                  frames={1}
                />
                <OrbitControls
                  target={[0, 1, 0]}
                  enablePan={false}
                  enableZoom={false}
                  minPolarAngle={Math.PI / 2.5}
                  maxPolarAngle={Math.PI / 1.9}
                  minAzimuthAngle={-1.1}
                  maxAzimuthAngle={1.1}
                  enableDamping
                />
              </Canvas>
            </Suspense>
          </SceneBoundary>
        )}
        {supported && !failed && (
          <span className="avatar-hint">Drag to say hello</span>
        )}
      </div>
      <div className="avatar-options" aria-label="Avatar appearance">
        {["#4c83d6", "#6988aa", "#bc836b"].map((c) => (
          <button
            key={c}
            aria-label={`Avatar color ${c}`}
            aria-pressed={color === c}
            style={{ background: c }}
            onClick={() => {
              setColor(c);
              try {
                localStorage.setItem("shopping-twin-avatar-color", c);
              } catch {
                /* optional cosmetic storage */
              }
            }}
          />
        ))}
        <button className="motion-toggle" onClick={() => setReduced(!reduced)}>
          {reduced ? "Enable gentle motion" : "Pause motion"}
        </button>
      </div>
    </div>
  );
}
