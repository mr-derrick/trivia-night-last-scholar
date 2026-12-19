import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export const MathBlitzVoxelBg: React.FC<{ paused?: boolean }> = ({ paused = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1412);

    const width = window.innerWidth;
    const height = window.innerHeight;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    const baseCamPos = new THREE.Vector3(0, 4.6, 15.6);
    const baseLookAt = new THREE.Vector3(0, 3.2, -3.2);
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

    const floorTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#111514';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
            ctx.fillStyle = '#070909';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x + y * 2) % 6 === 0) {
            ctx.fillStyle = '#171d1b';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const floorSlateTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#13211c';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if (x === 0 || y === 0 || x === s - 1 || y === s - 1) {
            ctx.fillStyle = '#08100d';
            ctx.fillRect(x, y, 1, 1);
          } else if ((x * 3 + y) % 7 === 0) {
            ctx.fillStyle = '#192b24';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const wallTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#111615';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 4) {
        ctx.fillStyle = '#161d1b';
        ctx.fillRect(x, 0, 2, s);
      }
    });

    const woodTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#241812';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        ctx.fillStyle = y % 4 === 0 ? '#160e0a' : y % 2 === 0 ? '#2f2018' : '#20150f';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const rulerTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#b4833e';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 2) {
        ctx.fillStyle = '#291a0d';
        ctx.fillRect(x, 0, 1, x % 4 === 0 ? 6 : 3);
      }
    });

    const mainBoardTex = makePixelTexture(64, (ctx, s) => {
      ctx.fillStyle = '#0d1b17';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.09)';
      ctx.fillRect(8, 32, 48, 1);
      ctx.fillRect(32, 8, 1, 48);
      ctx.fillStyle = 'rgba(215, 232, 225, 0.14)';
      for (let i = 0; i < 14; i++) {
        ctx.fillRect(10, 14 + i, 1, 1);
        ctx.fillRect(10 + i, 27, 1, 1);
        ctx.fillRect(10 + i, 14 + i, 1, 1);
      }
      ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      for (let x = 36; x < 58; x++) {
        const y = Math.round(22 + Math.sin((x - 36) * 0.45) * 6);
        ctx.fillRect(x, y, 1, 1);
      }
    });

    const sideBoardTex = makePixelTexture(32, (ctx, s) => {
      ctx.fillStyle = '#0e1e19';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.fillRect(10, 10, 12, 1);
      ctx.fillRect(10, 22, 12, 1);
      ctx.fillRect(10, 10, 1, 12);
      ctx.fillRect(22, 10, 1, 13);
      ctx.fillStyle = 'rgba(220, 235, 228, 0.2)';
      ctx.fillRect(6, 6, 12, 1);
      ctx.fillRect(6, 6, 1, 12);
    });

    const gridCanvas = document.createElement('canvas');
    gridCanvas.width = 32;
    gridCanvas.height = 24;
    const gridCtx = gridCanvas.getContext('2d')!;
    gridCtx.imageSmoothingEnabled = false;
    const gridTex = new THREE.CanvasTexture(gridCanvas);
    gridTex.magFilter = THREE.NearestFilter;
    gridTex.minFilter = THREE.NearestFilter;
    textures.push(gridTex);

    function updateGridPanel(t: number) {
      gridCtx.fillStyle = '#08100d';
      gridCtx.fillRect(0, 0, 32, 24);
      gridCtx.fillStyle = 'rgba(245, 158, 11, 0.22)';
      for (let x = 0; x < 32; x += 4) gridCtx.fillRect(x, 0, 1, 24);
      for (let y = 0; y < 24; y += 4) gridCtx.fillRect(0, y, 32, 1);
      for (let x = 2; x < 30; x += 4) {
        const h = Math.floor(4 + Math.abs(Math.sin(t * 2.8 + x * 0.4)) * 12);
        gridCtx.fillStyle = x % 8 === 2 ? '#f59e0b' : '#34d399';
        gridCtx.fillRect(x, 22 - h, 2, h);
      }
      gridTex.needsUpdate = true;
    }

    const matFloorDark = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.12 });
    const matFloorSlate = new THREE.MeshStandardMaterial({ map: floorSlateTex, roughness: 0.72, metalness: 0.14 });
    const matWall = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.88, metalness: 0.05 });
    const matWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.76, metalness: 0.1 });
    const matRuler = new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.65, metalness: 0.05 });
    const matMainBoard = new THREE.MeshStandardMaterial({ map: mainBoardTex, roughness: 0.92, metalness: 0.04 });
    const matSideBoard = new THREE.MeshStandardMaterial({ map: sideBoardTex, roughness: 0.9, metalness: 0.05 });
    const matMetal = new THREE.MeshStandardMaterial({ color: 0x262c2b, roughness: 0.36, metalness: 0.72 });
    const matBrass = new THREE.MeshStandardMaterial({ color: 0xc99238, roughness: 0.3, metalness: 0.8 });
    const matBookRed = new THREE.MeshStandardMaterial({ color: 0x6b1523, roughness: 0.8 });
    const matBookSlate = new THREE.MeshStandardMaterial({ color: 0x1a332b, roughness: 0.8 });
    const matBookAmber = new THREE.MeshStandardMaterial({ color: 0x7c4a15, roughness: 0.8 });
    const matCalcBody = new THREE.MeshStandardMaterial({ color: 0x2a2e2d, roughness: 0.55, metalness: 0.2 });

    const matAmberGlow = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.85, roughness: 0.25 });
    const matEmeraldGlow = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 1.5, roughness: 0.25 });
    const matGridPanel = new THREE.MeshBasicMaterial({ map: gridTex });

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
      for (let gz = -9; gz <= 9; gz++) {
        const isSlate = (gx + gz) % 2 === 0;
        addVoxel(roomGroup, gx, -0.5, gz, 0.98, 1, 0.98, isSlate ? matFloorSlate : matFloorDark, false, true);
      }
    }

    addVoxel(roomGroup, 0, 5.5, -9.0, 28, 12, 1, matWall, false, true);
    addVoxel(roomGroup, 0, 1.3, -8.4, 28, 2.6, 0.28, matWood, true, true);
    addVoxel(roomGroup, -13.5, 5.5, 0, 1, 12, 20, matWall, false, true);
    addVoxel(roomGroup, 13.5, 5.5, 0, 1, 12, 20, matWall, false, true);
    addVoxel(roomGroup, -12.9, 1.3, 0, 0.28, 2.6, 19, matWood, false, true);
    addVoxel(roomGroup, 12.9, 1.3, 0, 0.28, 2.6, 19, matWood, false, true);

    addVoxel(roomGroup, 0, 4.9, -8.35, 11.6, 4.6, 0.24, matWood);
    addVoxel(roomGroup, 0, 4.9, -8.22, 10.8, 4.0, 0.12, matMainBoard, false, true);
    addVoxel(roomGroup, 0, 2.75, -8.1, 11.2, 0.18, 0.38, matWood);
    addVoxel(roomGroup, 0, 7.18, -8.22, 11.6, 0.1, 0.14, matAmberGlow, false, false);

    addVoxel(roomGroup, -12.85, 5.2, -3.2, 0.2, 3.6, 5.2, matWood);
    addVoxel(roomGroup, -12.72, 5.2, -3.2, 0.1, 3.1, 4.7, matSideBoard, false, true);

    addVoxel(roomGroup, 12.85, 5.2, -3.2, 0.2, 3.6, 5.2, matWood);
    addVoxel(roomGroup, 12.72, 5.2, -3.2, 0.1, 3.1, 4.7, matSideBoard, false, true);

    addVoxel(roomGroup, -8.6, 5.2, -8.3, 3.2, 2.4, 0.2, matMetal);
    addVoxel(roomGroup, -8.6, 5.2, -8.18, 2.8, 2.0, 0.08, matGridPanel, false, false);
    addVoxel(roomGroup, 8.6, 5.2, -8.3, 3.2, 2.4, 0.2, matMetal);
    addVoxel(roomGroup, 8.6, 5.2, -8.18, 2.8, 2.0, 0.08, matGridPanel, false, false);

    const lanternLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[] = [];

    function buildStudyDesk(x: number, z: number, rotY: number) {
      const dg = new THREE.Group();
      dg.position.set(x, 0, z);
      dg.rotation.y = rotY;
      scene.add(dg);

      addVoxel(dg, -0.95, 0.65, -0.55, 0.14, 1.3, 0.14, matMetal);
      addVoxel(dg, 0.95, 0.65, -0.55, 0.14, 1.3, 0.14, matMetal);
      addVoxel(dg, -0.95, 0.65, 0.55, 0.14, 1.3, 0.14, matMetal);
      addVoxel(dg, 0.95, 0.65, 0.55, 0.14, 1.3, 0.14, matMetal);
      addVoxel(dg, 0, 1.15, 0, 2.1, 0.3, 1.3, matMetal);
      addVoxel(dg, 0, 1.38, 0, 2.3, 0.16, 1.45, matWood);

      const calc = new THREE.Group();
      calc.position.set(-0.45, 1.48, 0.15);
      calc.rotation.y = 0.2;
      dg.add(calc);
      addVoxel(calc, 0, 0.05, 0, 0.55, 0.1, 0.72, matCalcBody);
      addVoxel(calc, 0, 0.11, -0.2, 0.42, 0.04, 0.18, matEmeraldGlow, false, false);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          addVoxel(calc, -0.14 + c * 0.14, 0.11, 0.02 + r * 0.12, 0.09, 0.04, 0.08, matBrass);
        }
      }

      const ruler = addVoxel(dg, 0.35, 1.48, 0.32, 0.95, 0.04, 0.18, matRuler);
      ruler.rotation.y = -0.35;

      addVoxel(dg, 0.55, 1.54, -0.22, 0.68, 0.14, 0.85, matBookSlate);
      addVoxel(dg, 0.52, 1.68, -0.2, 0.64, 0.14, 0.8, matBookRed);
      addVoxel(dg, 0.56, 1.81, -0.22, 0.6, 0.12, 0.76, matBookAmber);
    }

    buildStudyDesk(-7.4, 2.2, 0.22);
    buildStudyDesk(-7.8, -1.8, 0.08);
    buildStudyDesk(7.4, 2.2, -0.22);
    buildStudyDesk(7.8, -1.8, -0.08);

    function buildAmberLantern(x: number, y: number, z: number) {
      const lg = new THREE.Group();
      lg.position.set(x, y, z);
      scene.add(lg);
      addVoxel(lg, 0, 0.06, 0, 0.45, 0.12, 0.45, matBrass);
      addVoxel(lg, 0, 0.38, 0, 0.34, 0.52, 0.34, matAmberGlow, false, false);
      addVoxel(lg, 0, 0.7, 0, 0.48, 0.12, 0.48, matBrass);
      addVoxel(lg, -0.16, 0.38, -0.16, 0.06, 0.54, 0.06, matMetal);
      addVoxel(lg, 0.16, 0.38, -0.16, 0.06, 0.54, 0.06, matMetal);
      addVoxel(lg, -0.16, 0.38, 0.16, 0.06, 0.54, 0.06, matMetal);
      addVoxel(lg, 0.16, 0.38, 0.16, 0.06, 0.54, 0.06, matMetal);

      const pl = new THREE.PointLight(0xf59e0b, 0, 13, 1.6);
      pl.position.set(x, y + 0.55, z + 0.2);
      scene.add(pl);
      lanternLights.push({ light: pl, baseIntensity: 2.1, phase: x });
    }
    buildAmberLantern(-6.8, 1.46, 2.1);
    buildAmberLantern(6.8, 1.46, 2.1);

    const floaters: { group: THREE.Group; baseY: number; phase: number; rotSpeed: number }[] = [];

    function buildVoxelOctahedron(x: number, y: number, z: number, mat: THREE.Material) {
      const fg = new THREE.Group();
      fg.position.set(x, y, z);
      scene.add(fg);
      addVoxel(fg, 0, 0, 0, 0.9, 0.3, 0.9, mat, false, false);
      addVoxel(fg, 0, 0.3, 0, 0.55, 0.3, 0.55, mat, false, false);
      addVoxel(fg, 0, -0.3, 0, 0.55, 0.3, 0.55, mat, false, false);
      addVoxel(fg, 0, 0.6, 0, 0.24, 0.3, 0.24, mat, false, false);
      addVoxel(fg, 0, -0.6, 0, 0.24, 0.3, 0.24, mat, false, false);
      floaters.push({ group: fg, baseY: y, phase: x * 0.7 + y, rotSpeed: 0.45 });
    }

    function buildVoxelCubeFrame(x: number, y: number, z: number, mat: THREE.Material) {
      const fg = new THREE.Group();
      fg.position.set(x, y, z);
      scene.add(fg);
      const s = 0.85;
      const t = 0.14;
      [
        [-s / 2, -s / 2],
        [s / 2, -s / 2],
        [-s / 2, s / 2],
        [s / 2, s / 2]
      ].forEach(([ox, oz]) => {
        addVoxel(fg, ox, 0, oz, t, s, t, mat, false, false);
      });
      [
        [-s / 2, -s / 2],
        [s / 2, -s / 2],
        [-s / 2, s / 2],
        [s / 2, s / 2]
      ].forEach(([oy, oz]) => {
        addVoxel(fg, 0, oy, oz, s, t, t, mat, false, false);
      });
      [
        [-s / 2, -s / 2],
        [s / 2, -s / 2],
        [-s / 2, s / 2],
        [s / 2, s / 2]
      ].forEach(([ox, oy]) => {
        addVoxel(fg, ox, oy, 0, t, t, s, mat, false, false);
      });
      floaters.push({ group: fg, baseY: y, phase: x * 0.5 + z, rotSpeed: -0.38 });
    }

    buildVoxelOctahedron(-8.4, 6.8, 0.6, matAmberGlow);
    buildVoxelOctahedron(8.4, 6.8, 0.6, matEmeraldGlow);
    buildVoxelCubeFrame(-6.2, 7.6, -2.5, matEmeraldGlow);
    buildVoxelCubeFrame(6.2, 7.6, -2.5, matAmberGlow);

    const ambientLight = new THREE.AmbientLight(0x2d443a, 1.35);
    scene.add(ambientLight);

    const mainSpot = new THREE.SpotLight(0xfbbf24, 3.0, 42, Math.PI / 3.2, 0.55, 1.0);
    mainSpot.position.set(0, 12.5, 5);
    mainSpot.target.position.set(0, 2.5, -4);
    mainSpot.castShadow = true;
    mainSpot.shadow.mapSize.width = 1024;
    mainSpot.shadow.mapSize.height = 1024;
    scene.add(mainSpot);
    scene.add(mainSpot.target);

    const centerFillLight = new THREE.PointLight(0xfef3c7, 2.3, 28, 1.2);
    centerFillLight.position.set(0, 5.4, -3.5);
    scene.add(centerFillLight);

    const backEmeraldLight = new THREE.PointLight(0x34d399, 2.5, 26, 1.3);
    backEmeraldLight.position.set(0, 5.5, -5.5);
    scene.add(backEmeraldLight);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let gridAccum = 0;
    let rafId = 0;
    let t = 0;
    let renderedInitial = false;

    updateGridPanel(0);

    const animate = () => {
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(animate);
      }
      const rawDt = Math.min(clock.getDelta(), 0.05);
      if (pausedRef.current && renderedInitial) return;
      renderedInitial = true;
      const dt = pausedRef.current ? 0 : rawDt;
      t += dt;

      gridAccum += dt;
      if (gridAccum > 0.08) {
        gridAccum = 0;
        updateGridPanel(t);
      }

      if (!prefersReducedMotion) {
        camera.position.x = baseCamPos.x + Math.sin(t * 0.28) * 0.55;
        camera.position.y = baseCamPos.y + Math.cos(t * 0.21) * 0.18;
        camera.lookAt(baseLookAt.x + Math.sin(t * 0.19) * 0.22, baseLookAt.y, baseLookAt.z);

        for (let i = 0; i < floaters.length; i++) {
          const fl = floaters[i];
          fl.group.rotation.y += fl.rotSpeed * dt;
          fl.group.rotation.x += fl.rotSpeed * 0.5 * dt;
          fl.group.position.y = fl.baseY + Math.sin(t * 1.4 + fl.phase) * 0.22;
        }

        for (let i = 0; i < lanternLights.length; i++) {
          const ll = lanternLights[i];
          ll.light.intensity =
            ll.baseIntensity + Math.sin(t * 7.2 + ll.phase) * 0.28 + Math.cos(t * 12.6 + ll.phase) * 0.16;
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
