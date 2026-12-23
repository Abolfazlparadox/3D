import * as THREE from 'three';
import { PlasmaShader, LaserBeamShader } from './shaders.js';

export class ChronoScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06070a); // Deep obsidian void
    this.scene.fog = new THREE.FogExp2(0x06070a, 0.035);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 0.8, 6.2);
    this.cameraTarget = new THREE.Vector3(0.5, 0, 0);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // State
    this.currentMode = 'titanium';
    this.progress = 0;
    this.smoothProgress = 0;
    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.lastTime = performance.now();
    this.isUserOrbiting = false;
    this.orbitRotation = { x: 0, y: 0 };
    this.warpActive = false;
    this.warpStartTime = 0;

    // Component references
    this.deviceGroup = new THREE.Group();
    this.deviceGroup.position.set(0.6, 0, 0);
    this.scene.add(this.deviceGroup);

    this.shells = [];
    this.gimbals = [];
    this.coils = [];
    this.fins = [];
    this.lasers = [];
    this.materialsList = [];
    this.trackingAnchors = {
      shell: new THREE.Object3D(),
      coil: new THREE.Object3D(),
      core: new THREE.Object3D()
    };

    // Build the 3D scene
    this.setupLighting();
    this.buildEnvironment();
    this.buildDevice();
    this.buildParticleVortex();
    this.setupEventListeners();

    // Start continuous 60fps render loop
    this.startLoop();
  }

  setupLighting() {
    // Ambient base - balanced cool slate
    this.ambientLight = new THREE.AmbientLight(0x2a364f, 3.2);
    this.scene.add(this.ambientLight);

    // Front Light (directly lights up the metallic shells)
    this.frontLight = new THREE.DirectionalLight(0xffffff, 3.0);
    this.frontLight.position.set(0, 3, 7);
    this.scene.add(this.frontLight);

    // Key Light - Cold Electric Cyan
    this.keyLight = new THREE.DirectionalLight(0x00f0ff, 4.5);
    this.keyLight.position.set(6, 6, 6);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.scene.add(this.keyLight);

    // Rim Light - Hot Magenta
    this.rimLight = new THREE.DirectionalLight(0xff0066, 3.8);
    this.rimLight.position.set(-6, -3, -5);
    this.scene.add(this.rimLight);

    // Central Point Light inside the singularity
    this.coreLight = new THREE.PointLight(0x00f0ff, 6.0, 18, 1.8);
    this.coreLight.position.set(0, 0, 0);
    this.deviceGroup.add(this.coreLight);
  }

  buildEnvironment() {
    // Background depth grid floor
    const gridHelper = new THREE.GridHelper(40, 50, 0x00f0ff, 0x162238);
    gridHelper.position.y = -3.2;
    gridHelper.material.opacity = 0.22;
    gridHelper.material.transparent = true;
    this.scene.add(gridHelper);

    // Holographic floor concentric rings
    for (let r = 2; r <= 10; r += 2.5) {
      const ringGeo = new THREE.RingGeometry(r - 0.03, r, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        opacity: 0.14 - r * 0.012,
        transparent: true,
        side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -3.18;
      this.scene.add(ring);
    }
  }

  buildDevice() {
    // Master Materials
    this.titaniumMat = new THREE.MeshStandardMaterial({
      color: 0x222834,
      metalness: 0.92,
      roughness: 0.22,
      envMapIntensity: 1.6,
      side: THREE.DoubleSide
    });

    this.accentCyanMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00b4d8,
      emissiveIntensity: 0.95,
      metalness: 0.8,
      roughness: 0.2
    });

    this.goldMetalMat = new THREE.MeshStandardMaterial({
      color: 0xe5a93c,
      metalness: 0.94,
      roughness: 0.18
    });

    this.copperCoilMat = new THREE.MeshStandardMaterial({
      color: 0xd97736,
      metalness: 0.92,
      roughness: 0.25
    });

    this.darkAlloyMat = new THREE.MeshStandardMaterial({
      color: 0x12151c,
      metalness: 0.88,
      roughness: 0.35
    });

    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.85,
      opacity: 1,
      transparent: true,
      roughness: 0.08,
      ior: 1.5,
      thickness: 1.2
    });

    this.materialsList.push(
      this.titaniumMat,
      this.accentCyanMat,
      this.goldMetalMat,
      this.copperCoilMat,
      this.darkAlloyMat,
      this.glassMat
    );

    // ==========================================
    // 1. OUTER ARMOR SHELL (6 Curved Petals)
    // ==========================================
    this.shellGroup = new THREE.Group();
    this.deviceGroup.add(this.shellGroup);

    // Shell petal geometry: curved spherical segment
    const petalGeo = new THREE.SphereGeometry(
      1.75,
      32,
      16,
      -Math.PI * 0.22,
      Math.PI * 0.44,
      Math.PI * 0.15,
      Math.PI * 0.35
    );

    // 6 petal quadrants (3 top hemisphere, 3 bottom hemisphere)
    for (let i = 0; i < 6; i++) {
      const petalGroup = new THREE.Group();
      const isTop = i < 3;
      const angle = (i % 3) * ((Math.PI * 2) / 3);

      const plate = new THREE.Mesh(petalGeo, this.titaniumMat);
      plate.castShadow = true;
      plate.receiveShadow = true;
      petalGroup.add(plate);

      // Emissive edge bezel hugging the spherical shell arc
      const rimGeo = new THREE.TorusGeometry(
        1.755 * Math.sin(Math.PI * 0.5),
        0.022,
        10,
        32,
        Math.PI * 0.44
      );
      const rim = new THREE.Mesh(rimGeo, this.accentCyanMat);
      rim.rotation.x = Math.PI / 2;
      rim.rotation.z = -Math.PI * 0.22;
      petalGroup.add(rim);

      // Subtle wireframe edge trim matching the petal curvature
      const edgeGeo = new THREE.EdgesGeometry(petalGeo, 18);
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.42
      });
      const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
      edgeLines.scale.setScalar(1.004);
      petalGroup.add(edgeLines);

      // Micro heatsink vents
      for (let v = -1; v <= 1; v++) {
        const ventGeo = new THREE.BoxGeometry(0.24, 0.035, 0.06);
        const vent = new THREE.Mesh(ventGeo, this.darkAlloyMat);
        vent.position.set(v * 0.28, 0.7, 1.25);
        vent.rotation.set(0.3, 0, 0);
        petalGroup.add(vent);
      }

      // Orientation & explosion normal vector
      petalGroup.rotation.y = angle;
      if (!isTop) {
        petalGroup.rotation.z = Math.PI;
        petalGroup.rotation.y = angle + Math.PI / 3;
      }

      const explodeDir = new THREE.Vector3(
        Math.cos(angle) * 1.2,
        isTop ? 0.9 : -0.9,
        Math.sin(angle) * 1.2
      ).normalize();

      petalGroup.userData = {
        basePos: new THREE.Vector3(0, 0, 0),
        explodeDir: explodeDir,
        name: `SHELL PETAL ${i + 1}`
      };

      this.shells.push(petalGroup);
      this.shellGroup.add(petalGroup);

      if (i === 0) {
        petalGroup.add(this.trackingAnchors.shell);
        this.trackingAnchors.shell.position.set(0, 0.8, 1.4);
      }
    }

    // ==========================================
    // 2. COUNTER-ROTATING AEROSPACE GIMBALS
    // ==========================================
    this.gimbalGroup = new THREE.Group();
    this.deviceGroup.add(this.gimbalGroup);

    // Outer Ring (Titanium with gear notches)
    const outerRingGeo = new THREE.TorusGeometry(1.65, 0.075, 16, 64);
    this.gimbalOuter = new THREE.Mesh(outerRingGeo, this.titaniumMat);
    this.gimbalGroup.add(this.gimbalOuter);

    // Gear teeth on outer ring
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const toothGeo = new THREE.BoxGeometry(0.06, 0.1, 0.04);
      const tooth = new THREE.Mesh(toothGeo, this.goldMetalMat);
      tooth.position.set(Math.cos(angle) * 1.74, Math.sin(angle) * 1.74, 0);
      tooth.rotation.z = angle;
      this.gimbalOuter.add(tooth);
    }

    // Inner Ring (Gold alloy perpendicular)
    const innerRingGeo = new THREE.TorusGeometry(1.45, 0.06, 16, 64);
    this.gimbalInner = new THREE.Mesh(innerRingGeo, this.goldMetalMat);
    this.gimbalInner.rotation.x = Math.PI / 2;
    this.gimbalGroup.add(this.gimbalInner);

    // Neon Accent Ring (Cyan LED fiber-optic ring)
    const neonRingGeo = new THREE.TorusGeometry(1.25, 0.035, 12, 64);
    this.gimbalNeon = new THREE.Mesh(neonRingGeo, this.accentCyanMat);
    this.gimbalNeon.rotation.y = Math.PI / 2;
    this.gimbalGroup.add(this.gimbalNeon);

    this.gimbals.push(this.gimbalOuter, this.gimbalInner, this.gimbalNeon);

    // ==========================================
    // 3. ELECTROMAGNETIC INDUCTION IRIS & COILS
    // ==========================================
    this.inductionGroup = new THREE.Group();
    this.deviceGroup.add(this.inductionGroup);

    // 6 Copper spiral induction coils
    for (let c = -2; c <= 2; c++) {
      if (c === 0) continue;
      const coilGeo = new THREE.TorusGeometry(0.95 - Math.abs(c) * 0.06, 0.035, 12, 48);
      const coil = new THREE.Mesh(coilGeo, this.copperCoilMat);
      coil.position.z = c * 0.26;
      this.inductionGroup.add(coil);
      this.coils.push(coil);
    }

    // Protective translucent quartz cylinder
    const tubeGeo = new THREE.CylinderGeometry(1.02, 1.02, 1.8, 32, 1, true);
    const tube = new THREE.Mesh(tubeGeo, this.glassMat);
    tube.rotation.x = Math.PI / 2;
    this.inductionGroup.add(tube);

    // 8 Fan Radiator Fins (Iris aperture)
    for (let f = 0; f < 8; f++) {
      const angle = (f / 8) * Math.PI * 2;
      const finGeo = new THREE.BoxGeometry(0.04, 0.55, 0.2);
      const fin = new THREE.Mesh(finGeo, this.titaniumMat);
      fin.position.set(Math.cos(angle) * 1.15, Math.sin(angle) * 1.15, 0);
      fin.rotation.z = angle;
      fin.userData = {
        basePos: fin.position.clone(),
        radialDir: new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0)
      };
      this.inductionGroup.add(fin);
      this.fins.push(fin);

      if (f === 1) {
        fin.add(this.trackingAnchors.coil);
        this.trackingAnchors.coil.position.set(0, 0.2, 0);
      }
    }

    // ==========================================
    // 4. QUANTUM SINGULARITY PLASMA CORE
    // ==========================================
    this.singularityGroup = new THREE.Group();
    this.deviceGroup.add(this.singularityGroup);

    // Outer geometric containment dodecahedron
    const cageGeo = new THREE.DodecahedronGeometry(0.72, 0);
    this.cageMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      wireframe: true,
      transparent: true,
      opacity: 0.75
    });
    this.coreCage = new THREE.Mesh(cageGeo, this.cageMat);
    this.singularityGroup.add(this.coreCage);

    // Secondary crystal octahedron
    const crystalGeo = new THREE.OctahedronGeometry(0.55, 0);
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.8,
      metalness: 0.4,
      roughness: 0.1,
      transparent: true,
      opacity: 0.85
    });
    this.crystal = new THREE.Mesh(crystalGeo, this.crystalMat);
    this.singularityGroup.add(this.crystal);

    // Central Plasma Pulsating Sphere (Powered by custom GLSL shader)
    const plasmaGeo = new THREE.SphereGeometry(0.42, 48, 48);
    this.plasmaMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(PlasmaShader.uniforms),
      vertexShader: PlasmaShader.vertexShader,
      fragmentShader: PlasmaShader.fragmentShader,
      transparent: true,
      side: THREE.DoubleSide
    });
    this.plasmaCore = new THREE.Mesh(plasmaGeo, this.plasmaMat);
    this.singularityGroup.add(this.plasmaCore);

    this.plasmaCore.add(this.trackingAnchors.core);

    // ==========================================
    // 5. VOLUMETRIC CONVERGENCE LASERS
    // ==========================================
    this.laserGroup = new THREE.Group();
    this.deviceGroup.add(this.laserGroup);

    const laserPositions = [
      [2.0, 2.0, 0],
      [-2.0, 2.0, 0],
      [-2.0, -2.0, 0],
      [2.0, -2.0, 0]
    ];

    laserPositions.forEach((pos) => {
      const laserGeo = new THREE.CylinderGeometry(0.015, 0.015, 2.8, 12, 1, true);
      const laserMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(LaserBeamShader.uniforms),
        vertexShader: LaserBeamShader.vertexShader,
        fragmentShader: LaserBeamShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });

      const laser = new THREE.Mesh(laserGeo, laserMat);
      laser.position.set(pos[0] * 0.5, pos[1] * 0.5, pos[2]);
      laser.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(-pos[0], -pos[1], 0).normalize()
      );
      this.laserGroup.add(laser);
      this.lasers.push(laser);
    });
  }

  buildParticleVortex() {
    const particleCount = 2500;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const angles = new Float32Array(particleCount);
    const radii = new Float32Array(particleCount);
    const speeds = new Float32Array(particleCount);

    const colorCyan = new THREE.Color(0x00f0ff);
    const colorPurple = new THREE.Color(0xa855f7);
    const colorPink = new THREE.Color(0xff0055);

    for (let i = 0; i < particleCount; i++) {
      const r = 0.5 + Math.pow(Math.random(), 2.0) * 4.5;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 3.2;

      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * r;

      radii[i] = r;
      angles[i] = theta;
      speeds[i] = (1.4 / (r + 0.4)) * (0.8 + Math.random() * 0.5);

      let mixedColor = colorCyan.clone();
      if (r > 1.8) mixedColor.lerp(colorPurple, (r - 1.8) / 1.8);
      if (r > 3.4) mixedColor.lerp(colorPink, (r - 3.4) / 1.1);

      colors[i * 3] = mixedColor.r;
      colors[i * 3 + 1] = mixedColor.g;
      colors[i * 3 + 2] = mixedColor.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Particle texture created on canvas
    const particleCanvas = document.createElement('canvas');
    particleCanvas.width = 64;
    particleCanvas.height = 64;
    const ctx = particleCanvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.25, 'rgba(0, 240, 255, 0.85)');
    grad.addColorStop(0.65, 'rgba(168, 85, 247, 0.35)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const particleTexture = new THREE.CanvasTexture(particleCanvas);

    const particleMaterial = new THREE.PointsMaterial({
      size: 0.14,
      map: particleTexture,
      transparent: true,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.particles = new THREE.Points(geometry, particleMaterial);
    this.particles.userData = { angles, radii, speeds, particleCount };
    this.scene.add(this.particles);
  }

  setupEventListeners() {
    window.addEventListener('mousemove', (e) => {
      this.mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    window.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        this.mouse.targetX = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
        this.mouse.targetY = -(e.touches[0].clientY / window.innerHeight) * 2 + 1;
      }
    });

    let isDragging = false;
    let prevMouse = { x: 0, y: 0 };

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) {
        isDragging = true;
        prevMouse = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (isDragging) {
        const deltaX = e.clientX - prevMouse.x;
        const deltaY = e.clientY - prevMouse.y;
        this.orbitRotation.y += deltaX * 0.008;
        this.orbitRotation.x += deltaY * 0.008;
        this.orbitRotation.x = Math.max(-Math.PI * 0.35, Math.min(Math.PI * 0.35, this.orbitRotation.x));
        prevMouse = { x: e.clientX, y: e.clientY };
        this.isUserOrbiting = true;
      }
    });

    window.addEventListener('mouseup', () => {
      isDragging = false;
    });

    this.canvas.addEventListener('dblclick', () => {
      this.orbitRotation = { x: 0, y: 0 };
      this.isUserOrbiting = false;
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    });
  }

  startLoop() {
    const loop = () => {
      this.animationFrameId = requestAnimationFrame(loop);
      this.update(this.progress);
    };
    loop();
  }

  setRenderMode(mode) {
    this.currentMode = mode;

    if (mode === 'titanium') {
      this.titaniumMat.wireframe = false;
      this.titaniumMat.transparent = false;
      this.titaniumMat.opacity = 1;
      this.titaniumMat.depthWrite = true;
      this.titaniumMat.color.setHex(0x222834);
      this.titaniumMat.metalness = 0.92;
      this.titaniumMat.roughness = 0.22;
      this.accentCyanMat.emissive.setHex(0x00b4d8);
      this.coreLight.color.setHex(0x00f0ff);
      this.keyLight.color.setHex(0x00f0ff);
      this.rimLight.color.setHex(0xff0066);
    } else if (mode === 'wireframe') {
      this.titaniumMat.wireframe = true;
      this.titaniumMat.transparent = false;
      this.titaniumMat.opacity = 1;
      this.titaniumMat.depthWrite = true;
      this.titaniumMat.color.setHex(0x00ffaa);
      this.accentCyanMat.emissive.setHex(0x00ff88);
      this.coreLight.color.setHex(0x00ffaa);
      this.keyLight.color.setHex(0x00ff88);
      this.rimLight.color.setHex(0x0088ff);
    } else if (mode === 'xray') {
      this.titaniumMat.wireframe = false;
      this.titaniumMat.transparent = true;
      this.titaniumMat.opacity = 0.26;
      this.titaniumMat.depthWrite = false;
      this.titaniumMat.color.setHex(0x0a2540);
      this.titaniumMat.metalness = 0.2;
      this.titaniumMat.roughness = 0.1;
      this.accentCyanMat.emissive.setHex(0x38bdf8);
      this.coreLight.color.setHex(0x38bdf8);
      this.keyLight.color.setHex(0x0284c7);
      this.rimLight.color.setHex(0x38bdf8);
    } else if (mode === 'overdrive') {
      this.titaniumMat.wireframe = false;
      this.titaniumMat.transparent = false;
      this.titaniumMat.opacity = 1;
      this.titaniumMat.depthWrite = true;
      this.titaniumMat.color.setHex(0x38052e);
      this.titaniumMat.metalness = 0.85;
      this.titaniumMat.roughness = 0.15;
      this.accentCyanMat.emissive.setHex(0xff0055);
      this.coreLight.color.setHex(0xff0077);
      this.keyLight.color.setHex(0xff0055);
      this.rimLight.color.setHex(0xffaa00);
    }
  }

  triggerWarp() {
    this.warpActive = true;
    this.warpStartTime = performance.now() * 0.001;
  }

  update(scrollProgress) {
    this.progress = scrollProgress;
    const now = performance.now() * 0.001;
    const delta = Math.min((performance.now() - this.lastTime) * 0.001, 0.1);
    this.lastTime = performance.now();
    const elapsedTime = now;

    // Smooth progress interpolation for fluid scrubbing
    this.smoothProgress += (this.progress - this.smoothProgress) * 0.12;

    // Mouse parallax lerp
    this.mouse.x += (this.mouse.targetX - this.mouse.x) * 0.06;
    this.mouse.y += (this.mouse.targetY - this.mouse.y) * 0.06;

    const p = this.smoothProgress;
    let targetCamPos = new THREE.Vector3();
    let targetLookAt = new THREE.Vector3(0, 0, 0);
    let targetDevicePos = new THREE.Vector3(0, 0, 0);

    // Dynamic framing across 4 Acts
    if (p <= 0.25) {
      // Act 1: The Dormant Titan (Macro overview, device on the right)
      const t = p / 0.25;
      targetDevicePos.set(0.7, 0, 0);
      targetCamPos.set(
        THREE.MathUtils.lerp(0.4, 1.2, t),
        THREE.MathUtils.lerp(0.6, 1.2, t),
        THREE.MathUtils.lerp(6.0, 5.2, t)
      );
      targetLookAt.set(0.6, 0, 0);
    } else if (p <= 0.50) {
      // Act 2: Exploded Matrix View (Text on right, device on the left!)
      const t = (p - 0.25) / 0.25;
      targetDevicePos.set(
        THREE.MathUtils.lerp(0.7, -0.7, t),
        THREE.MathUtils.lerp(0, 0.2, t),
        0
      );
      targetCamPos.set(
        THREE.MathUtils.lerp(1.2, -0.2, t),
        THREE.MathUtils.lerp(1.2, 2.2, t),
        THREE.MathUtils.lerp(5.2, 4.8, t)
      );
      targetLookAt.set(-0.6, 0.1, 0);
    } else if (p <= 0.75) {
      // Act 3: Singularity Overdrive (Text on left, device in orbital spin)
      const t = (p - 0.50) / 0.25;
      targetDevicePos.set(
        THREE.MathUtils.lerp(-0.7, 0.7, t),
        THREE.MathUtils.lerp(0.2, 0, t),
        0
      );
      const angle = t * Math.PI * 0.8;
      targetCamPos.set(
        Math.cos(angle + 0.4) * THREE.MathUtils.lerp(4.8, 3.6, t),
        THREE.MathUtils.lerp(2.2, 0.8, t),
        Math.sin(angle + 0.4) * THREE.MathUtils.lerp(4.8, 4.0, t)
      );
      targetLookAt.set(0.6, 0, 0);
    } else {
      // Act 4: Reassembly & Centered Hero Lock
      const t = (p - 0.75) / 0.25;
      targetDevicePos.set(
        THREE.MathUtils.lerp(0.7, 0.0, t),
        THREE.MathUtils.lerp(0, 0.35, t),
        0
      );
      targetCamPos.set(
        THREE.MathUtils.lerp(2.0, 0.0, t),
        THREE.MathUtils.lerp(0.8, 0.8, t),
        THREE.MathUtils.lerp(4.0, 5.8, t)
      );
      targetLookAt.set(0, 0.35, 0);
    }

    // Warp blast shake
    if (this.warpActive) {
      const warpElapsed = elapsedTime - this.warpStartTime;
      if (warpElapsed < 1.8) {
        const shake = (1.0 - warpElapsed / 1.8) * Math.sin(warpElapsed * 40.0) * 0.18;
        targetCamPos.z += Math.sin(warpElapsed * 1.5) * 1.8;
        targetCamPos.x += shake;
        targetCamPos.y += shake;
      } else {
        this.warpActive = false;
      }
    }

    // Smooth position interpolation
    this.deviceGroup.position.lerp(targetDevicePos, 0.1);

    const parallaxOffset = new THREE.Vector3(
      this.mouse.x * 0.35,
      this.mouse.y * 0.25,
      0
    );

    if (this.isUserOrbiting) {
      const dist = targetCamPos.distanceTo(this.cameraTarget);
      this.camera.position.x = this.cameraTarget.x + Math.sin(this.orbitRotation.y) * Math.cos(this.orbitRotation.x) * dist;
      this.camera.position.y = this.cameraTarget.y + Math.sin(this.orbitRotation.x) * dist;
      this.camera.position.z = this.cameraTarget.z + Math.cos(this.orbitRotation.y) * Math.cos(this.orbitRotation.x) * dist;
    } else {
      this.camera.position.lerp(targetCamPos.clone().add(parallaxOffset), 0.08);
    }

    this.cameraTarget.lerp(targetLookAt, 0.08);
    this.camera.lookAt(this.cameraTarget);

    // ----------------------------------------------------
    // EXPLODED VIEW GEOMETRY INTERPOLATION
    // ----------------------------------------------------
    let explosionFactor = 0;
    if (p > 0.18 && p < 0.82) {
      const normalized = (p - 0.18) / (0.82 - 0.18);
      explosionFactor = Math.sin(normalized * Math.PI);
    }

    // Displace armor shell petals outwards
    this.shells.forEach((shell) => {
      const dir = shell.userData.explodeDir;
      const targetOffset = dir.clone().multiplyScalar(explosionFactor * 2.5);
      shell.position.lerp(targetOffset, 0.12);
      shell.rotation.z = explosionFactor * 0.25;
    });

    // Expand radiator iris fins
    this.fins.forEach((fin) => {
      const dir = fin.userData.radialDir;
      const targetOffset = fin.userData.basePos.clone().add(dir.clone().multiplyScalar(explosionFactor * 0.7));
      fin.position.lerp(targetOffset, 0.12);
      fin.rotation.z = Math.atan2(dir.y, dir.x) + explosionFactor * 0.4;
    });

    // ----------------------------------------------------
    // GIMBALS & TURBINE ROTATIONS
    // ----------------------------------------------------
    const scrollSpin = p * Math.PI * 8;
    this.gimbalOuter.rotation.z = scrollSpin + elapsedTime * 0.5;
    this.gimbalInner.rotation.x = -scrollSpin * 1.3 - elapsedTime * 0.7;
    this.gimbalNeon.rotation.y = scrollSpin * 0.9 + elapsedTime * 0.9;

    this.gimbalOuter.position.z = explosionFactor * 0.6;
    this.gimbalInner.position.z = -explosionFactor * 0.6;

    // ----------------------------------------------------
    // SINGULARITY CORE & SHADER UNIFORMS
    // ----------------------------------------------------
    const overdrive = Math.max(0, Math.sin(p * Math.PI) * (1.2 + (this.warpActive ? 1.6 : 0)));
    this.plasmaMat.uniforms.uTime.value = elapsedTime * (1.0 + overdrive * 2.5);
    this.plasmaMat.uniforms.uOverdrive.value = overdrive;

    const corePulse = 1.0 + Math.sin(elapsedTime * 6.0) * 0.05 + overdrive * 0.35;
    this.plasmaCore.scale.set(corePulse, corePulse, corePulse);

    this.coreCage.rotation.x = elapsedTime * 0.8 + p * 4.0;
    this.coreCage.rotation.y = elapsedTime * 1.2;
    this.crystal.rotation.y = -elapsedTime * 1.4 - p * 3.0;

    this.coreLight.intensity = 4.0 + overdrive * 8.0;

    this.lasers.forEach((laser) => {
      laser.material.uniforms.uTime.value = elapsedTime;
    });

    // ----------------------------------------------------
    // PARTICLE VORTEX
    // ----------------------------------------------------
    if (this.particles) {
      const posAttr = this.particles.geometry.attributes.position;
      const { angles, radii, speeds, particleCount } = this.particles.userData;
      const speedMultiplier = 1.0 + overdrive * 4.0;

      for (let i = 0; i < particleCount; i++) {
        angles[i] += speeds[i] * delta * speedMultiplier;
        const r = radii[i] + Math.sin(elapsedTime * 2.0 + i) * 0.08 * overdrive;

        posAttr.array[i * 3] = Math.cos(angles[i]) * r;
        posAttr.array[i * 3 + 2] = Math.sin(angles[i]) * r;
        posAttr.array[i * 3 + 1] += Math.sin(elapsedTime * 3.0 + i) * 0.002 * (1.0 + overdrive);
      }
      posAttr.needsUpdate = true;
    }

    // Render scene
    this.renderer.render(this.scene, this.camera);
  }

  getScreenAnchor(anchorName) {
    const anchor = this.trackingAnchors[anchorName];
    if (!anchor) return null;

    const vector = new THREE.Vector3();
    anchor.getWorldPosition(vector);
    vector.project(this.camera);

    if (vector.z > 1) return { visible: false, x: 0, y: 0 };

    const x = (vector.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-(vector.y * 0.5) + 0.5) * window.innerHeight;

    return {
      visible: true,
      x: Math.round(x),
      y: Math.round(y)
    };
  }

  dispose() {
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
    this.materialsList.forEach((mat) => mat.dispose());
    this.renderer.dispose();
  }
}
