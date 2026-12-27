import { Euler, MathUtils, PerspectiveCamera, Vector3 } from 'three';

export const FINISH = 888;
export const CLASSIC = -3.35;
export const TILE = 16;
export const FAR = 155;

export function bend(z) {
  return MathUtils.smoothstep(z, 38, 108) * (8 * Math.sin(z / 48) + 5 * Math.sin(z / 95 + 1.4) + 2.5 * Math.sin(z / 27));
}

export function hill(z) {
  return -.24 * z - 1.8 * Math.sin(z / 78) - .75 * Math.sin(z / 31);
}

// Remove the mean grade; the camera rides down it. Keep local crests, snow
// banks and rolling forest floor in the common coordinate system for all passes.
export function elevation(z, offset) {
  const edge = Math.abs(offset) - 4.4;
  const base = .78 * (hill(z) + .24 * z) + .13 * Math.sin(z * .147);
  if (edge <= 0) return base;
  const ripple = Math.sin(z * .53 + offset) * .086 + Math.sin(z * .25 - offset) * .093;
  const forest = MathUtils.smoothstep(edge, 1, 15);
  return base + MathUtils.smoothstep(edge, 0, 1.1) * (.26 + ripple)
    + Math.min(edge, 23) * (.1 + .06 * Math.sin(z * .078 + Math.sign(offset)))
    + forest * (.65 + .61 * Math.sin(.23 * offset + z * .073) + .32 * Math.sin(.43 * offset - z * .241));
}

export function position(z, offset, lift = 0) {
  return new Vector3(bend(z) + offset, elevation(z, offset) + lift, -z);
}

export function attitude(z, offset, yaw) {
  const grade = (elevation(z + .7, offset) - elevation(z - .7, offset)) / 1.4;
  const cross = (elevation(z, offset + .45) - elevation(z, offset - .45)) / .9;
  return new Euler(Math.atan(grade), -yaw, Math.atan(cross), 'ZXY');
}

const camera = new PerspectiveCamera(60, 1, .12, FAR + 38);

export function courseView(width, height, race, menuTop) {
  const { progress, px, camLean, preview } = race;
  const wide = width >= height;
  const speed = MathUtils.smoothstep(race.speed, 18, 47);
  const grade = (elevation(progress + 16, 0) - elevation(progress - 5, 0)) / 21;
  const focal = preview ? Math.min(height * .87, width * 1.64) : Math.min(height * .94, width * 1.26) * (1 - .115 * speed);
  const horizon = preview ? height * .36 : height * (.322 + speed * .024) + grade * focal * .69;
  const heading = preview ? 0 : Math.atan((bend(progress + 20) - bend(progress - 4)) / 30 - Math.tanh(px / 10) * .24);
  const orbit = MathUtils.smoothstep(race.fall, .65, race.special ? 5 : 3.7);
  const yaw = heading + (race.special ? .43 : -.43) * orbit;
  const follow = MathUtils.smoothstep(race.fall, .2, 1.7);
  let center = width * (.5 + .13 * Math.tanh(px / 7) * (1 - orbit) + .04 * camLean);
  let feet = height * (.767 - (wide ? .005 : .037) * follow);
  let scale = Math.min(height * .146, width * .246) * (1 + follow * .06);
  if (preview) {
    const size = wide ? height / 1170 : Math.min(width / 838, (menuTop - horizon) / 695);
    scale = Math.max(1, size * 249);
    center = width * (wide ? .665 : .52);
    feet = wide ? height * .734 : menuTop - height * .013 - 143 * size;
  }
  const distance = focal / scale;
  const pitch = Math.atan((height / 2 - horizon) / focal);
  const roll = camLean * Math.min(.045, height / width * .063);
  camera.aspect = width / height;
  camera.fov = MathUtils.radToDeg(2 * Math.atan(height / (2 * focal)));
  camera.rotation.set(-pitch, -yaw, roll, 'YXZ');
  camera.position.set(0, (feet - height / 2) / scale, distance)
    .applyQuaternion(camera.quaternion).add(position(progress, px));
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = 1 - 2 * center / width;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

  function projectPoint(point) {
    point.applyMatrix4(camera.matrixWorldInverse);
    const k = focal / -point.z;
    return { x: center + point.x * k, y: height / 2 - point.y * k, k };
  }
  function project(z, offset = 0, above = 0) {
    return projectPoint(position(z, offset, above));
  }
  return { width, height, progress, px, focal, horizon, center, yaw, heading, roll, distance, camera, projectPoint, project };
}

export function canvasGround(ctx, snow) {
  const tile = document.createElement('canvas');
  const c = tile.getContext('2d', { willReadFrequently: true });
  const levels = [2048, 1024, 512, 256, 128].map(width => {
    tile.width = width;
    tile.height = width / 2;
    c.imageSmoothingQuality = 'high';
    c.drawImage(snow, 0, 0, tile.width, tile.height);
    const image = c.getImageData(0, 0, tile.width, tile.height);
    return { pixels: new Uint32Array(image.data.buffer), width, mask: tile.height - 1 };
  });
  let surface, pixels;
  return ({ width, height, camera, focal, center, horizon, progress, px }) => {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    if (w !== surface?.width || h !== surface.height) {
      surface = ctx.createImageData(w, h);
      pixels = new Uint32Array(surface.data.buffer);
    }
    const m = camera.matrixWorld.elements, eye = camera.position;
    const sx = width / w, sy = height / h;
    const base = elevation(progress, px);
    const altitude = eye.y - base, limit = FAR / focal;
    const top = Math.max(0, Math.floor((horizon - width * .045) / sy));
    // Trace the ends of short screen spans through the same camera as the
    // athletes. Drawing one buffer avoids hundreds of skewed Canvas blits.
    const span = 32;
    for (let row = top; row < h; row++) {
      const dy = height / 2 - (row + .5) * sy;
      let u, v, far;
      for (let col = 0; col < w + span; col += span) {
        const dx = (col + .5) * sx - center;
        const down = focal * m[9] - dx * m[1] - dy * m[5];
        const forward = focal * m[10] - dx * m[2] - dy * m[6];
        const right = dx * m[0] + dy * m[4] - focal * m[8];
        // Estimate the grade to the first intersection, then intersect that
        // slope instead. A distant crest can be higher than the camera.
        const depth = Math.min(limit, altitude / Math.max(.01, down));
        const grade = (elevation(-eye.z + forward * depth, px) - base) / depth;
        const k = Math.min(limit, altitude / Math.max(.01, down + grade));
        const nextV = eye.z - forward * k;
        const nextU = eye.x + right * k - bend(-nextV) + TILE / 2;
        const distant = k === limit;
        if (col) {
          const start = row * w + col - span, end = row * w + Math.min(col, w);
          if (far && distant) {
            pixels.fill(0, start, end);
          } else {
            const level = MathUtils.clamp(Math.floor(Math.log2(k * sx * 160)), 0, levels.length - 1);
            const { width: size, mask, pixels: texels } = levels[level];
            const scale = size / TILE;
            const du = (nextU - u) * scale / span, dv = (nextV - v) * scale / (span * 2);
            const edge = size / 8;
            let x = u * scale, y = v * scale / 2;
            for (let i = start; i < end; i++, x += du, y += dv) {
              let offset = Math.floor(x);
              if (offset < 0 || offset >= size) {
                const fold = offset & (2 * edge - 1);
                const mirrored = fold < edge ? fold : 2 * edge - 1 - fold;
                offset = offset < 0 ? mirrored : size - 1 - mirrored;
              }
              pixels[i] = texels[(Math.floor(y) & mask) * size + offset];
            }
          }
        }
        u = nextU;
        v = nextV;
        far = distant;
      }
    }
    ctx.putImageData(surface, 0, 0, 0, top, w, h - top);
  };
}
