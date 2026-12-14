import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

// Fixed viewing angle: right, a little above, and in front.
const VIEW_DIRECTION = new THREE.Vector3(1, 0.72, 1.28).normalize();

// Places the camera in front of the model and limits the zoom to its size.
// Runs again when a new model reports a new radius.
export default function CameraRig({ radius }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls);

  useEffect(() => {
    if (!radius || !controls) return;

    // Distance at which the whole model fits in the view, with a small margin.
    const halfFov = (camera.fov * Math.PI) / 360;
    const distance = (radius / Math.sin(halfFov)) * 1.15;

    camera.near = Math.max(radius / 100, 0.01);
    camera.far = distance * 12;
    camera.position.copy(VIEW_DIRECTION).multiplyScalar(distance);
    camera.updateProjectionMatrix();

    controls.target.set(0, 0, 0);
    controls.minDistance = Math.max(radius * 0.45, 0.05);
    controls.maxDistance = distance * 3;
    controls.update();
  }, [radius, camera, controls]);

  return null;
}
