import React from 'react';

export function LayersIcon({size=20,...props}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M9 3h12v12h-3M6 6h12v12h-3"/>
    <rect x="3" y="9" width="12" height="12" rx=".7"/>
  </svg>;
}
