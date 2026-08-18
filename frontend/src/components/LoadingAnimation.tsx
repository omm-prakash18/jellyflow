import React from 'react';
import { motion } from 'framer-motion';

// Haulix-style: one gold/lime accent dot, rest are muted
const DOTS = [
  { color: '#c8e04a', shadow: 'rgba(200,224,74,0.5)' },
  { color: '#444',    shadow: 'rgba(255,255,255,0.06)' },
  { color: '#444',    shadow: 'rgba(255,255,255,0.06)' },
];

const LoadingAnimation: React.FC = () => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      {/* Bouncing dots */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {DOTS.map((d, i) => (
          <motion.div
            key={i}
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: d.color,
              boxShadow: `0 0 10px ${d.shadow}`,
            }}
            animate={{
              y: [0, -14, 0],
              scale: [1, 0.85, 1],
              opacity: [0.5, 1, 0.5],
            }}
            transition={{
              duration: 1.1,
              delay: i * 0.14,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>

      {/* Thin scanning bar */}
      <div style={{
        width: 140,
        height: 1,
        background: 'rgba(255,255,255,0.06)',
        borderRadius: 1,
        overflow: 'hidden',
      }}>
        <motion.div
          style={{
            height: '100%',
            width: '40%',
            background: 'linear-gradient(90deg, transparent, #c8e04a, transparent)',
            borderRadius: 1,
          }}
          animate={{ x: ['-100%', '350%'] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
    </div>
  );
};

export default LoadingAnimation;
