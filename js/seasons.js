// The four seasons, by the wizards' calendar (one game day every three real hours, so a season is
// about eleven real days). Everything here is the art's: which greens the grass takes, what the
// trees wear, what drifts past in the air and how much snow lies about.
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (...h) => h.map(hex);

export const SEASONS = {
  winter: {name: 'Winter', icon: 'snowflake',
    meadow: ramp('#7c8cb4', '#98a8cc', '#b6c4e0', '#d0dcf0', '#e6eefa', '#fafcff'), dry: ramp('#8e92a4', '#a8aeb8', '#bcc6ce', '#d4dce4', '#e8eef4', '#fafcff'),
    grass: '#c0d0ea', mid: '#7a90b0', near: '#a0b4d4', dirt: '#8c86a0', flowers: [], tufts: '#8a8c70',
    leaf: ['#d8e4f6', '#c4d2ea', '#dfe9f8'], trees: [['#8a7c80', 2], ['#4a7c72', 3], ['#8a7c80', 2], ['#7c7078', 2], ['#40746c', 3], ['#8a7c80', 2], ['#4a7c72', 3]], snow: 1, air: 'snow', drifts: 0},
  spring: {name: 'Spring', icon: 'blossom',
    meadow: ramp('#2f6a34', '#3e8440', '#56a04a', '#74b854', '#96cc62', '#c0e07c'), dry: ramp('#5e8a3c', '#78a048', '#90b454', '#a8c662', '#c2d676', '#dce892'),
    grass: '#6cb850', mid: '#5c9c8c', near: '#5ca05c', dirt: '#a07a4c', flowers: ['#fff0a0', '#ff9ec4', '#ffffff', '#c8a0ff', '#8ec8ff'],
    leaf: ['#f0a0c0', '#8ccc58', '#fbdce8'], trees: [['#f0a0c0', 0], ['#3a7e50', 1], ['#8ccc58', 0], ['#fbd4e2', 0], ['#38786a', 1], ['#e886ac', 0], ['#78bc50', 0]], snow: 0, air: 'petals', drifts: 4},
  summer: {name: 'Summer', icon: 'sunflower',
    meadow: ramp('#28582f', '#347038', '#458a40', '#5ba049', '#78b655', '#a0cc68'), dry: ramp('#7c7434', '#988c3c', '#b4a446', '#ccba54', '#dece68', '#f0e28a'),
    grass: '#4f9a48', mid: '#4f7f8c', near: '#3f7f58', dirt: '#b08850', flowers: ['#ffec82', '#ffa0be', '#f0f4ff', '#be96fa', '#ff7a4a'],
    leaf: ['#3f8a3c', '#3f8a3c', '#4c9640'], trees: [['#3f8a3c', 0], ['#2f6e48', 1], ['#5c9a3a', 0], ['#4a9440', 0], ['#2c6654', 1], ['#6aa840', 0], ['#3c7c34', 0]], snow: 0, air: 'motes', drifts: 1.4},
  autumn: {name: 'Autumn', icon: 'leaf',
    meadow: ramp('#5a5428', '#746a30', '#90803a', '#a89446', '#beaa56', '#d8c674'), dry: ramp('#7a5428', '#966a30', '#b0803a', '#c69648', '#d8ac5c', '#ecc880'),
    grass: '#a09444', mid: '#8a7078', near: '#a07a44', dirt: '#8a6440', flowers: ['#d86030', '#f0a030', '#b04040', '#f0c850'],
    leaf: ['#d86a2c', '#e8a834', '#b83c34'], trees: [['#d86a2c', 0], ['#3a6a48', 1], ['#e8a834', 0], ['#b83c34', 0], ['#34604e', 1], ['#c8803a', 0], ['#e0902c', 0]], snow: 0, air: 'leaves', drifts: 1.6},
};
// whole months, so the date and the trees agree: winter is December, January and February, and so on
export const seasonOf = month => ['winter', 'spring', 'summer', 'autumn'][Math.floor(((month + 1) % 12)/3)];
// ?season=winter on the address shows that season whatever the date, the way ?hour= does the light;
// the browser tests pin it the same way (localStorage wb.season)
const asked = (() => { let v = new URLSearchParams(location.search).get('season'); try { v ??= localStorage.getItem('wb.season'); } catch {} return SEASONS[v] ? v : null; })();
// the season of a month (0-11); no calendar yet: summer, as the art always was
export const season = month => asked || (month == null ? 'summer' : seasonOf(month));
