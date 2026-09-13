'use client';

import React, { useEffect, useState } from 'react';

export function SplashScreen() {
  const [mounted, setMounted] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [isDestroyed, setIsDestroyed] = useState(false);

  useEffect(() => {
    setMounted(true);

    // Keep splash screen visible for a brief, smooth moment, then fade out
    const fadeTimer = setTimeout(() => {
      setIsFadingOut(true);
    }, 650);

    // Completely remove from DOM after fade transition completes
    const destroyTimer = setTimeout(() => {
      setIsDestroyed(true);
    }, 1150);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(destroyTimer);
    };
  }, []);

  if (isDestroyed) return null;

  return (
    <div
      id="zoraSplashScreen"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999999,
        background: 'radial-gradient(ellipse at center, #02387e 0%, #012a5e 60%, #00112a 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: isFadingOut ? 0 : 1,
        transform: isFadingOut ? 'scale(1.04)' : 'scale(1)',
        transition: 'opacity 0.45s cubic-bezier(0.4, 0, 0.2, 1), transform 0.45s cubic-bezier(0.4, 0, 0.2, 1)',
        pointerEvents: isFadingOut ? 'none' : 'auto',
        overflow: 'hidden',
        userSelect: 'none'
      }}
    >
      {/* Decorative Grid Lines */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(rgba(251, 124, 0, 0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(251, 124, 0, 0.07) 1px, transparent 1px)',
          backgroundSize: '50px 50px',
          pointerEvents: 'none'
        }}
      />

      {/* Radial Orange Ambient Glow */}
      <div
        style={{
          position: 'absolute',
          width: '320px',
          height: '320px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(251, 124, 0, 0.22) 0%, transparent 70%)',
          filter: 'blur(30px)',
          animation: 'splashPulse 2.5s ease-in-out infinite alternate',
          pointerEvents: 'none'
        }}
      />

      {/* Main Content Container */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          padding: '2rem'
        }}
      >
        {/* Logo Card with Soft Backdrop */}
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            borderRadius: '20px',
            padding: '1.25rem 2.25rem',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
            marginBottom: '1.5rem',
            animation: 'splashFloat 3s ease-in-out infinite'
          }}
        >
          <img
            src="/uploads/logo.png"
            alt="ZORA Online Shopping"
            style={{
              height: '54px',
              width: 'auto',
              objectFit: 'contain',
              display: 'block'
            }}
          />
        </div>

        {/* Brand Tagline */}
        <div
          style={{
            color: '#fb7c00',
            fontFamily: "'DM Sans', sans-serif",
            fontSize: '0.75rem',
            fontWeight: 700,
            letterSpacing: '3.5px',
            textTransform: 'uppercase',
            marginBottom: '1.75rem',
            textShadow: '0 2px 8px rgba(0, 0, 0, 0.5)'
          }}
        >
          Zora Online Shopping
        </div>

        {/* Sleek Animated Loading Bar */}
        <div
          style={{
            width: '180px',
            height: '4px',
            background: 'rgba(255, 255, 255, 0.12)',
            borderRadius: '10px',
            overflow: 'hidden',
            position: 'relative'
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              height: '100%',
              width: '60%',
              background: 'linear-gradient(90deg, #fb7c00, #ffae42)',
              borderRadius: '10px',
              boxShadow: '0 0 10px rgba(251, 124, 0, 0.8)',
              animation: 'splashBar 1.2s cubic-bezier(0.4, 0, 0.2, 1) infinite'
            }}
          />
        </div>
      </div>

      {/* Keyframe Animations */}
      <style>{`
        @keyframes splashPulse {
          0% { transform: scale(0.9); opacity: 0.6; }
          100% { transform: scale(1.15); opacity: 1; }
        }
        @keyframes splashFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes splashBar {
          0% { left: -60%; width: 40%; }
          50% { width: 70%; }
          100% { left: 100%; width: 40%; }
        }
      `}</style>
    </div>
  );
}
