// Colours and coats. Everything here changes a monster without re-sculpting it.
export const PALETTES = {
  venom: { name: 'Venom', back: '#3a1f57', side: '#3c7a35', belly: '#d3d98f', accent: '#8dff2e', mark: '#1b0d2c', horn: ['#2b2238', '#c9c3a0'], fur: ['#2a1442', '#77d43a'], eye: '#e6ff3a', web: '#5a2a78', pattern: [0.75, 0.0] },
  ember: { name: 'Ember', back: '#5a1210', side: '#a82a18', belly: '#f0b25a', accent: '#ff7a1c', mark: '#1f0706', horn: ['#1c1211', '#d9b383'], fur: ['#571410', '#ff9a3a'], eye: '#ffd23a', web: '#c23a1a', pattern: [0.6, 0.0] },
  tide: { name: 'Tide', back: '#0f3a56', side: '#1f7f95', belly: '#d8efe6', accent: '#37e0d0', mark: '#082338', horn: ['#1c3240', '#d6e6e0'], fur: ['#0f3a56', '#5ad0d8'], eye: '#ffe14a', web: '#2a8fb0', pattern: [0.0, 0.7] },
  sun: { name: 'Sun', back: '#9a6224', side: '#d99a44', belly: '#f6e2b6', accent: '#ffcf3f', mark: '#5a3312', horn: ['#3a2a1c', '#e8d9b8'], fur: ['#6b2f12', '#e08a2c'], eye: '#ffb21c', web: '#c47a3a', pattern: [0.0, 0.0] },
  moss: { name: 'Moss', back: '#2c4420', side: '#5f8a34', belly: '#dccf96', accent: '#c7e04a', mark: '#1a2a12', horn: ['#3a3322', '#d8cba0'], fur: ['#2f3d1c', '#8aa84a'], eye: '#ff9a2a', web: '#7a8f3a', pattern: [0.0, 0.8] },
  storm: { name: 'Storm', back: '#22293f', side: '#4d5f86', belly: '#c9d3e6', accent: '#ffb224', mark: '#121726', horn: ['#1b1f2c', '#f0e6b0'], fur: ['#232a40', '#8ea2cc'], eye: '#7ff0ff', web: '#4a5f9a', pattern: [0.8, 0.0] },
  frost: { name: 'Frost', back: '#6fa6c9', side: '#b9dcec', belly: '#f7fbff', accent: '#5fd0ff', mark: '#3c78a8', horn: ['#4a7f9f', '#eaf8ff'], fur: ['#8fb9d6', '#ffffff'], eye: '#2ad0ff', web: '#8fd0ee', pattern: [0.45, 0.0] },
  night: { name: 'Night', back: '#15121f', side: '#2e2745', belly: '#6b5a8a', accent: '#ff3aa8', mark: '#07060c', horn: ['#0f0d16', '#8a7aa8'], fur: ['#120f1c', '#4a3a70'], eye: '#ff3a5a', web: '#4a1f5a', pattern: [0.0, 0.5] },
  candy: { name: 'Candy', back: '#d8418a', side: '#ff86b8', belly: '#fff0d8', accent: '#3fd8d0', mark: '#8a2a8a', horn: ['#7a3aa8', '#ffe9f4'], fur: ['#b83a9a', '#ffc2de'], eye: '#3a6aff', web: '#ff9ac8', pattern: [0.0, 0.9] },
  ash: { name: 'Ash', back: '#3b3b3e', side: '#77777c', belly: '#d9d6cf', accent: '#ff5a2a', mark: '#1a1a1c', horn: ['#1f1e1f', '#cfc8ba'], fur: ['#2c2c30', '#a8a8ae'], eye: '#ff6a2a', web: '#5a5458', pattern: [0.35, 0.35] },
};

// surface: texture, how big its grain is, bumpiness, shine, and what glows.
export const SKINS = {
  scales: { name: 'Scales', tex: 'scales', size: 2.1, bump: 1.05, rough: 0.50, crease: 0.55, vary: 0.34 },
  fur: { name: 'Fur', tex: 'fur', size: 1.7, bump: 0.55, rough: 0.9, crease: 0.34, vary: 0.22, sheen: 1 },
  stone: { name: 'Stone', tex: 'stone', size: 0.95, bump: 1.5, rough: 0.88, crease: 0.72, vary: 0.4 },
  lava: { name: 'Lava', tex: 'stone', size: 0.95, bump: 1.4, rough: 0.8, crease: 0.8, vary: 0.35, glow: 1 },
  slime: { name: 'Slime', tex: 'hide', size: 0.8, bump: 0.30, rough: 0.20, crease: 0.15, vary: 0.22, jelly: 1 },
};
