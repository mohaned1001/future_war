const units = [];
let selectedUnit = null;

// ─── SPAWN ────────────────────────────────────────────────────────────────────
const UNIT_DEFS = [
    { owner:'player', color:0x00ff00, type:'control' },
    { owner:'enemy',  color:0xff4444, type:'control' },
    { owner:'neutral',color:0xffcc00, type:'control' },
];

function spawnUnits() {
    UNIT_DEFS.forEach((def, i) => {
        const angle  = i * (Math.PI * 2 / UNIT_DEFS.length);
        const seed   = new THREE.Vector3(Math.cos(angle), 0.1, Math.sin(angle)).normalize();
        const normal = findFlatLandNear(seed, 600);
        const unit   = new Unit({ ...def, normal });
        unit.label   = createLabel(def.owner.toUpperCase(), 1, _ownerClass(def.owner), unit.mesh);
        units.push(unit);
        if (def.owner === 'player') selectedUnit = unit;
    });
    if (selectedUnit) selectedUnit.select();
}

// ─── UPDATE ───────────────────────────────────────────────────────────────────
function updateUnits() { units.forEach(u => u.update()); }

// ─── SELECTION & MOVEMENT ─────────────────────────────────────────────────────
function handleUnitClick(hitObject, hitPoint) {
    const clicked = units.find(u => u.mesh === hitObject || u.fill === hitObject);
    if (clicked) {
        if (selectedUnit && selectedUnit !== clicked) selectedUnit.deselect();
        clicked.select();
        selectedUnit = clicked;
        return;
    }
    if (selectedUnit && hitObject === planet) {
        selectedUnit.moveTo(hitPoint.clone().normalize());
        return;
    }
    if (selectedUnit) selectedUnit.deselect();
    selectedUnit = null;
}

// ─── TERRAIN HELPERS ─────────────────────────────────────────────────────────
function findFlatLandNear(targetNormal, samples) {
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < samples; i++) {
        const perp = new THREE.Vector3(Math.random()-.5, Math.random()-.5, Math.random()-.5)
            .cross(targetNormal).normalize();
        const c = targetNormal.clone().applyAxisAngle(perp, Math.random() * 0.55).normalize();
        const h = getElevation(c) - PLANET_RADIUS;
        if (h < 80 || h > 480) continue;
        let variance = 0;
        for (let j = 0; j < 4; j++) {
            const p = new THREE.Vector3(Math.cos(j*Math.PI*.5), 0, Math.sin(j*Math.PI*.5)).normalize();
            const d = getElevation(c.clone().applyAxisAngle(p, 0.012).normalize()) - getElevation(c);
            variance += d * d;
        }
        const score = 1000 - variance*.001 - Math.abs(h-200)*.5;
        if (score > bestScore) { bestScore = score; best = c; }
    }
    return best || targetNormal.clone();
}

// ─── PROJECTED DECALS ─────────────────────────────────────────────────────────
function makeProjectedCircle(centerNormal, radiusAngle, color, segments) {
    const { right, fwd } = tangentFrame(centerNormal);
    const pts = [];
    for (let i = 0; i <= segments; i++) {
        const a  = (i/segments) * Math.PI * 2;
        const sd = centerNormal.clone().applyAxisAngle(
            right.clone().multiplyScalar(Math.cos(a)).add(fwd.clone().multiplyScalar(Math.sin(a))).normalize(),
            radiusAngle
        ).normalize();
        pts.push(sd.clone().multiplyScalar(getElevation(sd) + 30));
    }
    return new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color, transparent:true, opacity:0.85, depthTest:true, depthWrite:false })
    );
}

function makeProjectedFill(centerNormal, radiusAngle, color, segments) {
    const { right, fwd } = tangentFrame(centerNormal);
    const RINGS = 12;
    const pos   = [], idx = [];

    const cp = centerNormal.clone().multiplyScalar(getElevation(centerNormal) + 55);
    pos.push(cp.x, cp.y, cp.z);

    const ringStart = [0];
    for (let ri = 1; ri <= RINGS; ri++) {
        ringStart[ri] = pos.length / 3;
        for (let si = 0; si < segments; si++) {
            const a  = (si/segments) * Math.PI * 2;
            const sd = centerNormal.clone().applyAxisAngle(
                right.clone().multiplyScalar(Math.cos(a)).add(fwd.clone().multiplyScalar(Math.sin(a))).normalize(),
                radiusAngle * ri / RINGS
            ).normalize();
            const pt = sd.clone().multiplyScalar(getElevation(sd) + 55);
            pos.push(pt.x, pt.y, pt.z);
        }
    }

    for (let si = 0; si < segments; si++)
        idx.push(0, ringStart[1]+si, ringStart[1]+(si+1)%segments);

    for (let ri = 1; ri < RINGS; ri++) for (let si = 0; si < segments; si++) {
        const a=ringStart[ri]+si, b=ringStart[ri]+(si+1)%segments;
        const c=ringStart[ri+1]+si, d=ringStart[ri+1]+(si+1)%segments;
        idx.push(a,c,b, b,c,d);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: new THREE.Color(color), transparent:true, opacity:0.35,
        side:THREE.DoubleSide, depthWrite:false, depthTest:true
    }));
}

// ─── UTILS ────────────────────────────────────────────────────────────────────
function tangentFrame(normal) {
    const tmp = new THREE.Vector3(1,0,0);
    if (Math.abs(normal.dot(tmp)) > 0.9) tmp.set(0,1,0);
    const right = tmp.clone().cross(normal).normalize();
    const fwd   = normal.clone().cross(right).normalize();
    return { right, fwd };
}

function _ownerClass(owner) {
    return owner === 'player' ? 'ally' : owner === 'enemy' ? 'enemy' : 'neutral';
}