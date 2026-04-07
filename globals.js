// ─── ENGINE ───────────────────────────────────────────────────────────────────
let scene, camera, renderer, controls;
let planet, mouseMarker, sceneRoot, uiLayer;

// ─── GAME STATE ───────────────────────────────────────────────────────────────
let targetNormal = null;
let isSelected   = false;
let selectionBox = null;

const raycastTargets = [];
const labels         = [];
const resourceSpots  = [];

const raycaster      = new THREE.Raycaster();
const mouse          = new THREE.Vector2(-2, -2);
const pointerDownPos = new THREE.Vector2();

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const PLANET_RADIUS        = 18000;
const BORDER_VISUAL_RADIUS = 500;

// ─── RESOURCE DEFINITIONS ─────────────────────────────────────────────────────
const RESOURCES = [
    { id:'a', name:'Fuel',        color:0xff2200, chance:1.0,
      minTime:999999, maxTime:999999, pointsMin:2, pointsMax:5,
      hMin:-5,   hMax:349 },
    { id:'b', name:'Electricity', color:0xffee00, chance:0.0,
      minTime:10, maxTime:50, pointsMin:2, pointsMax:4,
      hMin:200,  hMax:549 },
    { id:'c', name:'Metal',       color:0xaaddff, chance:0.0,
      minTime:20, maxTime:60, pointsMin:1, pointsMax:3,
      hMin:-180, hMax:-10, hMin2:350, hMax2:549 },
    { id:'d', name:'Nuclear',     color:0x44ff88, chance:0.0,
      minTime:10, maxTime:40, pointsMin:1, pointsMax:1,
      hMin:-180, hMax:-100, hMin2:750, hMax2:999 },
];