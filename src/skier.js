import { Vector3 } from 'three';

const navy = ['#071425', '#14253a', '#29405a', '#394f69', '#23384f', '#091523'];
const rubber = ['#07111e', '#1b2b3e', '#2b4156', '#111e2f', '#060d17'];
const fabrics = new Map();
const paths = new Map();

function fabric(color) {
  if (!fabrics.has(color)) {
    const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
    fabrics.set(color, [.47, .72, .93, 1.08, 1.16, .9, .6].map(f =>
      `rgb(${rgb.map(v => v * f + (f > 1 ? 13 : 0)).join(',')})`));
  }
  return fabrics.get(color);
}

function gradient(c, x1, y1, x2, y2, colors) {
  const g = c.createLinearGradient(x1, y1, x2, y2);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function shape(c, path, fill, stroke, width = 1) {
  if (!paths.has(path)) paths.set(path, new Path2D(path));
  if (fill) {
    c.fillStyle = fill;
    c.fill(paths.get(path));
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(paths.get(path));
  }
}

function oval(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function line(c, a, b, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.stroke();
}

function align(c, a, b) {
  const x = b[0] - a[0], y = b[1] - a[1];
  c.translate(a[0], a[1]);
  c.rotate(Math.atan2(-x, y));
  return Math.hypot(x, y);
}

function shadow(c, joints, cast) {
  const silhouette = new Path2D();
  function span(a, b, r) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const angle = Math.atan2(dy, dx) - Math.PI / 2;
    silhouette.moveTo(b[0] + r * Math.cos(angle), b[1] + r * Math.sin(angle));
    silhouette.arc(...b, r, angle, angle + Math.PI);
    silhouette.arc(...a, r, angle + Math.PI, angle + Math.PI * 2);
    silhouette.closePath();
  }
  const collar = joints.limbs[0].shoulder.clone().lerp(joints.limbs[1].shoulder, .5);
  span(cast(collar), cast(joints.hip), 43);
  span(cast(collar), cast(joints.head), 32);
  for (const arm of joints.limbs) {
    span(cast(collar), cast(arm.shoulder), 29);
    span(cast(arm.shoulder), cast(arm.elbow), 30);
    span(cast(arm.elbow), cast(arm.hand), 24);
    span(cast(joints.hip), cast(arm.knee), 30);
    span(cast(arm.knee), cast(arm.boot), 22);
    line(c, cast(arm.hand), cast(arm.pole), 4, '#26497348');
  }
  c.fillStyle = '#183c654c';
  c.fill(silhouette);
}

function ski(c, { blade }) {
  const tip = blade(-1.1, .12), front = blade(-.94), tail = blade(.94);
  line(c, blade(-.94, -.03, -.035), blade(.97, -.03, -.035), 26, '#2448714d');
  line(c, front, tail, 23, '#111e30');
  line(c, front, tip, 23, '#101e30');
  line(c, front, tail, 15, gradient(c, ...front, ...tail, ['#f84621', '#fa5b26', '#cb251a']));
  line(c, front, tip, 15, '#f34a25');
  line(c, blade(.24, 0, .012), blade(.84, 0, .012), 4, '#fff8e6');
  line(c, blade(-.75, 0, -.013), blade(-.32, 0, -.013), 2, '#ffb289');
  line(c, blade(-.21), blade(.16), 23, '#132037');
}

function pole(c, { hand, pole }) {
  c.save();
  const length = align(c, hand, pole);
  const shaft = c.createLinearGradient(-3, 0, 3, 0);
  shaft.addColorStop(0, '#071524');
  shaft.addColorStop(.4, '#bacdd8');
  shaft.addColorStop(1, '#20364a');
  line(c, [0, 0], [0, length], 5, shaft);
  line(c, [0, 0], [0, length * .4], 5.5, '#0a192c');
  line(c, [0, length * .26], [0, length * .38], 5.5, '#e73c1b');
  line(c, [0, -14], [0, 24], 10, '#111f31');
  line(c, [0, length - 43], [0, length], 5, '#0d1b2a');
  oval(c, 0, length - 21, 16, 5, '#0b1c30');
  c.restore();
}

function limb(c, a, b, top, bottom, colors, detail) {
  c.save();
  const length = align(c, a, b);
  c.beginPath();
  c.arc(0, 0, top, Math.PI, 2 * Math.PI);
  c.lineTo(bottom, length);
  c.arc(0, length, bottom, 0, Math.PI);
  c.closePath();
  c.fillStyle = gradient(c, -top, 0, top, 0, colors);
  c.fill();
  c.clip();
  function seam(y, w, color, dip = 5) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(-top, y);
    c.quadraticCurveTo(0, y + dip, top, y - 1);
    c.stroke();
  }
  if (detail === 'sleeve') {
    seam(8, 15, '#182338');
    seam(7, 6, '#fcf9f5');
    for (let i = 0; i < 3; i++) {
      seam(length - 9 - i * 12, 3, '#580e102e');
      seam(length - 7 - i * 12, 1.4, '#ffe9db52');
    }
  } else if (detail === 'cuff') {
    seam(4, 3, '#58101338');
    seam(length - 9, 9, '#111d33');
  } else {
    seam(detail === 'knee' ? length - 10 : 12, 3, '#879eb24a', 8);
    seam(detail === 'knee' ? length - 7 : 15, 3, '#07142c66', 8);
  }
  c.restore();
}

function boot(c, limb) {
  c.save();
  c.translate(limb.boot[0], limb.boot[1]);
  c.rotate(Math.atan2(limb.ankle[0] - limb.boot[0], limb.boot[1] - limb.ankle[1]));
  shape(c, 'M-22 -54Q-25 -64 0 -63Q24 -63 24 -52L24 -18Q34 8 17 13Q-2 19 -22 12Q-31 8 -24 -16Z',
    gradient(c, -25, 0, 26, 0, rubber), '#071422', 2);
  shape(c, 'M-23 -51Q1 -45 23 -51M-24 -30Q3 -24 24 -30', null, '#91aabd', 3);
  shape(c, 'M-22 -47Q1 -41 23 -47M-23 -26Q3 -20 23 -26', null, '#0e1625', 5);
  shape(c, 'M-22 7Q0 14 22 7', null, '#465b72', 3);
  c.fillStyle = '#c3d3db';
  c.fillRect(-20, -54, 6, 7);
  c.fillRect(-20, -33, 6, 7);
  c.restore();
}

function jacket(c, pose, colors, number) {
  const { hip, angle, limbs } = pose;
  const [a, b] = limbs.map(limb => limb.shoulder);
  c.save();
  c.translate(hip[0], hip[1]);
  c.rotate(angle);
  c.scale(1, Math.hypot((a[0] + b[0]) / 2 - hip[0], (a[1] + b[1]) / 2 - hip[1]) / 152);
  shape(c, 'M-54 -6L-77 -133Q-82 -169 -43 -174Q0 -183 42 -174Q83 -169 77 -133L55 -6Z',
    gradient(c, -79, -100, 82, -115, colors));
  shape(c, 'M-70 -137L-53 -35M70 -137L53 -35', null, '#091932cd', 9);
  shape(c, 'M-66 -136L-50 -35M66 -136L50 -35', null, '#fffdf1', 4);
  shape(c, 'M-48 -37Q0 -28 48 -37M-58 -51L-29 -36M51 -56L29 -33', null, '#40111f55', 3);
  shape(c, 'M-43 -129H43Q48 -129 48 -124V-51Q48 -47 44 -47H-44Q-48 -47 -48 -51V-124Q-48 -129 -43 -129',
    gradient(c, -48, 0, 48, 0, ['#ced7de', '#fff', '#f5f8fd']), '#751c2344', 2);
  c.fillStyle = '#112741';
  c.fillRect(-48, -129, 96, 24);
  c.textAlign = 'center';
  c.fillStyle = '#fff';
  c.font = 'bold 17px system-ui, sans-serif';
  c.fillText('STRYN', 0, -111);
  c.fillStyle = '#0d2039';
  c.font = '900 57px system-ui, sans-serif';
  c.fillText(number, 0, -56, 84);
  shape(c, 'M-41 -161Q-36 -184 1 -186Q39 -184 43 -160Q50 -132 0 -132Q-49 -132 -41 -161',
    gradient(c, 0, -181, 0, -131, rubber));
  shape(c, 'M-36 -142Q-2 -124 38 -143', null, '#ffffff24', 2);
  shape(c, 'M-55 -27Q-32 -37 0 -32Q38 -36 53 -26Q65 -9 57 18Q51 48 0 45Q-52 48 -58 19Q-64 -6 -55 -27',
    gradient(c, -10, -38, 0, 45, ['#0c1729', '#2d445e', '#283c54', '#15263d', '#081525']));
  shape(c, 'M-50 -23Q0 -31 51 -23M-52 -14Q-49 19 -32 33M52 -14Q46 20 32 33', null, '#90adc12e', 2);
  c.restore();
}

function helmet(c, pose, rider, front) {
  c.save();
  c.translate(pose.head[0], pose.head[1]);
  c.rotate(pose.headAngle);
  if (rider.child) c.scale(1.13, 1.13);
  oval(c, 0, 16, 32, 33, front ? '#d59264' : rider.hair);
  oval(c, 0, 8, 44, 33, '#071222');
  const shell = c.createRadialGradient(8, -29, 1, -3, -19, 54);
  shell.addColorStop(0, '#9cb9cf');
  shell.addColorStop(.35, '#4f6986');
  shell.addColorStop(.73, '#223750');
  shell.addColorStop(1, '#08121f');
  shape(c, 'M-39 17Q-46 -43 0 -44Q46 -43 39 17Q35 39 0 38Q-35 39 -39 17', shell, '#0c1c30', 2);
  shape(c, 'M-32 1Q-31 -25 -19 -38M32 1Q31 -25 19 -38', null, rider.color, 5);
  shape(c, 'M-11 -40L-9 -26M-4 -42L-3 -29M10 -40L9 -26', null, '#081526', 3);
  if (front) {
    oval(c, 0, 19, 29, 30, gradient(c, -28, 0, 29, 0, ['#a95a42', '#ffd096', '#de8159']));
    shape(c, 'M-2 16L-6 29L4 30', '#b9664b');
    shape(c, 'M-8 36Q0 41 8 36', null, '#8e3c38', 3);
    shape(c, 'M-35 -7Q0 -15 35 -7L30 16Q20 25 7 19L0 13L-7 19Q-20 25 -30 16Z',
      gradient(c, 0, -10, 0, 21, ['#173859', '#82d2f2', '#ffd692', '#e8702d']), '#101f30', 6);
    shape(c, 'M-28 6L-12 -1L-4 5L9 0L27 5', null, '#f2fbffc9', 2);
  } else {
    shape(c, 'M-41 -5Q-8 5 41 -6L41 8Q4 20 -41 9Z', '#060e1a', '#050c16', 2);
    shape(c, 'M-39 -1Q0 10 39 -2', null, '#dae6ee', 3);
    shape(c, 'M-28 24Q1 35 28 24', null, '#708498', 2);
    c.fillStyle = '#0b1627';
    c.fillRect(-8, -4, 16, 19);
    c.fillStyle = '#9baebe';
    c.fillRect(-4, 1, 8, 3);
  }
  c.restore();
}

export function drawSkier(c, view, { rider, joints, size, origin, rotation, climb }) {
  const point = view.projectPoint(origin.clone());
  const scale = point.k * size / 239;
  function local(v, cast = false) {
    const p = v.clone().multiplyScalar(size).applyEuler(rotation);
    if (cast) p.set(p.x - 1.07 * p.y, 0, p.z + .77 * p.y);
    const screen = view.projectPoint(p.add(origin));
    return [(screen.x - point.x) / scale, (screen.y - point.y) / scale];
  }
  const hip = local(joints.hip), head = local(joints.head);
  const collar = local(joints.limbs[0].shoulder.clone().lerp(joints.limbs[1].shoulder, .5));
  const crown = local(new Vector3(0, .18, 0).applyQuaternion(joints.helmet).add(joints.head));
  const pose = {
    hip, head, angle: Math.atan2(collar[0] - hip[0], hip[1] - collar[1]),
    headAngle: Math.atan2(crown[0] - head[0], head[1] - crown[1]),
    limbs: joints.limbs.map(part => ({
      hip: local(part.thigh), knee: local(part.knee), boot: local(part.boot), ankle: local(part.ankle),
      shoulder: local(part.shoulder), elbow: local(part.elbow), hand: local(part.hand), pole: local(part.pole),
      blade: (z, y = 0, x = 0) => local(new Vector3(x, y, z).applyQuaternion(part.ski).add(part.boot)),
    })),
  };
  const colors = fabric(rider.color);
  c.save();
  c.translate(point.x, point.y);
  c.scale(scale, scale);
  c.lineJoin = c.lineCap = 'round';
  shadow(c, joints, v => local(v, true));
  for (const part of pose.limbs) ski(c, part);
  for (const part of pose.limbs) pole(c, part);
  for (const part of pose.limbs) {
    limb(c, part.hip, part.knee, 32, 28, navy, 'knee');
    limb(c, part.knee, part.ankle, 27, 22, navy, 'shin');
    boot(c, part);
    limb(c, part.shoulder, part.elbow, 32, 27, colors, 'sleeve');
    limb(c, part.elbow, part.hand, 26, 19, colors, 'cuff');
    const [x, y] = part.hand;
    oval(c, x, y, 18, 19, gradient(c, x - 18, y, x + 17, y, rubber));
    oval(c, x + 10, y - 4, 7, 10, '#263a4e');
  }
  jacket(c, pose, colors, rider.number);
  helmet(c, pose, rider, climb);
  c.restore();
}
