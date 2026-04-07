function init() {
    scene     = new THREE.Scene();
    sceneRoot = scene;
    uiLayer   = document.getElementById('ui-layer');

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    document.body.appendChild(renderer.domElement);

    buildCamera();
    buildSkybox();

    const planetGeom = buildPlanetMesh();
    buildWater(planetGeom);

    buildMouseMarker();
    setupInputHandlers();

    spawnUnits();
    spawnProps();
    spawnPermanentFuelSpot();
    setInterval(trySpawnResource, 5000);

    animate();
}

function animate(time = 0) {
    requestAnimationFrame(animate);
    controls.update();

    updateUnits();
    updateDayNightCycle(time);
    updateMouseMarker(time);
    updateLabels();
    updateResourceAnimations(time * 0.001);
    updateWaves(time);

    renderer.render(scene, camera);
}

window.onload = init;