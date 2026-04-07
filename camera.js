function buildCamera() {
    camera = new THREE.PerspectiveCamera(45, window.innerWidth/window.innerHeight, 100, 1000000);
    camera.position.set(0, 0, PLANET_RADIUS * 2.8);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.zoomSpeed     = 0.4;
    controls.minDistance   = PLANET_RADIUS + 1500;
    controls.maxDistance   = PLANET_RADIUS * 12;
    controls.enableRotate  = false;

    let isDragging = false, lastX = 0, lastY = 0, lon = 0, lat = 0;

    function applyRotation() {
        const d = camera.position.length();
        camera.position.set(
            d * Math.cos(lat) * Math.sin(lon),
            d * Math.sin(lat),
            d * Math.cos(lat) * Math.cos(lon)
        );
        camera.up.set(0, 1, 0);
        camera.lookAt(0, 0, 0);
    }

    renderer.domElement.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        isDragging = true; lastX = e.clientX; lastY = e.clientY;
    });
    renderer.domElement.addEventListener('pointermove', e => {
        if (!isDragging) return;
        lon -= (e.clientX - lastX) * 0.00125;
        lat += (e.clientY - lastY) * 0.00125;
        lat  = Math.max(-Math.PI * 0.48, Math.min(Math.PI * 0.48, lat));
        lastX = e.clientX; lastY = e.clientY;
        applyRotation();
    });
    renderer.domElement.addEventListener('pointerup',    () => isDragging = false);
    renderer.domElement.addEventListener('pointerleave', () => isDragging = false);

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}