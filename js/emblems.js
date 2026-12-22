// The 12 deck emblems and 8 deck colors. Emblems are simple line drawings
// on a 24 x 24 grid, drawn with the current text color.

export const EMBLEMS = {
  moon: '<path d="M15.5 3.2a9 9 0 1 0 5.3 14.6A7.6 7.6 0 0 1 15.5 3.2z"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  star: '<path d="M12 2.8l2.7 6 6.5.6-4.9 4.3 1.5 6.4L12 16.8l-5.8 3.3 1.5-6.4-4.9-4.3 6.5-.6z"/>',
  key: '<circle cx="7.5" cy="12" r="4"/><path d="M11.5 12h10M18 12v3.2M21 12v2.2"/>',
  quill: '<path d="M20.5 3.5C12 4 7 9.5 5.5 18.5"/><path d="M20.5 3.5c-1 6.5-5.5 11-12.5 12"/><path d="M5.5 18.5L3.8 21"/><path d="M10.5 11.5l4 0.5"/>',
  eye: '<path d="M2.5 12s3.6-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.6 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  flame: '<path d="M12 2.5c.8 3.8 5.8 6 5.8 11.6a5.8 5.8 0 0 1-11.6 0c0-3 1.8-4.8 2.9-5.8.1 2 1 3 2 3.2-.4-3.4.4-6.2.9-9z"/>',
  leaf: '<path d="M5 19.5C5 10 10.5 4.5 20 4.5c0 9.5-5.5 15-15 15z"/><path d="M5 19.5l8.5-8.5"/>',
  feather: '<path d="M12 3.5c4.2 3 5.2 8.2 0 14.5-5.2-6.3-4.2-11.5 0-14.5z"/><path d="M12 6v15.5M12 10.5l2.6-1.8M12 14l3-2M12 10.5l-2.6-1.8M12 14l-3-2"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M12 5.5l2.2 6.5L12 18.5 9.8 12z"/>',
  hourglass: '<path d="M6.5 3h11M6.5 21h11"/><path d="M7.5 3c0 5 9 6 9 9s-9 4-9 9M16.5 3c0 5-9 6-9 9s9 4 9 9"/>',
  crown: '<path d="M3.5 18.5h17M4.5 18.5L3.5 7.5l5 4 3.5-6 3.5 6 5-4-1 11z"/>',
};

export const EMBLEM_NAMES = {
  moon: 'Moon', sun: 'Sun', star: 'Star', key: 'Key', quill: 'Quill', eye: 'Eye',
  flame: 'Flame', leaf: 'Leaf', feather: 'Feather', compass: 'Compass', hourglass: 'Hourglass', crown: 'Crown',
};

export const COLORS = [
  { id: 'green', name: 'Deep green', hex: '#1f4d3a' },
  { id: 'oxblood', name: 'Oxblood', hex: '#5e1a1d' },
  { id: 'midnight', name: 'Midnight blue', hex: '#1b2a4a' },
  { id: 'plum', name: 'Plum', hex: '#4a2545' },
  { id: 'charcoal', name: 'Charcoal', hex: '#2e2e33' },
  { id: 'orange', name: 'Burnt orange', hex: '#9a4824' },
  { id: 'teal', name: 'Teal', hex: '#1d5c5c' },
  { id: 'gold', name: 'Antique gold', hex: '#8c6c33' },
];

export const colorHex = (id) => (COLORS.find((c) => c.id === id) || COLORS[0]).hex;

export function emblemSVG(id) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EMBLEMS[id] || EMBLEMS.star}</svg>`;
}
