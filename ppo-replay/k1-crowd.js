import * as THREE from './vendor/three.module.js';

const limbs = [
  null, [1,2], [2,3], null, [4,5], [5,6], null,
  null, [8,9], [9,10], [9,10], [11,12], [12,13], [12,13]
];
const unitUp = new THREE.Vector3(0, 0, 1);

function orientation(links, frames) {
  const across = frames.across.subVectors(links[8], links[11]);
  const up = frames.up.copy(links[8]).add(links[11]).multiplyScalar(.5).sub(links[0]).normalize();
  frames.forward.crossVectors(across, up).normalize();
  across.crossVectors(up, frames.forward).normalize();
  frames.footForward.copy(frames.forward).setZ(0).normalize();
}

function makeFrame(direction, forward, scratch, result) {
  const z = scratch.z.copy(direction).normalize();
  const x = scratch.x.crossVectors(forward, z);
  if (x.lengthSq() < .015) x.crossVectors(unitUp, z);
  if (x.lengthSq() < .015) x.set(1, 0, 0);
  x.normalize();
  const y = scratch.y.crossVectors(z, x).normalize();
  scratch.basis.makeBasis(x, y, z);
  return result.setFromRotationMatrix(scratch.basis);
}

function groupRotation(index, links, frames, scratch, result) {
  const limb = limbs[index];
  if (limb) {
    const axis = scratch.axis.subVectors(links[limb[1]], links[limb[0]]);
    return makeFrame(axis, frames.forward, scratch, result);
  }
  if (index === 3 || index === 6) return makeFrame(unitUp, frames.footForward, scratch, result);
  return makeFrame(frames.up, frames.forward, scratch, result);
}

function makeFrames() {
  return {
    across:new THREE.Vector3(), up:new THREE.Vector3(), forward:new THREE.Vector3(),
    footForward:new THREE.Vector3(),
  };
}

export function createK1Crowd(scene, count, asset) {
  const material = new THREE.MeshLambertMaterial({vertexColors:true});
  function build(group, size) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(group.vertices, 3));
    const colors = new Float32Array(group.color.length);
    const color = new THREE.Color();
    for (let i = 0; i < colors.length; i += 3) {
      color.setRGB(group.color[i], group.color[i+1], group.color[i+2], THREE.SRGBColorSpace);
      color.toArray(colors, i);
    }
    geometry.setAttribute('color',new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(group.indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.InstancedMesh(geometry, material, size);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  }
  const maxNear = Math.min(count, 310);
  const low = asset.low.map(group => build(group, count));
  const near = asset.near.map(group => build(group, maxNear));
  const bind = asset.anchors.map(position => new THREE.Vector3(...position));
  const frames = makeFrames();
  const scratch = {
    axis:new THREE.Vector3(), x:new THREE.Vector3(), y:new THREE.Vector3(), z:new THREE.Vector3(),
    basis:new THREE.Matrix4(), target:new THREE.Vector3(),
  };
  orientation(bind, frames);
  const bindInverse = bind.map((_, i) =>
    groupRotation(i, bind, frames, scratch, new THREE.Quaternion()).invert());
  const model = new THREE.Object3D();
  const normal = new THREE.Color('white');
  const stopped = new THREE.Color('#ff86a6');
  let lowCount, nearCount;

  return {
    begin() { lowCount = nearCount = 0; },
    put(links, terminated, close, camera) {
      orientation(links, frames);
      scratch.target.copy(camera.position).sub(links[0]);
      const inNear = close && nearCount < maxNear && scratch.target.lengthSq() < 177;
      const group = inNear ? near : low;
      const instance = inNear ? nearCount++ : lowCount++;
      for (let i = 0; i < group.length; i++) {
        model.position.copy(links[i]);
        groupRotation(i,links,frames,scratch,model.quaternion).multiply(bindInverse[i]);
        model.updateMatrix();
        group[i].setMatrixAt(instance, model.matrix);
        group[i].setColorAt(instance, terminated ? stopped : normal);
      }
    },
    flush() {
      for (const [group, size] of [[low,lowCount],[near,nearCount]]) {
        for (const mesh of group) {
          mesh.count = size;
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
    },
  };
}
