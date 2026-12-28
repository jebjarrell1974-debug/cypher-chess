// The invented Earth's first territories. Each has a fixed board. Every layout here was solved offline:
// a king and rook can still force checkmate from at least 99% of positions, so terrain never ruins an ending.
const WORLD = [
  { id: 'dunes', name: 'Ambersand Reach', type: 'Desert', tile: 'sand', blocks: [21, 26, 34, 45], light: '#f3dcae', dark: '#c98f4e', ground: '#dda55c', rim: '#8a5a2b', c: '#d9953f' },
  { id: 'pass', name: 'Graycrown Pass', type: 'Mountain', tile: 'rock', blocks: [18, 27, 31, 35, 39, 42], light: '#dfe0e4', dark: '#8b93a3', ground: '#9aa0ab', rim: '#4b5160', c: '#7d8596' },
  { id: 'wood', name: 'Thornwood', type: 'Forest', tile: 'forest', blocks: [17, 22, 29, 37, 41, 46], light: '#e6e7b8', dark: '#7ba05b', ground: '#6b9a4c', rim: '#47361f', c: '#4f8a3c' },
  { id: 'delta', name: 'Stillwater Delta', type: 'Wetland', tile: 'water', blocks: [17, 30, 38, 41], light: '#ecdfc0', dark: '#a7a26b', ground: '#a9b56c', rim: '#5d4b2c', c: '#2f8fc4' },
  { id: 'tundra', name: 'Whitefall', type: 'Arctic', tile: 'snow', blocks: [16, 21, 28, 36, 40, 45], light: '#f6fafc', dark: '#9fc3d8', ground: '#e3eef3', rim: '#4f7389', c: '#8cc4e0' },
  { id: 'maw', name: 'Cinder Maw', type: 'Volcano', tile: 'lava', blocks: [19, 24, 26, 32, 34, 43], light: '#c9b8ad', dark: '#75605c', ground: '#5a4644', rim: '#2b1e1f', c: '#e8562a' }
];
const TILE_WORD = { sand: 'deep sand', rock: 'rock', forest: 'dense forest', water: 'water', snow: 'ice and snow', lava: 'lava' };
if (typeof module !== 'undefined') module.exports = { WORLD, TILE_WORD };
