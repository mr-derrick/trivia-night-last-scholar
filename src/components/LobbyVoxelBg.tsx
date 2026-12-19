import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export const LobbyVoxelBg: React.FC<{ paused?: boolean }> = ({ paused = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x160e22);

    const width = window.innerWidth;
    const height = window.innerHeight;
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 130);
    const baseCamPos = new THREE.Vector3(0, 4.5, 16.5);
    const baseLookAt = new THREE.Vector3(0, 3.2, -5.0);
    camera.position.copy(baseCamPos);
    camera.lookAt(baseLookAt);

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
    renderer.toneMappingExposure = 1.85;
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

    const tileDarkTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#140e1d';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
            ctx.fillStyle = '#09050e';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y * 2) % 7 === 0) {
            ctx.fillStyle = '#1d1429';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const tilePlumTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#250e1c';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
            ctx.fillStyle = '#0d040b';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x * 3 + y) % 6 === 0) {
            ctx.fillStyle = '#331226';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const carpetTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#5a0e22';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || x === s - 1) {
            ctx.fillStyle = '#b8862d';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y) % 4 === 0) {
            ctx.fillStyle = '#470919';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const wallTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#180e1f';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 4) {
        ctx.fillStyle = '#20132a';
        ctx.fillRect(x, 0, 2, s);
      }
      ctx.fillStyle = '#2a1632';
      ctx.fillRect(2, 4, 2, 2);
      ctx.fillRect(10, 12, 2, 2);
    });

    const woodTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#24141b';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        ctx.fillStyle = y % 4 === 0 ? '#150a10' : y % 2 === 0 ? '#2f1a23' : '#1f1117';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const lockerTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#1d1c2b';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#0f0e18';
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, 0, 1, s);
      ctx.fillStyle = '#090910';
      ctx.fillRect(4, 3, 8, 1);
      ctx.fillRect(4, 5, 8, 1);
      ctx.fillRect(4, 7, 8, 1);
    });

    const velvetTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#6c1026';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x++) {
        if (x % 4 === 0) ctx.fillStyle = '#440716';
        else if (x % 4 === 1) ctx.fillStyle = '#8b1734';
        else ctx.fillStyle = '#600d21';
        ctx.fillRect(x, 0, 1, s);
      }
    });

    const leatherTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#2d151d';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#3d1c27';
      ctx.fillRect(2, 2, 12, 12);
      ctx.fillStyle = '#1c0b11';
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, s - 1, s, 1);
    });

    const metalTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#272636';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if ((x + y * 2) % 6 === 0) {
            ctx.fillStyle = '#36344a';
            ctx.fillRect(x, y, 1, 1);
          } else if (x === 0 || y === 0) {
            ctx.fillStyle = '#171622';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const waxTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#991f36';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#c42d49';
      ctx.fillRect(2, 0, 2, 10);
      ctx.fillRect(10, 0, 2, 13);
      ctx.fillStyle = '#631020';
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
      crtCtx.fillStyle = '#0c0712';
      crtCtx.fillRect(0, 0, 32, 24);
      for (let y = 0; y < 24; y += 2) {
        crtCtx.fillStyle = 'rgba(245, 158, 11, 0.08)';
        crtCtx.fillRect(0, y, 32, 1);
      }
      const scanY = Math.floor((t * 12) % 24);
      crtCtx.fillStyle = '#f59e0b';
      crtCtx.fillRect(0, scanY, 32, 1);
      for (let x = 2; x < 30; x += 3) {
        const h = Math.floor(2 + Math.abs(Math.sin(t * 3.8 + x * 0.6)) * 9);
        crtCtx.fillStyle = x % 2 === 0 ? '#e11d48' : '#f59e0b';
        crtCtx.fillRect(x, 19 - h, 2, h);
      }
      const gx = Math.floor((Math.sin(t * 19) * 0.5 + 0.5) * 30);
      const gy = Math.floor((Math.cos(t * 23) * 0.5 + 0.5) * 22);
      crtCtx.fillStyle = '#fbbf24';
      crtCtx.fillRect(gx, gy, 2, 1);
      crtTex.needsUpdate = true;
    }

    const matTileDark = new THREE.MeshStandardMaterial({ map: tileDarkTex, roughness: 0.74, metalness: 0.14 });
    const matTilePlum = new THREE.MeshStandardMaterial({ map: tilePlumTex, roughness: 0.68, metalness: 0.16 });
    const matCarpet = new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.9, metalness: 0.05 });
    const matWall = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.88, metalness: 0.05 });
    const matWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.76, metalness: 0.1 });
    const matLocker = new THREE.MeshStandardMaterial({ map: lockerTex, roughness: 0.48, metalness: 0.55 });
    const matVelvet = new THREE.MeshStandardMaterial({ map: velvetTex, roughness: 0.92, metalness: 0.04 });
    const matLeather = new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.65, metalness: 0.1 });
    const matMetal = new THREE.MeshStandardMaterial({ map: metalTex, roughness: 0.36, metalness: 0.7 });
    const matBrass = new THREE.MeshStandardMaterial({ color: 0xd49b38, roughness: 0.28, metalness: 0.82 });
    const matWax = new THREE.MeshStandardMaterial({ map: waxTex, roughness: 0.55, metalness: 0.05 });
    const matClockFace = new THREE.MeshStandardMaterial({ color: 0x160f1d, roughness: 0.6 });

    const matGlowAmber = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.85,
      roughness: 0.25
    });
    const matGlowCrimson = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0xbe123c,
      emissiveIntensity: 1.8,
      roughness: 0.25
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

    const hallGroup = new THREE.Group();
    scene.add(hallGroup);

    for (let gx = -13; gx <= 13; gx++) {
      for (let gz = -14; gz <= 10; gz++) {
        const isRunner = Math.abs(gx) <= 2;
        const mat = isRunner ? matCarpet : (gx + gz) % 2 === 0 ? matTilePlum : matTileDark;
        addVoxel(hallGroup, gx, -0.5, gz, 0.98, 1, 0.98, mat, false, true);
      }
    }

    addVoxel(hallGroup, 0, 5.5, -14.5, 28, 12, 1, matWall, false, true);
    addVoxel(hallGroup, 0, 1.3, -13.9, 28, 2.6, 0.28, matWood, true, true);
    addVoxel(hallGroup, 0, 3.6, -13.8, 4.6, 7.2, 0.35, matWood);
    addVoxel(hallGroup, -1.05, 3.4, -13.6, 1.8, 6.6, 0.22, matLeather);
    addVoxel(hallGroup, 1.05, 3.4, -13.6, 1.8, 6.6, 0.22, matLeather);
    addVoxel(hallGroup, 0, 3.4, -13.52, 0.08, 6.5, 0.1, matGlowCrimson, false, false);
    addVoxel(hallGroup, 0, 6.75, -13.52, 4.2, 0.1, 0.1, matGlowAmber, false, false);
    addVoxel(hallGroup, 0, 3.1, -13.4, 3.4, 0.22, 0.18, matMetal);
    addVoxel(hallGroup, 0, 2.8, -13.32, 0.45, 0.55, 0.22, matBrass);

    addVoxel(hallGroup, -13.5, 5.5, -2, 1, 12, 26, matWall, false, true);
    addVoxel(hallGroup, 13.5, 5.5, -2, 1, 12, 26, matWall, false, true);
    addVoxel(hallGroup, -12.9, 1.3, -2, 0.28, 2.6, 25, matWood, false, true);
    addVoxel(hallGroup, 12.9, 1.3, -2, 0.28, 2.6, 25, matWood, false, true);

    for (let bz = -11; bz <= 9; bz += 5) {
      addVoxel(hallGroup, 0, 10.6, bz, 26, 0.65, 0.65, matWood, false, false);
    }

    const deskGroup = new THREE.Group();
    deskGroup.position.set(-8.6, 0, 3.2);
    deskGroup.rotation.y = 0.35;
    scene.add(deskGroup);

    addVoxel(deskGroup, 0, 0.18, 0, 3.4, 0.36, 1.6, matWood);
    addVoxel(deskGroup, 0, 1.35, 0, 3.0, 2.0, 1.3, matWood);
    addVoxel(deskGroup, 0, 2.5, 0.05, 3.4, 0.28, 1.65, matWood);
    addVoxel(deskGroup, 0, 2.25, 0.7, 2.8, 0.1, 0.12, matGlowAmber, false, false);
    addVoxel(deskGroup, 0, 1.35, 0.68, 1.2, 1.2, 0.08, matLeather);
    addVoxel(deskGroup, 0.75, 2.68, 0.35, 0.42, 0.08, 0.42, matMetal);
    addVoxel(deskGroup, 0.75, 2.8, 0.35, 0.3, 0.18, 0.3, matBrass);
    addVoxel(deskGroup, 0.75, 2.94, 0.35, 0.1, 0.1, 0.1, matBrass);

    const keyRack = new THREE.Group();
    keyRack.position.set(-12.7, 4.6, 2.8);
    keyRack.rotation.y = Math.PI / 2;
    scene.add(keyRack);
    addVoxel(keyRack, 0, 0, 0, 3.4, 2.2, 0.22, matWood);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 5; c++) {
        const kx = -1.2 + c * 0.6;
        const ky = 0.5 - r * 0.9;
        addVoxel(keyRack, kx, ky, 0.14, 0.12, 0.12, 0.1, matBrass);
        if (!(r === 1 && c === 2)) {
          addVoxel(
            keyRack,
            kx,
            ky - 0.26,
            0.16,
            0.16,
            0.34,
            0.06,
            (r + c) % 2 === 0 ? matBrass : matGlowCrimson,
            false,
            false
          );
        }
      }
    }

    for (let i = 0; i < 5; i++) {
      const lz = -1.2 - i * 1.65;
      addVoxel(hallGroup, -12.1, 2.6, lz, 1.2, 5.2, 1.5, matLocker);
      if (i === 2) {
        addVoxel(hallGroup, -11.35, 2.6, lz + 0.55, 0.12, 5.0, 1.25, matLocker);
        addVoxel(hallGroup, -11.6, 2.8, lz, 0.18, 4.2, 0.8, matGlowAmber, false, false);
      }
      addVoxel(hallGroup, -11.45, 2.7, lz - 0.35, 0.1, 0.32, 0.12, matBrass);
    }

    const crtGroup = new THREE.Group();
    crtGroup.position.set(8.8, 0, 2.8);
    crtGroup.rotation.y = -0.45;
    scene.add(crtGroup);

    function buildCRT(x: number, y: number, z: number, scale: number, rotY: number) {
      const tv = new THREE.Group();
      tv.position.set(x, y, z);
      tv.scale.setScalar(scale);
      tv.rotation.y = rotY;
      addVoxel(tv, 0, 0.9, 0, 2.2, 1.8, 1.6, matMetal);
      addVoxel(tv, 0, 0.92, 0.78, 1.9, 1.45, 0.14, matWood);
      addVoxel(tv, -0.1, 0.92, 0.84, 1.42, 1.12, 0.06, matCRTScreen, false, false);
      addVoxel(tv, 0.74, 1.15, 0.85, 0.18, 0.18, 0.1, matBrass);
      addVoxel(tv, 0.74, 0.8, 0.85, 0.18, 0.18, 0.1, matGlowAmber, false, false);
      addVoxel(tv, -0.35, 2.2, -0.1, 0.08, 0.9, 0.08, matMetal);
      addVoxel(tv, 0.35, 2.1, -0.1, 0.08, 0.75, 0.08, matMetal);
      addVoxel(tv, -0.35, 2.68, -0.1, 0.14, 0.14, 0.14, matGlowCrimson, false, false);
      crtGroup.add(tv);
    }

    addVoxel(crtGroup, 0, 0.7, 0, 2.8, 1.4, 2.0, matWood);
    buildCRT(0, 1.4, 0, 1.0, 0);
    buildCRT(-0.15, 3.2, -0.05, 0.78, 0.16);

    const bench = new THREE.Group();
    bench.position.set(11.4, 0, -4.5);
    bench.rotation.y = -Math.PI / 2;
    scene.add(bench);
    addVoxel(bench, 0, 0.95, 0, 4.4, 0.22, 1.3, matWood);
    addVoxel(bench, -1.8, 0.45, 0, 0.28, 0.9, 1.1, matMetal);
    addVoxel(bench, 1.8, 0.45, 0, 0.28, 0.9, 1.1, matMetal);
    addVoxel(bench, 0, 1.7, -0.55, 4.4, 1.1, 0.22, matWood);

    const clockGroup = new THREE.Group();
    clockGroup.position.set(12.2, 0, -9.2);
    clockGroup.rotation.y = -Math.PI / 2;
    scene.add(clockGroup);
    addVoxel(clockGroup, 0, 2.8, 0, 1.6, 5.6, 1.1, matWood);
    addVoxel(clockGroup, 0, 4.6, 0.56, 1.1, 1.1, 0.1, matClockFace, false, false);
    const clockMinHand = addVoxel(clockGroup, 0, 4.78, 0.64, 0.07, 0.38, 0.06, matGlowAmber, false, false);
    const clockHourHand = addVoxel(clockGroup, 0.12, 4.6, 0.64, 0.26, 0.07, 0.06, matGlowCrimson, false, false);
    const pendulum = addVoxel(clockGroup, 0, 2.2, 0.56, 0.12, 1.4, 0.1, matBrass);

    const ropeSwags: { mesh: THREE.Mesh; baseZ: number; phase: number }[] = [];
    function buildStanchionPair(x1: number, z1: number, x2: number, z2: number) {
      [
        [x1, z1],
        [x2, z2]
      ].forEach(([px, pz]) => {
        addVoxel(hallGroup, px, 0.08, pz, 0.55, 0.16, 0.55, matBrass);
        addVoxel(hallGroup, px, 1.1, pz, 0.14, 1.9, 0.14, matBrass);
        addVoxel(hallGroup, px, 2.15, pz, 0.26, 0.26, 0.26, matBrass);
      });
      const steps = 6;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const rx = x1 + (x2 - x1) * t;
        const rz = z1 + (z2 - z1) * t;
        const sag = Math.sin(t * Math.PI) * 0.42;
        const seg = addVoxel(hallGroup, rx, 1.88 - sag, rz, 0.34, 0.14, 0.14, matVelvet);
        ropeSwags.push({ mesh: seg, baseZ: rz, phase: rx + rz });
      }
    }
    buildStanchionPair(-10.4, 6.8, -6.6, 6.2);
    buildStanchionPair(6.6, 6.2, 10.4, 6.8);

    function buildTrunk(x: number, y: number, z: number, rotY: number, sx: number, sy: number, sz: number) {
      const tg = new THREE.Group();
      tg.position.set(x, y, z);
      tg.rotation.y = rotY;
      scene.add(tg);
      addVoxel(tg, 0, sy * 0.5, 0, sx, sy, sz, matLeather);
      addVoxel(tg, -sx * 0.36, sy * 0.5, 0, 0.14, sy + 0.06, sz + 0.06, matBrass);
      addVoxel(tg, sx * 0.36, sy * 0.5, 0, 0.14, sy + 0.06, sz + 0.06, matBrass);
      addVoxel(tg, 0, sy * 0.65, sz * 0.52, 0.28, 0.22, 0.08, matBrass);
    }
    buildTrunk(-10.6, 0, 8.2, 0.3, 2.2, 1.1, 1.3);
    buildTrunk(-10.4, 1.1, 8.1, -0.15, 1.6, 0.8, 1.0);
    buildTrunk(10.5, 0, 8.0, -0.35, 2.3, 1.15, 1.35);

    const flameMeshes: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    const flickerLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[] = [];

    function buildCandelabra(x: number, y: number, z: number, scale: number) {
      const cg = new THREE.Group();
      cg.position.set(x, y, z);
      cg.scale.setScalar(scale);
      scene.add(cg);

      addVoxel(cg, 0, 0.12, 0, 0.8, 0.24, 0.8, matBrass);
      addVoxel(cg, 0, 0.75, 0, 0.22, 1.1, 0.22, matBrass);
      addVoxel(cg, 0, 0.9, 0, 1.4, 0.18, 0.2, matBrass);

      [-0.6, 0, 0.6].forEach((ox, idx) => {
        const cy = idx === 1 ? 1.55 : 1.3;
        addVoxel(cg, ox, cy - 0.15, 0, 0.3, 0.12, 0.3, matBrass);
        addVoxel(cg, ox, cy + 0.18, 0, 0.2, 0.52, 0.2, matWax);
        const flameMat = new THREE.MeshBasicMaterial({ color: idx === 1 ? 0xff3b5c : 0xfbbf24 });
        const flame = addVoxel(cg, ox, cy + 0.56, 0, 0.15, 0.24, 0.15, flameMat, false, false);
        flameMeshes.push({ mesh: flame, baseY: flame.position.y, phase: x + idx * 1.6 });
      });

      const pl = new THREE.PointLight(0xf59e0b, 2.8, 15, 1.4);
      pl.position.set(x, y + 2.1 * scale, z + 0.3);
      scene.add(pl);
      flickerLights.push({ light: pl, baseIntensity: 2.8, phase: x * 0.8 });
    }

    buildCandelabra(-9.4, 2.64, 2.9, 0.85);
    buildCandelabra(9.6, 1.4, 3.2, 0.85);

    function buildWallSconce(x: number, y: number, z: number, side: number) {
      const sg = new THREE.Group();
      sg.position.set(x, y, z);
      scene.add(sg);
      addVoxel(sg, 0, 0, 0, 0.25, 0.7, 0.35, matBrass);
      addVoxel(sg, side * 0.45, 0.15, 0, 0.65, 0.16, 0.16, matBrass);
      addVoxel(sg, side * 0.7, 0.45, 0, 0.2, 0.5, 0.2, matWax);
      const flame = addVoxel(
        sg,
        side * 0.7,
        0.82,
        0,
        0.14,
        0.22,
        0.14,
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
        false,
        false
      );
      flameMeshes.push({ mesh: flame, baseY: flame.position.y, phase: z * 0.7 });
    }
    buildWallSconce(-12.8, 5.4, -2.5, 1);
    buildWallSconce(-12.8, 5.4, -8.5, 1);
    buildWallSconce(12.8, 5.4, -2.5, -1);
    buildWallSconce(12.8, 5.4, -8.5, -1);

    const chandelier = new THREE.Group();
    chandelier.position.set(0, 11.2, -3.5);
    scene.add(chandelier);

    addVoxel(chandelier, 0, -1.2, 0, 0.16, 2.4, 0.16, matBrass);
    addVoxel(chandelier, 0, -2.5, 0, 3.2, 0.22, 0.32, matBrass);
    addVoxel(chandelier, 0, -2.5, 0, 0.32, 0.22, 3.2, matBrass);
    [
      [-1.4, 0],
      [1.4, 0],
      [0, -1.4],
      [0, 1.4]
    ].forEach(([bx, bz]) => {
      addVoxel(chandelier, bx, -2.2, bz, 0.24, 0.45, 0.24, matWax);
      const f = addVoxel(
        chandelier,
        bx,
        -1.85,
        bz,
        0.18,
        0.28,
        0.18,
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
        false,
        false
      );
      flameMeshes.push({ mesh: f, baseY: f.position.y, phase: bx + bz });
    });

    const chandLight = new THREE.PointLight(0xf59e0b, 3.4, 26, 1.3);
    chandLight.position.set(0, 8.6, -3.5);
    scene.add(chandLight);
    flickerLights.push({ light: chandLight, baseIntensity: 3.4, phase: 1.3 });

    scene.add(new THREE.AmbientLight(0x4a3160, 1.75));

    const corridorSpot = new THREE.SpotLight(0xbe123c, 3.8, 42, Math.PI / 3.4, 0.65, 1.1);
    corridorSpot.position.set(0, 12.5, 4);
    corridorSpot.target.position.set(0, 1.5, -8);
    corridorSpot.castShadow = true;
    corridorSpot.shadow.mapSize.width = 1024;
    corridorSpot.shadow.mapSize.height = 1024;
    scene.add(corridorSpot);
    scene.add(corridorSpot.target);

    const leftAmberLight = new THREE.PointLight(0xf59e0b, 2.8, 20, 1.35);
    leftAmberLight.position.set(-7.5, 4.5, 4.5);
    scene.add(leftAmberLight);

    const rightCrimsonLight = new THREE.PointLight(0xe11d48, 3.0, 20, 1.35);
    rightCrimsonLight.position.set(7.5, 4.5, 4.5);
    scene.add(rightCrimsonLight);

    const particleCount = 115;
    const particles: { mesh: THREE.Mesh; speedY: number; driftX: number; phase: number }[] = [];
    const pGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);
    const pMats = [
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.78 }),
      new THREE.MeshBasicMaterial({ color: 0xe11d48, transparent: true, opacity: 0.72 }),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.55 })
    ];

    for (let i = 0; i < particleCount; i++) {
      const pm = new THREE.Mesh(pGeo, pMats[i % pMats.length]);
      pm.position.set((Math.random() - 0.5) * 23, Math.random() * 10, (Math.random() - 0.5) * 20 - 2);
      pm.scale.setScalar(0.5 + Math.random() * 1.1);
      scene.add(pm);
      particles.push({
        mesh: pm,
        speedY: 0.2 + Math.random() * 0.38,
        driftX: (Math.random() - 0.5) * 0.32,
        phase: Math.random() * Math.PI * 2
      });
    }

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
        camera.position.x = baseCamPos.x + Math.sin(t * 0.28) * 0.55;
        camera.position.y = baseCamPos.y + Math.cos(t * 0.21) * 0.18;
        camera.lookAt(baseLookAt.x + Math.sin(t * 0.19) * 0.22, baseLookAt.y, baseLookAt.z);

        chandelier.rotation.z = Math.sin(t * 0.9) * 0.035;
        chandelier.rotation.x = Math.cos(t * 0.7) * 0.02;

        clockMinHand.rotation.z = -t * 0.4;
        clockHourHand.rotation.z = -t * 0.06;
        pendulum.rotation.z = Math.sin(t * 2.2) * 0.12;

        for (let i = 0; i < flameMeshes.length; i++) {
          const f = flameMeshes[i];
          const flicker = Math.sin(t * 9.5 + f.phase) * 0.14 + Math.cos(t * 15.2 + f.phase) * 0.08;
          f.mesh.scale.y = 0.24 + flicker * 0.32;
          f.mesh.position.y = f.baseY + flicker * 0.11;
        }
        for (let i = 0; i < flickerLights.length; i++) {
          const fl = flickerLights[i];
          fl.light.intensity =
            fl.baseIntensity + Math.sin(t * 7.5 + fl.phase) * 0.32 + Math.cos(t * 13.1 + fl.phase) * 0.18;
        }

        for (let i = 0; i < ropeSwags.length; i++) {
          const rs = ropeSwags[i];
          rs.mesh.position.z = rs.baseZ + Math.sin(t * 1.1 + rs.phase) * 0.025;
        }

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.mesh.position.y += p.speedY * dt;
          p.mesh.position.x += Math.sin(t * 1.1 + p.phase) * p.driftX * dt;
          p.mesh.rotation.x += dt * 0.8;
          p.mesh.rotation.y += dt * 0.6;
          if (p.mesh.position.y > 10.5) {
            p.mesh.position.y = 0.1;
            p.mesh.position.x = (Math.random() - 0.5) * 23;
          }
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
