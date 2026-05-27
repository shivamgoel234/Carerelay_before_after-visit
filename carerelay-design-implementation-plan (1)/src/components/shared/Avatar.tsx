import React from 'react';

interface AvatarProps {
  initials: string;
  size?: number;
  colorSeed?: string;
  className?: string;
}

const getColor = (seed: string) => {
  const colors = [
    { bg: '#DBEAFE', text: '#1E40AF' },
    { bg: '#D1FAE5', text: '#065F46' },
    { bg: '#FCE7F3', text: '#9D174D' },
    { bg: '#FEF3C7', text: '#92400E' },
    { bg: '#EDE9FE', text: '#5B21B6' },
    { bg: '#CFFAFE', text: '#155E75' },
    { bg: '#FFE4E6', text: '#9F1239' },
    { bg: '#F0FDF4', text: '#166534' },
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

export const Avatar: React.FC<AvatarProps> = ({ initials, size = 40, colorSeed, className = '' }) => {
  const seed = colorSeed || initials;
  const color = getColor(seed);
  const fontSize = size * 0.36;

  return (
    <div
      className={`flex items-center justify-center rounded-full font-semibold flex-shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: color.bg,
        color: color.text,
        fontSize,
      }}
    >
      {initials.slice(0, 2).toUpperCase()}
    </div>
  );
};
