import {
  Scene, PerspectiveCamera, WebGLRenderer, Color, Fog, HemisphereLight, DirectionalLight, AmbientLight,
  Mesh, Group, BoxGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, ExtrudeGeometry, Shape, Path,
  MeshStandardMaterial, MeshBasicMaterial, SpriteMaterial, Sprite, CanvasTexture, RepeatWrapping,
  Vector2, Vector3, Quaternion, Raycaster, AdditiveBlending, SRGBColorSpace, DoubleSide, MathUtils, TorusGeometry, LatheGeometry, TubeGeometry, CatmullRomCurve3
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
globalThis.THREE = {
  Scene, PerspectiveCamera, WebGLRenderer, Color, Fog, HemisphereLight, DirectionalLight, AmbientLight,
  Mesh, Group, BoxGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, ExtrudeGeometry, Shape, Path,
  MeshStandardMaterial, MeshBasicMaterial, SpriteMaterial, Sprite, CanvasTexture, RepeatWrapping,
  Vector2, Vector3, Quaternion, Raycaster, AdditiveBlending, SRGBColorSpace, DoubleSide, MathUtils, TorusGeometry, LatheGeometry, TubeGeometry, CatmullRomCurve3, OrbitControls, GLTFLoader
};
