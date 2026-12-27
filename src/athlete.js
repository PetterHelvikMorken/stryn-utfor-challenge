import * as THREE from 'three';

const { Vector3, Color, MathUtils } = THREE;
const vertical = new Vector3(0, 1, 0);
const white = new Color(0xf8fafc), navy = new Color(0x11203a);
const trousers = new Color(0x203650);
const ball = new THREE.SphereGeometry(1, 24, 16);
const box = new THREE.BoxGeometry();
const rod = new THREE.CylinderGeometry(1, 1, 1, 12);
const patch = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

function fabric(color, gloss = .045, shine = 18) {
  return new THREE.MeshPhongMaterial({
    color, specular: new Color(gloss, gloss, gloss), shininess: shine,
  });
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
  return part;
}

function oval(parent, material, x, y, z, rx, ry, rz) {
  const part = mesh(parent, ball, material, x, y, z);
  part.scale.set(rx, ry, rz);
  return part;
}

// Elliptic sections give the clothes room over the shoulders, waist and boots.
// The small irregular folds belong to the surface, so they catch the light.
function shell(sections, folds = 0, sides = 36) {
  const geometry = new THREE.PlaneGeometry(1, 1, sides, sections.length - 1);
  geometry.index.array.reverse();
  const { position, uv } = geometry.attributes;
  const bottom = sections[0][0], span = sections.at(-1)[0] - bottom;
  let i = 0;
  for (const [y, width, depth = width, offset = 0] of sections) {
    const t = (y - bottom) / span;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides - .5) * Math.PI * 2;
      const crease = 1 + folds * Math.sin(t * 64 + Math.sin(3 * a + t * 13) * 3) * Math.cos(4 * a - t * 20);
      position.setXYZ(i, width * Math.sin(a) * crease, y, offset + depth * Math.cos(a) * crease);
      uv.setXY(i++, j / sides, t);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function texture(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function fold(c, x, y, length, angle, depth) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(length, depth);
  const shade = c.createLinearGradient(0, -1, 0, 1);
  shade.addColorStop(0, '#15203100');
  shade.addColorStop(.48, '#10152554');
  shade.addColorStop(.68, '#ffffff29');
  shade.addColorStop(1, '#ffffff00');
  c.fillStyle = shade;
  c.beginPath();
  c.moveTo(-1, -.55);
  c.bezierCurveTo(-.58, -.46, -.24, -1.6, 1, -.04);
  c.bezierCurveTo(.4, .07, -.62, 1.93, -1, -.55);
  c.fill();
  c.restore();
}

function seams(arm) {
  const map = texture(256, 512);
  const c = map.image.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 256, 512);
  for (const y of arm ? [82, 152, 186, 216, 232, 271, 302, 387] : [84, 156, 196, 234, 264, 315, 461]) {
    fold(c, 128 + 58 * Math.sin(y), y, 62 + 21 * Math.cos(y), Math.sin(y) * .32, 13);
    fold(c, 128 - 81 * Math.sin(y), y - 16, 42, -.31 * Math.cos(y), 9);
  }
  for (const x of [53, 182]) {
    c.beginPath();
    c.moveTo(x, 0);
    c.bezierCurveTo(x - 48, 168, x + 9, 211, x, 512);
    c.strokeStyle = '#222c4466';
    c.lineWidth = arm ? 3 : 7;
    c.stroke();
    c.strokeStyle = '#e6effe77';
    c.lineWidth = 1;
    c.stroke();
  }
  return map;
}

function skiPaint() {
  const deck = fabric(0xffffff, .22, 51);
  deck.map = texture(64, 512);
  const c = deck.map.image.getContext('2d');
  c.fillStyle = '#112037';
  c.fillRect(0, 0, 64, 512);
  c.fillStyle = '#ff401a';
  c.fillRect(9, 37, 46, 446);
  c.fillStyle = '#fffbf7';
  c.fillRect(39, 71, 7, 130);
  for (let i = 0; i < 3; i++) c.fillRect(11, 434 + i * 9, 42, 4);
  deck.map.repeat.set(10, .44);
  deck.map.offset.set(.5, .53);
  return deck;
}

function jersey(map, rider) {
  const c = map.image.getContext('2d');
  c.fillStyle = rider.color;
  c.fillRect(0, 0, 1024, 512);
  for (const x of [0, 512, 1024]) {
    const panel = c.createRadialGradient(x + 48, 225, 90, x, 256, 272);
    panel.addColorStop(0, '#12193000');
    panel.addColorStop(1, '#070e245c');
    c.fillStyle = panel;
    c.fillRect(x - 256, 0, 512, 512);
    for (const side of [-1, 1]) {
      c.fillStyle = '#0c2038';
      c.fillRect(x + side * 174, 0, 52 * side, 512);
      c.fillStyle = '#fffffa';
      c.fillRect(x + side * 177, 0, 12 * side, 506);
      c.strokeStyle = '#170c245c';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x + side * 48, 8);
      c.quadraticCurveTo(x + side * 141, 58, x + side * 179, 190);
      c.stroke();
      fold(c, x + side * 127, 394, 72, side * -.45, 18);
      fold(c, x + side * 112, 436, 104, side * -.17, 22);
      fold(c, x + side * 168, 102, 88, side * .56, 24);
    }
    fold(c, x + 8, 468, 143, .04, 15);
    c.fillStyle = '#170c2499';
    c.fillRect(x - 145, 108, 290, 284);
    c.fillStyle = '#f7fafb';
    c.fillRect(x - 139, 114, 278, 265);
    c.fillStyle = '#0e223f';
    c.fillRect(x - 139, 114, 278, 77);
    c.textAlign = 'center';
    c.font = '900 49px system-ui, sans-serif';
    c.fillStyle = 'white';
    c.fillText('STRYN', x, 170, 211);
    c.font = '900 170px system-ui, sans-serif';
    c.fillStyle = '#0c1d33';
    c.fillText(rider.number, x, 347, 248);
    fold(c, x + 96, 353, 46, -.47, 5);
    fold(c, x - 99, 126, 39, .34, 7);
    for (const x0 of [-124, 124]) {
      for (const y of [130, 363]) {
        c.fillStyle = '#8193a5';
        c.beginPath();
        c.arc(x + x0, y, 4, 0, 2 * Math.PI);
        c.fill();
      }
    }
  }
  const shade = c.createLinearGradient(0, 0, 0, 512);
  shade.addColorStop(0, '#10132299');
  shade.addColorStop(.32, '#14183800');
  shade.addColorStop(.77, '#14183800');
  shade.addColorStop(1, '#090f2369');
  c.fillStyle = shade;
  c.fillRect(0, 0, 1024, 512);
  map.needsUpdate = true;
}

function helmetPaint(map, rider) {
  const c = map.image.getContext('2d');
  const paint = c.createLinearGradient(0, 0, 0, 256);
  paint.addColorStop(0, '#71889e');
  paint.addColorStop(.42, '#355172');
  paint.addColorStop(.6, '#1c2f49');
  paint.addColorStop(1, '#070f1a');
  c.fillStyle = paint;
  c.fillRect(0, 0, 512, 256);
  for (const side of [-1, 1]) {
    c.fillStyle = rider.color;
    c.beginPath();
    c.moveTo(256 + side * 64, 0);
    c.lineTo(256 + side * 88, 0);
    c.lineTo(256 + side * 63, 187);
    c.lineTo(256 + side * 51, 187);
    c.fill();
    c.fillStyle = '#060e1a';
    for (const offset of [13, 32]) c.fillRect(252 + side * offset, 17, 8, 63);
    c.fillRect(256 + side * 36, 121, side * 18, 8);
  }
  c.fillStyle = '#060f1d';
  c.fillRect(0, 145, 512, 64);
  c.fillStyle = '#e5edf4';
  c.fillRect(0, 157, 512, 9);
  c.fillStyle = '#273c56';
  c.fillRect(0, 192, 512, 5);
  c.fillStyle = '#b8c5d3';
  c.fillRect(203, 229, 106, 4);
  c.fillStyle = '#ffffff3d';
  c.fillRect(0, 135, 512, 3);
  map.needsUpdate = true;
}

const sleeve = [
  [-.27, .02], [-.22, .069], [-.14, .095], [0, .108], [.13, .109],
  [.16, .109, navy], [.2, .109, navy], [.21, .109, white], [.27, .108, white],
  [.28, .108, navy], [.31, .108, navy], [.32, .107], [.47, .106], [.55, .102],
  [.63, .103], [.69, .098], [.8, .099], [.86, .094], [.94, .097], [1, .091],
  [1.08, .095], [1.18, .086], [1.22, .09], [1.38, .088], [1.58, .079],
  [1.65, .074], [1.73, .076], [1.81, .068], [1.82, .069, navy], [1.96, .059, navy],
];
const trouser = [
  [-.16, .092], [0, .119], [.19, .121], [.41, .116], [.55, .108], [.66, .099],
  [.73, .103], [.84, .097], [.87, .095, navy], [.91, .098], [1, .091],
  [1.08, .089], [1.12, .083], [1.17, .092], [1.3, .091], [1.51, .086], [1.7, .079], [1.96, .065],
];

// Skin a single tube over two bones. Interpolating the frames around the joint
// keeps a continuous sleeve or trouser even when an elbow or knee folds back.
function makeLimb(parent, arm, map) {
  const profile = arm ? sleeve : trouser;
  const geometry = shell(profile.map(([t, radius]) => [t, radius]), arm ? .047 : .034, 16);
  const { position } = geometry.attributes;
  const rest = position.clone();
  const color = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  geometry.setAttribute('color', color);
  const material = fabric(0xffffff, .024);
  material.map = map;
  material.vertexColors = true;
  mesh(parent, geometry, material).frustumCulled = false;
  const radial = new Vector3(), center = new Vector3(), tangent = new Vector3();
  const x = new Vector3(), z = new Vector3();
  let previous;
  return (a, b, end, jacket) => {
    const first = b.clone().sub(a), second = end.clone().sub(b);
    const axis = first.clone().cross(second);
    if (axis.lengthSq() < .00001) axis.crossVectors(first, new Vector3(0, 0, 1));
    axis.normalize();
    const base = arm ? jacket : trousers;
    let i = 0;
    for (const [t, , tint] of profile) {
      center.copy(t < 1 ? a : b).addScaledVector(t < 1 ? first : second, t < 1 ? t : t - 1);
      tangent.copy(first).lerp(second, MathUtils.smoothstep(t, .72, 1.28)).normalize();
      z.crossVectors(axis, tangent).normalize();
      x.crossVectors(tangent, z);
      for (let j = 0; j <= 16; j++) {
        radial.copy(x).multiplyScalar(rest.getX(i)).addScaledVector(z, rest.getZ(i)).add(center);
        position.setXYZ(i, radial.x, radial.y, radial.z);
        if (previous !== jacket) (tint || base).toArray(color.array, i * 3);
        i++;
      }
    }
    if (previous !== jacket) color.needsUpdate = true;
    previous = jacket;
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

function contactShadow(parent) {
  const map = texture(64, 64);
  const c = map.image.getContext('2d');
  const shade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  shade.addColorStop(0, '#132b4c80');
  shade.addColorStop(.52, '#21436b36');
  shade.addColorStop(1, '#24436300');
  c.fillStyle = shade;
  c.fillRect(0, 0, 64, 64);
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  return (width, length) => {
    const shadow = new THREE.Mesh(patch, material);
    shadow.scale.set(width, 1, length);
    parent.add(shadow);
    return shadow;
  };
}

function makeEquipment(parent, rubber, metal, accent, paint, shadow) {
  const foot = new THREE.Group();
  const cuff = new THREE.Group();
  const pole = new THREE.Group();
  parent.add(foot, cuff, pole);
  const ski = new THREE.Shape();
  ski.moveTo(-.043, .91);
  ski.quadraticCurveTo(0, .956, .043, .91);
  ski.lineTo(.047, -1.04);
  ski.quadraticCurveTo(0, -1.17, -.047, -1.04);
  ski.closePath();
  const blade = new THREE.ExtrudeGeometry(ski, { depth: .016, bevelEnabled: false });
  blade.rotateX(Math.PI / 2);
  const vertices = blade.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const rise = Math.max(0, -vertices.getZ(i) - .86);
    vertices.setY(i, vertices.getY(i) + rise * rise * 1.8);
  }
  blade.computeVertexNormals();
  mesh(foot, blade, [paint, rubber]);
  mesh(foot, box, rubber, 0, .021, -.036).scale.set(.115, .04, .44);
  mesh(foot, box, metal, 0, .045, .15).scale.set(.105, .043, .04);
  mesh(foot, box, accent, 0, .075, .125).scale.set(.128, .028, .039);
  oval(foot, rubber, 0, .097, -.059, .092, .075, .191);
  mesh(cuff, shell([[-.074, .078, .096], [.03, .086, .105], [.14, .085, .09], [.159, .067, .07]]), rubber);
  for (const y of [.049, .118]) {
    mesh(cuff, shell([[y, .088, .105], [y + .011, .088, .105]]), metal);
    mesh(cuff, box, metal, .074, y + .01, .05).scale.set(.025, .03, .03);
  }
  for (const [y, length, radius, material] of [
    [.75, 1.5, .009, metal], [.21, .53, .012, rubber], [.51, .16, .012, accent],
    [0, .19, .021, rubber], [1.41, .02, .063, rubber], [1.43, .14, .011, rubber],
  ]) {
    mesh(pole, rod, material, 0, y, 0).scale.set(radius, length, radius);
  }
  oval(pole, rubber, 0, .003, 0, .075, .089, .073);
  oval(pole, rubber, .052, -.016, -.023, .036, .054, .046);
  const direction = new Vector3();
  return limb => {
    foot.position.copy(limb.boot);
    foot.quaternion.copy(limb.ski);
    shadow.visible = limb.boot.y < .085;
    if (shadow.visible) {
      direction.set(0, 0, 1).applyQuaternion(limb.ski);
      shadow.rotation.y = Math.atan2(direction.x, direction.z);
      shadow.position.set(limb.boot.x, .006, limb.boot.z);
    }
    cuff.position.copy(limb.ankle);
    const shin = limb.knee.clone().sub(limb.ankle).normalize();
    cuff.quaternion.setFromUnitVectors(vertical.clone().applyQuaternion(limb.ski), shin).multiply(limb.ski);
    pole.position.copy(limb.hand);
    const dir = limb.pole.clone().sub(limb.hand);
    pole.quaternion.setFromUnitVectors(vertical, dir.normalize());
  };
}

export function createAthlete() {
  const model = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  model.add(body, head);
  const rubber = fabric(0x0e1a2d, .095, 35);
  const metal = fabric(0xabbcc7, .33, 57);
  const jacket = fabric(0xffffff, .018);
  jacket.map = texture(1024, 512);
  const shellPaint = fabric(0xffffff, .29, 32);
  shellPaint.map = texture(512, 256);
  const hair = fabric(0x6e4e35);
  const skin = fabric(0xd8986f);
  const red = fabric(0xf23a19, .18, 34);
  const arms = seams(true), legs = seams(false), deck = skiPaint();
  const shadow = contactShadow(model);
  const seat = shadow(.87, .7);
  mesh(body, shell([
    [-.14, .051, .077], [-.118, .159, .15], [-.084, .206, .19], [-.012, .232, .21],
    [.056, .226, .195], [.11, .204, .161], [.15, .15, .126],
  ], .029), fabric(0x1b324c, .029));
  mesh(body, shell([
    [.05, .203, .165], [.094, .227, .185], [.11, .217, .174], [.137, .234, .184],
    [.16, .22, .165], [.188, .232, .168], [.205, .222, .164], [.23, .222, .165],
    [.264, .219, .167], [.287, .223, .169], [.35, .244, .172], [.42, .256, .174],
    [.49, .27, .167], [.564, .286, .166], [.602, .302, .153], [.634, .281, .132],
    [.665, .201, .108], [.672, .135, .089],
  ], .029), jacket);
  oval(body, rubber, 0, .645, .057, .164, .079, .127);
  oval(body, rubber, 0, .694, -.017, .111, .112, .106);
  oval(head, skin, 0, -.044, -.032, .127, .148, .134);
  oval(head, hair, 0, -.055, .042, .133, .101, .097);
  oval(head, skin, 0, -.069, -.16, .026, .036, .026);
  oval(head, rubber, 0, -.122, -.052, .123, .065, .112);
  mesh(head, shell([
    [-.095, .14, .14, .022], [-.063, .16, .161, .01], [.015, .167, .184],
    [.064, .164, .18], [.109, .15, .161], [.143, .12, .134], [.166, .083, .096], [.181, .002, .003],
  ]), shellPaint);
  mesh(head, box, rubber, 0, -.015, .181).scale.set(.061, .061, .019);
  mesh(head, box, metal, 0, -.008, .193).scale.set(.034, .008, .005);
  const lens = fabric(0xffffff, .57, 34);
  lens.map = texture(32, 64);
  const ctx = lens.map.image.getContext('2d');
  const mirror = ctx.createLinearGradient(0, 0, 0, 64);
  mirror.addColorStop(0, '#182439');
  mirror.addColorStop(.36, '#519ec5');
  mirror.addColorStop(.47, '#d7f0ff');
  mirror.addColorStop(.6, '#ffad47');
  mirror.addColorStop(1, '#862a0b');
  ctx.fillStyle = mirror;
  ctx.fillRect(0, 0, 32, 64);
  for (const side of [-1, 1]) {
    oval(head, rubber, side * .134, -.054, .016, .043, .075, .084);
    oval(head, rubber, side * .059, -.023, -.139, .094, .061, .058);
    oval(head, lens, side * .055, -.023, -.154, .087, .048, .052);
  }
  const limbs = [-1, 1].map(() => ({
    arm: makeLimb(model, true, arms), leg: makeLimb(model, false, legs),
    equipment: makeEquipment(model, rubber, metal, red, deck, shadow(.24, 2.3)),
  }));

  let previous, color;
  function pose(rider, joints) {
    if (rider !== previous) {
      jersey(jacket.map, rider);
      helmetPaint(shellPaint.map, rider);
      hair.color.set(rider.hair);
      head.scale.setScalar(rider.child ? 1.13 : 1);
      color = new Color(rider.color);
      previous = rider;
    }
    body.position.copy(joints.hip);
    body.quaternion.copy(joints.q);
    seat.visible = joints.hip.y < .32;
    seat.position.set(joints.hip.x, .008, joints.hip.z);
    head.position.copy(joints.head);
    head.quaternion.copy(joints.helmet);
    joints.limbs.forEach((part, i) => {
      limbs[i].arm(part.shoulder, part.elbow, part.hand, color);
      limbs[i].leg(part.thigh, part.knee, part.ankle, color);
      limbs[i].equipment(part);
    });
  }
  return { model, pose };
}
