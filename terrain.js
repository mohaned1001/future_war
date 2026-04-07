// ─── ELEVATION ────────────────────────────────────────────────────────────────
function getElevation(v) {
    const nx = v.x*2, ny = v.y*2, nz = v.z*2;

    const combined    = fbm(nx,ny,nz,5,0.8)*0.8 + fbm(nx+5.2,ny-1.3,nz+2.1,3,1.5)*0.4;
    const connect     = fbm(nx*0.9+7.3, ny*0.9-4.1, nz*0.9+2.5, 3, 0.7);
    const blended     = combined*0.75 + connect*0.25;
    const landMask    = smoothstep(-0.5, 0.1, blended);
    let   base        = landMask*300 - (1-landMask)*250;

    const mMask       = smoothstep(0.22, 0.58, fbm(nx*1.5,ny*1.5,nz*1.5,3,1.0)) * landMask;
    const mountains   = ridgedNoise(nx+10,ny+10,nz+10,5,1.8) * 620 * mMask;

    const vMask       = smoothstep(-0.1, 0.4, fbm(nx-20,ny+20,nz,2,2.0)) * (1-mMask) * landMask;
    const valleys     = -vMask * 150;

    const detail      = fbm(nx,ny,nz,4,10.0) * 15 * landMask;
    let   elevation   = PLANET_RADIUS + base + mountains + valleys + detail;

    // Beach widening
    const h           = elevation - PLANET_RADIUS;
    const coastProx   = 1 - Math.abs(Math.max(-1, Math.min(1, h/120)));
    const beachFactor = smoothstep(0.1, 0.7, fbm(nx*0.7+30,ny*0.7-15,nz*0.7+8,3,0.6)) * coastProx * (1-mMask);
    return elevation - h * beachFactor * 0.75;
}

// ─── BIOME COLOR ──────────────────────────────────────────────────────────────
function getBiomeColor(h) {
    const c = new THREE.Color();
    if      (h < -180) c.setHex(0x081220);
    else if (h <    0) c.setHex(0x153050);
    else if (h <   80) c.setHex(0xe8d08a);
    else if (h <  150) c.setHex(0x355a20);
    else if (h <  350) c.setHex(0x4a6a35);
    else if (h <  550) c.setHex(0x5a554a);
    else if (h <  850) c.setHex(0x3a3a3a);
    else               c.setHex(0xeeeeee);
    return c;
}

// ─── PLANET MESH ─────────────────────────────────────────────────────────────
function buildPlanetMesh() {
    const H_MIN = -500, H_RANGE = 2000, LUT_SIZE = 4096;
    const lutData = new Uint8Array(LUT_SIZE * 4);
    for (let i = 0; i < LUT_SIZE; i++) {
        const c = getBiomeColor(H_MIN + (i/LUT_SIZE)*H_RANGE);
        lutData.set([c.r*255|0, c.g*255|0, c.b*255|0, 255], i*4);
    }
    const lut = new THREE.DataTexture(lutData, LUT_SIZE, 1, THREE.RGBAFormat);
    lut.magFilter = lut.minFilter = THREE.NearestFilter;
    lut.needsUpdate = true;

    const geom = new THREE.SphereGeometry(PLANET_RADIUS, 512, 512);
    const pos  = geom.attributes.position;
    const uvs  = [];
    const v    = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).normalize();
        const r = getElevation(v);
        pos.setXYZ(i, v.x*r, v.y*r, v.z*r);
        let h = r - PLANET_RADIUS;
        if (h >= 80 && h < 850) {
            const nx = v.x*2, ny = v.y*2, nz = v.z*2;
            h += (fbm(nx+3.7,ny-8.1,nz+1.4,3,1.2)*0.65 + fbm(nx-5.3,ny+2.6,nz-9.0,2,3.5)*0.35) * 280;
            h  = Math.max(80, Math.min(849, h));
        }
        uvs.push(Math.max(0, Math.min(1, (h-H_MIN)/H_RANGE)), 0.5);
    }

    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.computeVertexNormals();

    planet = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map:lut, roughness:1, metalness:0 }));
    sceneRoot.add(planet);
    raycastTargets.push(planet);
    return geom;
}

// ─── WATER & SHORE WAVES ──────────────────────────────────────────────────────
function buildWater(planetGeom) {
    sceneRoot.add(new THREE.Mesh(
        new THREE.SphereGeometry(PLANET_RADIUS, 128, 128),
        new THREE.MeshStandardMaterial({ color:0x1a4a6e, transparent:true, opacity:0.52, roughness:0.1, metalness:0.05, depthWrite:false })
    ));

    const posAttr = planetGeom.attributes.position;
    const v = new THREE.Vector3();
    const wavePool = [];
    const ringGeo  = new THREE.RingGeometry(1, 1.35, 32);

    for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i).normalize();
        const h = getElevation(v) - PLANET_RADIUS;
        if (h >= 1 && h <= 40 && Math.random() < 0.0018) {
            const mat  = new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false });
            const mesh = new THREE.Mesh(ringGeo, mat);
            mesh.position.copy(v.clone().multiplyScalar(PLANET_RADIUS + 5));
            mesh.lookAt(0, 0, 0);
            sceneRoot.add(mesh);
            wavePool.push({ mesh, phase: wavePool.length * 0.1 });
        }
    }
    window._wavePool = wavePool;
}

function updateWaves(time) {
    if (!window._wavePool) return;
    const t = time * 0.0008;
    window._wavePool.forEach(w => {
        const c = ((t + w.phase) % 1.0);
        w.mesh.scale.setScalar(80 + c * 200);
        w.mesh.material.opacity = c < 0.15 ? (c/0.15)*0.3 : (1-c)*0.3;
    });
}