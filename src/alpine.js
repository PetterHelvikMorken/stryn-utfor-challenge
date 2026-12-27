import * as THREE from 'three';
import { createAthlete } from './athlete.js';
import { FAR, FINISH, TILE, position } from './course.js';

export const TREE_COUNT = 7;

function texture(image) {
  const map = new THREE.Texture(image);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

function terrain(snow) {
  const map = texture(snow);
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  const material = new THREE.MeshPhongMaterial({
    map, bumpMap: map, bumpScale: .028, shininess: 12, specular: 0x131b25, vertexColors: true,
  });
  const banks = [4.35, 4.5, 4.8, 5.2, 5.6, 6.2, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 23, 26, 29, 34, 64, 4096];
  const columns = [...banks.map(x => -x).reverse(), -3.8, -3.45, -3, 0, 3, ...banks];
  const far = FINISH + FAR + 8;
  const geometry = new THREE.PlaneGeometry(1, 1, columns.length - 1, (far + 16) * 2);
  const { position: points, uv } = geometry.attributes;
  const color = new THREE.BufferAttribute(new Float32Array(points.count * 3), 3);
  geometry.setAttribute('color', color);
  let i = 0;
  for (let z = far; z >= -16; z -= .5) {
    for (const x of columns) {
      const p = position(z, x);
      const u = Math.abs(x) <= 8 ? x : Math.sign(x) * (6 + Math.abs(Math.abs(x) % 4 - 2));
      points.setXYZ(i, p.x, p.y, p.z);
      const shade = THREE.MathUtils.smoothstep(Math.abs(x), 4.55, 10) * (.18 + .115 * Math.sin(z * .93 + x));
      color.setXYZ(i, 1 - shade, 1 - shade * .64, 1 - shade * .29);
      uv.setXY(i++, u / TILE + .5, z / TILE);
    }
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  const row = 2 * 6 * (columns.length - 1);
  return { mesh, show: z => geometry.setDrawRange(Math.max(0, far - Math.ceil(z) - FAR) * row, (FAR + 16) * row) };
}

// Two intersecting crowns retain depth as the skier passes a tree from the side.
function forest(scene, trees) {
  const map = texture(trees);
  map.anisotropy = 2;
  const trunks = [];
  for (let i = 0; i < TREE_COUNT; i++) {
    const geometry = new THREE.PlaneGeometry(trees.width / TREE_COUNT / trees.height, 1, 6, 3);
    geometry.translate(0, .5, 0);
    const { position, uv } = geometry.attributes;
    for (let j = 0; j < uv.count; j++) {
      position.setZ(j, -.28 * Math.abs(position.getX(j)));
      uv.setX(j, (i + uv.getX(j)) / TREE_COUNT);
    }
    const material = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, alphaTest: .44 });
    const mesh = new THREE.InstancedMesh(geometry, material, 512);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    trunks.push(mesh);
  }
  const mounds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 6),
    new THREE.MeshLambertMaterial({ color: 0xe8f4fd }), 256);
  mounds.receiveShadow = true;
  mounds.frustumCulled = false;
  scene.add(mounds);
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  return (items, view) => {
    mounds.count = 0;
    for (const mesh of trunks) mesh.count = 0;
    for (const tree of items) {
      if (tree.kind !== 'tree' || tree.z < view.progress + 1 && Math.abs(tree.x - view.px) < tree.height * .33) continue;
      const mesh = trunks[tree.variant];
      transform.position.copy(tree.base);
      transform.rotation.set(0, Math.sin(tree.z) * .42, .037 * Math.cos(tree.z));
      transform.scale.set(tree.width, tree.height, tree.width);
      const planes = tree.z < view.progress + 55 ? 2 : 1;
      for (let side = 0; side < planes; side++) {
        transform.updateMatrix();
        mesh.setMatrixAt(mesh.count, transform.matrix);
        mesh.setColorAt(mesh.count++, tint.setScalar(tree.tint - .13 * side));
        transform.rotation.y += Math.PI / 2;
      }
      if (tree.z < view.progress + 74 && Math.abs(tree.x) < 17) {
        transform.rotation.set(0, tree.z, 0);
        transform.scale.set(tree.height * .23, .16 + tree.height * .037, tree.height * .147);
        transform.position.y -= .093;
        transform.updateMatrix();
        mounds.setMatrixAt(mounds.count++, transform.matrix);
      }
    }
    mounds.instanceMatrix.needsUpdate = true;
    for (const mesh of trunks) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}

function markers(scene) {
  const map = new THREE.CanvasTexture(document.createElement('canvas'));
  map.image.width = 4;
  map.image.height = 128;
  const ctx = map.image.getContext('2d');
  ctx.fillStyle = '#fc3919';
  ctx.fillRect(0, 0, 4, 128);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 15, 4, 12);
  map.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.CylinderGeometry(.032, .037, 1.58, 10);
  geometry.translate(0, .78, 0);
  const posts = new THREE.InstancedMesh(geometry, new THREE.MeshPhongMaterial({ map }), 32);
  posts.castShadow = posts.receiveShadow = true;
  posts.frustumCulled = false;
  scene.add(posts);
  const matrix = new THREE.Matrix4();
  return items => {
    posts.count = 0;
    for (const item of items) {
      if (item.kind === 'marker') posts.setMatrixAt(posts.count++, matrix.makeTranslation(item.base));
    }
    posts.instanceMatrix.needsUpdate = true;
  };
}

function tracks(scene) {
  const material = new THREE.MeshBasicMaterial({
    color: 0x7091b3, transparent: true, opacity: .27, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const trails = [-1, 1].map(side => {
    const geometry = new THREE.PlaneGeometry(1, 1, 1, 95);
    const strip = new THREE.Mesh(geometry, material);
    strip.frustumCulled = false;
    scene.add(strip);
    return { geometry, side };
  });
  return ({ trail, rider }) => {
    for (const { geometry, side } of trails) {
      const points = geometry.attributes.position;
      let i = 0;
      for (let j = Math.max(0, trail.length - 96); j < trail.length; j++) {
        const { x, z } = trail[j];
        for (const edge of [-.021, .021]) {
          const p = position(z, x + (side * .19 + edge) * rider.height, .006);
          points.setXYZ(i++, p.x, p.y, p.z);
        }
      }
      geometry.setDrawRange(0, Math.max(0, i / 2 - 1) * 6);
      points.needsUpdate = true;
    }
  };
}

function obstacles(scene, snow, branches, banner) {
  const ball = new THREE.SphereGeometry(1, 20, 12);
  const ice = new THREE.MeshPhongMaterial({ color: 0xe6f4ff, bumpMap: texture(snow), bumpScale: .05 });
  const drift = new THREE.Group(), stump = new THREE.Group(), boughs = new THREE.Group();
  function snowball(parent, x, y, z, rx, ry, rz) {
    const patch = new THREE.Mesh(ball, ice);
    patch.position.set(x, y, z);
    patch.scale.set(rx, ry, rz);
    parent.add(patch);
  }
  snowball(drift, 0, 0, 0, .83, .73, .64);
  snowball(drift, -.45, 0, .39, .59, .38, .38);
  snowball(drift, .42, .09, .32, .53, .31, .4);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(.39, .47, .8, 17), new THREE.MeshPhongMaterial({ color: 0x794528 }));
  log.position.y = .32;
  stump.add(log);
  snowball(stump, 0, .71, 0, .42, .089, .41);
  snowball(stump, -.08, .01, .3, .54, .2, .35);
  const pine = new THREE.MeshBasicMaterial({ map: texture(branches), side: THREE.DoubleSide, alphaTest: .4 });
  for (const tilt of [0, 1.05, -1.05]) {
    const branch = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), pine);
    branch.position.y = .33;
    branch.rotation.x = tilt;
    boughs.add(branch);
  }
  const arch = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({
    map: texture(banner), alphaTest: .25, side: THREE.DoubleSide,
  }));
  arch.position.copy(position(FINISH, 0, 2.25));
  arch.castShadow = true;
  scene.add(arch);
  const templates = [drift, boughs, stump];
  for (const model of templates) model.traverse(child => {
    child.castShadow = child.receiveShadow = true;
  });
  let obstacles;
  const group = new THREE.Group();
  scene.add(group);
  return race => {
    if (race.obstacles !== obstacles) {
      group.clear();
      obstacles = race.obstacles;
      for (const item of obstacles) {
        const model = templates[item.type].clone();
        model.position.copy(position(item.z, item.x));
        model.rotation.y = Math.sin(item.z) * .43;
        group.add(model);
      }
    }
    group.children.forEach((model, i) => {
      const item = obstacles[i];
      model.visible = !item.hit && item.z > race.progress - 1 && item.z < race.progress + FAR;
    });
  };
}

export function createAlpine(canvas, gl, snow, trees, branches, banner) {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd2e5f5, 12, 149);
  const sky = new THREE.HemisphereLight(0xd5eaff, 0xb6d1ed, 1.66);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -21, right: 21, bottom: -18, top: 18, near: .5, far: 98 });
  sun.shadow.normalBias = .018;
  sun.shadow.bias = -.00028;
  const bounce = new THREE.DirectionalLight(0xe6f5ff, 1.24);
  bounce.position.set(-3, 1, 5);
  const slope = terrain(snow);
  scene.add(sky, sun, sun.target, bounce, slope.mesh);
  const drawForest = forest(scene, trees), drawMarkers = markers(scene);
  const drawObstacles = obstacles(scene, snow, branches, banner), drawTracks = tracks(scene);
  const athletes = [];

  return (view, ratio, items, actors, race) => {
    const w = Math.round(view.width * ratio), h = Math.round(view.height * ratio);
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    slope.show(view.progress);
    sun.target.position.copy(actors[0].origin);
    sun.target.position.z -= 10;
    sun.position.copy(sun.target.position).add(new THREE.Vector3(33, 31, -24));
    drawForest(items, view);
    drawMarkers(items);
    drawObstacles(race);
    drawTracks(race);
    for (const { model } of athletes) model.visible = false;
    actors.forEach(({ rider, origin, rotation, size, joints }, i) => {
      if (!athletes[i]) {
        athletes[i] = createAthlete();
        scene.add(athletes[i].model);
      }
      const { model, pose } = athletes[i];
      model.visible = true;
      model.position.copy(origin);
      model.rotation.copy(rotation);
      model.scale.setScalar(size);
      pose(rider, joints);
    });
    renderer.render(scene, view.camera);
  };
}
