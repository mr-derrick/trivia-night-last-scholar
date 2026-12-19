import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export const PoisonChaliceVoxelBg: React.FC<{ paused?: boolean }> = ({ paused = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09120f);

    const width = window.innerWidth;
    const height = window.innerHeight;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(0, 4.7, 14.8);
    camera.lookAt(0, 2.5, -2.5);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.7;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.pointerEvents = 'none';
    container.appendChild(renderer.domElement);

    const textures: THREE.Texture[] = [];

    function makePixelTexture(size: number, drawFn: (ctx: CanvasRenderingContext2D, s: number) => void) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      drawFn(ctx, size);
      const tex = new THREE.CanvasTexture(c);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      textures.push(tex);
      return tex;
    }

    const stoneTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#121517';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const mortar = y % 8 === 0 || (y < 8 ? x % 8 === 0 : (x + 4) % 8 === 0);
          if (mortar) {
            ctx.fillStyle = '#080a0b';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x * 5 + y * 3) % 11 === 0) {
            ctx.fillStyle = '#19201d';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y * 2) % 9 === 0) {
            ctx.fillStyle = '#0e1113';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const floorTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#0c0f10';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
            ctx.fillStyle = '#050708';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y * 3) % 7 === 0) {
            ctx.fillStyle = '#14191a';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const woodTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#1e1214';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        ctx.fillStyle = y % 4 === 0 ? '#120a0b' : y % 2 === 0 ? '#28181b' : '#1b1012';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const barrelTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#251714';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x++) {
        ctx.fillStyle = x % 4 === 0 ? '#140c0a' : x % 2 === 0 ? '#2f1d19' : '#211411';
        ctx.fillRect(x, 0, 1, s);
      }
    });

    const velvetTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#6b0d20';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x++) {
        if (x === 0 || x === s - 1) ctx.fillStyle = '#b9892f';
        else if (x % 4 === 0) ctx.fillStyle = '#470714';
        else if (x % 4 === 1) ctx.fillStyle = '#87132a';
        else ctx.fillStyle = '#600a1b';
        ctx.fillRect(x, 0, 1, s);
      }
    });

    const metalTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#202428';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if ((x + y * 2) % 6 === 0) {
            ctx.fillStyle = '#2d3338';
            ctx.fillRect(x, y, 1, 1);
          } else if (x === 0 || y === 0) {
            ctx.fillStyle = '#121518';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const waxTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#92182d';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#be2540';
      ctx.fillRect(2, 0, 2, 10);
      ctx.fillRect(10, 0, 2, 13);
      ctx.fillStyle = '#5c0c1a';
      ctx.fillRect(6, 0, 2, 16);
    });

    const crtCanvas = document.createElement('canvas');
    crtCanvas.width = 32;
    crtCanvas.height = 24;
    const crtCtx = crtCanvas.getContext('2d')!;
    crtCtx.imageSmoothingEnabled = false;
    const crtTex = new THREE.CanvasTexture(crtCanvas);
    crtTex.magFilter = THREE.NearestFilter;
    crtTex.minFilter = THREE.NearestFilter;
    textures.push(crtTex);

    function updateCRTTexture(t: number) {
      crtCtx.fillStyle = '#050b08';
      crtCtx.fillRect(0, 0, 32, 24);
      for (let y = 0; y < 24; y += 2) {
        crtCtx.fillStyle = 'rgba(16, 185, 129, 0.09)';
        crtCtx.fillRect(0, y, 32, 1);
      }
      const scanY = Math.floor((t * 13) % 24);
      crtCtx.fillStyle = '#10b981';
      crtCtx.fillRect(0, scanY, 32, 1);
      for (let x = 2; x < 30; x += 2) {
        const h = Math.floor(3 + Math.abs(Math.sin(t * 4.2 + x * 0.5)) * 10);
        crtCtx.fillStyle = x % 4 === 0 ? '#e11d48' : '#22c55e';
        crtCtx.fillRect(x, 19 - h, 1, h);
      }
      const gx = Math.floor((Math.sin(t * 17) * 0.5 + 0.5) * 30);
      const gy = Math.floor((Math.cos(t * 23) * 0.5 + 0.5) * 22);
      crtCtx.fillStyle = '#4ade80';
      crtCtx.fillRect(gx, gy, 2, 1);
      crtTex.needsUpdate = true;
    }

    const matStone = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, metalness: 0.06 });
    const matFloor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8, metalness: 0.12 });
    const matWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.76, metalness: 0.1 });
    const matBarrel = new THREE.MeshStandardMaterial({ map: barrelTex, roughness: 0.82, metalness: 0.06 });
    const matVelvet = new THREE.MeshStandardMaterial({ map: velvetTex, roughness: 0.92, metalness: 0.04 });
    const matMetal = new THREE.MeshStandardMaterial({ map: metalTex, roughness: 0.36, metalness: 0.72 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xd49b38, roughness: 0.28, metalness: 0.85 });
    const matSilver = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.25, metalness: 0.85 });
    const matWax = new THREE.MeshStandardMaterial({ map: waxTex, roughness: 0.55, metalness: 0.05 });

    const matPoisonGreen = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.9,
      roughness: 0.2
    });
    const matGlassGreen = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.78,
      roughness: 0.15
    });
    const matGlassCrimson = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xbe123c,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.78,
      roughness: 0.15
    });
    const matCRTScreen = new THREE.MeshBasicMaterial({ map: crtTex });

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    function addVoxel(
      parent: THREE.Object3D,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      mat: THREE.Material,
      cast = true,
      receive = true
    ) {
      const m = new THREE.Mesh(boxGeo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = cast;
      m.receiveShadow = receive;
      parent.add(m);
      return m;
    }

    const cellarGroup = new THREE.Group();
    scene.add(cellarGroup);

    for (let gx = -13; gx <= 13; gx++) {
      for (let gz = -10; gz <= 9; gz++) {
        addVoxel(cellarGroup, gx, -0.5, gz, 0.98, 1, 0.98, matFloor, false, true);
      }
    }

    addVoxel(cellarGroup, 0, 5.5, -9.2, 28, 12, 1, matStone, false, true);
    addVoxel(cellarGroup, -13.5, 5.5, 0, 1, 12, 20, matStone, false, true);
    addVoxel(cellarGroup, 13.5, 5.5, 0, 1, 12, 20, matStone, false, true);

    [-9.5, -4.5, 4.5, 9.5].forEach((px) => {
      addVoxel(cellarGroup, px, 5.5, -8.4, 1.1, 11.2, 0.9, matStone);
    });
    for (let bz = -8; bz <= 6; bz += 4.5) {
      addVoxel(cellarGroup, 0, 10.6, bz, 26, 0.65, 0.65, matWood, false, false);
    }

    const tableGroup = new THREE.Group();
    tableGroup.position.set(0, 0, 2.2);
    scene.add(tableGroup);

    addVoxel(tableGroup, 0, 2.1, 0, 16.5, 0.36, 5.2, matWood);
    addVoxel(tableGroup, -7.2, 1.0, -1.8, 0.65, 2.0, 0.65, matWood);
    addVoxel(tableGroup, 7.2, 1.0, -1.8, 0.65, 2.0, 0.65, matWood);
    addVoxel(tableGroup, -7.2, 1.0, 1.8, 0.65, 2.0, 0.65, matWood);
    addVoxel(tableGroup, 7.2, 1.0, 1.8, 0.65, 2.0, 0.65, matWood);

    addVoxel(tableGroup, 0, 2.3, 0, 16.6, 0.06, 2.3, matVelvet, false, true);
    addVoxel(tableGroup, -7.8, 1.65, 0, 0.14, 1.3, 2.3, matVelvet);
    addVoxel(tableGroup, 7.8, 1.65, 0, 0.14, 1.3, 2.3, matVelvet);

    const poisonSurfaces: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    const poisonBubbles: { mesh: THREE.Mesh; startY: number; maxY: number; speed: number; phase: number }[] = [];

    function buildGoblet(x: number, y: number, z: number, metalMat: THREE.Material, scale: number) {
      const gg = new THREE.Group();
      gg.position.set(x, y, z);
      gg.scale.setScalar(scale);
      tableGroup.add(gg);

      addVoxel(gg, 0, 0.08, 0, 0.72, 0.16, 0.72, metalMat);
      addVoxel(gg, 0, 0.48, 0, 0.2, 0.68, 0.2, metalMat);
      addVoxel(gg, 0, 0.5, 0, 0.32, 0.14, 0.32, metalMat);
      addVoxel(gg, 0, 0.88, 0, 0.85, 0.18, 0.85, metalMat);
      addVoxel(gg, -0.36, 1.22, 0, 0.14, 0.58, 0.85, metalMat);
      addVoxel(gg, 0.36, 1.22, 0, 0.14, 0.58, 0.85, metalMat);
      addVoxel(gg, 0, 1.22, -0.36, 0.62, 0.58, 0.14, metalMat);
      addVoxel(gg, 0, 1.22, 0.36, 0.62, 0.58, 0.14, metalMat);

      const liquid = addVoxel(gg, 0, 1.38, 0, 0.6, 0.16, 0.6, matPoisonGreen, false, false);
      poisonSurfaces.push({ mesh: liquid, baseY: liquid.position.y, phase: x });

      for (let b = 0; b < 4; b++) {
        const bSize = 0.08 + (b % 2) * 0.05;
        const bub = addVoxel(
          gg,
          (b - 1.5) * 0.12,
          1.55 + b * 0.22,
          ((b % 2) - 0.5) * 0.14,
          bSize,
          bSize,
          bSize,
          matPoisonGreen,
          false,
          false
        );
        poisonBubbles.push({
          mesh: bub,
          startY: 1.5,
          maxY: 2.55,
          speed: 0.45 + b * 0.12,
          phase: x + b * 1.4
        });
      }
    }

    buildGoblet(-6.6, 2.32, 0.55, matGold, 1.15);
    buildGoblet(-4.9, 2.32, -0.85, matSilver, 0.95);
    buildGoblet(6.6, 2.32, 0.55, matGold, 1.15);
    buildGoblet(4.9, 2.32, -0.85, matSilver, 0.95);

    function buildPotionVial(x: number, y: number, z: number, glassMat: THREE.Material, hScale: number) {
      const vg = new THREE.Group();
      vg.position.set(x, y, z);
      vg.scale.set(1, hScale, 1);
      tableGroup.add(vg);
      addVoxel(vg, 0, 0.32, 0, 0.46, 0.64, 0.46, glassMat, false, false);
      addVoxel(vg, 0, 0.72, 0, 0.2, 0.22, 0.2, glassMat, false, false);
      addVoxel(vg, 0, 0.88, 0, 0.24, 0.12, 0.24, matWood);
    }

    buildPotionVial(-7.5, 2.32, -0.75, matGlassGreen, 1.0);
    buildPotionVial(-5.7, 2.32, 1.25, matGlassCrimson, 0.85);
    buildPotionVial(7.5, 2.32, -0.75, matGlassCrimson, 1.05);
    buildPotionVial(5.7, 2.32, 1.25, matGlassGreen, 0.88);

    const flameMeshes: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    const flickerLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[] = [];

    function buildCandelabra(x: number, y: number, z: number, scale: number) {
      const cg = new THREE.Group();
      cg.position.set(x, y, z);
      cg.scale.setScalar(scale);
      tableGroup.add(cg);

      addVoxel(cg, 0, 0.12, 0, 0.8, 0.24, 0.8, matGold);
      addVoxel(cg, 0, 0.75, 0, 0.22, 1.1, 0.22, matGold);
      addVoxel(cg, 0, 0.9, 0, 1.4, 0.18, 0.2, matGold);

      [-0.6, 0, 0.6].forEach((ox, idx) => {
        const cy = idx === 1 ? 1.55 : 1.3;
        addVoxel(cg, ox, cy - 0.15, 0, 0.3, 0.12, 0.3, matGold);
        addVoxel(cg, ox, cy + 0.18, 0, 0.2, 0.52, 0.2, matWax);
        const flameMat = new THREE.MeshBasicMaterial({ color: idx === 1 ? 0xff2a55 : 0xff9f2e });
        const flame = addVoxel(cg, ox, cy + 0.56, 0, 0.15, 0.24, 0.15, flameMat, false, false);
        flameMeshes.push({ mesh: flame, baseY: flame.position.y, phase: x + idx * 1.5 });
      });

      const pl = new THREE.PointLight(0xe11d48, 0, 12, 1.6);
      pl.position.set(x, y + 2.1 * scale, z + 2.2);
      scene.add(pl);
      flickerLights.push({ light: pl, baseIntensity: 1.8, phase: x * 0.9 });
    }

    buildCandelabra(-7.2, 2.32, -1.65, 0.9);
    buildCandelabra(7.2, 2.32, -1.65, 0.9);

    function buildBarrel(x: number, y: number, z: number, scale: number) {
      const bg = new THREE.Group();
      bg.position.set(x, y, z);
      bg.scale.setScalar(scale);
      scene.add(bg);
      addVoxel(bg, 0, 1.25, 0, 1.75, 2.5, 1.75, matBarrel);
      addVoxel(bg, 0, 1.25, 0, 1.9, 2.0, 1.9, matBarrel);
      addVoxel(bg, 0, 0.55, 0, 1.98, 0.16, 1.98, matMetal);
      addVoxel(bg, 0, 1.95, 0, 1.98, 0.16, 1.98, matMetal);
    }
    buildBarrel(-11.2, 0, -5.8, 1.0);
    buildBarrel(-11.4, 0, -3.4, 0.92);
    buildBarrel(11.2, 0, -5.8, 1.0);
    buildBarrel(11.4, 0, -3.4, 0.92);

    function buildWallCRT(x: number, y: number, z: number, rotY: number, scale: number) {
      const tv = new THREE.Group();
      tv.position.set(x, y, z);
      tv.rotation.y = rotY;
      tv.scale.setScalar(scale);
      scene.add(tv);
      addVoxel(tv, 0, 0.9, -1.0, 0.4, 0.4, 1.0, matMetal);
      addVoxel(tv, 0, 0.9, 0, 2.2, 1.8, 1.6, matMetal);
      addVoxel(tv, 0, 0.92, 0.78, 1.9, 1.45, 0.14, matWood);
      addVoxel(tv, -0.1, 0.92, 0.84, 1.42, 1.12, 0.06, matCRTScreen, false, false);
      addVoxel(tv, 0.74, 1.15, 0.85, 0.18, 0.18, 0.1, matGold);
      addVoxel(tv, 0.74, 0.8, 0.85, 0.18, 0.18, 0.1, matPoisonGreen, false, false);
    }
    buildWallCRT(-7.2, 5.4, -7.8, 0.28, 0.95);
    buildWallCRT(7.2, 5.4, -7.8, -0.28, 0.95);

    const cageLamps: { group: THREE.Group; phase: number }[] = [];
    function buildCageLamp(x: number, z: number, colorHex: number, phase: number) {
      const lg = new THREE.Group();
      lg.position.set(x, 11.2, z);
      scene.add(lg);
      addVoxel(lg, 0, -1.4, 0, 0.1, 2.8, 0.1, matMetal);
      addVoxel(lg, 0, -2.85, 0, 0.95, 0.22, 0.95, matMetal);
      addVoxel(lg, 0, -3.75, 0, 0.85, 0.16, 0.85, matMetal);
      addVoxel(lg, -0.38, -3.3, -0.38, 0.08, 0.8, 0.08, matMetal);
      addVoxel(lg, 0.38, -3.3, -0.38, 0.08, 0.8, 0.08, matMetal);
      addVoxel(lg, -0.38, -3.3, 0.38, 0.08, 0.8, 0.08, matMetal);
      addVoxel(lg, 0.38, -3.3, 0.38, 0.08, 0.8, 0.08, matMetal);
      addVoxel(lg, 0, -3.3, 0, 0.42, 0.5, 0.42, new THREE.MeshBasicMaterial({ color: colorHex }), false, false);
      cageLamps.push({ group: lg, phase });
    }
    buildCageLamp(-5.8, 1.2, 0x22c55e, 0.2);
    buildCageLamp(5.8, 1.2, 0xe11d48, 2.0);

    const ambientLight = new THREE.AmbientLight(0x284034, 1.35);
    scene.add(ambientLight);

    const mainSpot = new THREE.SpotLight(0x4ade80, 3.0, 42, Math.PI / 3.2, 0.55, 1.0);
    mainSpot.position.set(0, 12.5, 5);
    mainSpot.target.position.set(0, 2.0, -3);
    mainSpot.castShadow = true;
    mainSpot.shadow.mapSize.width = 1024;
    mainSpot.shadow.mapSize.height = 1024;
    scene.add(mainSpot);
    scene.add(mainSpot.target);

    const centerFillLight = new THREE.PointLight(0xd1fae5, 2.3, 26, 1.2);
    centerFillLight.position.set(0, 5.2, -2.5);
    scene.add(centerFillLight);

    const leftPoisonLight = new THREE.PointLight(0x22c55e, 2.6, 18, 1.3);
    leftPoisonLight.position.set(-6.4, 4.2, 2.6);
    scene.add(leftPoisonLight);

    const rightPoisonLight = new THREE.PointLight(0x22c55e, 2.6, 18, 1.3);
    rightPoisonLight.position.set(6.4, 4.2, 2.6);
    scene.add(rightPoisonLight);

    const backCrimsonLight = new THREE.PointLight(0xf43f5e, 2.5, 24, 1.3);
    backCrimsonLight.position.set(0, 5.2, -6.0);
    scene.add(backCrimsonLight);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let crtAccum = 0;
    let rafId = 0;
    let t = 0;
    let renderedInitial = false;

    updateCRTTexture(0);

    const animate = () => {
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(animate);
      }
      const rawDt = Math.min(clock.getDelta(), 0.05);
      if (pausedRef.current && renderedInitial) return;
      renderedInitial = true;
      const dt = pausedRef.current ? 0 : rawDt;
      t += dt;

      crtAccum += dt;
      if (crtAccum > 0.065) {
        crtAccum = 0;
        updateCRTTexture(t);
      }

      if (!prefersReducedMotion) {
        for (let i = 0; i < poisonSurfaces.length; i++) {
          const ps = poisonSurfaces[i];
          ps.mesh.position.y = ps.baseY + Math.sin(t * 3.2 + ps.phase) * 0.03;
        }
        for (let i = 0; i < poisonBubbles.length; i++) {
          const pb = poisonBubbles[i];
          pb.mesh.position.y += pb.speed * dt;
          pb.mesh.position.x += Math.sin(t * 2.5 + pb.phase) * 0.06 * dt;
          if (pb.mesh.position.y > pb.maxY) {
            pb.mesh.position.y = pb.startY;
          }
        }

        for (let i = 0; i < cageLamps.length; i++) {
          cageLamps[i].group.rotation.z = Math.sin(t * 1.05 + cageLamps[i].phase) * 0.045;
        }

        for (let i = 0; i < flameMeshes.length; i++) {
          const f = flameMeshes[i];
          const flicker = Math.sin(t * 9.5 + f.phase) * 0.14 + Math.cos(t * 15.2 + f.phase) * 0.08;
          f.mesh.scale.y = 0.24 + flicker * 0.32;
          f.mesh.position.y = f.baseY + flicker * 0.11;
        }
        for (let i = 0; i < flickerLights.length; i++) {
          const fl = flickerLights[i];
          fl.light.intensity =
            fl.baseIntensity + Math.sin(t * 7.8 + fl.phase) * 0.32 + Math.cos(t * 13.4 + fl.phase) * 0.18;
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        userSelect: 'none'
      }}
    />
  );
};
