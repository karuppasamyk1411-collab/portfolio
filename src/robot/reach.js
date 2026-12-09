// Two-bone reach: turns a shoulder and elbow so the hand lands exactly on a point (used for holding hands).
import * as THREE from 'three';

const DOWN = new THREE.Vector3(0, -1, 0);

/**
 * `upper` and `lower` are the arm lengths (elbow, then hand), `target` is in world space.
 * The elbow is pushed slightly backwards (+z of the body), as a relaxed arm does.
 */
export function reach({ shoulder, elbow }, upper, lower, target) {
  const body = shoulder.parent;
  body.updateWorldMatrix(true, false);
  const goal = body.worldToLocal(target.clone());
  const toGoal = goal.clone().sub(shoulder.position);
  const length = THREE.MathUtils.clamp(toGoal.length(), 0.05, upper + lower - 0.001);
  const direction = toGoal.normalize();

  // law of cosines: how far the upper arm leans away from the straight line to the target
  const lean = Math.acos(THREE.MathUtils.clamp((upper * upper + length * length - lower * lower) / (2 * upper * length), -1, 1));
  const bend = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 0, 1)).normalize();
  const upperDirection = direction.clone().applyAxisAngle(bend, lean);
  shoulder.quaternion.setFromUnitVectors(DOWN, upperDirection);

  const joint = shoulder.position.clone().addScaledVector(upperDirection, upper);
  const lowerDirection = goal.sub(joint).normalize().applyQuaternion(shoulder.quaternion.clone().invert());
  elbow.quaternion.setFromUnitVectors(DOWN, lowerDirection);
}
