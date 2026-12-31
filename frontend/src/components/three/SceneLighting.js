/**
 * Shared Motion Playground studio lighting rig for Three.js scenes.
 * Balances crisp white key light, warm ambient fill, and subtle crimson-tinted rim light
 * so objects sit naturally on the vivid #D0101A red hero.
 */
export function attachStudioLighting(THREE, scene, { enableShadows = false } = {}) {
  const ambient = new THREE.AmbientLight(0xffffff, 1.05)

  const keyLight = new THREE.DirectionalLight(0xfffcf8, 2.1)
  keyLight.position.set(3.2, 4.4, 5.2)
  if (enableShadows) {
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(512, 512)
  }

  const fillLight = new THREE.HemisphereLight(0xffffff, 0xd0101a, 0.85)

  const rimLight = new THREE.DirectionalLight(0xffe7e9, 1.15)
  rimLight.position.set(-4.0, 2.2, -3.5)

  scene.add(ambient, keyLight, fillLight, rimLight)

  return {
    ambient,
    keyLight,
    fillLight,
    rimLight,
    dispose() {
      scene.remove(ambient, keyLight, fillLight, rimLight)
    },
  }
}
