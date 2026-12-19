import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export function computeFinalBridgeLayout(players: number) {
  const p = Math.max(1, Math.min(25, Number(players) || 25));
  const rows = Math.max(2, Math.min(13, Math.ceil(p / 2)));
  const cols = Math.max(16, Math.min(26, 14 + Math.ceil(p / 4)));
  return { players: p, cols, rows, tileSize: 1.2 };
}

export interface FinalBridgePlayer {
  id: string;
  name: string;
  avatar: string;
  alive: boolean;
  finalStep: number;
  finalEliminated?: boolean;
}

export const FinalEscapeVoxelBg: React.FC<{
  playerCount: number;
  darkColumns: number;
  players?: FinalBridgePlayer[];
  paused?: boolean;
}> = ({ playerCount, darkColumns, players = [], paused = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const playersRef = useRef<FinalBridgePlayer[]>(players);
  playersRef.current = players;

  const setDarkColsRef = useRef<((count: number) => void) | null>(null);
  const syncPlayersRef = useRef<((list: FinalBridgePlayer[]) => void) | null>(null);

  useEffect(() => {
    if (setDarkColsRef.current) {
      setDarkColsRef.current(darkColumns);
    }
  }, [darkColumns]);

  useEffect(() => {
    if (syncPlayersRef.current) {
      syncPlayersRef.current(players);
    }
  }, [players]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07050c);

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
    renderer.toneMappingExposure = 1.7;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.pointerEvents = 'none';
    container.appendChild(renderer.domElement);

    const camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 160);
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

    const matPillar = new THREE.MeshStandardMaterial({ map: pillarStoneTex, roughness: 0.86, metalness: 0.08 });
    const matIron = new THREE.MeshStandardMaterial({ map: ironTex, roughness: 0.35, metalness: 0.72 });
    const matGold = new THREE.MeshStandardMaterial({ color: 0xc9963b, roughness: 0.3, metalness: 0.8 });
    const matPortalGlow = new THREE.MeshBasicMaterial({
      color: 0x9d4edd,
      transparent: true,
      opacity: 0.55
    });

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

    const baseAmbientIntensity = 1.65;
    const baseKeyIntensity = 2.05;
    const ambientLight = new THREE.AmbientLight(0x554470, baseAmbientIntensity);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x9d4edd, baseKeyIntensity);
    keyLight.position.set(-10, 20, 12);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    let t = 0;
    const currentConfig = computeFinalBridgeLayout(playerCount);
    const { cols, rows, tileSize } = currentConfig;

    const colCtrl = {
      flickerDuration: 3.0,
      colTriggerTimes: new Array<number>(cols).fill(-1)
    };

    const applyDarkColumns = (count: number) => {
      const target = Math.max(0, Math.min(cols, Math.floor(count)));
      for (let ix = 0; ix < cols; ix++) {
        if (ix < target) {
          if (colCtrl.colTriggerTimes[ix] < 0) {
            colCtrl.colTriggerTimes[ix] = t;
          }
        } else {
          colCtrl.colTriggerTimes[ix] = -1;
        }
      }
    };
    setDarkColsRef.current = applyDarkColumns;
    applyDarkColumns(darkColumns);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const lanternLights: { light: THREE.PointLight; baseIntensity: number; phase: number; isGate?: boolean; colIdx: number }[] = [];
    const flameMeshes: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseEmissive: number; baseScale: number; phase: number; colIdx: number }[] = [];
    const columnMaterials: { matLight: THREE.MeshStandardMaterial; matDark: THREE.MeshStandardMaterial; power: number }[] = [];
    const embers: { mesh: THREE.Mesh; speedY: number; driftX: number; phase: number; minX: number; spanX: number }[] = [];

    const bridgeWidth = cols * tileSize;
    const bridgeDepth = rows * tileSize;
    const startX = -bridgeWidth / 2 + tileSize / 2 - 0.8;
    const startZ = -bridgeDepth / 2 + tileSize / 2;

    // Player character sprites walking on the 3D tiles
    const playerGroup = new THREE.Group();
    worldGroup.add(playerGroup);

    interface PlayerSpriteEntry {
      sprite: THREE.Sprite;
      mat: THREE.SpriteMaterial;
      tex: THREE.CanvasTexture;
      startXPos: number;
      startZPos: number;
      targetX: number;
      targetZ: number;
      moveStartTime: number;
      moveDuration: number;
      stepsCount: number;
      baseY: number;
      rowScale: number;
      alive: boolean;
      eliminated: boolean;
      key: string;
    }
    const playerSprites = new Map<string, PlayerSpriteEntry>();
    const charSheet = new Image();
    let sheetLoaded = false;

    const drawPlayerSpriteCanvas = (p: FinalBridgePlayer): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 160;
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, c.width, c.height);

      if (sheetLoaded && charSheet.naturalWidth > 0) {
        const parsed = Number(p.avatar);
        const charIdx = Number.isInteger(parsed) && parsed >= 0 && parsed < 25 ? parsed : 0;
        const sRow = Math.floor(charIdx / 5);
        const pairCol = charIdx % 5;
        const sCol = pairCol * 2 + (p.alive ? 0 : 1);
        const cellW = charSheet.naturalWidth / 10;
        const cellH = charSheet.naturalHeight / 5;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(charSheet, sCol * cellW, sRow * cellH, cellW, cellH, 16, 4, 96, 114);
      }

      // Name pill at the bottom of the character
      const label = p.name.slice(0, 12);
      ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
      const textW = Math.min(116, ctx.measureText(label).width + 14);
      const pillX = (128 - textW) / 2;
      ctx.fillStyle = p.finalEliminated ? 'rgba(127, 29, 29, 0.94)' : 'rgba(6, 5, 12, 0.94)';
      ctx.beginPath();
      ctx.roundRect(pillX, 124, textW, 28, 8);
      ctx.fill();
      ctx.strokeStyle = p.finalEliminated ? 'rgba(248, 113, 113, 0.95)' : p.alive ? 'rgba(251, 191, 36, 0.95)' : 'rgba(56, 189, 248, 0.95)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = p.finalEliminated ? '#fecaca' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 64, 138, 108);
      return c;
    };

    const syncPlayerSprites = (list: FinalBridgePlayer[]) => {
      const rowScale = Math.max(0.62, Math.min(1.0, 1.08 - Math.max(0, rows - 4) * 0.042));
      const seen = new Set<string>();
      list.forEach((p, idx) => {
        seen.add(p.id);
        const colIdx = Math.max(0, Math.min(cols - 1, p.finalStep));
        const rowIdx = Math.floor(idx / 2) % rows;
        const pairStart = rowIdx * 2;
        const hasPartner = pairStart + 1 < list.length;
        const slotInRow = idx % 2;
        const zOffset = hasPartner ? (slotInRow === 0 ? -0.3 : 0.3) : 0;
        const xOffset = hasPartner ? (slotInRow === 0 ? -0.14 : 0.14) : 0;
        const targetX = startX + colIdx * tileSize + xOffset;
        const targetZ = startZ + rowIdx * tileSize + zOffset;
        const visualKey = `${p.name}|${p.avatar}|${p.alive ? 1 : 0}|${p.finalEliminated ? 1 : 0}`;

        const existing = playerSprites.get(p.id);
        const baseY = 0.72 * rowScale + 0.12;
        if (existing) {
          if (Math.abs(existing.targetX - targetX) > 0.01 || Math.abs(existing.targetZ - targetZ) > 0.01) {
            existing.startXPos = existing.sprite.position.x;
            existing.startZPos = existing.sprite.position.z;
            existing.targetX = targetX;
            existing.targetZ = targetZ;
            existing.moveStartTime = t;
            existing.moveDuration = 1.8;
            existing.stepsCount = Math.max(1, Math.round(Math.abs(targetX - existing.startXPos) / tileSize));
          }
          existing.baseY = baseY;
          existing.rowScale = rowScale;
          existing.alive = p.alive;
          existing.eliminated = !!p.finalEliminated;
          if (existing.key !== visualKey) {
            existing.key = visualKey;
            const nextCanvas = drawPlayerSpriteCanvas(p);
            existing.tex.image = nextCanvas;
            existing.tex.needsUpdate = true;
            existing.mat.opacity = p.finalEliminated ? 0.35 : 1;
            existing.mat.color.setHex(0xffffff);
          }
        } else {
          const canvas = drawPlayerSpriteCanvas(p);
          const tex = new THREE.CanvasTexture(canvas);
          tex.magFilter = THREE.LinearFilter;
          tex.minFilter = THREE.LinearFilter;
          const mat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            toneMapped: false,
            opacity: p.finalEliminated ? 0.35 : 1,
            color: 0xffffff
          });
          const sprite = new THREE.Sprite(mat);
          sprite.position.set(targetX, baseY, targetZ);
          sprite.scale.set(1.2 * rowScale, 1.5 * rowScale, 1);
          playerGroup.add(sprite);
          playerSprites.set(p.id, {
            sprite,
            mat,
            tex,
            startXPos: targetX,
            startZPos: targetZ,
            targetX,
            targetZ,
            moveStartTime: -1,
            moveDuration: 1.8,
            stepsCount: 1,
            baseY,
            rowScale,
            alive: p.alive,
            eliminated: !!p.finalEliminated,
            key: visualKey
          });
        }
      });

      for (const [id, entry] of playerSprites.entries()) {
        if (!seen.has(id)) {
          playerGroup.remove(entry.sprite);
          entry.tex.dispose();
          entry.mat.dispose();
          playerSprites.delete(id);
        }
      }
    };

    charSheet.onload = () => {
      sheetLoaded = true;
      for (const entry of playerSprites.values()) {
        entry.key = '';
      }
      syncPlayerSprites(playersRef.current);
    };
    charSheet.src = '/characters.png';
    syncPlayersRef.current = syncPlayerSprites;
    syncPlayerSprites(playersRef.current);

    for (let ix = 0; ix < cols; ix++) {
      const matCrimson = new THREE.MeshStandardMaterial({ map: tileCrimsonTex, roughness: 0.65, metalness: 0.18 });
      const matDark = new THREE.MeshStandardMaterial({ map: tileDarkTex, roughness: 0.72, metalness: 0.15 });
      columnMaterials.push({ matLight: matCrimson, matDark, power: 1.0 });

      for (let iz = 0; iz < rows; iz++) {
        const x = startX + ix * tileSize;
        const z = startZ + iz * tileSize;
        const isCrimson = (ix + iz) % 2 === 0;
        addVoxel(worldGroup, x, -0.25, z, tileSize - 0.05, 0.5, tileSize - 0.05, isCrimson ? matCrimson : matDark, false, true);
      }
    }

    const centerX = startX + bridgeWidth / 2 - tileSize / 2;
    const backEdgeZ = -bridgeDepth / 2 - 0.25;
    const frontEdgeZ = bridgeDepth / 2 + 0.25;

    addVoxel(worldGroup, centerX, -0.22, backEdgeZ, bridgeWidth + 0.5, 0.62, 0.34, matPillar, true, true);
    addVoxel(worldGroup, centerX, -0.26, frontEdgeZ, bridgeWidth + 0.5, 0.52, 0.3, matPillar, true, true);

    function buildLanternPost(x: number, z: number, isCyan: boolean, isBack: boolean) {
      const colIdx = Math.max(0, Math.min(cols - 1, Math.round((x - startX) / tileSize)));
      const lg = new THREE.Group();
      lg.position.set(x, 0, z);
      worldGroup.add(lg);

      const h = isBack ? 1.9 : 1.05;
      addVoxel(lg, 0, h * 0.5, 0, 0.22, h, 0.22, matIron);
      addVoxel(lg, 0, h + 0.12, 0, 0.36, 0.12, 0.36, matIron);
      const glowMat = new THREE.MeshStandardMaterial({
        color: isCyan ? 0x00f0ff : 0xff1e4d,
        emissive: isCyan ? 0x00d8ff : 0xff113d,
        emissiveIntensity: 1.85,
        roughness: 0.2
      });
      const lantern = addVoxel(lg, 0, h + 0.36, 0, 0.28, 0.36, 0.28, glowMat, false, false);
      addVoxel(lg, 0, h + 0.6, 0, 0.38, 0.12, 0.38, matIron);
      flameMeshes.push({ mesh: lantern, mat: glowMat, baseEmissive: 1.85, baseScale: 0.36, phase: x * 0.8 + z, colIdx });

      const pl = new THREE.PointLight(isCyan ? 0x00e5ff : 0xff1e4d, 1.35, 10, 1.5);
      pl.position.set(x, h + 0.4, z + (isBack ? 0.5 : -0.5));
      worldGroup.add(pl);
      lanternLights.push({ light: pl, baseIntensity: 1.35, phase: x + z, colIdx });
    }

    const gateX = startX + bridgeWidth - tileSize * 0.65;
    const railLen = gateX - (startX - tileSize / 2);
    const railCenterX = startX - tileSize / 2 + railLen / 2;

    addVoxel(worldGroup, railCenterX, 0.95, backEdgeZ, railLen, 0.1, 0.1, matIron);
    addVoxel(worldGroup, railCenterX, 0.48, backEdgeZ, railLen, 0.08, 0.08, matIron);

    const postStep = Math.max(3.2, railLen / 5);
    for (let px = startX; px < gateX - 1.2; px += postStep) {
      buildLanternPost(px, backEdgeZ, Math.round(px) % 2 === 0, true);
    }
    for (let px = startX; px < gateX - 1.5; px += postStep * 1.4) {
      buildLanternPost(px, frontEdgeZ, Math.round(px) % 2 !== 0, false);
    }

    const gateGroup = new THREE.Group();
    gateGroup.position.set(gateX, 0, 0);
    worldGroup.add(gateGroup);

    const gateSpan = bridgeDepth + 0.5;
    const halfSpan = gateSpan / 2;

    addVoxel(gateGroup, 0, 2.7, -halfSpan, 1.3, 5.4, 1.3, matPillar);
    addVoxel(gateGroup, 0, 5.55, -halfSpan, 1.55, 0.42, 1.55, matPillar);
    addVoxel(gateGroup, 0, 2.7, halfSpan, 1.3, 5.4, 1.3, matPillar);
    addVoxel(gateGroup, 0, 5.55, halfSpan, 1.55, 0.42, 1.55, matPillar);

    addVoxel(gateGroup, 0, 5.75, 0, 1.15, 0.78, gateSpan + 1.1, matPillar);
    addVoxel(gateGroup, 0, 6.35, 0, 1.25, 0.55, gateSpan * 0.55, matPillar);
    addVoxel(gateGroup, 0, 6.78, 0, 0.95, 0.36, 1.4, matGold);

    const gateVioletMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00d8ff,
      emissiveIntensity: 1.85,
      roughness: 0.2
    });
    addVoxel(gateGroup, 0, 6.08, -halfSpan, 0.58, 0.68, 0.58, gateVioletMat, false, false);
    addVoxel(gateGroup, 0, 6.08, halfSpan, 0.58, 0.68, 0.58, gateVioletMat, false, false);
    addVoxel(gateGroup, 0, 6.52, -halfSpan, 0.76, 0.18, 0.76, matIron);
    addVoxel(gateGroup, 0, 6.52, halfSpan, 0.76, 0.18, 0.76, matIron);

    const leafLen = Math.max(1.6, halfSpan * 0.45);
    const gateLeft = new THREE.Group();
    gateLeft.position.set(0, 0, -halfSpan + 0.65);
    gateLeft.rotation.y = 0.52;
    gateGroup.add(gateLeft);
    for (let bz = 0; bz <= leafLen; bz += 0.4) {
      addVoxel(gateLeft, 0, 2.4, bz, 0.1, 4.6, 0.1, matIron);
    }
    addVoxel(gateLeft, 0, 1.2, leafLen / 2, 0.12, 0.14, leafLen + 0.15, matIron);
    addVoxel(gateLeft, 0, 3.7, leafLen / 2, 0.12, 0.14, leafLen + 0.15, matIron);

    const gateRight = new THREE.Group();
    gateRight.position.set(0, 0, halfSpan - 0.65);
    gateRight.rotation.y = -0.52;
    gateGroup.add(gateRight);
    for (let bz = 0; bz >= -leafLen; bz -= 0.4) {
      addVoxel(gateRight, 0, 2.4, bz, 0.1, 4.6, 0.1, matIron);
    }
    addVoxel(gateRight, 0, 1.2, -leafLen / 2, 0.12, 0.14, leafLen + 0.15, matIron);
    addVoxel(gateRight, 0, 3.7, -leafLen / 2, 0.12, 0.14, leafLen + 0.15, matIron);

    const portalMesh = addVoxel(gateGroup, 0.35, 2.65, 0, 0.12, 5.1, gateSpan - 1.1, matPortalGlow, false, false);

    const gateLight = new THREE.PointLight(0x9d4edd, 2.4, 20, 1.4);
    gateLight.position.set(gateX - 1.2, 3.5, 0);
    worldGroup.add(gateLight);
    lanternLights.push({ light: gateLight, baseIntensity: 2.4, phase: 2.2, isGate: true, colIdx: cols - 1 });

    const pGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    const pMats = [
      new THREE.MeshBasicMaterial({ color: 0xff1e4d, transparent: true, opacity: 0.72 }),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.68 }),
      new THREE.MeshBasicMaterial({ color: 0x9d4edd, transparent: true, opacity: 0.65 })
    ];
    for (let i = 0; i < 40; i++) {
      const pm = new THREE.Mesh(pGeo, pMats[i % pMats.length]);
      pm.position.set(
        startX + Math.random() * bridgeWidth,
        0.3 + Math.random() * 5.8,
        (Math.random() - 0.5) * bridgeDepth
      );
      pm.scale.setScalar(0.55 + Math.random() * 0.9);
      worldGroup.add(pm);
      embers.push({
        mesh: pm,
        speedY: 0.22 + Math.random() * 0.32,
        driftX: (Math.random() - 0.5) * 0.25,
        phase: Math.random() * Math.PI * 2,
        minX: startX,
        spanX: bridgeWidth
      });
    }

    function updateCameraFraming() {
      const aspect = window.innerWidth / window.innerHeight;
      const totalWidth = cols * tileSize + 4.5;
      const totalDepth = rows * tileSize + 4.0;
      const neededViewHeightForWidth = totalWidth / Math.max(aspect, 0.6);
      const neededViewHeightForDepth = totalDepth * 0.85 + 6.5;
      const viewSize = Math.max(12.5, neededViewHeightForWidth * 0.98, neededViewHeightForDepth);

      camera.left = (-viewSize * aspect) / 2;
      camera.right = (viewSize * aspect) / 2;
      camera.top = viewSize / 2;
      camera.bottom = -viewSize / 2;
      camera.position.set(-1.5, 13.5, 23.4);
      camera.lookAt(0.8, 0.6, 0);
      camera.updateProjectionMatrix();
    }
    updateCameraFraming();

    function computeColumnPower(ix: number, now: number) {
      const trigTime = colCtrl.colTriggerTimes[ix];
      if (trigTime < 0 || now < trigTime) return 1.0;
      const elapsed = now - trigTime;
      const dur = Math.max(0.15, colCtrl.flickerDuration);
      if (elapsed >= dur) return 0.0;

      const p = elapsed / dur;
      const envelope = Math.pow(1 - p, 1.15);
      const pulse = Math.sin(p * Math.PI * 11 + ix * 0.7) * Math.cos(p * Math.PI * 19 + ix * 1.1);
      const sputter = pulse > -0.1 ? 1.0 : 0.04;
      return Math.max(0, Math.min(1, envelope * sputter));
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let rafId = 0;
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

      for (let ix = 0; ix < columnMaterials.length; ix++) {
        const cm = columnMaterials[ix];
        const cp = prefersReducedMotion ? (colCtrl.colTriggerTimes[ix] >= 0 ? 0.0 : 1.0) : computeColumnPower(ix, t);
        cm.power = cp;
        const tint = 0.04 + 0.96 * cp;
        cm.matLight.color.setRGB(tint, tint, tint);
        cm.matDark.color.setRGB(tint, tint, tint);
      }

      if (!prefersReducedMotion) {
        (portalMesh.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 2.2) * 0.1;

        for (let i = 0; i < flameMeshes.length; i++) {
          const f = flameMeshes[i];
          const colPwr = columnMaterials[f.colIdx] ? columnMaterials[f.colIdx].power : 1.0;
          f.mat.emissiveIntensity = f.baseEmissive * colPwr;
          f.mesh.scale.y = f.baseScale * (0.4 + 0.6 * colPwr) + Math.sin(t * 8.5 + f.phase) * 0.05 * colPwr;
        }

        for (let i = 0; i < lanternLights.length; i++) {
          const ll = lanternLights[i];
          const colPwr = ll.isGate ? 1.0 : columnMaterials[ll.colIdx] ? columnMaterials[ll.colIdx].power : 1.0;
          const flicker = Math.sin(t * 7.2 + ll.phase) * 0.24 + Math.cos(t * 12.1 + ll.phase) * 0.14;
          const minGate = ll.isGate ? 0.25 : 0.0;
          ll.light.intensity = minGate + Math.max(0, (ll.baseIntensity + flicker) * colPwr - minGate);
        }

        for (let i = 0; i < embers.length; i++) {
          const e = embers[i];
          e.mesh.position.y += e.speedY * dt;
          e.mesh.position.x += Math.sin(t * 1.1 + e.phase) * e.driftX * dt;
          if (e.mesh.position.y > 6.4) {
            e.mesh.position.y = 0.2;
            e.mesh.position.x = e.minX + Math.random() * e.spanX;
          }
        }

        let spriteIdx = 0;
        for (const entry of playerSprites.values()) {
          let walkHop = 0;
          if (entry.moveStartTime >= 0) {
            const rawP = Math.min(1, Math.max(0, (t - entry.moveStartTime) / entry.moveDuration));
            const eased = rawP < 0.5 ? 2 * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 2) / 2;
            entry.sprite.position.x = entry.startXPos + (entry.targetX - entry.startXPos) * eased;
            entry.sprite.position.z = entry.startZPos + (entry.targetZ - entry.startZPos) * eased;
            const hopPhase = (rawP * entry.stepsCount) % 1;
            walkHop = Math.sin(hopPhase * Math.PI) * 0.42 * entry.rowScale;
            entry.mat.rotation = Math.sin(hopPhase * Math.PI * 2) * 0.08;
            if (rawP >= 1) {
              entry.sprite.position.x = entry.targetX;
              entry.sprite.position.z = entry.targetZ;
              entry.moveStartTime = -1;
              entry.mat.rotation = 0;
            }
          }
          const ghostHover = !entry.alive && !entry.eliminated ? Math.sin(t * 3.2 + spriteIdx) * 0.1 : 0;
          entry.sprite.position.y = entry.baseY + walkHop + ghostHover;
          spriteIdx += 1;
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      updateCameraFraming();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      setDarkColsRef.current = null;
      syncPlayersRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      for (const entry of playerSprites.values()) {
        entry.tex.dispose();
        entry.mat.dispose();
      }
      playerSprites.clear();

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
  }, [playerCount]);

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
