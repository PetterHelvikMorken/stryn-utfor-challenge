import { createRenderer } from './renderer.js';
import { bend, CLASSIC, FINISH, hill } from './course.js';
import { slideDuration } from './fall-pose.js';

const $ = id => document.getElementById(id);
const colors = ['#e73819', '#009d99', '#ee9d18', '#395ccc', '#d34185', '#4a9b50'];
const blond = '#e6bc65', darkBlond = '#987143', dark = '#402d25', grey = '#a7b0b6';
const roster = [
  ['Petter', darkBlond], ['Kristina', darkBlond], ['Olai', blond, 10],
  ['Ebba', blond, 7], ['Henny', blond, 2], ['Kåre', dark, 0, 1.1],
  ['Lisa', darkBlond, 0, 1.1], ['Oskar', darkBlond, 12, 1.1], ['Astrid', dark, 9, 1.1],
  ['Gustav', blond, 5, 1.1], ['Solveig', blond, 0, 1.1], ['Kristian', '#191d26', 0, 1.1],
  ['Vilje', blond, 6], ['Hedvig', dark, 4], ['Martine', dark, 1],
  ['Malene', darkBlond], ['Peter', blond], ['Sigurd', blond, 7],
  ['Ada', blond, 5], ['Oline', blond, 1], ['Birte', blond],
  ['Tilde', blond], ['Tore', grey], ['Mette', grey],
].map(([name, hair, age = 0, scale = 1], index) => ({
  name, hair, child: age > 0, number: String(index + 1).padStart(2, '0'),
  color: colors[index % colors.length],
  height: (age ? .43 + Math.min(age, 12) * .038 : 1) * scale,
}));
const children = roster.filter(rider => rider.child);
const select = $('character');
roster.forEach((rider, i) => select.add(new Option(`${rider.name} · ${rider.child ? 'Barn' : 'Voksen'}`, i)));

let renderer, race, last, frame;
let drag = null, input = 0;

function resetControls() {
  drag = null;
  input = 0;
}

function reset(preview) {
  cancelAnimationFrame(frame);
  resetControls();
  race = {
    preview, rider: roster[select.selectedIndex], elapsed: 0, progress: 0,
    px: preview ? 1 : 1.3, vx: 0, speed: 20, camLean: 0, offTrack: false,
    speedFactor: 1, hitAt: -Infinity, fall: 0, special: false, wobbleStart: -1,
    obstacles: [], kids: [], particles: [], trail: [],
  };
  $('coat').style.color = race.rider.color;
  $('panel').hidden = !preview;
  $('hud').hidden = $('steer').hidden = preview;
  $('kristian').hidden = $('replay').hidden = true;
}

function preview(title, summary) {
  reset(true);
  $('result').hidden = !title;
  $('instructions').hidden = !!title;
  $('outcome').textContent = title || '';
  $('summary').textContent = summary || '';
  $('startText').textContent = title ? 'Prøv igjen' : 'Start løpet';
  renderer.render(race);
}

function start() {
  reset(false);
  const kristian = race.rider.name === 'Kristian';
  race.fallAt = kristian ? 5 + Math.random() * 13 : Infinity;
  if (!kristian) {
    for (let z = 125; z < FINISH - 33; z += 36 + Math.random() * 20) {
      race.obstacles.push({ z, x: -1.7 + Math.random() * 5.5, type: Math.floor(Math.random() * 3), hit: false });
    }
  }
  for (let z = 65; z < FINISH - 13; z += 32) {
    const rider = children[Math.floor(Math.random() * children.length)];
    race.kids.push({ z, rider, speed: 1.5 + Math.random() * .8 });
  }
  $('name').textContent = race.rider.name;
  last = performance.now();
  frame = requestAnimationFrame(loop);
}

function finish() {
  const time = race.elapsed.toFixed(2);
  let summary = `Du kom i mål på ${time} sekunder!`;
  try {
    const key = 'stryn-v15-best-' + race.rider.name;
    const old = Number(localStorage.getItem(key)) || Infinity;
    if (race.elapsed < old) {
      localStorage.setItem(key, time);
      summary += ' Ny personlig rekord!';
    } else {
      summary += ` Personlig rekord: ${old.toFixed(2)} s`;
    }
  } catch (error) {
    console.warn('Personlig rekord er ikke tilgjengelig i denne nettleseren.', error);
  }
  preview('I mål!', summary);
}

function spray(count, force) {
  const worldX = bend(race.progress) + race.px;
  for (let i = 0; i < count; i++) {
    const side = Math.random() < .5 ? -1 : 1;
    race.particles.push({
      x: worldX + side * (.15 + Math.random() * .16), y: .04, z: race.progress - .14 - Math.random() * .33,
      vx: race.vx * .43 + side * (.4 + Math.random() * 4.2) * force, vy: (.8 + Math.random() * 3.2) * force,
      vz: race.speed * (.53 + Math.random() * .27), t: 0,
      size: Math.random() < .29 ? .1 + Math.random() * .16 * force : .003 + Math.random() * .014,
    });
  }
}

function beginFall(special) {
  race.fall = .001;
  race.special = special;
  race.entrySpeed = Math.max(22, race.speed);
  $('steer').hidden = true;
  resetControls();
  spray(26, 1);
}

function ski(dt) {
  const { rider, elapsed, progress, wobbleStart } = race;
  const adult = !rider.child;
  const kristian = rider.name === 'Kristian';
  const steer = adult ? 16 : 20;
  race.vx += (input * steer - race.vx) * Math.min(1, dt * (adult ? 3.1 : 4.2));
  race.px += race.vx * dt;
  if (wobbleStart >= 0) race.px += Math.sin(elapsed * 10) * dt * .85;
  if (kristian) race.px += (1.5 - race.px) * Math.min(1, dt * 1.7);
  race.camLean += (race.vx / steer - race.camLean) * Math.min(1, dt * 2.5);

  const drift = Math.abs(race.px);
  race.offTrack = drift > 4.25;
  const curvature = Math.abs(bend(progress + 8) - 2 * bend(progress) + bend(progress - 8)) / 64;
  const scrub = (Math.abs(input * race.vx) * .016 + curvature * race.speed * .13) * (adult ? 1 : .65);
  let target = race.offTrack ? Math.max(7, 14 - 2 * (drift - 4.25)) : Math.max(24, 47 - scrub * 15);
  if (kristian) target = 26;
  race.speed += (target - race.speed) * Math.min(1, dt * (race.offTrack ? 2.2 : .43));
  if (!kristian && drift > 3.3 && !race.offTrack) race.speed -= dt * (adult ? 1.7 : 1.1);
  race.speed = Math.max(6, Math.min(48, race.speed));
  race.speedFactor += (1 - race.speedFactor) * Math.min(1, dt * .43);
  race.progress += race.speed * race.speedFactor * dt;
  // Preserve the skier's world position as the trail curves underneath.
  race.px += bend(progress) - bend(race.progress);
  race.trail.push({ x: race.px, z: race.progress });
  while (race.trail[0].z < race.progress - 9) race.trail.shift();
  if (race.offTrack || Math.abs(race.vx) > 2) spray(Math.round(dt * 180), race.offTrack ? .88 : .6);

  for (const obstacle of race.obstacles) {
    if (!obstacle.hit && Math.abs(obstacle.z - race.progress) < 1.3 && Math.abs(race.px - obstacle.x) < .9) {
      obstacle.hit = true;
      race.speedFactor = Math.max(.3, race.speedFactor * .45);
      race.speed = Math.max(8, race.speed * .75);
      race.hitAt = elapsed;
      spray(34, 1.2);
    }
  }
  for (const kid of race.kids) {
    if (Math.abs(kid.z - race.progress) < 1.3 && Math.abs(race.px - CLASSIC) < (adult ? .85 : .53)) {
      beginFall(false);
      return;
    }
  }
  if (elapsed >= race.fallAt && wobbleStart < 0) race.wobbleStart = elapsed;
  if (wobbleStart >= 0 && elapsed - wobbleStart > 6) beginFall(true);
}

function slide(dt) {
  const stop = slideDuration(race.special);
  const impact = race.special ? 1.05 : .65;
  race.fall += dt;
  race.camLean *= Math.exp(-dt * 3);
  race.vx *= Math.exp(-dt * 2);
  race.speed = race.entrySpeed * Math.max(0, 1 - race.fall / stop) ** .72;
  race.progress += race.speed * dt;
  if (race.fall >= impact && race.fall - dt < impact) spray(68, 1.2);
  if (race.speed > 1) spray(Math.round(dt * 210), .7);
  if (race.special && race.fall > 5.2) {
    $('kristian').hidden = false;
    $('replay').hidden = race.fall < 6.3;
  }
}

function advance(dt) {
  race.elapsed += dt;
  for (const kid of race.kids) kid.z -= kid.speed * dt;
  if (race.fall) slide(dt);
  else ski(dt);
  for (const p of race.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.y += p.vy * dt;
    p.vy -= 9.8 * dt;
  }
  race.particles = race.particles.filter(p => p.t < .65 && p.y > 0);
}

function loop(now) {
  const frameTime = (now - last) / 1000;
  last = now;
  // Bound each physics step so a slow frame cannot skip a skier or obstacle.
  for (let left = Math.min(frameTime, .16); left > 0; left -= .04) {
    advance(Math.min(left, .04));
    if (!race.special && race.fall > 5) return preview('Løpet er over', 'Du krasjet i et barn!');
    if (!race.fall && race.progress >= FINISH && race.rider.name !== 'Kristian') return finish();
  }
  const slope = Math.round(Math.atan2(hill(race.progress) - hill(race.progress + 5), 5) * 180 / Math.PI);
  $('distance').textContent = `${Math.max(0, Math.round(FINISH - race.progress))} m til mål · ${slope}° nedover`;
  $('speed').textContent = Math.round(race.speed * 3.6);
  $('clock').textContent = race.elapsed.toFixed(1) + ' s';
  $('progress').style.transform = `scaleX(${Math.min(1, race.progress / FINISH)})`;
  $('notice').textContent = race.fall ? '' : race.offTrack ? 'Løssnø!' : race.speedFactor < .8 ? 'Bremset!' : '';
  renderer.render(race, frameTime);
  if ($('replay').hidden) frame = requestAnimationFrame(loop);
}

function bindControls() {
  $('start').addEventListener('click', start);
  $('kristianReplay').addEventListener('click', start);
  $('kristianHome').addEventListener('click', () => preview());
  select.addEventListener('change', () => preview());
  for (const [id, direction] of [['left', -1], ['right', 1]]) {
    const button = $(id);
    button.addEventListener('pointerdown', e => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      input = direction;
    });
    button.addEventListener('lostpointercapture', resetControls);
  }
  const keys = new Map([['ArrowLeft', -1], ['a', -1], ['A', -1], ['ArrowRight', 1], ['d', 1], ['D', 1]]);
  addEventListener('keydown', e => {
    if (race.preview || race.fall || !keys.has(e.key)) return;
    input = keys.get(e.key);
    e.preventDefault();
  });
  addEventListener('keyup', e => {
    if (keys.get(e.key) === input) input = 0;
  });
  addEventListener('blur', resetControls);
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
  for (const event of ['webglcontextlost', 'webglcontextrestored']) {
    $('ground').addEventListener(event, () => renderer.render(race));
  }
  $('scene').addEventListener('pointerdown', e => {
    if (race.preview || race.fall) return;
    drag = e.clientX;
    $('scene').setPointerCapture(e.pointerId);
  });
  $('scene').addEventListener('pointermove', e => {
    if (drag === null) return;
    input = Math.max(-1, Math.min(1, (e.clientX - drag) / 35));
    drag = e.clientX;
  });
  $('scene').addEventListener('lostpointercapture', resetControls);
  addEventListener('resize', () => {
    renderer.resize();
    renderer.render(race);
  });
}

createRenderer().then(ready => {
  renderer = ready;
  renderer.resize();
  preview();
  bindControls();
  $('start').disabled = false;
}).catch(error => {
  console.error('Kunne ikke laste løypa.', error);
  $('error').textContent = 'Kunne ikke laste løypa. Åpne index.html på nytt i en oppdatert nettleser.';
});
