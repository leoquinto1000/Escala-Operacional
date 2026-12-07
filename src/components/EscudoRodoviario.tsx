import React from 'react';

export const EscudoRodoviario: React.FC<{ className?: string }> = ({ className = 'w-12 h-14' }) => {
  return (
    <svg className={className} viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.6" />
        </filter>
      </defs>
      <g filter="url(#shadow)">
        <path
          d="M100,5 C160,5 195,25 195,50 C195,140 160,205 100,235 C40,205 5,140 5,50 C5,25 40,5 100,5 Z"
          fill="#FFD700"
          stroke="#111"
          strokeWidth="3"
        />
        <path
          d="M100,12 C153,12 186,30 186,52 C186,134 153,195 100,223 C47,195 14,134 14,52 C14,30 47,12 100,12 Z"
          fill="#0b1b4f"
          stroke="#0b1b4f"
          strokeWidth="2"
        />
        <path
          d="M100,60 C145,60 172,75 172,92 C172,158 145,208 100,228 C55,208 28,158 28,92 C28,75 55,60 100,60 Z"
          fill="#071236"
          stroke="#FFD700"
          strokeWidth="4"
        />
        <path id="textArc" d="M 30 52 C 60 30, 140 30, 170 52" fill="none" />
        <text fontFamily="'Impact', 'Arial Black', sans-serif" fontSize="16" fontWeight="bold" fill="#FFFFFF" textAnchor="middle">
          <textPath href="#textArc" startOffset="50%">POLICIAMENTO</textPath>
        </text>
        <path id="textArcSub" d="M 35 68 C 65 48, 135 48, 165 68" fill="none" />
        <text fontFamily="'Impact', 'Arial Black', sans-serif" fontSize="16" fontWeight="bold" fill="#FFFFFF" textAnchor="middle">
          <textPath href="#textArcSub" startOffset="50%">RODOVIÁRIO</textPath>
        </text>
        <path d="M55,140 C45,110 65,90 80,85 C65,100 65,130 80,150 Z" fill="#FFD700" />
        <path d="M145,140 C155,110 135,90 120,85 C135,100 135,130 120,150 Z" fill="#FFD700" />
        <path d="M60,165 C50,140 75,115 95,110 C80,125 80,150 95,170 Z" fill="#FFD700" />
        <path d="M140,165 C150,140 125,115 105,110 C120,125 120,150 105,170 Z" fill="#FFD700" />
        <polygon points="100,75 103,82 110,82 104,86 106,93 100,89 94,93 96,86 90,82 97,82" fill="#FFD700" />
        <g transform="translate(58, 105) scale(0.85)">
          <path d="M10,25 L35,10 L70,18 L85,40 L65,65 L30,58 L15,45 Z" fill="#FFD700" stroke="#071236" strokeWidth="3" />
          <path d="M20,20 L75,50 M30,15 L60,60" stroke="#071236" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
};
