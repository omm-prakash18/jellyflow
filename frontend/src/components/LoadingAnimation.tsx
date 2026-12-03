import React from 'react';
import { motion } from 'framer-motion';

// Haulix-style: one gold/lime accent dot, rest are muted
const DOTS = [
  { color: 'var(--accent)', shadow: 'var(--accent-dim)' },
  { color: 'var(--text-muted)', shadow: 'transparent' },
  { color: 'var(--text-muted)', shadow: 'transparent' },
];

const LoadingAnimation: React.FC = () => {
  // role=status lets screen readers announce the busy state
  return (
    <div role="status" aria-label="Loading" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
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
        background: 'var(--border-subtle)',
        borderRadius: 1,
        overflow: 'hidden',
      }}>
        <motion.div
          style={{
            height: '100%',
            width: '40%',
            background: 'linear-gradient(90deg, transparent, var(--accent), transparent)',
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
