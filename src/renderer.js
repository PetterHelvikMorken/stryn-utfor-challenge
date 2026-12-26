import * as THREE from 'three';

// The game emits its world as triangles each frame. Keep the simulation independent
// of the renderer so its projection, collisions and offline fallback remain intact.
export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xc9dce6, 65, 155);
  const camera = new THREE.PerspectiveCamera();
  const skyLight = new THREE.HemisphereLight(0xdceeff, 0x66757c, 1.8);
  scene.add(skyLight);
  const sun = new THREE.DirectionalLight(0xffefd7, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 100 });
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.15;
  scene.add(sun, sun.target);

  // A subtle deterministic surface grain is shared by snow, fabric and wood.
  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = textureCanvas.height = 128;
  const context = textureCanvas.getContext('2d');
  const image = context.createImageData(128, 128);
  let seed = 13421;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const value = 242 + (seed >>> 28);
    image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, map: texture, roughness: 0.95, side: THREE.DoubleSide,
  });
  const geometry = new THREE.BufferGeometry();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  let capacity = 0;
  let positions, normals, colors, uvs;
  function reserve(count) {
    if (count <= capacity) return;
    capacity = Math.max(count, capacity * 2, 4096);
    positions = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    normals = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    colors = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
    uvs = new THREE.BufferAttribute(new Float32Array(capacity * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geometry.dispose();
    geometry.setAttribute('position', positions);
    geometry.setAttribute('normal', normals);
    geometry.setAttribute('color', colors);
    geometry.setAttribute('uv', uvs);
  }

  const colorCache = new Map();
  const data = [];
  function triangle(a, b, c, color) {
    let col = colorCache.get(color);
    if (!col) {
      col = new THREE.Color(color);
      colorCache.set(color, col);
    }
    const abx = b[0]-a[0], aby = b[1]-a[1], abz = b[2]-a[2];
    const acx = c[0]-a[0], acy = c[1]-a[1], acz = c[2]-a[2];
    let nx = aby*acz-abz*acy, ny = abz*acx-abx*acz, nz = abx*acy-aby*acx;
    const length = Math.hypot(nx, ny, nz) || 1;
    // The camera projection is mirrored to retain the original game's screen axes.
    // Double-sided shading compensates for that mirror by flipping face normals.
    nx /= -length; ny /= -length; nz /= -length;
    for (const p of [a, b, c]) {
      data.push(p[0], p[1], p[2], nx, ny, nz, col.r, col.g, col.b, p[0]*0.38+p[2]*0.13, p[1]*0.38+p[2]*0.21);
    }
  }
  let lastWidth = 0, lastHeight = 0, lastPixelRatio = 0;
  function render(width, height, x, y, z) {
    const count = data.length / 11;
    reserve(count);
    for (let i = 0; i < count; i++) {
      const source = i * 11, v = i * 3, uv = i * 2;
      for (let j = 0; j < 3; j++) {
        positions.array[v + j] = data[source + j];
        normals.array[v + j] = data[source + j + 3];
        colors.array[v + j] = data[source + j + 6];
      }
      uvs.array[uv] = data[source + 9];
      uvs.array[uv + 1] = data[source + 10];
    }
    data.length = 0;
    positions.needsUpdate = normals.needsUpdate = colors.needsUpdate = uvs.needsUpdate = true;
    geometry.setDrawRange(0, count);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    if (width !== lastWidth || height !== lastHeight || pixelRatio !== lastPixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      lastWidth = width; lastHeight = height; lastPixelRatio = pixelRatio;
    }
    camera.aspect = width / height;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / (2 * Math.min(width, height * 0.8))));
    camera.near = 0.25;
    camera.far = 200;
    camera.position.set(x, y, z);
    camera.lookAt(x, y, z + 1);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[0] *= -1;
    camera.projectionMatrix.elements[9] = 0.04;
    sun.position.set(x - 18, y + 32, z - 10);
    sun.target.position.set(x, y - 5, z + 15);
    sun.target.updateMatrixWorld();
    renderer.render(scene, camera);
  }
  return { triangle, render, clear: () => { data.length = 0; } };
}
