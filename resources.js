// ─── HOTSPOTS ─────────────────────────────────────────────────────────────────
function makeHotspots(normal, count, spread) {
    const { right, fwd } = tangentFrame(normal);
    const hs = [normal.clone()];
    let attempts = 0;
    while (hs.length < count && attempts++ < 200) {
        const a = Math.random() * Math.PI * 2;
        const d = (0.3 + Math.random() * 0.7) * spread;
        const c = normal.clone().applyAxisAngle(
            right.clone().multiplyScalar(Math.cos(a)).add(fwd.clone().multiplyScalar(Math.sin(a))).normalize(), d
        ).normalize();
        if (!hs.some(e => c.angleTo(e) < 0.004)) hs.push(c);
    }
    return hs;
}

// ─── SHARED HEATMAP (electricity, metal, nuclear) ─────────────────────────────
function buildHeatmapMesh(normal, spread, hotspots, color) {
    const { right, fwd } = tangentFrame(normal);
    const half = spread * 1.8;
    const col  = new THREE.Color(color);
    const cr   = col.r*255|0, cg = col.g*255|0, cb = col.b*255|0;

    const cvs = document.createElement('canvas');
    cvs.width = cvs.height = 256;
    const ctx = cvs.getContext('2d');
    hotspots.forEach(hs => {
        const off = hs.clone().sub(normal.clone().multiplyScalar(hs.dot(normal)));
        const px  = (0.5 + off.dot(right)/(half*2)) * 256;
        const py  = (0.5 - off.dot(fwd)  /(half*2)) * 256;
        const r   = (0.20 + Math.random()*0.16) * 256;
        const g   = ctx.createRadialGradient(px,py,0,px,py,r);
        g.addColorStop(0,    `rgba(${cr},${cg},${cb},1.0)`);
        g.addColorStop(0.01,  `rgba(${cr},${cg},${cb},0.7)`);
        g.addColorStop(0.9, `rgba(${cr},${cg},${cb},0.15)`);
        g.addColorStop(1,    `rgba(${cr},${cg},${cb},0)`);
        ctx.fillStyle = g; ctx.fillRect(0,0,256,256);
    });

    const tex  = new THREE.CanvasTexture(cvs);
    const GRID = 32;
    const pos  = [], uvs = [], idx = [];
    for (let row = 0; row <= GRID; row++) for (let col2 = 0; col2 <= GRID; col2++) {
        const u  = col2/GRID, v = row/GRID;
        const lx = (u-.5)*2*half, lz = (v-.5)*2*half;
        const dir = right.clone().multiplyScalar(lx).add(fwd.clone().multiplyScalar(-lz));
        const len = dir.length();
        const sd  = len < 0.0001 ? normal.clone() : normal.clone().applyAxisAngle(dir.clone().normalize(), len).normalize();
        const pt  = sd.clone().multiplyScalar(getElevation(sd) + 55);
        pos.push(pt.x,pt.y,pt.z); uvs.push(u, 1-v);
    }
    for (let r = 0; r < GRID; r++) for (let c2 = 0; c2 < GRID; c2++) {
        const a=r*(GRID+1)+c2, b=a+1, c3=a+GRID+1, d=c3+1;
        idx.push(a,c3,b, b,c3,d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',       new THREE.Float32BufferAttribute(uvs,2));
    geo.setIndex(idx);
    return { mesh: new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        map:tex, transparent:true, depthWrite:false, depthTest:true, side:THREE.DoubleSide, alphaTest:0.01
    })), tex };
}

// ─── FUEL VISUALS ─────────────────────────────────────────────────────────────
function buildFuelVisuals(normal, spread, hs, objects) {
    // value 0.2=light/low resource, 0.9=dark/high resource
    const spotData = hs.map(n => {
        const value = 0.2 + Math.random() * 0.7;
        const t = (value - 0.2) / 0.7; // 0=lightest, 1=darkest
        return {
            norm: n,
            value,
            color: new THREE.Color(
                1.0  - t * 0.45,  // R: 1.0 (light) → 0.55 (dark)
                0.12 - t * 0.10,  // G: 0.12 → 0.02
                0.05 - t * 0.04   // B: 0.05 → 0.01
            )
        };
    });

    const { right, fwd } = tangentFrame(normal);
    const gradAngle = spread * 3.5;
    const GRAD_R = 0.286, SMOOTH = 2.0, TEX = 512;

    const cvs = document.createElement('canvas');
    cvs.width = cvs.height = TEX;
    const ctx = cvs.getContext('2d');
    const img = ctx.createImageData(TEX, TEX);
    const d   = img.data;

    for (let py = 0; py < TEX; py++) for (let px = 0; px < TEX; px++) {
        const lx  = (px/TEX-.5)*2*gradAngle, lz = (py/TEX-.5)*2*gradAngle;
        const dir = right.clone().multiplyScalar(lx).add(fwd.clone().multiplyScalar(-lz));
        const len = dir.length();
        const sd  = len < 0.0001 ? normal.clone() : normal.clone().applyAxisAngle(dir.clone().normalize(),len).normalize();
        let tw=0, r=0, g=0, b=0, mw=0;
        spotData.forEach(sp => {
            const nd = sd.angleTo(sp.norm) / (gradAngle*GRAD_R);
            if (nd < 1) {
                const w = Math.pow(1-nd*nd, SMOOTH);
                tw+=w; if(w>mw) mw=w;
                r+=sp.color.r*w; g+=sp.color.g*w; b+=sp.color.b*w;
            }
        });
        const i = (py*TEX+px)*4;
        if (tw > 0.001) {
            d[i]  =r/tw*255|0;
            d[i+1]=g/tw*255|0;
            d[i+2]=b/tw*255|0;
            // mw is 1.0 at spot center, 0.0 at edge
            // ring 1 (inner/smallest):  mw > 0.65 → cuts off quickly
            // ring 2 (middle):          mw > 0.25 → cuts off later
            // ring 3 (outer/biggest):   mw > 0.05 → cuts off last
            // opacity goes high→mid→low so inner is most solid
            d[i+3] = mw > 0.65 ? 220 : mw > 0.25 ? 140 : mw > 0.05 ? 55 : 0;
        }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cvs);

    const GRID=52; const pos=[],uvs=[],idx=[];
    for(let row=0;row<=GRID;row++) for(let col=0;col<=GRID;col++) {
        const u=col/GRID, v=row/GRID;
        const lx=(u-.5)*2*gradAngle, lz=(v-.5)*2*gradAngle;
        const dir=right.clone().multiplyScalar(lx).add(fwd.clone().multiplyScalar(-lz));
        const len=dir.length();
        const sd=len<0.0001?normal.clone():normal.clone().applyAxisAngle(dir.clone().normalize(),len).normalize();
        const pt=sd.clone().multiplyScalar(getElevation(sd)+35);
        pos.push(pt.x,pt.y,pt.z); uvs.push(u,1-v);
    }
    for(let r=0;r<GRID;r++) for(let c=0;c<GRID;c++) {
        const a=r*(GRID+1)+c,b=a+1,c2=a+GRID+1,d2=c2+1;
        idx.push(a,c2,b,b,c2,d2);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geo.setIndex(idx);
    const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({
        map:tex,transparent:true,depthWrite:false,depthTest:true,
        side:THREE.DoubleSide,alphaTest:0.01,
        polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4
    }));
    sceneRoot.add(mesh);
    objects.push({ type:'heatmap', obj:mesh, tex });

    spotData.forEach(sp => {
        const bubble = new THREE.Mesh(
            new THREE.IcosahedronGeometry(1,3),
            new THREE.MeshStandardMaterial({ color:sp.color, roughness:1, metalness:0, transparent:true, opacity:0.9, depthWrite:false })
        );
        bubble.position.copy(sp.norm.clone().multiplyScalar(getElevation(sp.norm)+50));
        sceneRoot.add(bubble);
        objects.push({ type:'fuelBubble', obj:bubble, norm:sp.norm, color:sp.color,
            bd:{ phase:'wait', timer:Math.random()*.6, growTime:.3+Math.random()*.5,
                 waitTime:.1+Math.random()*.6, minSize:4+Math.random()*8, maxSize:20+Math.random()*40 }
        });

        const DROP_COUNT = 3 + Math.floor(Math.random() * 3);
        for (let di = 0; di < DROP_COUNT; di++) {
            const drop = new THREE.Mesh(
                new THREE.SphereGeometry(1, 5, 5),
                new THREE.MeshStandardMaterial({
                    color:sp.color, roughness:1, metalness:0,
                    transparent:true, opacity:0.85, depthWrite:false
                })
            );
            drop.scale.setScalar(0);
            drop.position.copy(sp.norm.clone().multiplyScalar(getElevation(sp.norm)+50));
            sceneRoot.add(drop);
            objects.push({
                type:'fuelDrop', obj:drop, norm:sp.norm,
                dd:{
                    phase:'wait', timer:Math.random()*1.0,
                    waitTime:0.3+Math.random()*1.0,
                    size:2+Math.random()*5,
                    dir:tangentFrame(sp.norm).right.clone()
                        .applyAxisAngle(sp.norm, Math.random()*Math.PI*2).normalize(),
                    progress:0
                }
            });
        }
    });
}

// ─── PER-TYPE VISUALS ─────────────────────────────────────────────────────────
function buildElectricityVisuals(normal, spread, hs, objects) {
    const { mesh, tex } = buildHeatmapMesh(normal, spread, hs, 0xffee00);
    sceneRoot.add(mesh); objects.push({ type:'heatmap', obj:mesh, tex });
    hs.forEach(hn => {
        const { right: t1, fwd: t2 } = tangentFrame(hn);
        const bv = []; let cur = hn.clone().multiplyScalar(getElevation(hn)+50);
        for (let s=0;s<=6;s++) {
            bv.push(cur.x,cur.y,cur.z);
            const j=(Math.random()-.5)*120;
            cur=cur.clone().add(hn.clone().multiplyScalar(120)).add(t1.clone().multiplyScalar(j)).add(t2.clone().multiplyScalar((Math.random()-.5)*120));
        }
        const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(bv,3));
        const bolt=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xffff44,transparent:true,opacity:0.9}));
        sceneRoot.add(bolt); objects.push({type:'bolt',obj:bolt,phase:Math.random()*Math.PI*2});
    });
}

function buildMetalVisuals(normal, spread, hs, objects) {
    const { mesh, tex } = buildHeatmapMesh(normal, spread, hs, 0xaaddff);
    sceneRoot.add(mesh); objects.push({ type:'heatmap', obj:mesh, tex });
    hs.forEach(hn => {
        const crystal = new THREE.Mesh(
            new THREE.OctahedronGeometry(55,0),
            new THREE.MeshStandardMaterial({color:0xaaddff,metalness:0.9,roughness:0.1,transparent:true,opacity:0.85})
        );
        crystal.position.copy(hn.clone().multiplyScalar(getElevation(hn)+40));
        crystal.lookAt(0,0,0); crystal.rotateX(Math.PI/2); crystal.scale.y=2.2;
        sceneRoot.add(crystal); objects.push({type:'crystal',obj:crystal,phase:Math.random()*Math.PI*2});
    });
}

function buildNuclearVisuals(normal, spread, hs, objects) {
    const { mesh, tex } = buildHeatmapMesh(normal, spread, hs, 0x44ff88);
    sceneRoot.add(mesh); objects.push({ type:'heatmap', obj:mesh, tex });
    hs.forEach(hn => {
        const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(18,35,800,6,1,true),
            new THREE.MeshBasicMaterial({color:0x44ff88,transparent:true,opacity:0.55,side:THREE.DoubleSide,depthWrite:false})
        );
        beam.position.copy(hn.clone().multiplyScalar(getElevation(hn)+430));
        beam.lookAt(0,0,0); beam.rotateX(Math.PI/2);
        sceneRoot.add(beam); objects.push({type:'beam',obj:beam,phase:Math.random()*Math.PI*2});
    });
}

// ─── CREATE RESOURCE SPAWN ────────────────────────────────────────────────────
function createResourceSpot(normal, res, duration) {
    const spread  = 0.0092 + Math.random()*0.0173;
    const hs      = makeHotspots(normal, res.pointsMin + Math.floor(Math.random()*(res.pointsMax-res.pointsMin+1)), spread);
    const objects = [];

    if      (res.id==='a') buildFuelVisuals(normal, spread, hs, objects);
    else if (res.id==='b') buildElectricityVisuals(normal, spread, hs, objects);
    else if (res.id==='c') buildMetalVisuals(normal, spread, hs, objects);
    else if (res.id==='d') buildNuclearVisuals(normal, spread, hs, objects);

    const spawnData = { objects, res };
    resourceSpots.push(spawnData);
    if (duration !== Infinity) setTimeout(() => removeResourceSpot(spawnData), duration);
}

function removeResourceSpot(spawnData) {
    spawnData.objects.forEach(o => {
        sceneRoot.remove(o.obj);
        if (o.tex)          o.tex.dispose();
        if (o.obj.geometry) o.obj.geometry.dispose();
        if (o.obj.material) o.obj.material.dispose();
    });
    resourceSpots.splice(resourceSpots.indexOf(spawnData), 1);
}

// ─── SPAWN LOOP ───────────────────────────────────────────────────────────────
function trySpawnResource() {
    // Tuning mode — restored when each resource is finalised
}

// ─── ANIMATION ────────────────────────────────────────────────────────────────
function updateResourceAnimations(rT) {
    resourceSpots.forEach(s => s.objects.forEach(o => {
        if      (o.type==='fuelBubble') _animateBubble(o);
        else if (o.type==='fuelDrop')   _animateDrop(o);
        else if (o.type==='bolt')       o.obj.material.opacity = Math.random()>.35 ? 0.9 : 0;
        else if (o.type==='crystal')  { o.obj.rotateOnWorldAxis(o.obj.position.clone().normalize(),.012); o.obj.material.opacity=.6+Math.sin(rT*2+o.phase)*.25; }
        else if (o.type==='beam')       o.obj.material.opacity=.3+Math.abs(Math.sin(rT*1.5+o.phase))*.45;
    }));
}

function _animateBubble(o) {
    const b = o.bd; b.timer -= 0.016;
    const base = o.norm.clone().multiplyScalar(getElevation(o.norm)+50);
    if (b.phase==='wait') {
        o.obj.scale.setScalar(0);
        if (b.timer<=0) { b.phase='grow'; b.timer=b.growTime; }
    } else if (b.phase==='grow') {
        const t=1-b.timer/b.growTime, size=b.minSize+(b.maxSize-b.minSize)*t;
        o.obj.scale.setScalar(size);
        o.obj.position.copy(base.clone().add(o.norm.clone().multiplyScalar(size)));
        o.obj.material.opacity=.5+.3*(1-t);
        if (b.timer<=0) { b.phase='burst'; b.timer=0.12; }
    } else if (b.phase==='burst') {
        o.obj.scale.setScalar(b.maxSize*(1+(0.12-b.timer)/0.12*.4));
        o.obj.material.opacity=b.timer/0.12*.6;
        if (b.timer<=0) { b.phase='wait'; b.timer=b.waitTime*(0.5+Math.random()); o.obj.scale.setScalar(0); }
    }
}

function _animateDrop(o) {
    const dd = o.dd; dd.timer -= 0.016;
    const surfacePos = o.norm.clone().multiplyScalar(getElevation(o.norm)+50);
    const FLY_TIME = 0.3 + Math.random()*0.25;

    if (dd.phase==='wait') {
        o.obj.scale.setScalar(0);
        if (dd.timer<=0) { dd.phase='fly'; dd.timer=FLY_TIME; dd.totalTime=FLY_TIME; }
    } else if (dd.phase==='fly') {
        const t = 1 - dd.timer / dd.totalTime;
        const upArc   = Math.sin(t * Math.PI) * (60 + dd.size * 8);
        const outDist = t * (80 + dd.size * 12);
        o.obj.position.copy(
            surfacePos.clone()
                .add(o.norm.clone().multiplyScalar(upArc))
                .add(dd.dir.clone().multiplyScalar(outDist))
        );
        o.obj.scale.setScalar(dd.size * (1 - t * 0.4));
        o.obj.material.opacity = 0.85 * (1 - t * 0.5);
        if (dd.timer<=0) {
            dd.phase='wait'; dd.timer=dd.waitTime*(0.5+Math.random());
            dd.dir=tangentFrame(o.norm).right.clone().applyAxisAngle(o.norm,Math.random()*Math.PI*2).normalize();
            o.obj.scale.setScalar(0);
        }
    }
}

// ─── TEST SPOT (dev only) ─────────────────────────────────────────────────────
let _testSpotNormal = null, _testSpotData = null;

function spawnPermanentFuelSpot() {
    _testSpotNormal = new THREE.Vector3(0,0,1);
    for (let i=0;i<3600;i++) {
        const n=new THREE.Vector3(Math.sin(i/3600*Math.PI*2),0,Math.cos(i/3600*Math.PI*2)).normalize();
        if (getElevation(n)-PLANET_RADIUS>=10) { _testSpotNormal=n; break; }
    }
    respawnTestSpot();
}

function respawnTestSpot() {
    if (_testSpotData) { removeResourceSpot(_testSpotData); _testSpotData=null; }
    createResourceSpot(_testSpotNormal, RESOURCES.find(r=>r.id==='a'), Infinity);
    _testSpotData = resourceSpots[resourceSpots.length-1];
}