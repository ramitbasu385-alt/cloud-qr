import React, { useEffect, useRef, useState } from 'react';

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

/**
 * Scroll-triggered 3D perspective entrance animation.
 */
export function Reveal({ children, className = '', delayMs = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${delayMs}ms`,
        transform: visible
          ? 'perspective(1000px) translate3d(0,0,0) rotateX(0deg)'
          : 'perspective(1000px) translate3d(0,36px,0) rotateX(8deg)',
        opacity: visible ? 1 : 0,
        transition:
          'transform 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 650ms ease-out',
      }}
      className={`will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}
