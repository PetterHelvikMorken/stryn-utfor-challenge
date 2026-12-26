// Returns a single transform shared by the body, hair, limbs and skis.
export function createFallPose(t, kristian) {
  if (!t) return (a, b, d = 0) => [a, b, d];
  const impact = kristian ? 1.05 : .65;
  const rollingEnd = kristian ? 4.25 : 2.95;
  const smooth = value => {
    value = Math.max(0, Math.min(1, value));
    return value * value * (3 - 2 * value);
  };
  const tip = smooth(t / impact);
  const rolling = Math.max(0, t - impact);
  const rollAngle = tip * Math.PI * .49 + (t > impact ? Math.min(1, rolling / (rollingEnd - impact)) * (kristian ? Math.PI * 6 : Math.PI * 2) : 0);
  const pitchAngle = kristian ? tip * Math.PI * .72 + Math.max(0, Math.min(1, rolling / (rollingEnd - impact))) * Math.PI * 4 : tip * .35;
  const sit = smooth((t - rollingEnd) / .85);
  const rollCos = Math.cos(rollAngle), rollSin = Math.sin(rollAngle);
  const pitchCos = Math.cos(pitchAngle), pitchSin = Math.sin(pitchAngle);
  const center = .88 - .5 * tip;
  return (a, b, d = 0) => {
    const q = b - .88;
    const pitchedY = q * pitchCos - d * pitchSin;
    const rotatedZ = q * pitchSin + d * pitchCos;
    const rotatedX = a * rollCos - pitchedY * rollSin;
    const rotatedY = a * rollSin + pitchedY * rollCos;
    const leg = Math.max(0, Math.min(1, (.87 - b) / .75));
    const seatedY = b >= .87 ? .30 + (b - .87) * .95 : .12 + .20 * (1 - leg) + .20 * Math.sin(Math.PI * leg);
    return [
      rotatedX * (1 - sit) + a * sit,
      (center + rotatedY) * (1 - sit) + seatedY * sit,
      rotatedZ * (1 - sit) + (d - leg * .9) * sit,
    ];
  };
}
