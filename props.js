// ─── PROP SPAWNER ─────────────────────────────────────────────────────────────
const PROP_DEFS = [
    { name:'bigRock',   hMin:350,  hMax:849,  build:()=>buildRock(2.1,0.35,0.7),  colors:[0x6a6258,0x7a7068,0x5a5248], sMin:18,  sMax:51  },
    { name:'smallRock', hMin:80,   hMax:549,  build:()=>buildRock(3.0,0.20,0.6),  colors:[0x7a7268,0x6e6860,0x8a8278], sMin:36,  sMax:110 },
    { name:'tree',      hMin:80,   hMax:349,  build:buildTree,                    colors:[0x2d5a1b,0x3a6e22,0x224812], sMin:200, sMax:480 },
    { name:'bush',      hMin:60,   hMax:250,  build:buildBush,                    colors:[0x2a5018,0x3a6020,0x1e3c12], sMin:72,  sMax:200 },
    { name:'grass',     hMin:80,   hMax:200,  build:buildGrass,                   colors:[0x4a7a28,0x5a8a30,0x3a6020], sMin:60,  sMax:140 },
    { name:'seaweed',   hMin:-180, hMax:-20,  build:buildSeaweed,                 colors:[0x1a6b3a,0x0f5530,0x246040], sMin:100, sMax:280, doubleSide:true },
    { name:'coral',     hMin:-180, hMax:-10,  build:buildCoral,                   colors:[0xe05a30,0xd04878,0xe08020,0x30b0c0], sMin:80, sMax:240 },
];

function spawnProps() {
    const SAMPLES = 80000, CHANCE = 0.07;
    const perType = Math.floor(SAMPLES / PROP_DEFS.length);

    PROP_DEFS.forEach(def => {
        const geoResult = def.build();
        const geos      = Array.isArray(geoResult) ? geoResult : [geoResult];
        const colorSets = Array.isArray(geoResult) ? [[0x5c3a1e,0x6b4423,0x4a2e14], def.colors] : [def.colors];
        const matrices  = [], cols = [];

        for (let i = 0; i < perType; i++) {
            if (Math.random() > CHANCE) continue;
            const n = new THREE.Vector3(Math.random()-.5, Math.random()-.5, Math.random()-.5).normalize();
            const h = getElevation(n) - PLANET_RADIUS;
            if (h < def.hMin || h > def.hMax) continue;
            matrices.push(propMatrix(n, def.sMin + Math.random()*(def.sMax-def.sMin)));
            cols.push(def.colors[Math.floor(Math.random()*def.colors.length)]);
        }
        if (!matrices.length) return;

        geos.forEach((geo, gi) => {
            const palette = colorSets[gi] || def.colors;
            const mesh    = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({
                roughness:1, metalness:0, side: def.doubleSide ? THREE.DoubleSide : THREE.FrontSide
            }), matrices.length);
            matrices.forEach((m, idx) => {
                mesh.setMatrixAt(idx, m);
                mesh.setColorAt(idx, new THREE.Color(palette[Math.floor(Math.random()*palette.length)]));
            });
            mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
            sceneRoot.add(mesh);
        });
    });
}

function propMatrix(normal, scale) {
    const y = normal.clone();
    let   x = new THREE.Vector3(1,0,0);
    if (Math.abs(y.dot(x)) > 0.9) x.set(0,0,1);
    const z   = x.clone().cross(y).normalize();
    x.crossVectors(y, z).normalize();
    const spin = Math.random() * Math.PI * 2;
    const cos  = Math.cos(spin), sin = Math.sin(spin);
    const xs   = x.clone().multiplyScalar(cos).add(z.clone().multiplyScalar(-sin));
    const zs   = x.clone().multiplyScalar(sin).add(z.clone().multiplyScalar(cos));
    const p    = normal.clone().multiplyScalar(getElevation(normal) + 2);
    return new THREE.Matrix4().set(
        xs.x*scale, y.x*scale, zs.x*scale, p.x,
        xs.y*scale, y.y*scale, zs.y*scale, p.y,
        xs.z*scale, y.z*scale, zs.z*scale, p.z,
        0,0,0,1
    );
}

// ─── GEOMETRY BUILDERS ────────────────────────────────────────────────────────
function buildRock(freq, amp, yScale) {
    const g = new THREE.DodecahedronGeometry(1, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const n = 1 + simplex.noise3D(p.getX(i)*freq, p.getY(i)*freq, p.getZ(i)*freq) * amp;
        p.setXYZ(i, p.getX(i)*n, p.getY(i)*n*yScale, p.getZ(i)*n);
    }
    g.computeVertexNormals(); return g;
}

function buildTree() {
    const tv=[], ti=[], ts=7, tr=0.11;
    for (let i=0;i<ts;i++) { const a=(i/ts)*Math.PI*2; tv.push(Math.cos(a)*tr,0,Math.sin(a)*tr, Math.cos(a)*tr,.58,Math.sin(a)*tr); }
    for (let i=0;i<ts;i++) { const a=i*2,b=(i+1)%ts*2; ti.push(a,a+1,b, b,a+1,b+1); }
    const bc=tv.length/3; tv.push(0,0,0);   for(let i=0;i<ts;i++) ti.push(bc,(i+1)%ts*2,i*2);
    const tc=tv.length/3; tv.push(0,.58,0); for(let i=0;i<ts;i++) ti.push(tc,i*2+1,(i+1)%ts*2+1);
    const trunk = geoFrom(tv,ti);

    const cv=[], ci=[], cs=9;
    for(let i=0;i<cs;i++) { const a=(i/cs)*Math.PI*2; cv.push(Math.cos(a)*.58,.42,Math.sin(a)*.58); }
    const apex=cv.length/3; cv.push(0,1.58,0);
    const base=cv.length/3; cv.push(0,.42,0);
    for(let i=0;i<cs;i++) { ci.push(i,apex,(i+1)%cs); ci.push(base,(i+1)%cs,i); }
    return [trunk, geoFrom(cv,ci)];
}

function buildBush() {
    const v=[], idx=[];
    [[0,.3,0,.38],[.28,.22,0,.28],[-.28,.22,0,.28],[0,.22,.28,.26],[0,.22,-.28,.26]].forEach(([ox,oy,oz,r]) => {
        const segs=5, base=v.length/3;
        for(let la=0;la<=segs;la++) for(let lo=0;lo<=segs;lo++) {
            const phi=(la/segs)*Math.PI, th=(lo/segs)*Math.PI*2;
            v.push(ox+Math.sin(phi)*Math.cos(th)*r, oy+Math.cos(phi)*r, oz+Math.sin(phi)*Math.sin(th)*r);
        }
        for(let la=0;la<segs;la++) for(let lo=0;lo<segs;lo++) {
            const a=base+la*(segs+1)+lo, b=a+1, c=a+segs+1, d=c+1;
            idx.push(a,b,c, b,d,c);
        }
    });
    return geoFrom(v, idx);
}

function buildGrass() {
    const v=[], idx=[];
    for(let i=0;i<3;i++) {
        const a=(i/3)*Math.PI, c=Math.cos(a)*.06, s=Math.sin(a)*.06, b=v.length/3;
        v.push(-c,0,-s, c,0,s, c*.3,.9,s*.3, -c*.3,.9,-s*.3);
        idx.push(b,b+1,b+2, b,b+2,b+3, b+2,b+1,b, b+3,b+2,b);
    }
    return geoFrom(v, idx);
}

function buildSeaweed() {
    const v=[], idx=[];
    for(let b=0;b<3;b++) {
        const a=(b/3)*Math.PI*2, ox=Math.cos(a)*.12, oz=Math.sin(a)*.12, base=v.length/3;
        for(let i=0;i<=6;i++) {
            const t=i/6, wave=Math.sin(t*Math.PI*1.5)*.1;
            v.push(ox-.09+wave,t,oz, ox+.09+wave,t,oz);
            if(i<6) { const r=base+i*2; idx.push(r,r+2,r+1, r+1,r+2,r+3); }
        }
    }
    return geoFrom(v, idx);
}

function buildCoral() {
    const v=[], idx=[];
    for(let b=0;b<5;b++) {
        const a=(b/5)*Math.PI*2, ox=Math.cos(a)*.2, oz=Math.sin(a)*.2, h=.45+(b%3)*.2, base=v.length/3;
        for(let i=0;i<=4;i++) {
            const t=i/4, y=t*h, r=.08*(1-t*.5);
            for(let j=0;j<5;j++) { const ja=(j/5)*Math.PI*2; v.push(ox+Math.cos(ja)*r,y,oz+Math.sin(ja)*r); }
            if(i<4) for(let j=0;j<5;j++) {
                const r0=base+i*5+j, r1=base+i*5+(j+1)%5, r2=base+(i+1)*5+j, r3=base+(i+1)*5+(j+1)%5;
                idx.push(r0,r1,r2, r1,r3,r2);
            }
        }
    }
    return geoFrom(v, idx);
}

// ─── HELPER ───────────────────────────────────────────────────────────────────
function geoFrom(verts, indices) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
}