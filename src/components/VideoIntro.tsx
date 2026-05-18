import React, { useEffect, useRef, useState } from 'react';

interface VideoIntroProps {
  /** Called after the post-video title screen finishes fading out. */
  onDone: () => void;
  /** How long the title screen stays after the video ends (ms). */
  titleHoldMs?: number;
}

/**
 * Train-zoom video intro. The video plays to the end, freezes on its last
 * frame, then a dimming layer + cinematic title card animate in. After a
 * hold, the whole intro fades out to reveal the scene.
 */
export const VideoIntro: React.FC<VideoIntroProps> = ({
  onDone,
  titleHoldMs = 6500,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoEnded, setVideoEnded] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  // Nudge autoplay. Muted + playsinline + autoplay works in modern browsers,
  // but if the browser still blocks it we'll surface a click-to-start prompt.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.play().catch(() => setAutoplayBlocked(true));
  }, []);

  // After the video ends, wait `titleHoldMs`, then fade out and finish.
  useEffect(() => {
    if (!videoEnded) return;
    const tFade = window.setTimeout(() => setFadingOut(true), titleHoldMs);
    const tDone = window.setTimeout(onDone, titleHoldMs + 700);
    return () => {
      window.clearTimeout(tFade);
      window.clearTimeout(tDone);
    };
  }, [videoEnded, titleHoldMs, onDone]);

  const handleManualStart = () => {
    setAutoplayBlocked(false);
    videoRef.current?.play().catch(() => {});
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black overflow-hidden"
      style={{
        opacity: fadingOut ? 0 : 1,
        transition: 'opacity 700ms ease-in-out',
        pointerEvents: fadingOut ? 'none' : 'auto',
      }}
    >
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={() => setVideoEnded(true)}
        className="absolute inset-0 w-full h-full object-cover"
        src="/intro-train.mp4"
      />

      {/* Click-to-play fallback if autoplay was blocked */}
      {autoplayBlocked && !videoEnded && (
        <button
          onClick={handleManualStart}
          className="absolute inset-0 flex items-center justify-center text-white text-sm tracking-[0.3em]"
          style={{ background: 'rgba(0,0,0,0.45)', fontFamily: 'var(--font-typewriter)' }}
        >
          ▶ NHẤP ĐỂ BẮT ĐẦU
        </button>
      )}

      {/* Post-video title overlay */}
      {videoEnded && (
        <>
          {/* Darken the last frame so text reads */}
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'rgba(6, 4, 2, 0.7)' }} />
          {/* Vignette for focus */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 65% 55% at 50% 50%, transparent 30%, rgba(0,0,0,0.85) 100%)',
            }}
          />
          {/* Warm light pool behind the title */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 40% 30% at 50% 50%, rgba(255, 195, 110, 0.15) 0%, transparent 65%)',
              mixBlendMode: 'screen',
            }}
          />
          {/* Film grain */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.14]"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
              animation: 'grain-shift 0.4s steps(3) infinite',
            }}
          />

          {/* Drifting cigarette / steam smoke layers */}
          <div
            className="absolute pointer-events-none"
            style={{
              left: 0,
              top: '38%',
              width: '60%',
              height: '180px',
              background:
                'radial-gradient(ellipse 50% 60% at 50% 50%, rgba(220, 210, 195, 0.32) 0%, transparent 70%)',
              filter: 'blur(20px)',
              mixBlendMode: 'screen',
              animation: 'smoke-drift 14s ease-in-out infinite',
            }}
          />
          <div
            className="absolute pointer-events-none"
            style={{
              left: 0,
              top: '62%',
              width: '50%',
              height: '160px',
              background:
                'radial-gradient(ellipse 50% 60% at 50% 50%, rgba(200, 190, 175, 0.28) 0%, transparent 70%)',
              filter: 'blur(24px)',
              mixBlendMode: 'screen',
              animation: 'smoke-drift-slow 18s ease-in-out infinite 3s',
            }}
          />

          {/* CRT-like scanline overlay */}
          <div
            className="absolute inset-0 pointer-events-none opacity-30"
            style={{
              background:
                'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 1px, transparent 1px, transparent 3px)',
              mixBlendMode: 'multiply',
            }}
          />

          <div className="absolute inset-0 flex items-center justify-center px-6">
            <div className="text-center" style={{ maxWidth: '960px' }}>
              {/* Top eyebrow with red dot */}
              <div
                style={{
                  fontFamily: 'var(--font-typewriter)',
                  fontSize: '12px',
                  letterSpacing: '0.5em',
                  color: '#c9a96e',
                  marginBottom: '36px',
                  animation: 'fade-up 700ms ease-out 200ms both',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '14px',
                }}
              >
                <span style={{ color: '#b02623' }}>●</span>
                HỒ SƠ MẬT
                <span style={{ color: '#b02623' }}>●</span>
              </div>

              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontStyle: 'italic',
                  fontWeight: 900,
                  fontSize: 'clamp(46px, 8.5vw, 104px)',
                  lineHeight: 0.98,
                  letterSpacing: '0.005em',
                  color: '#f3e3bf',
                  margin: 0,
                  animation:
                    'fade-up 900ms ease-out 500ms both, title-glow 5s ease-in-out infinite 1.4s',
                }}
              >
                Vụ án trên
                <br />
                <span style={{ color: '#e8d4a4' }}>chuyến tàu đêm</span>
              </h1>

              {/* Triple-dot divider */}
              <div
                style={{
                  margin: '38px auto 0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '14px',
                  animation: 'fade-up 800ms ease-out 1100ms both',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    width: '70px',
                    height: '1px',
                    background:
                      'linear-gradient(90deg, transparent, rgba(201, 169, 110, 0.85))',
                  }}
                />
                <span style={{ color: '#b02623', fontSize: '10px' }}>◆</span>
                <span style={{ color: '#c9a96e', fontSize: '10px' }}>◆</span>
                <span style={{ color: '#b02623', fontSize: '10px' }}>◆</span>
                <span
                  style={{
                    display: 'inline-block',
                    width: '70px',
                    height: '1px',
                    background:
                      'linear-gradient(90deg, rgba(201, 169, 110, 0.85), transparent)',
                  }}
                />
              </div>

              {/* Subtitle: letter-by-letter reveal */}
              <div
                style={{
                  fontFamily: 'var(--font-noir)',
                  fontStyle: 'italic',
                  fontWeight: 600,
                  fontSize: 'clamp(20px, 2.6vw, 30px)',
                  color: '#e8d4a4',
                  marginTop: '26px',
                  letterSpacing: '0.06em',
                  textShadow: '0 2px 12px rgba(0,0,0,0.9)',
                }}
              >
                {'Mở vali cùng Tina'.split('').map((ch, i) => (
                  <span
                    key={i}
                    style={{
                      display: 'inline-block',
                      whiteSpace: 'pre',
                      animation: `letter-pop 360ms ease-out ${1500 + i * 55}ms both`,
                    }}
                  >
                    {ch}
                  </span>
                ))}
              </div>

              {/* Bottom typewriter line with blinking cursor */}
              <div
                style={{
                  fontFamily: 'var(--font-typewriter)',
                  fontSize: '11px',
                  letterSpacing: '0.4em',
                  color: 'rgba(201, 169, 110, 0.65)',
                  marginTop: '60px',
                  animation: 'fade-up 700ms ease-out 2700ms both',
                }}
              >
                ĐANG KHỞI ĐỘNG ĐIỀU TRA
                <span
                  style={{
                    display: 'inline-block',
                    marginLeft: '6px',
                    width: '8px',
                    background: 'rgba(201, 169, 110, 0.85)',
                    animation: 'cursor-blink 0.9s steps(1) infinite 3000ms',
                  }}
                >
                  &nbsp;
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default VideoIntro;
