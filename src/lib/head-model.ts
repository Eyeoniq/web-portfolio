import { Box3, Group, Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let request: Promise<Group> | undefined;

/** Earl's SCP 67 sculpt, one unit tall, centred and facing the camera. Downloaded once. */
export async function headModel(material: Material) {
  request ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('/models/scp-67.glb')
    .then(({ scene }) => scene);
  const model = (await request).clone();

  const box = new Box3().setFromObject(model);
  model.position.sub(box.getCenter(new Vector3()));
  const pivot = new Group();
  pivot.add(model);
  pivot.scale.setScalar(1 / box.getSize(new Vector3()).y);
  pivot.rotation.y = -Math.PI / 2;

  const geometries: BufferGeometry[] = [];
  model.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.material = material;
    o.castShadow = true;
    o.receiveShadow = true;
    geometries.push(o.geometry);
  });
  return { pivot, dispose: () => geometries.forEach((g) => g.dispose()) };
}
