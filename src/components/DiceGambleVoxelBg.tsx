import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export const DiceGambleVoxelBg: React.FC<{ paused?: boolean }> = ({ paused = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c110d);

    const width = window.innerWidth;
    const height = window.innerHeight;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    const baseCamPos = new THREE.Vector3(0, 5.2, 14.8);
    const baseLookAt = new THREE.Vector3(0, 2.3, -1.8);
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

    const brickTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#181112';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          const mortar = y % 4 === 0 || (Math.floor(y / 4) % 2 === 0 ? x % 8 === 0 : (x + 4) % 8 === 0);
          if (mortar) {
            ctx.fillStyle = '#090708';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x * 5 + y * 3) % 11 === 0) {
            ctx.fillStyle = '#241819';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const floorTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#140f0c';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        ctx.fillStyle = y % 4 === 0 ? '#090705' : y % 2 === 0 ? '#1b1410' : '#120d0a';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const feltTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#0b2d1d';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if ((x * 3 + y * 5) % 9 === 0) {
            ctx.fillStyle = '#0f3b26';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y) % 13 === 0) {
            ctx.fillStyle = '#072215';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const woodTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#241510';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        ctx.fillStyle = y % 4 === 0 ? '#140b08' : y % 2 === 0 ? '#2f1c15' : '#1f120e';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const velvetTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#680c1f';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x++) {
        if (x % 4 === 0) ctx.fillStyle = '#400511';
        else if (x % 4 === 1) ctx.fillStyle = '#86122a';
        else ctx.fillStyle = '#5c091a';
        ctx.fillRect(x, 0, 1, s);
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

    function makeDieFaceTex(pips: 1 | 2 | 3 | 4 | 5 | 6, pipColor: string) {
      return makePixelTexture(16, (ctx, s) => {
        ctx.fillStyle = '#e7dfd0';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#c9bfae';
        ctx.fillRect(0, 0, s, 1);
        ctx.fillRect(0, s - 1, s, 1);
        ctx.fillRect(0, 0, 1, s);
        ctx.fillRect(s - 1, 0, 1, s);

        ctx.fillStyle = pipColor;
        const coords: Record<1 | 2 | 3 | 4 | 5 | 6, [number, number][]> = {
          1: [[7, 7]],
          2: [[3, 3], [11, 11]],
          3: [[3, 3], [7, 7], [11, 11]],
          4: [[3, 3], [11, 3], [3, 11], [11, 11]],
          5: [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]],
          6: [[3, 3], [11, 3], [3, 7], [11, 7], [3, 11], [11, 11]]
        };
        coords[pips].forEach(([px, py]) => {
          ctx.fillRect(px, py, 2, 2);
        });
      });
    }

    const dieFaceMats = [
      new THREE.MeshStandardMaterial({ map: makeDieFaceTex(3, '#1a1516'), roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: makeDieFaceTex(4, '#1a1516'), roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: makeDieFaceTex(1, '#a1162c'), roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: makeDieFaceTex(6, '#1a1516'), roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: makeDieFaceTex(2, '#1a1516'), roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: makeDieFaceTex(5, '#1a1516'), roughness: 0.45 })
    ];

    const matBrick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.92, metalness: 0.05 });
    const matFloor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.84, metalness: 0.08 });
    const matFelt = new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.95, metalness: 0.02 });
    const matWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.76, metalness: 0.1 });
    const matVelvet = new THREE.MeshStandardMaterial({ map: velvetTex, roughness: 0.92, metalness: 0.04 });
    const matBrass = new THREE.MeshStandardMaterial({ color: 0xd49b38, roughness: 0.28, metalness: 0.84 });
    const matMetal = new THREE.MeshStandardMaterial({ color: 0x25282c, roughness: 0.4, metalness: 0.7 });
    const matWax = new THREE.MeshStandardMaterial({ map: waxTex, roughness: 0.55, metalness: 0.05 });

    const matChipCrimson = new THREE.MeshStandardMaterial({ color: 0x9e1932, roughness: 0.5 });
    const matChipEmerald = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.5 });
    const matChipGold = new THREE.MeshStandardMaterial({ color: 0xc28a2b, roughness: 0.35, metalness: 0.5 });
    const matChipDark = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.55 });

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

    // 1. Back-Alley Detention Dice Room
    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    for (let gx = -13; gx <= 13; gx++) {
      for (let gz = -9; gz <= 9; gz++) {
        addVoxel(roomGroup, gx, -0.5, gz, 0.98, 1, 0.98, matFloor, false, true);
      }
    }

    addVoxel(roomGroup, 0, 5.5, -9.0, 28, 12, 1, matBrick, false, true);
    addVoxel(roomGroup, -13.5, 5.5, 0, 1, 12, 20, matBrick, false, true);
    addVoxel(roomGroup, 13.5, 5.5, 0, 1, 12, 20, matBrick, false, true);

    addVoxel(roomGroup, 0, 1.3, -8.4, 28, 2.6, 0.28, matWood, true, true);
    addVoxel(roomGroup, -12.9, 1.3, 0, 0.28, 2.6, 19, matWood, false, true);
    addVoxel(roomGroup, 12.9, 1.3, 0, 0.28, 2.6, 19, matWood, false, true);
    for (let bz = -8; bz <= 6; bz += 4.5) {
      addVoxel(roomGroup, 0, 10.6, bz, 26, 0.65, 0.65, matWood, false, false);
    }

    const curtainSwags: { mesh: THREE.Mesh; baseZ: number; phase: number }[] = [];
    function buildCornerCurtain(startX: number, dir: number) {
      for (let i = 0; i < 4; i++) {
        const x = startX + i * 0.8 * dir;
        const pleat = addVoxel(roomGroup, x, 5.3, -7.8 + (i % 2) * 0.2, 0.82, 10.4, 0.78, matVelvet);
        curtainSwags.push({ mesh: pleat, baseZ: pleat.position.z, phase: i * 0.9 + startX });
      }
      addVoxel(roomGroup, startX + 1.2 * dir, 3.2, -7.45, 3.0, 0.28, 0.88, matBrass);
    }
    buildCornerCurtain(-11.8, 1);
    buildCornerCurtain(11.8, -1);

    // 2. Emerald Felt Pit Table
    const tableGroup = new THREE.Group();
    tableGroup.position.set(0, 0, 2.1);
    scene.add(tableGroup);

    addVoxel(tableGroup, 0, 2.05, 0, 16.0, 0.35, 5.4, matFelt, false, true);
    addVoxel(tableGroup, 0, 2.22, -2.65, 16.8, 0.45, 0.55, matWood);
    addVoxel(tableGroup, 0, 2.22, 2.65, 16.8, 0.45, 0.55, matWood);
    addVoxel(tableGroup, -8.15, 2.22, 0, 0.55, 0.45, 5.8, matWood);
    addVoxel(tableGroup, 8.15, 2.22, 0, 0.55, 0.45, 5.8, matWood);
    addVoxel(tableGroup, -7.2, 1.0, -1.9, 0.7, 2.0, 0.7, matWood);
    addVoxel(tableGroup, 7.2, 1.0, -1.9, 0.7, 2.0, 0.7, matWood);
    addVoxel(tableGroup, -7.2, 1.0, 1.9, 0.7, 2.0, 0.7, matWood);
    addVoxel(tableGroup, 7.2, 1.0, 1.9, 0.7, 2.0, 0.7, matWood);

    // 3. Giant 3D Voxel Dice
    function createVoxelDie(size: number) {
      const geo = new THREE.BoxGeometry(size, size, size);
      const m = new THREE.Mesh(geo, dieFaceMats);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    }

    const dieL1 = createVoxelDie(1.15);
    dieL1.position.set(-6.3, 2.8, 0.6);
    dieL1.rotation.set(0, 0.4, 0);
    tableGroup.add(dieL1);

    const dieL2 = createVoxelDie(0.95);
    dieL2.position.set(-5.0, 2.7, -0.7);
    dieL2.rotation.set(0, -0.5, Math.PI / 2);
    tableGroup.add(dieL2);

    const dieR1 = createVoxelDie(1.15);
    dieR1.position.set(6.3, 2.8, 0.6);
    dieR1.rotation.set(0, -0.35, -Math.PI / 2);
    tableGroup.add(dieR1);

    const dieR2 = createVoxelDie(0.95);
    dieR2.position.set(5.0, 2.7, -0.7);
    dieR2.rotation.set(Math.PI / 2, 0.45, 0);
    tableGroup.add(dieR2);

    const floatingDice: { mesh: THREE.Mesh; baseY: number; rx: number; ry: number; phase: number }[] = [];
    [
      { x: -7.8, y: 7.2, z: -1.5, s: 1.25, rx: 0.45, ry: 0.6, p: 0.0 },
      { x: 7.8, y: 7.2, z: -1.5, s: 1.25, rx: -0.4, ry: -0.55, p: 1.8 },
      { x: -5.6, y: 8.4, z: -4.2, s: 0.9, rx: 0.55, ry: -0.4, p: 3.1 },
      { x: 5.6, y: 8.4, z: -4.2, s: 0.9, rx: -0.5, ry: 0.45, p: 4.5 }
    ].forEach((cfg) => {
      const d = createVoxelDie(cfg.s);
      d.position.set(cfg.x, cfg.y, cfg.z);
      scene.add(d);
      floatingDice.push({ mesh: d, baseY: cfg.y, rx: cfg.rx, ry: cfg.ry, phase: cfg.p });
    });

    // 4. Stacked Casino Chips & Brass Dealer Bell
    function buildChipStack(x: number, z: number, count: number, mat: THREE.Material) {
      const cg = new THREE.Group();
      cg.position.set(x, 2.23, z);
      tableGroup.add(cg);
      for (let i = 0; i < count; i++) {
        const chip = addVoxel(cg, (i % 2) * 0.02, 0.06 + i * 0.12, 0, 0.62, 0.1, 0.62, i % 3 === 0 ? matChipGold : mat);
        chip.rotation.y = i * 0.3;
      }
    }

    buildChipStack(-7.1, -0.5, 7, matChipCrimson);
    buildChipStack(-6.3, -1.2, 5, matChipDark);
    buildChipStack(-5.5, 1.3, 4, matChipEmerald);

    buildChipStack(7.1, -0.5, 7, matChipCrimson);
    buildChipStack(6.3, -1.2, 5, matChipGold);
    buildChipStack(5.5, 1.3, 4, matChipDark);

    const bell = new THREE.Group();
    bell.position.set(-4.6, 2.23, 1.35);
    tableGroup.add(bell);
    addVoxel(bell, 0, 0.06, 0, 0.58, 0.12, 0.58, matMetal);
    addVoxel(bell, 0, 0.22, 0, 0.42, 0.22, 0.42, matBrass);
    addVoxel(bell, 0, 0.38, 0, 0.14, 0.12, 0.14, matBrass);

    // 5. Flickering Candelabras
    const flameMeshes: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
    const candleLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[] = [];

    function buildCandelabra(x: number, y: number, z: number, scale: number) {
      const cg = new THREE.Group();
      cg.position.set(x, y, z);
      cg.scale.setScalar(scale);
      tableGroup.add(cg);

      addVoxel(cg, 0, 0.12, 0, 0.8, 0.24, 0.8, matBrass);
      addVoxel(cg, 0, 0.75, 0, 0.22, 1.1, 0.22, matBrass);
      addVoxel(cg, 0, 0.9, 0, 1.4, 0.18, 0.2, matBrass);

      [-0.6, 0, 0.6].forEach((ox, idx) => {
        const cy = idx === 1 ? 1.55 : 1.3;
        addVoxel(cg, ox, cy - 0.15, 0, 0.3, 0.12, 0.3, matBrass);
        addVoxel(cg, ox, cy + 0.18, 0, 0.2, 0.52, 0.2, matWax);
        const flameMat = new THREE.MeshBasicMaterial({ color: idx === 1 ? 0xff4d4d : 0xffb338 });
        const flame = addVoxel(cg, ox, cy + 0.56, 0, 0.15, 0.24, 0.15, flameMat, false, false);
        flameMeshes.push({ mesh: flame, baseY: flame.position.y, phase: x + idx * 1.5 });
      });

      const pl = new THREE.PointLight(0xf59e0b, 2.0, 14, 1.6);
      pl.position.set(x, y + 2.1 * scale, z + 2.1);
      scene.add(pl);
      candleLights.push({ light: pl, baseIntensity: 2.0, phase: x * 0.8 });
    }

    buildCandelabra(-7.4, 2.23, -1.75, 0.92);
    buildCandelabra(7.4, 2.23, -1.75, 0.92);

    // 6. Lighting
    const ambientLight = new THREE.AmbientLight(0x2c4235, 1.35);
    scene.add(ambientLight);

    const pitSpot = new THREE.SpotLight(0xfbbf24, 3.0, 42, Math.PI / 3.2, 0.55, 1.0);
    pitSpot.position.set(0, 12.5, 4);
    pitSpot.target.position.set(0, 2.0, -1.5);
    pitSpot.castShadow = true;
    pitSpot.shadow.mapSize.width = 1024;
    pitSpot.shadow.mapSize.height = 1024;
    scene.add(pitSpot);
    scene.add(pitSpot.target);

    const centerFillLight = new THREE.PointLight(0xfef3c7, 2.2, 26, 1.2);
    centerFillLight.position.set(0, 5.4, -2.5);
    scene.add(centerFillLight);

    const emeraldFill = new THREE.PointLight(0x34d399, 2.4, 26, 1.3);
    emeraldFill.position.set(0, 5.5, -5.5);
    scene.add(emeraldFill);

    // 7. Continuous Ambient Animation Loop
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let rafId = 0;
    let t = 0;
    let renderedInitial = false;

    const animate = () => {
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(animate);
      }
      const rawDt = Math.min(clock.getDelta(), 0.05);
      if (pausedRef.current && renderedInitial) return;
      renderedInitial = true;
      const dt = pausedRef.current ? 0 : rawDt;
      t += dt;

      if (!prefersReducedMotion) {
        camera.position.x = baseCamPos.x + Math.sin(t * 0.28) * 0.55;
        camera.position.y = baseCamPos.y + Math.cos(t * 0.21) * 0.18;
        camera.lookAt(baseLookAt.x + Math.sin(t * 0.19) * 0.22, baseLookAt.y, baseLookAt.z);

        for (let i = 0; i < floatingDice.length; i++) {
          const fd = floatingDice[i];
          fd.mesh.rotation.x += fd.rx * dt;
          fd.mesh.rotation.y += fd.ry * dt;
          fd.mesh.position.y = fd.baseY + Math.sin(t * 1.3 + fd.phase) * 0.24;
        }

        for (let i = 0; i < flameMeshes.length; i++) {
          const f = flameMeshes[i];
          const flicker = Math.sin(t * 9.5 + f.phase) * 0.14 + Math.cos(t * 15.2 + f.phase) * 0.08;
          f.mesh.scale.y = 0.24 + flicker * 0.32;
          f.mesh.position.y = f.baseY + flicker * 0.11;
        }
        for (let i = 0; i < candleLights.length; i++) {
          const cl = candleLights[i];
          cl.light.intensity =
            cl.baseIntensity + Math.sin(t * 7.8 + cl.phase) * 0.32 + Math.cos(t * 13.4 + cl.phase) * 0.18;
        }

        for (let i = 0; i < curtainSwags.length; i++) {
          const cs = curtainSwags[i];
          cs.mesh.position.z = cs.baseZ + Math.sin(t * 0.9 + cs.phase) * 0.035;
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
