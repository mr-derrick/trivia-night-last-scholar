import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface TheaterCurtainOverlayProps {
  active?: boolean;
  paused?: boolean;
}

interface CurtainSegment {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  yRatio: number;
  edgeRatio: number;
  phase: number;
}

function easeInOutSine(x: number): number {
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

function soundMatchedFlowCurve(raw: number): number {
  if (raw <= 0.05) return 0.0;
  if (raw <= 0.42) {
    const u = (raw - 0.05) / 0.37;
    return 0.42 * easeInOutSine(u);
  }
  if (raw <= 0.56) {
    const u = (raw - 0.42) / 0.14;
    return 0.42 + 0.06 * easeInOutSine(u);
  }
  if (raw <= 0.94) {
    const u = (raw - 0.56) / 0.38;
    return 0.48 + 0.52 * easeInOutSine(u);
  }
  return 1.0;
}

export const TheaterCurtainOverlay: React.FC<TheaterCurtainOverlayProps> = ({
  active = false,
  paused = false
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (!active) return;
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const viewHeight = 12;
    const camera = new THREE.OrthographicCamera(-10, 10, viewHeight / 2, -viewHeight / 2, 0.1, 60);
    camera.position.set(0, 0, 18);
    camera.lookAt(0, 0, 0);

    renderer.setClearColor(0x000000, 0);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.pointerEvents = 'none';
    container.appendChild(renderer.domElement);

    const textures: THREE.CanvasTexture[] = [];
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

    const velvetTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#5e0b1e';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x++) {
        if (x % 4 === 0) ctx.fillStyle = '#380511';
        else if (x % 4 === 1) ctx.fillStyle = '#7d122b';
        else ctx.fillStyle = '#520919';
        ctx.fillRect(x, 0, 1, s);
      }
      for (let y = 0; y < s; y += 4) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const brassTex = makePixelTexture(16, (ctx, s) => {
      ctx.fillStyle = '#c49034';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y++) {
        ctx.fillStyle = y % 3 === 0 ? '#dfb15b' : '#9c6e21';
        ctx.fillRect(0, y, s, 1);
      }
    });

    const matVelvet = new THREE.MeshStandardMaterial({ map: velvetTex, roughness: 0.9, metalness: 0.05 });
    const matVelvetDark = new THREE.MeshStandardMaterial({
      map: velvetTex,
      color: 0xb08088,
      roughness: 0.92,
      metalness: 0.04
    });
    const matBrass = new THREE.MeshStandardMaterial({ map: brassTex, roughness: 0.3, metalness: 0.82 });
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    const addVoxel = (
      parent: THREE.Object3D,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      mat: THREE.Material
    ) => {
      const m = new THREE.Mesh(boxGeo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    const ambientLight = new THREE.AmbientLight(0x3a2420, 0.9);
    scene.add(ambientLight);

    const spotLeft = new THREE.SpotLight(0xf59e0b, 2.2, 40, Math.PI / 3.2, 0.55, 1.0);
    spotLeft.position.set(-6, 7.5, 14);
    spotLeft.castShadow = true;
    scene.add(spotLeft);

    const spotRight = new THREE.SpotLight(0xfbbf24, 2.2, 40, Math.PI / 3.2, 0.55, 1.0);
    spotRight.position.set(6, 7.5, 14);
    spotRight.castShadow = true;
    scene.add(spotRight);

    const centerWarmFill = new THREE.PointLight(0xff9f43, 1.1, 30, 1.2);
    centerWarmFill.position.set(0, 1.5, 12);
    scene.add(centerWarmFill);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);
    const leftCurtain = new THREE.Group();
    const rightCurtain = new THREE.Group();
    stageGroup.add(leftCurtain);
    stageGroup.add(rightCurtain);

    let halfWidth = 12;
    let leftSegments: CurtainSegment[] = [];
    let rightSegments: CurtainSegment[] = [];

    const buildCurtains = () => {
      while (leftCurtain.children.length) leftCurtain.remove(leftCurtain.children[0]);
      while (rightCurtain.children.length) rightCurtain.remove(rightCurtain.children[0]);
      leftSegments = [];
      rightSegments = [];

      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      const viewWidth = viewHeight * aspect;
      halfWidth = viewWidth / 2 + 0.6;

      camera.left = -viewWidth / 2;
      camera.right = viewWidth / 2;
      camera.top = viewHeight / 2;
      camera.bottom = -viewHeight / 2;
      camera.updateProjectionMatrix();

      const pleatCount = 24;
      const vSegs = 9;
      const pleatW = halfWidth / pleatCount;
      const totalH = viewHeight + 0.8;
      const segH = totalH / vSegs;

      for (let i = 0; i < pleatCount; i++) {
        const isEven = i % 2 === 0;
        const pMat = isEven ? matVelvet : matVelvetDark;
        const depth = isEven ? 0.88 : 0.62;
        const baseZ = isEven ? 0.18 : 0.0;

        const pxLeft = -halfWidth + (i + 0.5) * pleatW;
        const pxRight = halfWidth - (i + 0.5) * pleatW;
        const edgeRatio = i / (pleatCount - 1);

        for (let j = 0; j < vSegs; j++) {
          const py = totalH / 2 - (j + 0.5) * segH;
          const yRatio = j / (vSegs - 1);
          const isBottom = j === vSegs - 1;

          const segL = addVoxel(leftCurtain, pxLeft, py, baseZ, pleatW * 1.06, segH * 1.04, depth, isBottom ? matBrass : pMat);
          leftSegments.push({ mesh: segL, baseX: pxLeft, baseZ, yRatio, edgeRatio, phase: i * 0.35 + j * 0.25 });

          const segR = addVoxel(rightCurtain, pxRight, py, baseZ, pleatW * 1.06, segH * 1.04, depth, isBottom ? matBrass : pMat);
          rightSegments.push({ mesh: segR, baseX: pxRight, baseZ, yRatio, edgeRatio, phase: i * 0.35 + j * 0.25 + 0.8 });
        }
      }
    };

    buildCurtains();

    const durationSec = 3.024;
    let progress = 0.0;
    let prevProgress = 0.0;
    let smoothSpeed = 0.0;
    let elapsed = 0.0;
    let lastPerf = performance.now();
    let rafId = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const now = performance.now();
      const rawDt = Math.max(0.001, Math.min((now - lastPerf) / 1000, 0.05));
      lastPerf = now;

      if (!pausedRef.current) {
        elapsed += rawDt;
        prevProgress = progress;
        const raw = Math.min(1, Math.max(0, elapsed / durationSec));
        progress = soundMatchedFlowCurve(raw);
        const rawSpeed = (progress - prevProgress) / rawDt;
        smoothSpeed += (rawSpeed - smoothSpeed) * Math.min(1, rawDt * 8.0);
      }

      const slideDist = halfWidth * 0.84 * progress;
      const compressScale = 1.0 - 0.36 * progress;

      leftCurtain.position.x = -slideDist - halfWidth * (1 - compressScale) * 0.5;
      leftCurtain.scale.x = compressScale;

      rightCurtain.position.x = slideDist + halfWidth * (1 - compressScale) * 0.5;
      rightCurtain.scale.x = compressScale;

      const dragAmount = smoothSpeed * 1.15;
      const waveAmp = 0.06 + Math.min(0.24, Math.abs(smoothSpeed) * 0.35);

      for (let i = 0; i < leftSegments.length; i++) {
        const s = leftSegments[i];
        const wave = Math.sin(elapsed * 2.8 - s.yRatio * 3.4 + s.phase) * waveAmp * (0.35 + 0.65 * s.yRatio);
        const dragX = dragAmount * s.yRatio * s.yRatio * (0.4 + 0.6 * s.edgeRatio);
        s.mesh.position.x = s.baseX + dragX + wave * 0.25;
        s.mesh.position.z = s.baseZ + wave;
      }

      for (let i = 0; i < rightSegments.length; i++) {
        const s = rightSegments[i];
        const wave = Math.sin(elapsed * 2.8 - s.yRatio * 3.4 + s.phase) * waveAmp * (0.35 + 0.65 * s.yRatio);
        const dragX = -dragAmount * s.yRatio * s.yRatio * (0.4 + 0.6 * s.edgeRatio);
        s.mesh.position.x = s.baseX + dragX - wave * 0.25;
        s.mesh.position.z = s.baseZ + wave;
      }

      renderer.render(scene, camera);
    };

    animate();

    const onResize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      buildCurtains();
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      boxGeo.dispose();
      matVelvet.dispose();
      matVelvetDark.dispose();
      matBrass.dispose();
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        pointerEvents: 'none',
        userSelect: 'none'
      }}
    />
  );
};
