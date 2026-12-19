import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

function getContinuousFlicker(t: number, phase: number): number {
  const wave =
    Math.sin(t * 7.8 + phase) * 0.18 +
    Math.sin(t * 17.3 + phase * 1.7) * 0.14 +
    Math.cos(t * 29.5 + phase * 0.9) * 0.1;
  const stutter = Math.sin(t * 3.1 + phase * 2.3) > 0.78 && Math.cos(t * 38.0 + phase) < -0.2 ? 0.35 : 1.0;
  return Math.max(0.22, Math.min(1.25, (0.85 + wave) * stutter));
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export const GameOverVoxelBg: React.FC<{ paused?: boolean }> = ({ paused = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05030a);
    scene.fog = new THREE.FogExp2(0x07040d, 0.028);

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 140);
    camera.position.set(0, 3.4, 13.8);
    camera.lookAt(0, 3.1, -4.0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.6;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.pointerEvents = 'none';
    container.appendChild(renderer.domElement);

    const textures: THREE.Texture[] = [];
    const makePixelTexture = (size: number, drawFn: (ctx: CanvasRenderingContext2D, s: number) => void) => {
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
    };

    const outerGroundTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#151020';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if ((x * 7 + y * 5) % 13 === 0) {
            ctx.fillStyle = '#221933';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y * 3) % 11 === 0) {
            ctx.fillStyle = '#0c0814';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const tileDarkTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#1b142a';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
            ctx.fillStyle = '#07040c';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y) % 5 === 0) {
            ctx.fillStyle = '#271c3c';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const tileCrimsonTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#5c1226';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
            ctx.fillStyle = '#1a050c';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x * 3 + y) % 7 === 0) {
            ctx.fillStyle = '#781832';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const pillarStoneTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#24142e';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const mortar = y % 8 === 0 || (y < 8 ? x % 8 === 0 : (x + 4) % 8 === 0);
          if (mortar) {
            ctx.fillStyle = '#09050e';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x * 3 + y * 7) % 13 === 0) {
            ctx.fillStyle = '#1d0f24';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const ironTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#252636';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if ((x + y * 2) % 6 === 0) {
            ctx.fillStyle = '#33364b';
            ctx.fillRect(x, y, 1, 1);
          } else if (x === 0 || y === 0) {
            ctx.fillStyle = '#181924';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const matOuterGround = new THREE.MeshStandardMaterial({ map: outerGroundTex, roughness: 0.9, metalness: 0.05 });
    const matTileDark = new THREE.MeshStandardMaterial({ map: tileDarkTex, roughness: 0.72, metalness: 0.15 });
    const matTileCrimson = new THREE.MeshStandardMaterial({ map: tileCrimsonTex, roughness: 0.65, metalness: 0.18 });
    const matPillar = new THREE.MeshStandardMaterial({ map: pillarStoneTex, roughness: 0.86, metalness: 0.08 });
    const matIron = new THREE.MeshStandardMaterial({ map: ironTex, roughness: 0.35, metalness: 0.72 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xc9963b, roughness: 0.3, metalness: 0.8 });
    const matDeadWood = new THREE.MeshStandardMaterial({ color: 0x18121c, roughness: 0.92 });
    const matManor = new THREE.MeshStandardMaterial({ color: 0x100a16, roughness: 0.9 });
    const matManorWin = new THREE.MeshStandardMaterial({
      color: 0xff1e4d,
      emissive: 0xbe123c,
      emissiveIntensity: 1.1,
      roughness: 0.3
    });

    const matGhostBody = new THREE.MeshStandardMaterial({
      color: 0x5ad8e6,
      emissive: 0x1e8fa3,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.88,
      roughness: 0.4
    });
    const matGhostDark = new THREE.MeshStandardMaterial({
      color: 0x1d4d5c,
      emissive: 0x0d2c38,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.9,
      roughness: 0.5
    });
    const matGhostEye = new THREE.MeshBasicMaterial({ color: 0xe0fcff });

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const addVoxel = (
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
    ) => {
      const m = new THREE.Mesh(boxGeo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = cast;
      m.receiveShadow = receive;
      parent.add(m);
      return m;
    };

    const baseAmbientIntensity = 1.35;
    const baseKeyIntensity = 1.65;
    const ambientLight = new THREE.AmbientLight(0x4b3b63, baseAmbientIntensity);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xc084fc, baseKeyIntensity);
    keyLight.position.set(-4, 14, 10);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    const groundGroup = new THREE.Group();
    scene.add(groundGroup);

    for (let gx = -12; gx <= 12; gx++) {
      for (let gz = 2; gz <= 11; gz++) {
        const isPath = Math.abs(gx) <= 2;
        const mat = isPath ? ((gx + gz) % 2 === 0 ? matTileDark : matOuterGround) : matOuterGround;
        addVoxel(groundGroup, gx, -0.5, gz, 0.98, 1, 0.98, mat, false, true);
      }
    }

    addVoxel(groundGroup, 0, -0.15, 1.2, 6.2, 0.35, 1.2, matPillar, false, true);

    for (let gx = -12; gx <= 12; gx++) {
      for (let gz = -16; gz <= 1; gz++) {
        const isCrimson = (gx + gz) % 2 === 0;
        addVoxel(groundGroup, gx, -0.5, gz, 0.98, 1, 0.98, isCrimson ? matTileCrimson : matTileDark, false, true);
      }
    }

    const manorGroup = new THREE.Group();
    manorGroup.position.set(0, 0, -14.5);
    scene.add(manorGroup);
    addVoxel(manorGroup, 0, 4.5, 0, 14, 9, 4, matManor);
    addVoxel(manorGroup, -4.8, 7.2, 0, 3.2, 6.5, 3.2, matManor);
    addVoxel(manorGroup, 4.8, 7.2, 0, 3.2, 6.5, 3.2, matManor);
    addVoxel(manorGroup, 0, 9.8, 0, 4.2, 3.5, 3.5, matManor);
    [-4.8, -1.8, 1.8, 4.8].forEach((wx) => {
      addVoxel(manorGroup, wx, 5.2, 2.05, 0.75, 1.2, 0.1, matManorWin, false, false);
      addVoxel(manorGroup, wx, 2.6, 2.05, 0.75, 1.2, 0.1, matManorWin, false, false);
    });

    const buildDeadTree = (x: number, z: number, scale: number) => {
      const tg = new THREE.Group();
      tg.position.set(x, 0, z);
      tg.scale.setScalar(scale);
      scene.add(tg);
      addVoxel(tg, 0, 2.0, 0, 0.6, 4.0, 0.6, matDeadWood);
      addVoxel(tg, -0.7, 3.6, 0, 1.4, 0.35, 0.35, matDeadWood);
      addVoxel(tg, 0.8, 4.1, 0.2, 1.6, 0.32, 0.32, matDeadWood);
      addVoxel(tg, -1.3, 4.3, 0, 0.3, 1.2, 0.3, matDeadWood);
      addVoxel(tg, 1.4, 4.8, 0.2, 0.28, 1.3, 0.28, matDeadWood);
    };
    buildDeadTree(-6.2, -7.5, 1.15);
    buildDeadTree(6.4, -8.2, 1.2);

    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, 1.0);
    scene.add(gateGroup);

    addVoxel(gateGroup, -3.6, 3.0, 0, 1.5, 6.0, 1.5, matPillar);
    addVoxel(gateGroup, -3.6, 6.2, 0, 1.8, 0.45, 1.8, matPillar);
    addVoxel(gateGroup, 3.6, 3.0, 0, 1.5, 6.0, 1.5, matPillar);
    addVoxel(gateGroup, 3.6, 6.2, 0, 1.8, 0.45, 1.8, matPillar);

    addVoxel(gateGroup, 0, 6.45, 0, 8.8, 0.85, 1.35, matPillar);
    addVoxel(gateGroup, 0, 7.15, 0, 4.6, 0.6, 1.45, matPillar);
    addVoxel(gateGroup, 0, 7.62, 0, 1.6, 0.4, 1.1, matGold);

    [-1, 1].forEach((side) => {
      addVoxel(gateGroup, side * 8.5, 0.85, 0, 8.4, 1.7, 0.9, matPillar);
      for (let fx = 4.9; fx <= 12.1; fx += 0.65) {
        addVoxel(gateGroup, side * fx, 3.0, 0, 0.14, 2.7, 0.14, matIron);
      }
      addVoxel(gateGroup, side * 8.5, 2.2, 0, 8.2, 0.16, 0.18, matIron);
      addVoxel(gateGroup, side * 8.5, 4.1, 0, 8.2, 0.16, 0.18, matIron);
      addVoxel(gateGroup, side * 8.6, 2.3, 0, 1.0, 4.6, 1.0, matPillar);
    });

    const leafWidth = 2.85;
    const gateLeftPivot = new THREE.Group();
    gateLeftPivot.position.set(-2.85, 0, 0);
    gateGroup.add(gateLeftPivot);
    for (let bx = 0.25; bx <= leafWidth; bx += 0.45) {
      addVoxel(gateLeftPivot, bx, 2.85, 0, 0.13, 5.5, 0.13, matIron);
    }
    addVoxel(gateLeftPivot, leafWidth / 2, 1.3, 0, leafWidth, 0.18, 0.18, matIron);
    addVoxel(gateLeftPivot, leafWidth / 2, 4.4, 0, leafWidth, 0.18, 0.18, matIron);
    addVoxel(gateLeftPivot, leafWidth - 0.15, 2.85, 0.08, 0.28, 0.55, 0.24, matGold);

    const gateRightPivot = new THREE.Group();
    gateRightPivot.position.set(2.85, 0, 0);
    gateGroup.add(gateRightPivot);
    for (let bx = -0.25; bx >= -leafWidth; bx -= 0.45) {
      addVoxel(gateRightPivot, bx, 2.85, 0, 0.13, 5.5, 0.13, matIron);
    }
    addVoxel(gateRightPivot, -leafWidth / 2, 1.3, 0, leafWidth, 0.18, 0.18, matIron);
    addVoxel(gateRightPivot, -leafWidth / 2, 4.4, 0, leafWidth, 0.18, 0.18, matIron);
    addVoxel(gateRightPivot, -leafWidth + 0.15, 2.85, 0.08, 0.28, 0.55, 0.24, matGold);

    const flameMeshes: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseEmissive: number; baseScale: number; phase: number }[] = [];
    const lanternLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[] = [];

    const addLantern = (x: number, y: number, z: number, isCyan: boolean, intensity = 1.6, phase = 0) => {
      const mat = new THREE.MeshStandardMaterial({
        color: isCyan ? 0x00f0ff : 0xff1e4d,
        emissive: isCyan ? 0x00d8ff : 0xff113d,
        emissiveIntensity: 1.9,
        roughness: 0.2
      });
      const bulb = addVoxel(gateGroup, x, y, z, 0.58, 0.68, 0.58, mat, false, false);
      addVoxel(gateGroup, x, y + 0.42, z, 0.78, 0.18, 0.78, matIron);
      flameMeshes.push({ mesh: bulb, mat, baseEmissive: 1.9, baseScale: 0.68, phase });

      const pl = new THREE.PointLight(isCyan ? 0x00e5ff : 0xff1e4d, intensity, 15, 1.5);
      pl.position.set(x, y, z + 0.9);
      gateGroup.add(pl);
      lanternLights.push({ light: pl, baseIntensity: intensity, phase });
    };

    addLantern(-3.6, 6.75, 0, true, 1.9, 0.4);
    addLantern(3.6, 6.75, 0, true, 1.9, 2.1);
    addLantern(-8.6, 4.95, 0, false, 1.7, 3.7);
    addLantern(8.6, 4.95, 0, false, 1.7, 5.2);

    const insideGlow = new THREE.PointLight(0x9d4edd, 2.0, 22, 1.4);
    insideGlow.position.set(0, 3.6, -4.5);
    scene.add(insideGlow);
    lanternLights.push({ light: insideGlow, baseIntensity: 2.0, phase: 1.3 });

    const buildVoxelGhost = (x: number, y: number, z: number, scale: number) => {
      const gg = new THREE.Group();
      gg.position.set(x, y, z);
      gg.scale.setScalar(scale);
      scene.add(gg);

      addVoxel(gg, 0, 1.45, 0, 0.85, 0.78, 0.85, matGhostBody, false, false);
      addVoxel(gg, 0, 1.88, 0, 0.62, 0.16, 0.62, matGhostDark, false, false);
      addVoxel(gg, 0, 0.85, 0, 0.72, 0.62, 0.72, matGhostBody, false, false);
      addVoxel(gg, 0, 0.42, 0, 0.44, 0.38, 0.44, matGhostDark, false, false);
      addVoxel(gg, 0, 0.15, 0, 0.22, 0.25, 0.22, matGhostBody, false, false);
      addVoxel(gg, -0.52, 0.92, 0.08, 0.24, 0.24, 0.34, matGhostBody, false, false);
      addVoxel(gg, 0.52, 0.92, 0.08, 0.24, 0.24, 0.34, matGhostBody, false, false);
      addVoxel(gg, -0.2, 1.45, 0.44, 0.14, 0.14, 0.06, matGhostEye, false, false);
      addVoxel(gg, 0.2, 1.45, 0.44, 0.14, 0.14, 0.06, matGhostEye, false, false);

      const gLight = new THREE.PointLight(0x22d3ee, 1.0, 8, 1.6);
      gLight.position.set(0, 1.2, 0.5);
      gg.add(gLight);
      return { group: gg, light: gLight };
    };

    const ghosts = [
      { cx: -1.4, cz: -2.2, rx: 1.5, rz: 1.2, y: 1.7, speed: 0.72, s: 1.1, p: 0.0 },
      { cx: 1.4, cz: -2.5, rx: 1.5, rz: 1.2, y: 2.0, speed: -0.68, s: 1.1, p: 1.5 },
      { cx: 0.0, cz: -5.2, rx: 2.8, rz: 1.4, y: 3.2, speed: 0.55, s: 1.2, p: 2.8 },
      { cx: -5.2, cz: -4.2, rx: 1.4, rz: 1.5, y: 1.5, speed: -0.6, s: 1.0, p: 4.1 },
      { cx: 5.2, cz: -4.2, rx: 1.4, rz: 1.5, y: 1.6, speed: 0.62, s: 1.0, p: 5.3 }
    ].map((cfg) => ({ ...buildVoxelGhost(cfg.cx, cfg.y, cfg.cz, cfg.s), cfg }));

    const embers: { mesh: THREE.Mesh; speedY: number; driftX: number; phase: number }[] = [];
    const pGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const pMats = [
      new THREE.MeshBasicMaterial({ color: 0xff1e4d, transparent: true, opacity: 0.7 }),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.68 }),
      new THREE.MeshBasicMaterial({ color: 0x9d4edd, transparent: true, opacity: 0.65 })
    ];
    for (let i = 0; i < 40; i++) {
      const pm = new THREE.Mesh(pGeo, pMats[i % pMats.length]);
      pm.position.set((Math.random() - 0.5) * 18, 0.3 + Math.random() * 7, -6 + Math.random() * 12);
      pm.scale.setScalar(0.5 + Math.random() * 0.9);
      scene.add(pm);
      embers.push({
        mesh: pm,
        speedY: 0.22 + Math.random() * 0.32,
        driftX: (Math.random() - 0.5) * 0.25,
        phase: Math.random() * Math.PI * 2
      });
    }

    let t = 0;
    let lastPerf = performance.now();
    let rafId = 0;
    const startDelay = 0.6;
    const closeDuration = 2.4;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min((now - lastPerf) / 1000, 0.05);
      lastPerf = now;

      if (!pausedRef.current) {
        t += dt;
        const raw = t >= startDelay ? Math.min(1, Math.max(0, (t - startDelay) / closeDuration)) : 0;
        const c = easeInOutCubic(raw);

        const gateAngle = (1.0 - c) * -1.15;
        gateLeftPivot.rotation.y = gateAngle;
        gateRightPivot.rotation.y = -gateAngle;

        const sceneFlicker = getContinuousFlicker(t, 0.7);
        ambientLight.intensity = baseAmbientIntensity * (0.75 + 0.25 * sceneFlicker);
        keyLight.intensity = baseKeyIntensity * (0.7 + 0.3 * sceneFlicker);
        matManorWin.emissiveIntensity = 0.45 + 0.75 * getContinuousFlicker(t, 3.1);

        for (let i = 0; i < flameMeshes.length; i++) {
          const f = flameMeshes[i];
          const fl = getContinuousFlicker(t, f.phase);
          f.mat.emissiveIntensity = f.baseEmissive * fl;
          f.mesh.scale.y = f.baseScale * (0.72 + 0.32 * fl) + Math.sin(t * 11.0 + f.phase) * 0.04;
        }
        for (let i = 0; i < lanternLights.length; i++) {
          const ll = lanternLights[i];
          const fl = getContinuousFlicker(t, ll.phase);
          ll.light.intensity = ll.baseIntensity * fl;
        }

        const ghostPresence = 0.45 + 0.55 * c;
        matGhostBody.opacity = 0.42 + 0.48 * c;
        matGhostDark.opacity = 0.45 + 0.48 * c;
        for (let i = 0; i < ghosts.length; i++) {
          const g = ghosts[i];
          const cfg = g.cfg;
          const ang = t * cfg.speed + cfg.p;
          const nx = cfg.cx + Math.cos(ang) * cfg.rx;
          const nz = cfg.cz + Math.sin(ang) * cfg.rz;
          const dx = -Math.sin(ang) * cfg.rx * cfg.speed;
          const dz = Math.cos(ang) * cfg.rz * cfg.speed;

          g.group.position.x = nx;
          g.group.position.z = nz;
          g.group.position.y = cfg.y + Math.sin(t * 1.9 + cfg.p) * 0.32;
          g.group.rotation.y = Math.atan2(dx, dz);
          g.light.intensity = 1.05 * ghostPresence;
        }

        for (let i = 0; i < embers.length; i++) {
          const e = embers[i];
          e.mesh.position.y += e.speedY * dt;
          e.mesh.position.x += Math.sin(t * 1.1 + e.phase) * e.driftX * dt;
          if (e.mesh.position.y > 7.5) {
            e.mesh.position.y = 0.2;
            e.mesh.position.x = (Math.random() - 0.5) * 18;
          }
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    const onResize = () => {
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
      textures.forEach((tex) => tex.dispose());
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
