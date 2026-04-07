// ─── LABELS ───────────────────────────────────────────────────────────────────
function createLabel(text, level, ownerClass, mesh) {
    const div = document.createElement('div');
    div.className = 'label';
    div.innerHTML = `<div class="icon ${ownerClass}"></div><span>${text} [Lvl ${level}]</span>`;
    uiLayer.appendChild(div);
    return { element: div, mesh };
}

function updateLabels() {
    const wp = new THREE.Vector3();
    labels.forEach(l => {
        l.mesh.getWorldPosition(wp);
        const v   = wp.clone().project(camera);
        const dot = wp.clone().sub(camera.position).normalize().dot(wp.clone().normalize());
        if (v.z > 1 || dot > 0) {
            l.element.style.display = 'none';
        } else {
            l.element.style.display = 'flex';
            l.element.style.left = `${(v.x*.5+.5) * window.innerWidth}px`;
            l.element.style.top  = `${(v.y*-.5+.5) * window.innerHeight - 15}px`;
        }
    });
}

// ─── MOUSE MARKER ─────────────────────────────────────────────────────────────
function buildMouseMarker() {
    mouseMarker = new THREE.Mesh(
        new THREE.RingGeometry(120, 150, 32),
        new THREE.MeshBasicMaterial({ color:0xffffff, side:THREE.DoubleSide, depthTest:false })
    );
    mouseMarker.visible = false;
    sceneRoot.add(mouseMarker);
}

function updateMouseMarker(time) {
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(raycastTargets, false);
    if (!hits.length) { mouseMarker.visible = false; return; }
    const hit = hits[0];
    mouseMarker.visible = true;
    mouseMarker.position.copy(hit.point).add(hit.point.clone().normalize().multiplyScalar(50));
    mouseMarker.lookAt(0, 0, 0);
    const onUnit = units.some(u => u.mesh === hit.object);
    mouseMarker.material.color.set(onUnit ? 0x00ff00 : 0xffffff);
    const s = onUnit ? 1.1 + Math.sin(time*.005)*.2 : 1;
    mouseMarker.scale.set(s, s, s);
}

// ─── INPUT ────────────────────────────────────────────────────────────────────
function setupInputHandlers() {
    const updateMouse = e => {
        mouse.x =  (e.clientX / window.innerWidth)  * 2 - 1;
        mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    window.addEventListener('pointermove', updateMouse);
    window.addEventListener('pointerdown', e => {
        updateMouse(e);
        pointerDownPos.set(e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', e => {
        if (e.button === 2) return;
        if (e.target.tagName === 'BUTTON') return;
        if (pointerDownPos.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) >= 5) return;
        raycaster.setFromCamera(mouse, camera);
        const hits = raycaster.intersectObjects(raycastTargets, false);
        if (hits.length) handleUnitClick(hits[0].object, hits[0].point);
    });
    window.addEventListener('contextmenu', e => e.preventDefault());
}