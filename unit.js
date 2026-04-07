class Unit {
    constructor({ owner, color, normal, type = 'control' }) {
        this.owner  = owner;
        this.color  = color;
        this.type   = type;
        this.normal = normal.clone();
        this.targetNormal = null;
        this.isSelected   = false;

        this.mesh      = this._buildMesh();
        this.border    = null;
        this.fill      = null;
        this.selectBox = null;
        this.label     = null;

        this._placeMesh();
        this._buildBorder();
    }

    // ── Mesh ──────────────────────────────────────────────────────────────────
    _buildMesh() {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(200, 400, 200),
            new THREE.MeshStandardMaterial({ color: this.color, roughness: 1, metalness: 0 })
        );
        sceneRoot.add(mesh);
        raycastTargets.push(mesh);
        return mesh;
    }

    _placeMesh() {
        const r = getElevation(this.normal);
        this.mesh.position.copy(this.normal.clone().multiplyScalar(r + 200));
        this.mesh.lookAt(0, 0, 0);
        this.mesh.rotateX(Math.PI / 2);
    }

    // ── Border ────────────────────────────────────────────────────────────────
    _buildBorder() {
        const angle = BORDER_VISUAL_RADIUS / PLANET_RADIUS;
        this.fill    = makeProjectedFill(this.normal, angle, this.color, 64);
        this.border  = makeProjectedCircle(this.normal, angle, this.color, 64);
        this.border.material.opacity = 0.9;
        sceneRoot.add(this.fill);
        sceneRoot.add(this.border);
    }

    _rebuildBorder() {
        sceneRoot.remove(this.fill);
        sceneRoot.remove(this.border);
        this._buildBorder();
    }

    // ── Selection ─────────────────────────────────────────────────────────────
    select() {
        this.isSelected = true;
        if (!this.selectBox) {
            this.selectBox = new THREE.LineSegments(
                new THREE.EdgesGeometry(new THREE.BoxGeometry(240, 440, 240)),
                new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 4, depthTest: false })
            );
            sceneRoot.add(this.selectBox);
        }
        this.selectBox.visible = true;
    }

    deselect() {
        this.isSelected = false;
        if (this.selectBox) this.selectBox.visible = false;
    }

    // ── Movement ─────────────────────────────────────────────────────────────
    moveTo(normal) { this.targetNormal = normal.clone(); }

    update() {
        if (this.targetNormal) this._stepMovement();
        if (this.selectBox) {
            this.selectBox.position.copy(this.mesh.position);
            this.selectBox.rotation.copy(this.mesh.rotation);
        }
    }

    _stepMovement() {
        const SPEED = 0.002;
        if (this.normal.distanceTo(this.targetNormal) > SPEED) {
            this.normal.add(
                this.targetNormal.clone().sub(this.normal).setLength(SPEED)
            ).normalize();
        } else {
            this.normal.copy(this.targetNormal);
            this.targetNormal = null;
        }
        this._placeMesh();
        this._rebuildBorder();
    }
}