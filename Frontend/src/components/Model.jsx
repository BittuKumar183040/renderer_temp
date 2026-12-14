import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

// Every model is scaled to this size, so small and large files both fit.
const TARGET_SIZE = 2.8;

// Loads one model, scales it to a common size, and paints it with the settings.
export default function Model({ url, wireframe, materialColor, metalness, roughness, onFit }) {
  const { scene } = useGLTF(url);

  // Work on a copy. useGLTF caches the scene, so a second visit would
  // otherwise start with the scale and position of the first visit.
  const root = useMemo(() => scene.clone(true), [scene]);

  useEffect(() => {
    root.scale.setScalar(1);
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = TARGET_SIZE / (Math.max(size.x, size.y, size.z) || 1);

    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    root.updateMatrixWorld(true);

    // The camera needs the radius to frame the model.
    const sphere = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
    onFit(sphere.radius || 1);
  }, [root, onFit]);

  useEffect(() => {
    root.traverse((child) => {
      if (!child.isMesh) return;

      child.castShadow = true;
      child.receiveShadow = true;

      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (!material) continue;

        // The picked color tints the model's own color, so textures stay.
        if (material.color) {
          if (!material.userData.baseColor) {
            material.userData.baseColor = material.color.clone();
          }
          material.color
            .copy(material.userData.baseColor)
            .multiply(new THREE.Color(materialColor));
        }

        if ("wireframe" in material) material.wireframe = wireframe;
        if ("metalness" in material) material.metalness = metalness;
        if ("roughness" in material) material.roughness = roughness;
        material.needsUpdate = true;
      }
    });
  }, [root, wireframe, materialColor, metalness, roughness]);

  return <primitive object={root} />;
}
