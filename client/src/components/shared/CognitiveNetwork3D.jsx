import { useRef, useEffect } from 'react';
import * as THREE from 'three';

const NODE_COUNT = 120;
const CONNECTION_DISTANCE = 2.8;
const DRIFT_SPEED = 0.0012;
const SPREAD = 12;

export default function CognitiveNetwork3D() {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    /* ── Renderer ────────────────────────────────────────────────────── */
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    /* ── Scene & Camera ─────────────────────────────────────────────── */
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 0, 14);

    /* ── Fog for depth fading ───────────────────────────────────────── */
    scene.fog = new THREE.FogExp2(0x050510, 0.045);

    /* ── Node Particles ─────────────────────────────────────────────── */
    const positions = new Float32Array(NODE_COUNT * 3);
    const velocities = [];
    const colors = new Float32Array(NODE_COUNT * 3);

    const palette = [
      new THREE.Color(0x6366f1), // indigo
      new THREE.Color(0x818cf8), // lighter indigo
      new THREE.Color(0x06b6d4), // cyan
      new THREE.Color(0xa78bfa), // violet
      new THREE.Color(0x38bdf8), // sky
      new THREE.Color(0x8b5cf6), // purple
    ];

    for (let i = 0; i < NODE_COUNT; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * SPREAD;
      positions[i3 + 1] = (Math.random() - 0.5) * SPREAD;
      positions[i3 + 2] = (Math.random() - 0.5) * SPREAD;

      velocities.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * DRIFT_SPEED,
          (Math.random() - 0.5) * DRIFT_SPEED,
          (Math.random() - 0.5) * DRIFT_SPEED
        )
      );

      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    nodeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const nodeMat = new THREE.PointsMaterial({
      size: 0.08,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const nodePoints = new THREE.Points(nodeGeo, nodeMat);
    scene.add(nodePoints);

    /* ── Glow Sprites for brighter nodes ────────────────────────────── */
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3)
    );
    glowGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const glowMat = new THREE.PointsMaterial({
      size: 0.25,
      vertexColors: true,
      transparent: true,
      opacity: 0.25,
      sizeAttenuation: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glowPoints = new THREE.Points(glowGeo, glowMat);
    scene.add(glowPoints);

    /* ── Edge Lines (pre-allocate max possible) ─────────────────────── */
    const maxEdges = NODE_COUNT * 6; // rough cap
    const linePositions = new Float32Array(maxEdges * 6); // 2 verts × 3 floats
    const lineColors = new Float32Array(maxEdges * 6);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(linePositions, 3)
    );
    lineGeo.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    lineGeo.setDrawRange(0, 0);

    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lineSegments = new THREE.LineSegments(lineGeo, lineMat);
    scene.add(lineSegments);

    /* ── Mouse parallax ─────────────────────────────────────────────── */
    const mouse = { x: 0, y: 0 };
    const handleMouse = (e) => {
      mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.y = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', handleMouse);

    /* ── Resize ─────────────────────────────────────────────────────── */
    const handleResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    /* ── Animate ────────────────────────────────────────────────────── */
    let animId;
    const half = SPREAD / 2;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const posArr = nodeGeo.attributes.position.array;
      const colArr = nodeGeo.attributes.color.array;

      // Update node positions
      for (let i = 0; i < NODE_COUNT; i++) {
        const i3 = i * 3;
        posArr[i3] += velocities[i].x;
        posArr[i3 + 1] += velocities[i].y;
        posArr[i3 + 2] += velocities[i].z;

        // Bounce off bounds
        if (posArr[i3] > half || posArr[i3] < -half) velocities[i].x *= -1;
        if (posArr[i3 + 1] > half || posArr[i3 + 1] < -half) velocities[i].y *= -1;
        if (posArr[i3 + 2] > half || posArr[i3 + 2] < -half) velocities[i].z *= -1;
      }
      nodeGeo.attributes.position.needsUpdate = true;
      glowGeo.attributes.position.needsUpdate = true;

      // Rebuild edges
      let edgeIdx = 0;
      const lp = lineGeo.attributes.position.array;
      const lc = lineGeo.attributes.color.array;

      for (let i = 0; i < NODE_COUNT && edgeIdx < maxEdges; i++) {
        const i3 = i * 3;
        for (let j = i + 1; j < NODE_COUNT && edgeIdx < maxEdges; j++) {
          const j3 = j * 3;
          const dx = posArr[i3] - posArr[j3];
          const dy = posArr[i3 + 1] - posArr[j3 + 1];
          const dz = posArr[i3 + 2] - posArr[j3 + 2];
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

          if (dist < CONNECTION_DISTANCE) {
            const fade = 1 - dist / CONNECTION_DISTANCE;
            const ei = edgeIdx * 6;

            lp[ei] = posArr[i3];
            lp[ei + 1] = posArr[i3 + 1];
            lp[ei + 2] = posArr[i3 + 2];
            lp[ei + 3] = posArr[j3];
            lp[ei + 4] = posArr[j3 + 1];
            lp[ei + 5] = posArr[j3 + 2];

            // Blend colors of the two nodes
            const r = (colArr[i3] + colArr[j3]) * 0.5 * fade;
            const g = (colArr[i3 + 1] + colArr[j3 + 1]) * 0.5 * fade;
            const b = (colArr[i3 + 2] + colArr[j3 + 2]) * 0.5 * fade;

            lc[ei] = r; lc[ei + 1] = g; lc[ei + 2] = b;
            lc[ei + 3] = r; lc[ei + 4] = g; lc[ei + 5] = b;

            edgeIdx++;
          }
        }
      }
      lineGeo.setDrawRange(0, edgeIdx * 2);
      lineGeo.attributes.position.needsUpdate = true;
      lineGeo.attributes.color.needsUpdate = true;

      // Slow scene rotation + mouse parallax
      scene.rotation.y = t * 0.03 + mouse.x * 0.3;
      scene.rotation.x = Math.sin(t * 0.02) * 0.1 + mouse.y * 0.2;

      // Gentle pulsing of glow
      glowMat.opacity = 0.2 + Math.sin(t * 1.5) * 0.08;

      renderer.render(scene, camera);
    };
    animate();

    /* ── Cleanup ─────────────────────────────────────────────────────── */
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouse);
      renderer.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      lineGeo.dispose();
      lineMat.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-0 pointer-events-none"
      style={{ width: '100vw', height: '100vh' }}
    />
  );
}
