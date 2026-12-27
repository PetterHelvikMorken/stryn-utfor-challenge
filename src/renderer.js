import panorama from './nordfjord.webp';
import forest from './gran.webp';
import tracks from './spor.webp';
import { attitude, bend, canvasGround, CLASSIC, courseView, FAR, FINISH, position } from './course.js';
import { createAlpine, TREE_COUNT } from './alpine.js';
import { skierPose } from './fall-pose.js';
import { drawSkier } from './skier.js';

const clamp = value => Math.max(0, Math.min(1, value));

function scenery() {
  const items = [];
  let seed = 13421;
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (const side of [-1, 1]) {
    for (let z = 15; z < FINISH; z += 16) items.push({ kind: 'marker', z, x: side * 4.42 });
    for (let row = 0; row < 5; row++) {
      for (let z = 3 + random() * 6; z < FINISH + FAR; z += 1.7 + random() ** 2 * 7) {
        const clearing = Math.max(0, Math.sin((z - 53) * .049 + side * 1.2)) ** 4 * clamp((z - 42) / 20);
        const sapling = row < 2 && random() < .23;
        const x = side * ((sapling ? 5.8 : 6.5) + row * 5.2 + random() * (3.9 + row) + clearing * 7);
        const height = (sapling ? 1.1 + random() * 2.2 : 3.65 + random() * 6.1 + row * .24) * (1 - clearing * .49);
        const variant = Math.floor(random() * TREE_COUNT);
        const width = height * (1.06 + .23 * Math.sin(z * 3.8));
        items.push({ kind: 'tree', z, x, height, width, variant, tint: .83 + .23 * Math.cos(z * 2.7) });
      }
    }
  }
  items.push({ kind: 'finish', z: FINISH, x: 0 });
  for (const item of items) item.base = position(item.z, item.x);
  return items.sort((a, b) => b.z - a.z);
}

function smallTrees(trees, shadow) {
  const image = document.createElement('canvas');
  image.width = trees.width / 4;
  image.height = trees.height / 4;
  const c = image.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high';
  c.drawImage(trees, 0, 0, image.width, image.height);
  if (shadow) {
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#345985';
    c.fillRect(0, 0, image.width, image.height);
  }
  return image;
}

function spruce(c, atlas, variant, height, size = height) {
  const src = atlas.width / TREE_COUNT;
  const width = size * src / atlas.height;
  c.drawImage(atlas, src * variant, 0, src, atlas.height, -width / 2, -height, width, height);
}

function castTrees(c, view, trees, mask) {
  c.save();
  for (const tree of trees) {
    const ahead = tree.z - view.progress;
    if (tree.kind !== 'tree' || ahead > 62 || ahead < -1 || Math.abs(tree.x) > 13) continue;
    const { x, y, k } = view.project(tree.z, tree.x);
    const h = tree.height * k;
    if (k <= 0 || x < -h * .1 || x > view.width + h * 1.8) continue;
    const slope = (y - view.horizon) / view.focal;
    c.save();
    c.globalAlpha = .28 * clamp((62 - ahead) / 42) * clamp((ahead + 1) / 5);
    c.transform(.47, slope * .83, 1.07, -slope * .77, x, y);
    spruce(c, mask, tree.variant, h);
    c.restore();
  }
  c.restore();
}

function bank(c, width, height) {
  c.save();
  c.scale(width, height);
  const snow = c.createLinearGradient(-.45, -1, 0, .35);
  snow.addColorStop(0, '#fff');
  snow.addColorStop(.38, '#f3f9ff');
  snow.addColorStop(.78, '#a3bfd9');
  snow.addColorStop(1, '#dceaf500');
  c.fillStyle = snow;
  c.beginPath();
  c.moveTo(-1, .1);
  c.bezierCurveTo(-.75, -.1, -.48, -.96, -.14, -.94);
  c.bezierCurveTo(.41, -1.13, .43, -.53, 1, .09);
  c.quadraticCurveTo(0, .46, -1, .1);
  c.fill();
  c.restore();
}

function marker(c) {
  c.fillStyle = '#4a719443';
  c.beginPath();
  c.moveTo(-.04, 0);
  c.lineTo(-1.73, .35);
  c.lineTo(-1.65, .4);
  c.lineTo(.04, 0);
  c.fill();
  const red = c.createLinearGradient(-.032, 0, .032, 0);
  red.addColorStop(0, '#942622');
  red.addColorStop(.6, '#ff451d');
  red.addColorStop(1, '#ff865b');
  c.fillStyle = red;
  c.fillRect(-.032, -1.55, .064, 1.56);
  c.fillStyle = '#fff8f0';
  c.fillRect(-.032, -1.36, .064, .14);
  c.fillStyle = '#202f42';
  c.fillRect(-.035, -1.56, .07, .04);
}

function obstacle(c, item, trees) {
  c.fillStyle = '#40669552';
  c.beginPath();
  c.ellipse(-.27, 0, .98, .22, -.08, 0, Math.PI * 2);
  c.fill();
  if (item.type === 0) {
    bank(c, 1, .79);
    c.translate(-.34, .08);
    bank(c, .67, .43);
  } else if (item.type === 1) {
    for (const side of [-1, 1]) {
      c.save();
      c.translate(-.62 * side, -.26);
      c.rotate(side * 1.42);
      spruce(c, trees, side + 1, 1.54);
      c.restore();
    }
  } else {
    const bark = c.createLinearGradient(-.47, 0, .47, 0);
    bark.addColorStop(0, '#352b2c');
    bark.addColorStop(.68, '#835337');
    bark.addColorStop(1, '#bb926a');
    c.fillStyle = bark;
    c.fillRect(-.47, -.68, .94, .7);
    c.fillStyle = '#261a1e66';
    for (let i = 0; i < 13; i++) c.fillRect(.44 * Math.sin(i * 2), -.67, .022, .61);
    c.fillStyle = '#c39162';
    c.strokeStyle = '#f6fcff';
    c.lineWidth = .065;
    c.beginPath();
    c.ellipse(0, -.68, .46, .11, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    bank(c, .66, .18);
  }
}

function finish(c) {
  c.fillStyle = '#dc351a';
  for (const side of [-1, 1]) c.fillRect(side * 4.4 - .1, -4, .2, 4);
  c.fillRect(-4.5, -4.5, 9, 1);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 4; j++) {
        c.fillStyle = (i + j) % 2 ? '#142943' : 'white';
        c.fillRect(side * (2 + i * .25), -4.5 + j * .25, .25 * side, .25);
      }
    }
  }
  c.fillStyle = 'white';
  c.textAlign = 'center';
  c.scale(.01, .01);
  c.font = 'italic 900 72px system-ui, sans-serif';
  c.fillText('MÅL', 0, -373);
}

function billboard(pixels, metres, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = pixels / 2;
  const c = canvas.getContext('2d');
  c.translate(pixels / 2, pixels / 2);
  c.scale(pixels / metres, pixels / metres);
  draw(c);
  return canvas;
}

function drawCourse(c, view, items, trees, distant) {
  for (const item of items) {
    const ahead = item.z - view.progress;
    const { x, y, k } = view.project(item.z, item.x);
    const radius = k * (item.kind === 'tree' ? item.width * .26 : item.kind === 'finish' ? 5 : 1.6);
    if (k <= 0 || x < -radius || x > view.width + radius) continue;
    c.save();
    c.globalAlpha = clamp((140 - ahead) / 117) * clamp((ahead + 1.7) / (item.kind === 'tree' ? 6 : 1.5));
    if (item.climb) {
      drawSkier(c, view, item);
    } else {
      c.translate(x, y);
      c.scale(k, k);
      if (item.kind === 'tree') {
        c.rotate(.037 * Math.cos(item.z) + view.roll);
        spruce(c, k * item.height < 215 ? distant : trees, item.variant, item.height, item.width);
        bank(c, item.height * .24, item.height * .055);
      } else if (item.kind === 'marker') marker(c);
      else if (item.kind === 'finish') finish(c);
      else obstacle(c, item, trees);
    }
    c.restore();
  }
}

function skiMarks(c, view, race) {
  for (const side of [-1, 1]) {
    c.beginPath();
    for (const mark of race.trail) {
      if (mark.z < race.progress - view.distance * .7) continue;
      const { x, y } = view.project(mark.z, mark.x + side * .2 * race.rider.height);
      c.lineTo(x, y);
    }
    c.lineWidth = view.height * .007;
    c.strokeStyle = '#ffffffa6';
    c.stroke();
    c.lineWidth *= .57;
    c.strokeStyle = '#7090b159';
    c.stroke();
  }
}

function powder(c, view, particles, cloud) {
  for (const p of particles) {
    if (p.z < view.progress - view.distance * .7) continue;
    const { x, y, k } = view.project(p.z, p.x - bend(p.z), p.y);
    if (k <= 0) continue;
    const radius = p.size * k;
    c.globalAlpha = clamp(1 - p.t * 1.65);
    if (p.size > .04) {
      const size = radius * (1 + p.t * 4);
      c.drawImage(cloud, x - size, y - size, 2 * size, 2 * size);
    } else {
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}

function skiers(view, race) {
  const { rider, progress, px, preview, elapsed, fall, wobbleStart } = race;
  const phase = (elapsed - fall) * 4;
  const turn = preview ? -1 : Math.max(-1, Math.min(1, race.vx / 15 + Math.sin(phase * .57) * .21));
  const wobble = wobbleStart < 0 ? 0 : clamp((elapsed - fall - wobbleStart) / 4);
  const crouch = preview ? 0 : clamp((race.speed - 20) / 46 + clamp(1 - (elapsed - race.hitAt) * 2));
  const heading = view.heading * .4 + Math.atan2(race.vx, Math.max(22, race.speed)) * .54;
  const actors = [{
    rider, origin: position(progress, px), rotation: attitude(progress, px, heading),
    size: preview ? .34 * rider.height + .66 : rider.height,
    joints: skierPose({ turn, phase, wobble, crouch, fall, special: race.special }),
  }];
  for (const { z, rider } of race.kids) {
    if (z <= progress - 1.7 || z > progress + 75) continue;
    const yaw = Math.atan((bend(z + 1) - bend(z - 1)) / 2);
    const x = CLASSIC + (fall ? 1.65 * clamp(fall - 1) * clamp(1 - (z - progress) / 11) : 0);
    actors.push({
      rider, z, x, climb: true, size: rider.height,
      origin: position(z, x), rotation: attitude(z, x, yaw + Math.PI),
      joints: skierPose({ climb: true, phase: elapsed * 6 + z * .08 }),
    });
  }
  return actors;
}

export async function createRenderer() {
  const peaks = document.getElementById('peaks');
  const trees = new Image(), snow = new Image();
  peaks.src = panorama;
  trees.src = forest;
  snow.src = tracks;
  await Promise.all([peaks.decode(), trees.decode(), snow.decode()]);

  const ground = document.getElementById('ground');
  const gl = ground.getContext('webgl2', { alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  const alpine = gl && createAlpine(ground, gl, snow, trees,
    billboard(512, 2.2, ctx => obstacle(ctx, { type: 1 }, trees)), billboard(1024, 9, finish));
  if (!gl) console.info('WebGL 2 er ikke tilgjengelig. Bruker Canvas-grafikk.');
  const canvas = document.getElementById('world');
  // Keep this layer independent of the GL driver, including on software GPUs.
  const c = canvas.getContext('2d', { willReadFrequently: true });
  const objects = scenery();
  let mask, distant, drawSnow;
  let slowTime = 0, slowGL = false;
  const cloud = document.createElement('canvas');
  cloud.width = cloud.height = 96;
  const dust = cloud.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < 20; i++) {
    const x = 48 + Math.cos(i * 2.4) * i * 1.6, y = 48 + Math.sin(i * 2.4) * i * 1.4;
    const mist = dust.createRadialGradient(x, y, 0, x, y, 40 - i * 1.82);
    mist.addColorStop(0, '#ffffff5c');
    mist.addColorStop(.5, '#f1f9ff20');
    mist.addColorStop(1, '#bad9ef00');
    dust.fillStyle = mist;
    dust.fillRect(0, 0, 96, 96);
  }
  const actions = document.getElementById('actions');
  let width, height, ratio, skyWidth;

  function resize() {
    width = innerWidth;
    height = innerHeight;
    const skyHeight = height * .414;
    skyWidth = Math.max(width * 1.45, skyHeight * 4.5);
    peaks.style.height = `${skyHeight}px`;
    peaks.style.width = `${skyWidth}px`;
    ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2400000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  }

  function render(race, frameTime = 0) {
    const { preview, progress } = race;
    const view = courseView(width, height, race, preview ? actions.getBoundingClientRect().top : 0);
    const pan = view.center - width / 2 - Math.tan(view.yaw) * view.focal * .87;
    const limit = (skyWidth - width) / 2;
    const zoom = (preview ? 1.05 : 1.115) + progress * .00012;
    const top = view.horizon - height * .36;
    peaks.style.transform = `translate3d(calc(-50% + ${Math.min(limit, Math.max(-limit, pan))}px),${top}px,0) scale(${zoom}) rotate(${view.roll}rad)`;

    const visible = item => item.z > progress - 1.7 && item.z < progress + FAR;
    const items = objects.filter(visible);
    const actors = skiers(view, race);
    c.clearRect(0, 0, width, height);
    // Some software drivers expose WebGL but cannot keep up with the race.
    if (alpine && !slowGL && !preview && !document.hidden) {
      slowTime = frameTime > .09 ? slowTime + Math.min(frameTime, .48) : Math.max(0, slowTime - .08);
      if (slowTime >= .7) {
        slowGL = true;
        console.info('Lav bildefrekvens med WebGL. Bruker Canvas-grafikk under løpet.');
      }
    }
    ground.hidden = !alpine || gl.isContextLost() || (slowGL && !preview);
    if (!ground.hidden) {
      alpine(view, preview ? ratio : Math.min(1.6, ratio), items, actors, race);
    } else {
      if (!mask) {
        mask = smallTrees(trees, true);
        distant = smallTrees(trees, false);
        drawSnow = canvasGround(c, snow);
      }
      drawSnow(view);
      castTrees(c, view, items, mask);
      skiMarks(c, view, race);
      for (const item of race.obstacles) if (visible(item) && !item.hit) items.push(item);
      items.push(...actors.slice(1));
      items.sort((a, b) => b.z - a.z);
      drawCourse(c, view, items, trees, distant);
      drawSkier(c, view, actors[0]);
    }
    if (!preview) powder(c, view, race.particles, cloud);
  }

  return { resize, render };
}
