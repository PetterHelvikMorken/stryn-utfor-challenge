import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Line3, Vector3 } from 'three';
import { createFallPose, skierPose } from '../src/fall-pose.js';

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

  test(`${name}: joints stay connected and clear of the snow throughout the fall`, () => {
    const pose = fall => skierPose({ fall, special: kristian, turn: .75, phase: 3.3, crouch: .3, wobble: kristian ? 1 : 0 });
    let previous = pose(0);
    for (let tick = 1; tick <= (rollingEnd + 1) * 100; tick++) {
      const current = pose(tick / 100);
      assert.ok(current.head.y >= .18);
      for (const [i, limb] of current.limbs.entries()) {
        const { thigh, knee, ankle, shoulder, elbow, hand, boot, ski, pole } = limb;
        for (const joint of ['hand', 'elbow', 'knee', 'boot']) {
          assert.ok(limb[joint].distanceTo(previous.limbs[i][joint]) < .08, `${joint} jumped at ${tick / 100}s`);
        }
        for (const [a, b, length] of [
          [thigh, knee, .45], [knee, ankle, .45], [shoulder, elbow, .34], [elbow, hand, .34], [hand, pole, 1.49],
        ]) {
          assert.ok(Math.abs(a.distanceTo(b) - length) < .001);
        }
        assert.ok(hand.y >= .06 && knee.y >= .09 && elbow.y >= .09 && pole.y >= 0);
        for (const z of [-1.1, .94]) {
          const end = new Vector3(0, -.016, z).applyQuaternion(ski).add(boot);
          assert.ok(end.y >= 0, `ski below surface at ${tick / 100}s`);
        }
        const forearm = new Line3(elbow, hand);
        const closest = forearm.closestPointToPoint(current.head, true, new Vector3());
        assert.ok(closest.distanceTo(current.head) > .23, `arm crossed helmet at ${tick / 100}s`);
      }
      previous = current;
    }
    assert.ok(previous.hip.y < .2 && previous.head.y > .9);
    assert.deepEqual(previous, pose(rollingEnd + 3));
  });
}

test('only Kristian rolls over his shoulders and plants both hands', () => {
  const slide = skierPose({ fall: 1.54 });
  const tumble = skierPose({ fall: 1.54, special: true });
  assert.ok(slide.hip.y < slide.head.y && slide.limbs.some(limb => limb.boot.y < .05));
  assert.ok(tumble.hip.y > tumble.head.y);
  assert.ok(tumble.limbs.every(limb => limb.boot.y > tumble.hip.y && limb.hand.y < .1));
});
