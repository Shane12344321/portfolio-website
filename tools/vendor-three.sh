#!/bin/sh
# Rebuilds vendor/three-hq.js: three.js and the few add-ons the 3D room uses, as one minified file
# served from this site (one request on the connection that is already open, instead of a dozen to a CDN).
# Run it only when changing the three.js version or the list of imports; the output is committed.
set -e
THREE=0.170.0
ESBUILD=0.24.0
out="$(cd "$(dirname "$0")/.." && pwd)/vendor/three-hq.js"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
npm init -y >/dev/null
npm install --silent "three@$THREE" "esbuild@$ESBUILD"
cat > entry.js <<'JS'
export { ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3,
  CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, HalfFloatType,
  HemisphereLight, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  PCFSoftShadowMap, PMREMGenerator, Path, PerspectiveCamera, PlaneGeometry, PointLight, Points, Quaternion, Raycaster, RectAreaLight,
  SRGBColorSpace, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SpotLight, TorusGeometry, TubeGeometry, Vector2, Vector3,
  WebGLRenderTarget, WebGLRenderer } from 'three';
export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
export { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
export { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
JS
./node_modules/.bin/esbuild entry.js --bundle --format=esm --minify --target=es2020 --legal-comments=none \
  --banner:js="/* three.js $THREE and add-ons. Copyright 2010-2024 three.js authors. MIT License: https://github.com/mrdoob/three.js/blob/master/LICENSE. Built by tools/vendor-three.sh */" \
  --outfile="$out"
