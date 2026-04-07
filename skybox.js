// ─── LIGHTING ─────────────────────────────────────────────────────────────────
function buildLighting() {
    scene.add(new THREE.AmbientLight(0x223344, 0.7));

    const sun  = new THREE.DirectionalLight(0xffecc0, 3.2);
    const moon = new THREE.DirectionalLight(0x8aaedd, 0.7);
    scene.add(sun); scene.add(moon);

    const sunMesh  = new THREE.Mesh(new THREE.SphereGeometry(8000,16,16),  new THREE.MeshBasicMaterial({ color:0xfffce8 }));
    const glowMesh = new THREE.Mesh(new THREE.SphereGeometry(14000,16,16), new THREE.MeshBasicMaterial({ color:0xffcc44, transparent:true, opacity:0.15 }));
    scene.add(sunMesh); scene.add(glowMesh);

    window._sun = { sun, moon, sunMesh, glowMesh };
}

function updateDayNightCycle(time) {
    const { sun, moon, sunMesh, glowMesh } = window._sun;
    const cycle = (time / 900000) * Math.PI * 2;
    const sx = Math.cos(cycle) * 520000;
    const sy = Math.sin(cycle * 0.25) * 120000;
    const sz = Math.sin(cycle) * 520000;
    sun.position.set(sx, sy, sz);
    moon.position.set(-sx, -sy, -sz);
    sunMesh.position.set(sx, sy, sz);
    glowMesh.position.set(sx, sy, sz);
    const warmth = Math.max(0, -sy/120000) * 0.18;
    sun.color.setRGB(1.0, 0.87 - warmth*0.05, 0.75 - warmth*0.15);
}

// ─── STARS ────────────────────────────────────────────────────────────────────
function buildStars() {
    scene.add(new THREE.Mesh(
        new THREE.SphereGeometry(600000, 32, 32),
        new THREE.MeshBasicMaterial({ color:0x000001, side:THREE.BackSide })
    ));
    const verts = [];
    for (let i = 0; i < 5000; i++) {
        const v = new THREE.Vector3(Math.random()-.5, Math.random()-.5, Math.random()-.5).normalize().multiplyScalar(580000);
        verts.push(v.x, v.y, v.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color:0xffffff, size:2, sizeAttenuation:false })));
}

// ─── BACKGROUND PLANETS ───────────────────────────────────────────────────────
const BG_PLANETS = [
    { dist:480000, size:18000, color:0x7a4a8a, x: 0.6, y: 0.3, z:-0.7 },
    { dist:520000, size:11000, color:0x3a6a5a, x:-0.8, y: 0.2, z:-0.5 },
    { dist:500000, size: 8000, color:0x8a6a3a, x: 0.2, y:-0.7, z:-0.6 },
    { dist:460000, size:14000, color:0x4a5a8a, x:-0.5, y: 0.6, z:-0.6 },
    { dist:540000, size: 6000, color:0x8a3a4a, x: 0.7, y:-0.4, z:-0.6 },
];

function buildBgPlanets() {
    BG_PLANETS.forEach(cfg => {
        const geo = new THREE.IcosahedronGeometry(cfg.size, 1);
        const pa  = geo.attributes.position;
        for (let i = 0; i < pa.count; i++) {
            const j = 0.08 + simplex.noise3D(pa.getX(i)*.0001, pa.getY(i)*.0001, pa.getZ(i)*.0001) * 0.12;
            pa.setXYZ(i, pa.getX(i)*(1+j), pa.getY(i)*(1+j*.7), pa.getZ(i)*(1+j));
        }
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color:cfg.color, roughness:1, metalness:0, flatShading:true }));
        mesh.position.copy(new THREE.Vector3(cfg.x, cfg.y, cfg.z).normalize().multiplyScalar(cfg.dist));
        scene.add(mesh);
    });
}

function buildSkybox() {
    buildLighting();
    buildStars();
    buildBgPlanets();
}