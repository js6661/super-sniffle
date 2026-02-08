import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createSaturnSystem, updateParticles, createPlanetParticles } from './particles.js';

let renderer, scene, camera, composer, controls;
let saturnSystem;
let handState = { chaos: 0, scale: 1.0 }; // Shared state

export async function initScene(container) {
    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ReinhardToneMapping;
    container.appendChild(renderer.domElement);

    // Camera
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 30, 60);

    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020205); // Deep space

    // Controls
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 10;
    controls.maxDistance = 200;

    // Post-processing
    const renderScene = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
    bloomPass.threshold = 0.1;
    bloomPass.strength = 1.2; // High glow
    bloomPass.radius = 0.5;

    composer = new EffectComposer(renderer);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x333333);
    scene.add(ambientLight);

    const sunLight = new THREE.PointLight(0xffffff, 2, 300);
    sunLight.position.set(100, 50, 100);
    scene.add(sunLight);

    // Create Saturn Planet (Particles)
    // Old solid mesh removed
    saturnSystem = createPlanetParticles(); // Re-using variable naming or create new?
    // Let's keep saturnSystem for the RINGS, and use saturnPlanet for the PLANET PARTICLES
    // Wait, imports need to be updated first? No, I can import both.

    // Store planet reference
    // The previously defined "planet" mesh is gone.
    // We create the new particle planet.
    const planetParticles = createPlanetParticles();
    scene.add(planetParticles);
    window.saturnPlanet = planetParticles; // Keep this reference for rotation and uniforms

    // Create Saturn System (Rings)
    saturnSystem = createSaturnSystem();
    scene.add(saturnSystem);

    // Create Starfield Background
    const starsGeometry = new THREE.BufferGeometry();
    const starsCount = 5000;
    const starsPos = new Float32Array(starsCount * 3);
    const starsColors = new Float32Array(starsCount * 3);

    for (let i = 0; i < starsCount; i++) {
        // Random position in a large sphere
        // Use spherical coordinates for better distribution
        const r = 400 + Math.random() * 400; // Distance 400-800
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        starsPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starsPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        starsPos[i * 3 + 2] = r * Math.cos(phi);

        // Star Colors (White/Blue/Yellow ish)
        const starType = Math.random();
        let color = new THREE.Color();
        if (starType > 0.9) color.setHex(0xaaaaaa); // Dim white
        else if (starType > 0.7) color.setHex(0xccccff); // Blueish
        else if (starType > 0.4) color.setHex(0xffffff); // Bright white
        else color.setHex(0xffddaa); // Yellowish

        starsColors[i * 3] = color.r;
        starsColors[i * 3 + 1] = color.g;
        starsColors[i * 3 + 2] = color.b;
    }

    starsGeometry.setAttribute('position', new THREE.BufferAttribute(starsPos, 3));
    starsGeometry.setAttribute('color', new THREE.BufferAttribute(starsColors, 3));

    const starsMaterial = new THREE.PointsMaterial({
        size: 1.5,
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        sizeAttenuation: true // so they look smaller far away
    });

    const starField = new THREE.Points(starsGeometry, starsMaterial);
    scene.add(starField);
    window.starField = starField; // Store for rotation

    // Create Distant Planets (Background)
    const distantPlanetGeo = new THREE.SphereGeometry(4, 32, 32);

    // Planet 1 (Reddish, far away)
    const distantPlanetMat1 = new THREE.MeshBasicMaterial({ color: 0xaa5544 });
    const dp1 = new THREE.Mesh(distantPlanetGeo, distantPlanetMat1);
    dp1.position.set(-200, 50, -300);
    scene.add(dp1);

    // Planet 2 (Blueish, smaller)
    const distantPlanetMat2 = new THREE.MeshBasicMaterial({ color: 0x4466aa });
    const dp2 = new THREE.Mesh(new THREE.SphereGeometry(2, 32, 32), distantPlanetMat2);
    dp2.position.set(250, -30, -200);
    scene.add(dp2);

    // Moon for Planet 1
    const moonGeo = new THREE.SphereGeometry(1, 16, 16);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0x888888 });
    const moon = new THREE.Mesh(moonGeo, moonMat);
    moon.position.set(8, 0, 0); // Local to planet 1
    dp1.add(moon); // Parent it

    // Handle Resize
    window.addEventListener('resize', onWindowResize, false);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
}

export function setHandData(data) {
    // data: { palmOpen: 0-1 }
    // Map palmOpen to chaos and scale
    // palmOpen 1.0 (Open) -> Scale 2.5 (Zoom In), Chaos High
    // palmOpen 0.0 (Closed) -> Scale 1.0 (Normal), Chaos Low

    // Smooth transition
    const targetChaos = data.palmOpen;
    const targetScale = 1.0 + (data.palmOpen * 3.0); // 1x to 4x zoom 

    // Simple lerp for smoothness
    handState.chaos += (targetChaos - handState.chaos) * 0.1;
    handState.scale += (targetScale - handState.scale) * 0.1;
}

export function animateScene() {
    requestAnimationFrame(animateScene);

    const time = performance.now() * 0.001;

    controls.update();

    // Rotate Saturn
    if (window.saturnPlanet) {
        window.saturnPlanet.rotation.y += 0.0005; // Slow rotation
    }

    // Update Particles (Helper function updates uniforms)
    if (saturnSystem) {
        updateParticles(saturnSystem, time, handState);
    }
    if (window.saturnPlanet) {
        updateParticles(window.saturnPlanet, time, handState);
    }

    // Dynamic camera movement based on chaos?
    // camera.position.x += (Math.random() - 0.5) * handState.chaos * 0.1;

    composer.render();
}
