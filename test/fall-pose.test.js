import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFallPose } from '../src/fall-pose.js';

for (const [name, kristian, rollingEnd] of [['ordinary', false, 2.95], ['Kristian', true, 4.25]]) {
  test(`${name}: roll transitions continuously into a stable seated pose`, () => {
    const points = [[0, 1.89, -.18], [.18, .12, -.85], [-.35, 1.44, -.14]];
    for (const point of points) {
      const start = createFallPose(0, kristian)(...point);
      const tipping = createFallPose(.00001, kristian)(...point);
      assert.ok(Math.hypot(...start.map((v, i) => v - tipping[i])) < .001);
      const before = createFallPose(rollingEnd - .00001, kristian)(...point);
      const after = createFallPose(rollingEnd + .00001, kristian)(...point);
      assert.ok(Math.hypot(...before.map((v, i) => v - after[i])) < .001);
      assert.deepEqual(createFallPose(rollingEnd + 1, kristian)(...point), createFallPose(rollingEnd + 3, kristian)(...point));
    }
  });
}
