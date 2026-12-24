import * as THREE from "three";
import type { AssemblyTransform } from "./types";

export function applyResolvedWorldTransform(socket: THREE.Object3D, world: AssemblyTransform, characterScale: number) {
  const scale = Math.max(characterScale, 0.0001);
  socket.position.set(world.position[0] / scale, world.position[1] / scale, world.position[2] / scale);
  socket.rotation.set(
    THREE.MathUtils.degToRad(world.rotation[0]),
    THREE.MathUtils.degToRad(world.rotation[1]),
    THREE.MathUtils.degToRad(world.rotation[2]),
    "ZYX",
  );
  socket.scale.setScalar(world.scale / scale);
}
