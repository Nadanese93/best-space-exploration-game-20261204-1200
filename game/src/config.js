// Starlight Hauler — configuration: the star system, its economy and the rules.
// Everything here is our own fiction: no names, art or levels from any commercial game.
export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 2400, height: 1600 };
export const STEP = 1 / 60;
export const SOL_SECONDS = 60; // one in-game sol lasts 60 seconds of play
export const GOAL_CREDITS = 1500; // reach this to retire a legend
export const CHARTER_SOLS = 30; // the charter ends after this many sols
export const CARGO_MAX = 20;
export const FUEL_MAX = 100;
export const FUEL_BURN_PER_SECOND = 0.9; // fuel spent per second of thrust
export const THRUST = 250; // ship acceleration, world units per second squared
export const DRAG = 0.22; // mild drift damping per second
export const BRAKE = 2.6; // strong damping while the brake key is held
export const DOCK_RANGE = 30; // extra distance past a planet's edge where docking works
export const SCAN_RANGE = 280;
export const SCAN_COOLDOWN = 4; // seconds between scans
export const REFUEL_PRICE = 2; // credits per unit of fuel
export const RESCUE_PRICE = 40; // credits for a rescue refuel when stranded
export const RESCUE_FUEL = 30;

export const RESOURCES = ['ORE', 'WATER', 'GAS', 'RELIC'];
export const RESOURCE_COLORS = { ORE: '#e8a34c', WATER: '#6fc3ff', GAS: '#b78cff', RELIC: '#ffd76a' };

// buy: what the player pays per unit here. sell: what the player is paid per unit here.
// A route is a decision because the spread differs by planet: buy where it is cheap,
// sell where it is dear, and pay the fuel to get there.
export const PLANETS = [
  {
    id: 'anchorage', name: 'Meridian Anchorage', kind: 'station',
    x: 300, y: 800, radius: 46, color: '#9fb4d8', glow: '#5f7fb8',
    blurb: 'Home station — fair prices on everything, full service.',
    buy: { ORE: 10, WATER: 9, GAS: 11, RELIC: 55 },
    sell: { ORE: 9, WATER: 8, GAS: 10, RELIC: 50 },
  },
  {
    id: 'vireo', name: 'Vireo', kind: 'desert',
    x: 700, y: 400, radius: 40, color: '#e8a34c', glow: '#b06a1e',
    blurb: 'Dust mines — ore is cheap here, water is dear.',
    buy: { ORE: 6, WATER: 14, GAS: 12, RELIC: 60 },
    sell: { ORE: 12, WATER: 9, GAS: 11, RELIC: 52 },
  },
  {
    id: 'kessar', name: 'Kessar', kind: 'ice',
    x: 1250, y: 950, radius: 44, color: '#6fc3ff', glow: '#2f7fc9',
    blurb: 'Glacier world — water is cheap, ore fetches a premium.',
    buy: { ORE: 15, WATER: 5, GAS: 12, RELIC: 58 },
    sell: { ORE: 16, WATER: 11, GAS: 10, RELIC: 54 },
  },
  {
    id: 'thale', name: 'Thale', kind: 'gas',
    x: 1750, y: 380, radius: 58, color: '#b78cff', glow: '#6a3fb8',
    blurb: 'Banded gas giant — scoop cheap gas from its upper clouds.',
    buy: { ORE: 12, WATER: 11, GAS: 7, RELIC: 62 },
    sell: { ORE: 11, WATER: 10, GAS: 13, RELIC: 56 },
  },
  {
    id: 'ostro', name: 'Ostro', kind: 'volcanic',
    x: 2050, y: 1150, radius: 38, color: '#ff7a5c', glow: '#b8321e',
    blurb: 'Volcanic foundry — everything costs more, relics pay best.',
    buy: { ORE: 16, WATER: 15, GAS: 15, RELIC: 40 },
    sell: { ORE: 14, WATER: 13, GAS: 14, RELIC: 72 },
  },
  {
    id: 'nadir', name: 'Nadir Drift', kind: 'derelict',
    x: 1500, y: 1300, radius: 30, color: '#8a93a8', glow: '#565f73',
    blurb: 'A graveyard of old hulls — salvage and strange signals.',
    buy: { ORE: 11, WATER: 12, GAS: 12, RELIC: 48 },
    sell: { ORE: 10, WATER: 9, GAS: 11, RELIC: 64 },
  },
];

export const ANOMALY_TYPES = [
  { kind: 'comet', label: 'Ice comet', value: 25, color: '#9fdcff' },
  { kind: 'derelict', label: "Derelict 'Kestrel'", value: 45, color: '#ffd76a' },
  { kind: 'signal', label: 'Alien signal', value: 60, color: '#c9a7ff' },
];

export const CONTRACT_REWARDS = { ORE: 14, WATER: 13, GAS: 15, RELIC: 30 };
