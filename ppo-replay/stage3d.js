import * as THREE from './vendor/three.module.js';
import {createK1Crowd} from './k1-crowd.js';

const segments = [
  [1, 2, .105], [2, 3, .083], [4, 5, .105], [5, 6, .083],
  [8, 9, .082], [9, 10, .065], [11, 12, .082], [12, 13, .065],
];
const joints = [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13];
const cols = 64;
const spacing = 1.53;

function selectWideCamera(camera, canvas, rows) {
  const width = canvas.width;
  const height = canvas.height;
  camera.clearViewOffset();
  camera.fov = 54;
  camera.position.set(-51, -104, 59);
  camera.lookAt(0, 0, .4);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  // Fit the complete grid, including its near corners, in the perspective view.
  const bounds = new THREE.Box2();
  const x = (cols - 1) * spacing / 2 + 1.1;
  const y = (rows - 1) * spacing / 2 + 1.1;
  for (const xx of [-x, x]) {
    for (const yy of [-y, y]) {
      for (const z of [-.05, 1.6]) {
        const corner = new THREE.Vector3(xx, yy, z).project(camera);
        bounds.expandByPoint(new THREE.Vector2((corner.x + 1) * width / 2, (1 - corner.y) * height / 2));
      }
    }
  }
  const center = bounds.getCenter(new THREE.Vector2());
  const size = bounds.getSize(new THREE.Vector2());
  const fit = Math.max(size.x / width, size.y / height) * 1.08;
  camera.setViewOffset(width, height, center.x - width * fit / 2, center.y - height * fit / 2,
    width * fit, height * fit);
}

export function floorTexture(repeatX = 110, repeatY = 94) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const brush = tile.getContext('2d');
  brush.fillStyle = '#233c58';
  brush.fillRect(0, 0, 128, 128);
  brush.fillStyle = '#345069';
  brush.fillRect(0, 0, 64, 64);
  brush.fillRect(64, 64, 64, 64);
  const texture = new THREE.CanvasTexture(tile);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  return texture;
}

export function createStage(canvas, count, k1Asset = null) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true});
  renderer.setPixelRatio(1);
  renderer.setSize(canvas.width, canvas.height, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1b2a40');
  scene.fog = new THREE.Fog('#243c56', 77, 270);
  const camera = new THREE.PerspectiveCamera(54, canvas.width / canvas.height, .1, 410);
  camera.up.set(0, 0, 1);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(199, 168),
    new THREE.MeshLambertMaterial({map: floorTexture()}));
  floor.position.z = -.06;
  scene.add(floor, new THREE.HemisphereLight(0xe0efff, 0x748ead, 1.7));
  const light = new THREE.DirectionalLight(0xf5f2ff, 2.3);
  light.position.set(-80, -40, 82);
  scene.add(light);

  const material = new THREE.MeshLambertMaterial();
  function instances(geometry, perRobot) {
    const mesh = new THREE.InstancedMesh(geometry, material, count * perRobot);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }
  const crowd = k1Asset && createK1Crowd(scene, count, k1Asset);
  const limbs = crowd ? null : instances(new THREE.CylinderGeometry(.46, .58, 1, 5), segments.length);
  const shells = crowd ? null : instances(new THREE.BoxGeometry(), 4);
  const pivots = crowd ? null : instances(new THREE.IcosahedronGeometry(.5, 0), joints.length + 1);
  const links = Array.from({length: 14}, () => new THREE.Vector3());
  const direction = new THREE.Vector3();
  const lateral = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const vertical = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const model = new THREE.Object3D();
  const localUp = new THREE.Vector3(0, 1, 0);
  const metal = new THREE.Color('#ccd5ed');
  const plastic = new THREE.Color('#edf3ff');
  const jointColor = new THREE.Color('#748ca6');
  const terminated = new THREE.Color('#ff799f');
  const rows = Math.ceil(count / cols);
  const closeTarget = new THREE.Vector3();
  const pointer = new THREE.Vector2();
  const point = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  let azimuth, elevation, distance;
  let previousView;
  let previousPositions;

  function reset() {
    closeTarget.set(0, -(rows - 1) * spacing / 2 + 3.8, .45);
    azimuth = -.51;
    elevation = .355;
    distance = 18.5;
  }
  reset();

  function positionCamera(view) {
    if (view !== 'close') {
      if (view !== previousView) selectWideCamera(camera, canvas, rows);
      return;
    }
    if (view !== previousView) {
      camera.clearViewOffset();
      camera.fov = 47;
      camera.updateProjectionMatrix();
    }
    const radius = distance * Math.cos(elevation);
    camera.position.copy(closeTarget).add(
      direction.set(radius * Math.sin(azimuth), -radius * Math.cos(azimuth), distance * Math.sin(elevation))
    );
    camera.lookAt(closeTarget);
    camera.updateMatrixWorld();
  }

  function set(mesh, index, color) {
    model.updateMatrix();
    mesh.setMatrixAt(index, model.matrix);
    mesh.setColorAt(index, color);
  }

  function updateBodies(positions, reset, view) {
    crowd?.begin();
    for (let i = 0; i < count; i++) {
      const base = i * 42;
      const x = ((i % cols) - (cols - 1) / 2) * spacing;
      const y = (Math.floor(i / cols) - (rows - 1) / 2) * spacing;
      for (let j = 0; j < links.length; j++) {
        const k = base + j * 3;
        // Rotate the Isaac basis so its +X faces the front of the display.
        const side = (positions[k + 1] - positions[base + 1]) / 100;
        links[j].set(x + (crowd ? side : -side),
          y - (positions[k] - positions[base]) / 100, positions[k + 2] / 100);
      }
      if (crowd) {
        crowd.put(links, reset?.[i], view === 'close', camera);
        continue;
      }
      const inactive = reset?.[i];
      const limbColor = inactive ? terminated : metal;
      const shellColor = inactive ? terminated : plastic;
      for (let j = 0; j < segments.length; j++) {
        const [a, b, diameter] = segments[j];
        direction.subVectors(links[b], links[a]);
        const length = Math.max(direction.length(), .001);
        model.position.copy(links[a]).lerp(links[b], .5);
        model.quaternion.setFromUnitVectors(localUp, direction.divideScalar(length));
        model.scale.set(diameter, length + .045, diameter);
        set(limbs, i * segments.length + j, limbColor);
      }

      vertical.subVectors(links[7], links[0]).normalize();
      lateral.subVectors(links[11], links[8]).normalize();
      forward.crossVectors(vertical, lateral).normalize();
      lateral.crossVectors(forward, vertical).normalize();
      basis.makeBasis(lateral, forward, vertical);
      model.quaternion.setFromRotationMatrix(basis);
      model.position.copy(links[0]).lerp(links[7], .72);
      model.scale.set(.30, .165, .26);
      set(shells, i * 4, shellColor);
      model.position.copy(links[0]);
      model.scale.set(.22, .14, .125);
      set(shells, i * 4 + 1, shellColor);
      model.position.copy(links[3]).addScaledVector(forward, .035);
      model.scale.set(.11, .225, .065);
      set(shells, i * 4 + 2, limbColor);
      model.position.copy(links[6]).addScaledVector(forward, .035);
      set(shells, i * 4 + 3, limbColor);

      model.quaternion.identity();
      model.scale.set(.116, .116, .116);
      for (let j = 0; j < joints.length; j++) {
        model.position.copy(links[joints[j]]);
        set(pivots, i * (joints.length + 1) + j, inactive ? terminated : jointColor);
      }
      model.position.copy(links[8]).lerp(links[11], .5).addScaledVector(vertical, .13);
      model.scale.set(.164, .16, .19);
      set(pivots, i * (joints.length + 1) + joints.length, shellColor);
    }
    if (crowd) crowd.flush();
    else {
      for (const mesh of [limbs, shells, pivots]) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  return {
    render(positions, terminationFlags, view = 'wide') {
      positionCamera(view);
      const changedView = view !== previousView;
      previousView = view;
      if (previousPositions !== positions || changedView || (crowd && view === 'close')) {
        updateBodies(positions, terminationFlags, view);
        previousPositions = positions;
      }
      renderer.render(scene, camera);
    },
    orbit(x, y) {
      azimuth -= x * .007;
      elevation = THREE.MathUtils.clamp(elevation + y * .006, .09, 1.32);
    },
    zoom(delta) {
      distance = THREE.MathUtils.clamp(distance * Math.exp(delta * .00125), 3.6, 48);
    },
    focus(x, y) {
      pointer.set(x * 2 - 1, 1 - y * 2);
      raycaster.setFromCamera(pointer, camera);
      if (!raycaster.ray.intersectPlane(ground, point)) return;
      const col = Math.round(point.x / spacing + (cols - 1) / 2);
      const row = Math.round(point.y / spacing + (rows - 1) / 2);
      if (col < 0 || col >= cols || row < 0 || row * cols + col >= count) return;
      closeTarget.set((col - (cols - 1) / 2) * spacing, (row - (rows - 1) / 2) * spacing, .58);
    },
    reset,
  };
}
