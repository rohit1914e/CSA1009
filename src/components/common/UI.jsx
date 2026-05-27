import React from 'react';

// A simple deterministic color generator based on a string
const stringToColor = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
  return '#' + '00000'.substring(0, 6 - c.length) + c;
};

// Calculate if a hex color is light or dark to set text color
const getContrastYIQ = (hexcolor) => {
  hexcolor = hexcolor.replace('#', '');
  const r = parseInt(hexcolor.substr(0, 2), 16);
  const g = parseInt(hexcolor.substr(2, 2), 16);
  const b = parseInt(hexcolor.substr(4, 2), 16);
  const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
  return (yiq >= 128) ? 'text-black' : 'text-white';
};

export function Avatar({ name, email, size = 'md', className = '' }) {
  const seed = name || email || 'User';
  const initial = seed.charAt(0).toUpperCase();
  const bgColor = stringToColor(seed);
  const textColor = getContrastYIQ(bgColor);
  
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-xl'
  };

  return (
    <div 
      className={`rounded-full flex items-center justify-center font-bold shadow-sm ${sizeClasses[size]} ${textColor} ${className}`}
      style={{ backgroundColor: bgColor }}
      title={seed}
    >
      {initial}
    </div>
  );
}

export function SkeletonLoader({ type = 'card', count = 1, className = '' }) {
  const elements = Array.from({ length: count });

  if (type === 'card') {
    return (
      <div className={`space-y-4 ${className}`}>
        {elements.map((_, i) => (
          <div key={i} className="p-6 rounded-xl border border-outline-variant/10 bg-surface-container animate-pulse">
            <div className="h-6 bg-surface-variant rounded w-1/3 mb-4"></div>
            <div className="h-4 bg-surface-variant rounded w-3/4 mb-2"></div>
            <div className="h-4 bg-surface-variant rounded w-1/2"></div>
          </div>
        ))}
      </div>
    );
  }
  
  if (type === 'text') {
    return (
      <div className={`space-y-2 animate-pulse ${className}`}>
        {elements.map((_, i) => (
          <div key={i} className="h-4 bg-surface-variant rounded w-full"></div>
        ))}
      </div>
    );
  }

  if (type === 'avatar') {
    return (
      <div className={`flex gap-3 items-center animate-pulse ${className}`}>
        {elements.map((_, i) => (
          <div key={i} className="w-10 h-10 bg-surface-variant rounded-full shrink-0"></div>
        ))}
      </div>
    );
  }

  return null;
}
