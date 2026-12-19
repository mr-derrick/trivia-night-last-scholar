import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ClassroomVoxelBgProps {
  questionIndex?: number;
  paused?: boolean;
}

export const ClassroomVoxelBg: React.FC<ClassroomVoxelBgProps> = ({ paused = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0918);

    const width = window.innerWidth;
    const height = window.innerHeight;
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    const baseCamPos = new THREE.Vector3(0, 5.2, 16.8);
    const baseLookAt = new THREE.Vector3(0, 3.3, -2.0);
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
    renderer.toneMappingExposure = 1.72;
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

    const floorTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#120d1b';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
            ctx.fillStyle = '#07040c';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y) % 5 === 0) {
            ctx.fillStyle = '#1a1226';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const crimsonTileTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#3b0c18';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
            ctx.fillStyle = '#14040a';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x * 3 + y) % 7 === 0) {
            ctx.fillStyle = '#4e1121';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const wallpaperTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#140b18';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 4) {
        ctx.fillStyle = '#1d0f24';
        ctx.fillRect(x, 0, 2, s);
      }
      ctx.fillStyle = '#2b1229';
      ctx.fillRect(2, 4, 2, 2);
      ctx.fillRect(10, 12, 2, 2);
    });

    const woodTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#1d1118';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        ctx.fillStyle = y % 4 === 0 ? '#12090f' : y % 2 === 0 ? '#261620' : '#1b0f16';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const velvetTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#6c0d23';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x++) {
        if (x % 4 === 0) ctx.fillStyle = '#430615';
        else if (x % 4 === 1) ctx.fillStyle = '#8b1430';
        else ctx.fillStyle = '#620a1f';
        ctx.fillRect(x, 0, 1, s);
      }
    });

    const metalTex = makePixelTexture(16, (ctx, s) => {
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

    const boneTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#d4cab8';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if ((x * 5 + y * 3) % 9 === 0) {
            ctx.fillStyle = '#b9ad99';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y) % 11 === 0) {
            ctx.fillStyle = '#e5dccb';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const waxTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#8e1b30';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#b52842';
      ctx.fillRect(2, 0, 2, 10);
      ctx.fillRect(10, 0, 2, 13);
      ctx.fillStyle = '#5c0e1d';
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
      crtCtx.fillStyle = '#070b14';
      crtCtx.fillRect(0, 0, 32, 24);
      for (let y = 0; y < 24; y += 2) {
        crtCtx.fillStyle = 'rgba(0, 240, 255, 0.08)';
        crtCtx.fillRect(0, y, 32, 1);
      }
      const scanY = Math.floor((t * 14) % 24);
      crtCtx.fillStyle = '#00f0ff';
      crtCtx.fillRect(0, scanY, 32, 1);
      for (let x = 2; x < 30; x += 2) {
        const h = Math.floor(3 + Math.abs(Math.sin(t * 4.5 + x * 0.55)) * 10);
        crtCtx.fillStyle = x % 4 === 0 ? '#ff1e4d' : x % 6 === 0 ? '#9d4edd' : '#00e5ff';
        crtCtx.fillRect(x, 18 - h, 1, h);
      }
      const gx = Math.floor((Math.sin(t * 17) * 0.5 + 0.5) * 30);
      const gy = Math.floor((Math.cos(t * 23) * 0.5 + 0.5) * 22);
      crtCtx.fillStyle = '#ff2a5f';
      crtCtx.fillRect(gx, gy, 2, 1);
      crtTex.needsUpdate = true;
    }

    const matFloorDark = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.15 });
    const matFloorCrimson = new THREE.MeshStandardMaterial({ map: crimsonTileTex, roughness: 0.65, metalness: 0.18 });
    const matWall = new THREE.MeshStandardMaterial({ map: wallpaperTex, roughness: 0.88, metalness: 0.05 });
    const matWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78, metalness: 0.1 });
    const matVelvet = new THREE.MeshStandardMaterial({ map: velvetTex, roughness: 0.92, metalness: 0.04 });
    const matMetal = new THREE.MeshStandardMaterial({ map: metalTex, roughness: 0.35, metalness: 0.72 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xc9963b, roughness: 0.3, metalness: 0.8 });
    const matBone = new THREE.MeshStandardMaterial({ map: boneTex, roughness: 0.65, metalness: 0.05 });
    const matWax = new THREE.MeshStandardMaterial({ map: waxTex, roughness: 0.55, metalness: 0.05 });
    const matVoid = new THREE.MeshBasicMaterial({ color: 0x040207 });

    const matNeonCyan = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00d8ff, emissiveIntensity: 1.8, roughness: 0.2 });
    const matNeonRed = new THREE.MeshStandardMaterial({ color: 0xff1e4d, emissive: 0xff113d, emissiveIntensity: 1.9, roughness: 0.2 });
    const matNeonViolet = new THREE.MeshStandardMaterial({ color: 0x9d4edd, emissive: 0x7b2cbf, emissiveIntensity: 1.7, roughness: 0.25 });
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

    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    for (let gx = -13; gx <= 13; gx++) {
      for (let gz = -8; gz <= 9; gz++) {
        const isCrimson = (gx + gz) % 2 === 0;
        addVoxel(roomGroup, gx, -0.5, gz, 0.98, 1, 0.98, isCrimson ? matFloorCrimson : matFloorDark, false, true);
      }
    }

    addVoxel(roomGroup, 0, 5.5, -8.5, 28, 12, 1, matWall, false, true);
    addVoxel(roomGroup, 0, 1.4, -7.9, 28, 2.8, 0.3, matWood, true, true);
    addVoxel(roomGroup, 0, 2.85, -7.75, 27, 0.14, 0.18, matNeonViolet, false, false);
    addVoxel(roomGroup, 0, 9.6, -7.8, 27, 0.18, 0.24, matNeonRed, false, false);

    addVoxel(roomGroup, -13.5, 5.5, 0.5, 1, 12, 19, matWall, false, true);
    addVoxel(roomGroup, 13.5, 5.5, 0.5, 1, 12, 19, matWall, false, true);
    addVoxel(roomGroup, -12.9, 1.4, 0.5, 0.3, 2.8, 18, matWood, false, true);
    addVoxel(roomGroup, 12.9, 1.4, 0.5, 0.3, 2.8, 18, matWood, false, true);

    addVoxel(roomGroup, -4.6, 5.2, -7.7, 0.6, 7.6, 0.4, matWood, true, true);
    addVoxel(roomGroup, 4.6, 5.2, -7.7, 0.6, 7.6, 0.4, matWood, true, true);
    addVoxel(roomGroup, 0, 8.9, -7.7, 9.8, 0.6, 0.4, matWood, true, true);
    addVoxel(roomGroup, -4.25, 5.2, -7.55, 0.12, 6.8, 0.14, matNeonCyan, false, false);
    addVoxel(roomGroup, 4.25, 5.2, -7.55, 0.12, 6.8, 0.14, matNeonCyan, false, false);

    const curtainSwags: { mesh: THREE.Mesh; baseZ: number; phase: number }[] = [];
    function buildCurtainColumn(startX: number, dir: number) {
      const g = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const x = startX + i * 0.85 * dir;
        const depth = i % 2 === 0 ? 0.9 : 0.6;
        const pleat = addVoxel(g, x, 5.3, -6.9 + (i % 2) * 0.25, 0.86, 10.6, depth, matVelvet, true, true);
        curtainSwags.push({ mesh: pleat, baseZ: pleat.position.z, phase: i * 0.8 + startX });
      }
      addVoxel(g, startX + 1.7 * dir, 3.2, -6.55, 3.6, 0.32, 0.95, matGold, true, true);
      addVoxel(g, startX + 1.8 * dir, 10.1, -6.4, 4.8, 1.1, 1.2, matVelvet, true, true);
      roomGroup.add(g);
    }
    buildCurtainColumn(-11.8, 1);
    buildCurtainColumn(11.8, -1);

    const podiumGroup = new THREE.Group();
    podiumGroup.position.set(-6.8, 0, 1.8);
    podiumGroup.rotation.y = 0.48;
    scene.add(podiumGroup);

    addVoxel(podiumGroup, 0, 0.2, 0, 2.4, 0.4, 1.8, matWood);
    addVoxel(podiumGroup, 0, 1.5, 0, 1.8, 2.2, 1.3, matWood);
    addVoxel(podiumGroup, 0, 2.75, 0.05, 2.3, 0.35, 1.65, matWood);
    addVoxel(podiumGroup, 0, 2.55, 0.72, 1.9, 0.12, 0.12, matNeonCyan, false, false);
    addVoxel(podiumGroup, -0.78, 1.5, 0.68, 0.12, 1.9, 0.1, matNeonRed, false, false);
    addVoxel(podiumGroup, 0.78, 1.5, 0.68, 0.12, 1.9, 0.1, matNeonRed, false, false);
    addVoxel(podiumGroup, 0, 1.5, 0.68, 0.6, 0.6, 0.12, matMetal);
    addVoxel(podiumGroup, 0, 1.5, 0.74, 0.32, 0.32, 0.08, matNeonViolet, false, false);

    const micGroup = new THREE.Group();
    micGroup.position.set(0.35, 2.95, 0.15);
    podiumGroup.add(micGroup);
    addVoxel(micGroup, 0, 0.08, 0, 0.42, 0.16, 0.42, matMetal);
    addVoxel(micGroup, 0, 0.55, 0, 0.12, 0.85, 0.12, matMetal);
    addVoxel(micGroup, 0, 1.12, 0.05, 0.34, 0.44, 0.34, matMetal);
    addVoxel(micGroup, 0, 1.12, 0.23, 0.22, 0.3, 0.05, matNeonRed, false, false);

    const crtGroup = new THREE.Group();
    crtGroup.position.set(7.2, 0, 1.2);
    crtGroup.rotation.y = -0.52;
    scene.add(crtGroup);

    function buildCRT(x: number, y: number, z: number, scale: number, rotY: number) {
      const tv = new THREE.Group();
      tv.position.set(x, y, z);
      tv.scale.setScalar(scale);
      tv.rotation.y = rotY;
      addVoxel(tv, 0, 0.9, 0, 2.2, 1.8, 1.6, matMetal);
      addVoxel(tv, 0, 0.92, 0.78, 1.9, 1.45, 0.14, matWood);
      addVoxel(tv, -0.1, 0.92, 0.84, 1.42, 1.12, 0.06, matCRTScreen, false, false);
      addVoxel(tv, 0.74, 1.15, 0.85, 0.18, 0.18, 0.1, matGold);
      addVoxel(tv, 0.74, 0.8, 0.85, 0.18, 0.18, 0.1, matNeonCyan, false, false);
      addVoxel(tv, -0.35, 2.2, -0.1, 0.08, 0.9, 0.08, matMetal);
      addVoxel(tv, 0.35, 2.1, -0.1, 0.08, 0.75, 0.08, matMetal);
      addVoxel(tv, -0.35, 2.68, -0.1, 0.14, 0.14, 0.14, matNeonRed, false, false);
      crtGroup.add(tv);
    }

    addVoxel(crtGroup, 0, 0.7, 0, 2.6, 1.4, 2.0, matWood);
    buildCRT(0, 1.4, 0, 1.0, 0.0);
    buildCRT(-0.15, 3.2, -0.05, 0.78, 0.18);

    const flameMeshes: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    const candleLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[] = [];

    function buildCandelabra(x: number, y: number, z: number, scale: number) {
      const cg = new THREE.Group();
      cg.position.set(x, y, z);
      cg.scale.setScalar(scale);
      scene.add(cg);

      addVoxel(cg, 0, 1.1, 0, 1.2, 2.2, 1.2, matWood);
      addVoxel(cg, 0, 2.25, 0, 1.4, 0.25, 1.4, matGold);
      addVoxel(cg, 0, 3.0, 0, 0.26, 1.3, 0.26, matGold);
      addVoxel(cg, 0, 3.1, 0, 1.6, 0.2, 0.22, matGold);

      [-0.7, 0, 0.7].forEach((ox, idx) => {
        const cy = idx === 1 ? 3.85 : 3.55;
        addVoxel(cg, ox, cy - 0.15, 0, 0.34, 0.14, 0.34, matGold);
        addVoxel(cg, ox, cy + 0.22, 0, 0.22, 0.6, 0.22, matWax);

        const flameMat = new THREE.MeshBasicMaterial({ color: idx === 1 ? 0xff4d6d : 0xffaa33 });
        const flame = addVoxel(cg, ox, cy + 0.65, 0, 0.16, 0.26, 0.16, flameMat, false, false);
        flameMeshes.push({ mesh: flame, baseY: flame.position.y, phase: x + idx * 1.7 });
      });

      const pl = new THREE.PointLight(0xff4d4d, 1.8, 12, 1.6);
      pl.position.set(x, y + 4.3 * scale, z + 0.3);
      scene.add(pl);
      candleLights.push({ light: pl, baseIntensity: 1.8, phase: x * 0.9 });
    }

    buildCandelabra(-8.2, 0, -4.4, 1.0);
    buildCandelabra(8.2, 0, -4.4, 1.0);

    function buildVoxelSkull(x: number, y: number, z: number, rotY: number, scale: number, eyeColor: number) {
      const sk = new THREE.Group();
      sk.position.set(x, y, z);
      sk.rotation.y = rotY;
      sk.scale.setScalar(scale);
      scene.add(sk);

      addVoxel(sk, 0, 0.55, 0, 1.0, 0.85, 1.0, matBone);
      addVoxel(sk, 0, 0.98, -0.04, 0.82, 0.22, 0.82, matBone);
      addVoxel(sk, 0, 0.18, 0.12, 0.72, 0.32, 0.68, matBone);
      addVoxel(sk, -0.24, 0.52, 0.48, 0.24, 0.24, 0.12, matVoid, false, false);
      addVoxel(sk, 0.24, 0.52, 0.48, 0.24, 0.24, 0.12, matVoid, false, false);
      const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
      addVoxel(sk, -0.24, 0.52, 0.53, 0.1, 0.1, 0.06, eyeMat, false, false);
      addVoxel(sk, 0.24, 0.52, 0.53, 0.1, 0.1, 0.06, eyeMat, false, false);
      addVoxel(sk, 0, 0.35, 0.5, 0.14, 0.16, 0.08, matVoid, false, false);
      addVoxel(sk, -0.2, 0.06, 0.46, 0.1, 0.12, 0.08, matBone);
      addVoxel(sk, 0, 0.06, 0.46, 0.1, 0.12, 0.08, matBone);
      addVoxel(sk, 0.2, 0.06, 0.46, 0.1, 0.12, 0.08, matBone);
      return sk;
    }

    const skullLeft = buildVoxelSkull(-6.1, 2.95, 2.2, 0.38, 0.65, 0x00f0ff);
    const skullRight = buildVoxelSkull(8.5, 1.4, 2.0, -0.65, 0.72, 0xff1e4d);

    const ambientLight = new THREE.AmbientLight(0x4a2f6e, 1.35);
    scene.add(ambientLight);

    const mainSpot = new THREE.SpotLight(0xb366ff, 3.2, 42, Math.PI / 3.2, 0.55, 1.0);
    mainSpot.position.set(0, 13, 6);
    mainSpot.target.position.set(0, 2.5, -4);
    mainSpot.castShadow = true;
    mainSpot.shadow.mapSize.width = 1024;
    mainSpot.shadow.mapSize.height = 1024;
    scene.add(mainSpot);
    scene.add(mainSpot.target);

    const centerFillLight = new THREE.PointLight(0xe9d5ff, 2.4, 26, 1.2);
    centerFillLight.position.set(0, 5.4, -3.5);
    scene.add(centerFillLight);

    const cyanSideLight = new THREE.PointLight(0x00e5ff, 2.6, 22, 1.3);
    cyanSideLight.position.set(6.5, 4.5, 3.5);
    scene.add(cyanSideLight);

    const crimsonSideLight = new THREE.PointLight(0xff1e4d, 2.7, 22, 1.3);
    crimsonSideLight.position.set(-6.5, 4.5, 3.5);
    scene.add(crimsonSideLight);

    const beamGeo = new THREE.ConeGeometry(3.6, 12, 16, 1, true);
    const beamLeft = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff1e4d,
        transparent: true,
        opacity: 0.04,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    beamLeft.position.set(-6.8, 6.2, 1.5);
    beamLeft.rotation.z = -0.14;
    scene.add(beamLeft);

    const beamRight = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.035,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    beamRight.position.set(7.0, 6.2, 1.2);
    beamRight.rotation.z = 0.14;
    scene.add(beamRight);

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
        camera.position.x = baseCamPos.x + Math.sin(t * 0.32) * 0.65;
        camera.position.y = baseCamPos.y + Math.cos(t * 0.24) * 0.22;
        camera.lookAt(baseLookAt.x + Math.sin(t * 0.22) * 0.25, baseLookAt.y, baseLookAt.z);

        for (let i = 0; i < flameMeshes.length; i++) {
          const f = flameMeshes[i];
          const flicker = Math.sin(t * 9.5 + f.phase) * 0.14 + Math.cos(t * 15.2 + f.phase) * 0.08;
          f.mesh.scale.y = 0.26 + flicker * 0.35;
          f.mesh.position.y = f.baseY + flicker * 0.12;
        }
        for (let i = 0; i < candleLights.length; i++) {
          const cl = candleLights[i];
          cl.light.intensity =
            cl.baseIntensity + Math.sin(t * 8.0 + cl.phase) * 0.35 + Math.cos(t * 13.7 + cl.phase) * 0.2;
        }

        for (let i = 0; i < curtainSwags.length; i++) {
          const cs = curtainSwags[i];
          cs.mesh.position.z = cs.baseZ + Math.sin(t * 0.9 + cs.phase) * 0.04;
        }

        skullLeft.rotation.y = 0.38 + Math.sin(t * 0.7) * 0.06;
        skullRight.rotation.y = -0.65 + Math.cos(t * 0.6) * 0.06;
      } else {
        camera.position.copy(baseCamPos);
        camera.lookAt(baseLookAt);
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
