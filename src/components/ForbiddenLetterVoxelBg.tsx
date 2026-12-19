import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export const ForbiddenLetterVoxelBg: React.FC<{ paused?: boolean }> = ({ paused = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0b1a);

    const width = window.innerWidth;
    const height = window.innerHeight;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    const baseCamPos = new THREE.Vector3(0, 4.7, 15.6);
    const baseLookAt = new THREE.Vector3(0, 3.1, -3.2);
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
      ctx.fillStyle = '#0e0e1b';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        ctx.fillStyle = y % 4 === 0 ? '#07070f' : y % 2 === 0 ? '#141426' : '#0b0b16';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const wallTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#0e0f1d';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 4) {
        ctx.fillStyle = '#141528';
        ctx.fillRect(x, 0, 2, s);
      }
      ctx.fillStyle = '#1c1a32';
      ctx.fillRect(2, 5, 2, 2);
      ctx.fillRect(10, 11, 2, 2);
    });

    const woodTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#191724';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        ctx.fillStyle = y % 4 === 0 ? '#0f0d17' : y % 2 === 0 ? '#211e30' : '#151320';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const parchmentTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#c9c4d6';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#a49db8';
      ctx.fillRect(0, 0, s, 1);
      ctx.fillRect(0, s - 1, s, 1);
      ctx.fillStyle = 'rgba(35, 28, 60, 0.35)';
      ctx.fillRect(3, 4, 10, 1);
      ctx.fillRect(3, 7, 8, 1);
      ctx.fillRect(3, 10, 9, 1);
    });

    const ironTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#1e202e';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        for (let x = 0; x < s; x++) {
          if ((x + y * 2) % 6 === 0) {
            ctx.fillStyle = '#292c3e';
            ctx.fillRect(x, y, 1, 1);
          } else if (x === 0 || y === 0) {
            ctx.fillStyle = '#12131d';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    });

    const matFloor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.12 });
    const matWall = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.88, metalness: 0.06 });
    const matWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.75, metalness: 0.12 });
    const matParchment = new THREE.MeshStandardMaterial({ map: parchmentTex, roughness: 0.85, metalness: 0.02 });
    const matIron = new THREE.MeshStandardMaterial({ map: ironTex, roughness: 0.38, metalness: 0.75 });
    const matBrass = new THREE.MeshStandardMaterial({ color: 0xb8964a, roughness: 0.32, metalness: 0.8 });
    const matFeather = new THREE.MeshStandardMaterial({ color: 0xd9d4e6, roughness: 0.7 });

    const matVioletGlow = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 1.9,
      roughness: 0.25
    });
    const matSealGlow = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0xbe123c,
      emissiveIntensity: 1.7,
      roughness: 0.25
    });
    const matWindowGlass = new THREE.MeshBasicMaterial({ color: 0x1a1233 });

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

    // 1. Dark Victorian Study Shell
    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    for (let gx = -13; gx <= 13; gx++) {
      for (let gz = -9; gz <= 9; gz++) {
        addVoxel(roomGroup, gx, -0.5, gz, 0.98, 1, 0.98, matFloor, false, true);
      }
    }

    addVoxel(roomGroup, 0, 5.5, -9.0, 28, 12, 1, matWall, false, true);
    addVoxel(roomGroup, 0, 1.3, -8.4, 28, 2.6, 0.28, matWood, true, true);
    addVoxel(roomGroup, -13.5, 5.5, 0, 1, 12, 20, matWall, false, true);
    addVoxel(roomGroup, 13.5, 5.5, 0, 1, 12, 20, matWall, false, true);
    addVoxel(roomGroup, -12.9, 1.3, 0, 0.28, 2.6, 19, matWood, false, true);
    addVoxel(roomGroup, 12.9, 1.3, 0, 0.28, 2.6, 19, matWood, false, true);

    function buildBarredWindow(x: number, z: number, side: number) {
      const wg = new THREE.Group();
      wg.position.set(x, 5.4, z);
      scene.add(wg);
      addVoxel(wg, 0, 0, 0, 0.35, 5.0, 3.4, matWood);
      addVoxel(wg, side * 0.1, 0, 0, 0.1, 4.4, 2.8, matWindowGlass, false, false);
      for (let bz = -1.0; bz <= 1.0; bz += 0.5) {
        addVoxel(wg, side * 0.22, 0, bz, 0.1, 4.5, 0.1, matIron);
      }
      addVoxel(wg, side * 0.22, 0.4, 0, 0.1, 0.12, 2.9, matIron);
      addVoxel(wg, side * 0.22, -0.8, 0, 0.1, 0.12, 2.9, matIron);
    }
    buildBarredWindow(-12.85, -3.5, 1);
    buildBarredWindow(12.85, -3.5, -1);

    // 2. Chained Iron Mail Chutes & Locked Letterboxes
    function buildMailChute(x: number) {
      const cg = new THREE.Group();
      cg.position.set(x, 0, -8.1);
      scene.add(cg);

      addVoxel(cg, 0, 5.6, 0, 1.4, 9.6, 0.9, matIron);
      addVoxel(cg, 0, 3.6, 0.48, 0.95, 0.22, 0.12, matBrass);
      addVoxel(cg, 0, 2.9, 0.5, 0.36, 0.44, 0.16, matBrass);
      addVoxel(cg, 0, 4.4, 0.48, 1.5, 0.16, 0.14, matIron);
      addVoxel(cg, 0, 2.2, 0.48, 1.5, 0.16, 0.14, matIron);
      addVoxel(cg, 0, 3.6, 0.52, 0.72, 0.08, 0.06, matVioletGlow, false, false);
    }
    buildMailChute(-7.8);
    buildMailChute(7.8);

    function buildLockedLetterboxWall(startX: number, dir: number) {
      const lg = new THREE.Group();
      lg.position.set(startX, 4.6, -8.2);
      scene.add(lg);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          const bx = c * 1.3 * dir;
          const by = (r - 1) * 1.15;
          addVoxel(lg, bx, by, 0, 1.15, 1.0, 0.5, matIron);
          addVoxel(lg, bx, by + 0.18, 0.27, 0.68, 0.1, 0.08, matVioletGlow, false, false);
          addVoxel(lg, bx + 0.35 * dir, by - 0.18, 0.28, 0.18, 0.22, 0.08, matBrass);
        }
      }
    }
    buildLockedLetterboxWall(-5.2, 1);
    buildLockedLetterboxWall(5.2, -1);

    // 3. Victorian Writing Desks
    function buildStudyDesk(x: number, z: number, rotY: number) {
      const dg = new THREE.Group();
      dg.position.set(x, 0, z);
      dg.rotation.y = rotY;
      scene.add(dg);

      addVoxel(dg, -1.35, 1.0, -0.7, 0.3, 2.0, 0.3, matWood);
      addVoxel(dg, 1.35, 1.0, -0.7, 0.3, 2.0, 0.3, matWood);
      addVoxel(dg, -1.35, 1.0, 0.7, 0.3, 2.0, 0.3, matWood);
      addVoxel(dg, 1.35, 1.0, 0.7, 0.3, 2.0, 0.3, matWood);
      addVoxel(dg, 0, 2.05, 0, 3.2, 0.24, 1.85, matWood);

      const tw = new THREE.Group();
      tw.position.set(-0.35, 2.18, 0.05);
      tw.rotation.y = 0.14;
      dg.add(tw);
      addVoxel(tw, 0, 0.2, 0, 1.05, 0.4, 0.9, matIron);
      addVoxel(tw, 0, 0.45, -0.18, 1.15, 0.26, 0.34, matIron);
      addVoxel(tw, -0.68, 0.45, -0.18, 0.2, 0.18, 0.18, matBrass);
      addVoxel(tw, 0.68, 0.45, -0.18, 0.2, 0.18, 0.18, matBrass);
      addVoxel(tw, 0, 0.82, -0.2, 0.75, 0.65, 0.05, matParchment);
      for (let kr = 0; kr < 2; kr++) {
        for (let kc = -2; kc <= 2; kc++) {
          addVoxel(tw, kc * 0.17, 0.24 + (1 - kr) * 0.08, 0.22 + kr * 0.16, 0.11, 0.08, 0.11, matBrass);
        }
      }

      const ink = new THREE.Group();
      ink.position.set(0.85, 2.18, 0.32);
      dg.add(ink);
      addVoxel(ink, 0, 0.12, 0, 0.28, 0.24, 0.28, matBrass);
      const quill = addVoxel(ink, 0.12, 0.48, 0, 0.08, 0.72, 0.14, matFeather);
      quill.rotation.z = -0.35;

      const env1 = addVoxel(dg, 0.75, 2.21, -0.3, 0.78, 0.06, 0.54, matParchment);
      env1.rotation.y = -0.25;
      addVoxel(dg, 0.75, 2.25, -0.3, 0.16, 0.05, 0.16, matSealGlow, false, false);

      const env2 = addVoxel(dg, -1.15, 2.21, 0.45, 0.72, 0.06, 0.5, matParchment);
      env2.rotation.y = 0.35;
      addVoxel(dg, -1.15, 2.25, 0.45, 0.16, 0.05, 0.16, matVioletGlow, false, false);
    }

    buildStudyDesk(-7.3, 1.8, 0.32);
    buildStudyDesk(7.3, 1.8, -0.32);

    // 4. Lighting
    const ambientLight = new THREE.AmbientLight(0x332b5e, 1.35);
    scene.add(ambientLight);

    const mainSpot = new THREE.SpotLight(0xc084fc, 3.1, 42, Math.PI / 3.2, 0.55, 1.0);
    mainSpot.position.set(0, 12.5, 5);
    mainSpot.target.position.set(0, 2.5, -4);
    mainSpot.castShadow = true;
    mainSpot.shadow.mapSize.width = 1024;
    mainSpot.shadow.mapSize.height = 1024;
    scene.add(mainSpot);
    scene.add(mainSpot.target);

    const centerFillLight = new THREE.PointLight(0xe9d5ff, 2.3, 26, 1.2);
    centerFillLight.position.set(0, 5.2, -3.5);
    scene.add(centerFillLight);

    const leftDeskLight = new THREE.PointLight(0xc084fc, 2.4, 18, 1.3);
    leftDeskLight.position.set(-7.2, 4.5, 2.2);
    scene.add(leftDeskLight);

    const rightDeskLight = new THREE.PointLight(0xc084fc, 2.4, 18, 1.3);
    rightDeskLight.position.set(7.2, 4.5, 2.2);
    scene.add(rightDeskLight);

    const backCrimsonGlow = new THREE.PointLight(0xf43f5e, 2.2, 24, 1.3);
    backCrimsonGlow.position.set(0, 4.5, -6.5);
    scene.add(backCrimsonGlow);

    // 5. Continuous Ambient Animation Loop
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
