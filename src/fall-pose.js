import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

const { degToRad, lerp, smoothstep } = MathUtils;
const sides = [-1, 1];

export function slideDuration(kristian) {
  return kristian ? 4.25 : 2.95;
}

// Metres in the skier's frame: +Y up, -Z downhill. The pelvis can roll, tuck
// and twist while the boots slide and the hands brace independently. Each boot
// has a position, heading, tip lift and optional edge angle (all in degrees).
function key(time, pelvis, leftBoot, rightBoot, leftHand, rightHand) {
  const boots = [leftBoot, rightBoot].map(([x, y, z, yaw, pitch, edge = 0]) => [x, y, z, yaw, pitch, edge]);
  return { time, pelvis, boots, hands: [leftHand, rightHand] };
}

const start = key(0, [0, .86, 0, 0, 0, 0],
  [-.2, 0, 0, 0, 0], [.2, 0, 0, 0, 0], [-.5, 1.06, -.3], [.5, 1.06, -.3]);
const catchEdge = key(.23, [.02, .74, .06, -19, 28, 5],
  [-.17, 0, .18, -26, 0], [.37, 0, -.12, -6, 0], [-.98, .91, -.28], [.55, 1.45, -.31]);
const brace = key(.45, [.11, .49, .04, -48, 26, -6],
  [.27, .028, .28, -59, 0, 43], [.72, .069, -.19, -14, 3, 24], [-.89, .23, -.27], [.27, 1.17, -.61]);
const impact = key(.65, [.17, .24, .07, -76, 22, -17],
  [.88, .025, .26, -72, 0, 36], [.68, .29, -.25, -38, 12, 21], [-.82, .07, .17], [.04, .37, -.88]);
const resting = key(3.8, [0, .148, .02, -4, -14, -29],
  [.17, 0, -.68, -14, 0], [.7, 0, -.32, -53, 0], [-.49, .07, .13], [.26, .08, .34]);
const slide = [
  start, catchEdge, brace, impact,
  key(.89, [.18, .34, .11, -68, 17, -25],
    [.87, .03, .24, -61, 1], [.62, .53, -.31, -25, 23], [-.77, .08, .25], [-.04, .46, -.86]),
  key(1.38, [.16, .25, .14, -79, 40, -24],
    [.92, 0, .24, -69, 0], [.8, .23, -.33, -46, 8], [-.89, .08, .11], [.18, .12, -.86]),
  key(2.13, [.17, .22, .09, -75, 31, -8],
    [.86, 0, .29, -62, 0], [.77, .17, -.37, -39, 4], [-.81, .07, .18], [.13, .09, -.79]),
  key(slideDuration(false), [.16, .22, .05, -66, 23, -16],
    [.74, 0, .05, -54, 0], [.58, .03, -.49, -34, 0], [-.68, .07, .23], [.07, .15, -.79]),
  resting,
];
const tumble = [
  start,
  key(.32, [.05, .9, 0, 11, 16, 2],
    [-.26, 0, .13, -17, 0], [.32, .03, -.15, 5, 1], [-.65, 1.25, -.34], [.89, 1.41, -.21]),
  { ...brace, time: .76 },
  { ...impact, time: 1.05 },
  key(1.28, [.19, .69, .06, -126, 32, -30],
    [.85, .87, .14, -39, 44, 103], [.4, 1.17, -.29, -68, 32, 114], [.07, .07, .22], [-.61, .94, -.77]),
  key(1.54, [-.04, 1.04, .01, -183, 17, -3],
    [.14, 1.55, .13, -52, 64, 128], [-.5, 1.43, -.34, -94, 33, 162], [.58, .08, .05], [-.61, .08, -.32]),
  key(1.78, [-.24, .65, 0, -248, 28, 21],
    [-.88, .92, -.08, -119, 41, 109], [-.76, .42, .17, -117, 17, 76], [.62, 1.03, -.67], [-.39, .13, -.02]),
  key(2.08, [-.21, .25, .13, -282, 26, 19],
    [-.79, .26, -.36, -148, 9, 38], [-.93, .021, .24, -105, 0, 31], [-.06, .33, -.89], [.74, .07, .13]),
  key(2.44, [-.14, .32, .03, -298, 18, 35],
    [-.57, .46, -.27, -184, 17, 46], [-.81, .02, .17, -92, 0, 26], [-.21, .94, -.85], [.78, .09, .31]),
  key(2.99, [-.19, .21, .11, -285, 34, 21],
    [-.81, .17, -.36, -224, 4, 42], [-.88, .01, .28, -72, 0, 14], [-.21, .15, -.81], [.67, .07, .21]),
  key(slideDuration(true), [-.15, .22, .04, -297, 23, 18],
    [-.64, 0, -.42, -287, 0], [-.71, 0, .09, 38, 0], [-.08, .18, -.73], [.71, .1, .25]),
  key(5.1, [0, .148, .02, -356, -14, 29],
    [-.7, 0, -.32, -307, 0], [-.17, 0, -.68, 14, 0], [-.26, .08, .34], [.49, .07, .13]),
];

// Smooth monotone runs without overshooting a planted hand or ski at impact.
function sample(time, special) {
  const frames = special ? tumble : slide;
  const i = frames.findIndex(frame => frame.time > time);
  if (i < 0) return frames.at(-1);
  const a = frames[i - 1], b = frames[i], prev = frames[i - 2] ?? a, next = frames[i + 1] ?? b;
  const t = (time - a.time) / (b.time - a.time);
  const ease = t * t * (3 - 2 * t);
  const slope = (u, v) => u * v <= 0 ? 0 : 2 * u * v / (u + v);
  const blend = get => {
    const before = get(prev), end = get(b), after = get(next);
    return get(a).map((v, j) => {
      const d = end[j] - v;
      return v + ease * d + t * (1 - t) * ((1 - t) * slope(v - before[j], d) - t * slope(d, after[j] - end[j]));
    });
  };
  return {
    pelvis: blend(f => f.pelvis),
    boots: sides.map((_, j) => blend(f => f.boots[j])),
    hands: sides.map((_, j) => blend(f => f.hands[j])),
  };
}

function rotation(lean, pitch, yaw) {
  return new Quaternion().setFromEuler(new Euler(-pitch, yaw, -lean, 'YZX'));
}

function root([x, y, z, lean, pitch, twist]) {
  const q = rotation(degToRad(lean), degToRad(pitch), degToRad(twist));
  const hip = new Vector3(x, y, z);
  // Roll over the shoulder rather than passing the helmet through the surface.
  for (const joint of [new Vector3(0, .84, -.04), new Vector3(-.25, .59, 0), new Vector3(.25, .59, 0)]) {
    hip.y = Math.max(hip.y, (joint.x === 0 ? .18 : .115) - joint.applyQuaternion(q).y);
  }
  return { hip, q };
}

export function createFallPose(time, special) {
  const { hip, q } = root(sample(time, special).pelvis);
  return (x, y, z = 0) => new Vector3(x, y - .86, z).applyQuaternion(q).add(hip).toArray();
}

// Two-bone inverse kinematics. The preferred bend is projected onto the plane
// perpendicular to the reach, so the knee can flex without stretching the shin.
function joint(a, b, length, direction) {
  const axis = b.clone().sub(a);
  const reach = axis.length();
  axis.normalize();
  direction.addScaledVector(axis, -direction.dot(axis));
  const height = Math.sqrt(Math.max(0, length ** 2 - (reach * .5) ** 2));
  return a.clone().lerp(b, .5).addScaledVector(direction.normalize(), height);
}

export function skierPose({ turn = 0, phase = 0, climb = false, wobble = 0, crouch = 0, fall = 0, special = false }) {
  const step = Math.sin(phase);
  const weight = Math.abs(turn);
  const lean = turn * .375 + wobble * .34 * Math.sin(phase * 2.7);
  const pitch = (climb ? .19 : .44) + crouch * .58 + Math.sin(phase * 2) * .04;
  const hip = new Vector3(turn * .11, (climb ? .913 : .835) - weight * .061 - crouch * .18
    + Math.sin(phase * 2) * (climb ? .034 : .022), (climb ? .06 : .115) + crouch * .135);
  const q = rotation(lean, pitch, -turn * .14 + step * (climb ? .23 : .082));
  const blend = smoothstep(fall, 0, .29);
  const frame = fall ? sample(fall, special) : null;
  if (frame) {
    const target = root(frame.pelvis);
    hip.lerp(target.hip, blend);
    q.slerp(target.q, blend);
  }
  const body = (x, y, z) => new Vector3(x, y, z).applyQuaternion(q).add(hip);
  const head = body(0, .84, -.04);
  const helmet = q.clone().multiply(rotation(-lean * .28, -pitch * .68, -turn * .19).slerp(new Quaternion(), blend));
  // Knees tuck downhill during the roll and point up as the skier sits back.
  const roll = special ? smoothstep(fall, 1.02, 1.27) - smoothstep(fall, 1.72, 2.06) : 0;
  const armRoll = special ? smoothstep(fall, .86, 1.43) - smoothstep(fall, 1.66, 2.2) : 0;
  const swing = 4 * armRoll * (1 - armRoll);
  const sit = smoothstep(fall, special ? .74 : .43, special ? 1.03 : .7) * (1 - roll);
  const limbs = sides.map((side, i) => {
    const stride = side * step, edge = turn * side;
    const shoulder = body(side * .241, .59, 0);
    const thigh = body(side * .113, 0, 0);
    const boot = new Vector3(side * (climb ? .154 : .189) - turn * .068, .021 + weight * .017,
      edge * .089 + stride * (climb ? .32 : .047));
    let yaw = -turn * .495 + side * (climb ? 0 : .025), lift = 0, bank = -turn * .38;
    const hand = shoulder.clone().add(new Vector3(
      side * ((climb ? .15 : .275) + edge * .066 + wobble * .18 - crouch * .16),
      -.38 + stride * .09 - edge * .039 + wobble * (.27 + .49 * Math.sin(phase * 3.7 + side)),
      (climb ? -.22 : -.25) + stride * (climb ? -.37 : .112) - crouch * .26,
    ));
    if (frame) {
      const [x, y, z, heading, tilt, angle] = frame.boots[i];
      boot.lerp(new Vector3(x, y + .022, z), blend);
      yaw = lerp(yaw, degToRad(heading), blend);
      lift = lerp(0, degToRad(tilt), blend);
      bank = lerp(bank, degToRad(angle), blend);
      hand.lerp(new Vector3(...frame.hands[i]), blend);
    }
    const ski = new Quaternion().setFromEuler(new Euler(lift, yaw, bank, 'YXZ'));
    const ankle = new Vector3(0, .137, 0).applyQuaternion(ski).add(boot);
    const knee = joint(thigh, ankle, .45, new Vector3(
      turn * .48 * (1 - blend) + side * (.16 + sit * .18), .16 + sit * .84, -1 + sit * .51,
    ));
    hand.sub(shoulder);
    const reach = hand.length();
    if (reach > .61) hand.setLength(.61 + .064 * Math.tanh((reach - .61) / .064));
    hand.add(shoulder);
    // The elbows flare out as the hands plant, switching sides during the roll.
    const outward = side * (1 - 2 * armRoll);
    const elbow = joint(shoulder, hand, .34, new Vector3(
      outward * .84, .05 - .27 * smoothstep(shoulder.y, 0, .5) + swing + .5 * armRoll, 1 - blend * .75 + .4 * armRoll,
    ));
    const pole = new Vector3(side * (climb ? .48 : .72 + weight * .11) - turn * .14, 0,
      (climb ? .46 : .86) + stride * (climb ? -.48 : .1) + edge * .2);
    pole.lerp(new Vector3(hand.x + Math.sin(outward), 0, hand.z + Math.cos(outward)), blend);
    const drop = Math.min(hand.y - .02 - .74 * swing - (1 - blend) * wobble * (.28 + stride * .2), 1.465);
    pole.sub(hand).setY(0).setLength(Math.sqrt(1.49 ** 2 - drop ** 2)).setY(-drop).add(hand);
    return { thigh, knee, ankle, boot, ski, shoulder, elbow, hand, pole };
  });
  return { hip, q, head, helmet, limbs };
}
