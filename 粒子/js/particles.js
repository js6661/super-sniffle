import * as THREE from 'three';

// Shaders
const vertexShader = `
// GLSL specific logic
uniform float uTime;
uniform float uChaos; // 0.0 to 1.0
uniform float uScale; // 1.0 to 5.0 (Zoom equivalent)

attribute float size;
attribute float angle; // Initial angle
attribute float radius; // Distance from center
attribute float speed; // Orbital speed
attribute vec3 randomOffset; // For chaos
attribute vec3 color; // Per-particle color

varying vec3 vColor;
varying float vDistance;

// Simplex Noise (Simplified)
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) { 
  const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

  // First corner
  vec3 i  = floor(v + dot(v, C.yyy) );
  vec3 x0 = v - i + dot(i, C.xxx) ;

  // Other corners
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );

  //   x0 = x0 - 0.0 + 0.0 * C.xxx;
  //   x1 = x0 - i1  + 1.0 * C.xxx;
  //   x2 = x0 - i2  + 2.0 * C.xxx;
  //   x3 = x0 - 1.0 + 3.0 * C.xxx;
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y
  vec3 x3 = x0 - D.yyy;      // -1.0+3.0*C.x = -0.5 = -D.y

  // Permutations
  i = mod289(i); 
  vec4 p = permute( permute( permute( 
             i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0 )) 
           + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

  // Gradients: 7x7 points over a square, mapped onto an octahedron.
  // The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
  float n_ = 0.142857142857; // 1.0/7.0
  vec3  ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)

  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );

  //vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;
  //vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);

  //Normalise gradients
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  // Mix final noise value
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), 
                                dot(p2,x2), dot(p3,x3) ) );
}

void main() {
    vColor = color; // Use attribute color directly
    
    // 1. Keplerian Motion
    float currentAngle = angle + (speed * uTime * 0.1); // Slow down time a bit
    
    vec3 orbitPos;
    orbitPos.x = cos(currentAngle) * radius;
    orbitPos.y = sin(currentAngle) * radius * 0.05; // Flattened rings (small inclination)
    orbitPos.z = sin(currentAngle) * radius;

    // 2. Chaos Motion (Brownian-ish)
    // Create a time-varying noise field
    float noiseVal = snoise(vec3(orbitPos.x * 0.1, orbitPos.z * 0.1, uTime * 0.5));
    vec3 chaosPos = orbitPos + randomOffset * (1.0 + noiseVal) * 10.0; // Explode outwards
    
    // 3. Mix positions
    // As uChaos increases, we interpolate from orbitPos to chaosPos
    vec3 finalPos = mix(orbitPos, chaosPos, pow(uChaos, 3.0)); // Exponential curve for dramatic effect
    
    // Apply Scale (Simulate camera zooming in by scaling world up)
    // Center is 0,0,0
    finalPos *= uScale;

    vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    
    // Size attenuation
    gl_PointSize = size * (300.0 / -mvPosition.z) * uScale; // Particles get bigger as we scale up
    
    vDistance = length(finalPos);
}
`;

const fragmentShader = `
uniform float uBrightness;

varying vec3 vColor;
varying float vDistance;

void main() {
    // Circle shape
    vec2 coord = gl_PointCoord - vec2(0.5);
    if(length(coord) > 0.5) discard;
    
    // Soft edge
    float strength = 1.0 - (length(coord) * 2.0);
    strength = pow(strength, 1.5);

    vec3 finalColor = vColor;
    
    gl_FragColor = vec4(finalColor * uBrightness, strength);
}
`;

export function createSaturnSystem() {
    const geometry = new THREE.BufferGeometry();
    const count = 100000; // 100k particles

    const positions = new Float32Array(count * 3);
    const angles = new Float32Array(count);
    const radii = new Float32Array(count);
    const speeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3); // RGB
    const randomOffsets = new Float32Array(count * 3);

    const colorInner = new THREE.Color(0xFFD700); // Gold
    const colorOuter = new THREE.Color(0xAADDFF); // Light Blue

    for (let i = 0; i < count; i++) {
        // Ring Distribution using 2 Distinct Bands
        let r;
        let c;

        // 50% chance for Inner Ring, 50% for Outer Ring
        if (Math.random() < 0.5) {
            // Inner Ring: 15 - 20 (Moved out from 12)
            // Planet is Radius 10. Gap is now 5 units.
            r = 15 + Math.random() * 5;
            c = colorInner;
        } else {
            // Outer Ring: 21 - 27 (Moved out from 19)
            // Gap between rings is 20-21 (1 unit)
            r = 21 + Math.random() * 6;
            c = colorOuter;
        }

        // Keplerian Speed: v ~ 1 / sqrt(r)
        const speed = 50.0 / Math.sqrt(r);

        const angle = Math.random() * Math.PI * 2;

        // Initial positions (optional, shader calculates them, but good for bounding box)
        positions[i * 3] = Math.cos(angle) * r;
        positions[i * 3 + 1] = 0;
        positions[i * 3 + 2] = Math.sin(angle) * r;

        angles[i] = angle;
        radii[i] = r;
        speeds[i] = speed;
        sizes[i] = Math.random() * 0.2 + 0.05; // varies

        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;

        // Random offset for chaos
        randomOffsets[i * 3] = (Math.random() - 0.5) * 2.0; // Direction x
        randomOffsets[i * 3 + 1] = (Math.random() - 0.5) * 2.0; // Direction y
        randomOffsets[i * 3 + 2] = (Math.random() - 0.5) * 2.0; // Direction z
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('angle', new THREE.BufferAttribute(angles, 1));
    geometry.setAttribute('radius', new THREE.BufferAttribute(radii, 1));
    geometry.setAttribute('speed', new THREE.BufferAttribute(speeds, 1));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('randomOffset', new THREE.BufferAttribute(randomOffsets, 3));

    const material = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uChaos: { value: 0 },
            uScale: { value: 1.0 },
            uBrightness: { value: 1.0 }
        },
        vertexShader: vertexShader,
        fragmentShader: fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geometry, material);
    return points;
}

// Planet Particle Shaders
const planetVertexShader = `
uniform float uTime;
uniform float uChaos;
uniform float uScale;

attribute vec3 color;
attribute vec3 randomOffset;
attribute float size;

varying vec3 vColor;

// Simplex noise for "breathing" / turbulence
// (Same mod289/permute/snoise functions as above can be reused if scoped globally, 
//  but for safety/simplicity in this contained string we re-include or simplify)
// ... keeping it simple for now, just randomOffset expolsion

void main() {
    vColor = color;
    
    vec3 pos = position;
    
    // 1. Chaos Explosion
    // Move outwards along the randomOffset vector
    // stronger chaos = further away
    // Reduced range to keep within inner ring (Radius 10 + 5 = 15 < Inner Ring 16)
    vec3 chaosPos = pos + randomOffset * (uChaos * 5.0);
    
    // Mix based on chaos
    vec3 finalPos = mix(pos, chaosPos, uChaos);
    
    // 2. Scale
    finalPos *= uScale;
    
    vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    
    // Size attenuation
    gl_PointSize = size * (300.0 / -mvPosition.z) * uScale;
}
`;

const planetFragmentShader = `
uniform float uBrightness;
varying vec3 vColor;

void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    if(length(coord) > 0.5) discard;
    
    float strength = 1.0 - (length(coord) * 2.0);
    strength = pow(strength, 2.0); // Harder edge than rings
    
    gl_FragColor = vec4(vColor * uBrightness, strength);
}
`;

export function createPlanetParticles() {
    const geometry = new THREE.BufferGeometry();
    const radius = 10;
    const count = 50000; // Dense sphere

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const randomOffsets = new Float32Array(count * 3);

    // Colors for bands
    const color1 = new THREE.Color(0xEBD3B0); // Beige
    const color2 = new THREE.Color(0xC4A484); // Darker Beige
    const color3 = new THREE.Color(0x8B4513); // Brown
    const color4 = new THREE.Color(0xF0F0F0); // Whiteish

    for (let i = 0; i < count; i++) {
        // Uniform sphere distribution
        // theta: 0 to 2PI, phi: 0 to PI
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        const r = radius; // Surface of sphere

        const x = r * Math.sin(phi) * Math.cos(theta);
        const y = r * Math.sin(phi) * Math.sin(theta); // Up axis
        const z = r * Math.cos(phi);

        // However, we want y to be "up" for bands. 
        // Standard sphere equations usually have Z or Y as up depending on convention.
        // Let's assume standard Three.js where Y is up.
        // The above (sin(phi)sin(theta)) is Y.
        // Normalized Y for coloring: (-r to r) -> (-1 to 1)
        const normY = y / r;

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        // Color Bands
        // Use noise or sine on normY to pick color
        let c = color1;
        if (Math.abs(normY) > 0.8) c = color3; // Polar caps
        else if (Math.sin(normY * 10.0) > 0.5) c = color2;
        else if (Math.sin(normY * 20.0 + 1.0) > 0.8) c = color4;

        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;

        sizes[i] = Math.random() * 0.4 + 0.1;

        // Random Offset (Direction to explode)
        // Explode outwards from center (normal)
        // Normal is just normalized position
        // Or random direction? Normal looks like expanding sphere.
        // Random looks like disintegration. User said "disperse", maybe random is better.
        // Let's use Normal + Random mix.
        const nx = x / r; const ny = y / r; const nz = z / r;

        randomOffsets[i * 3] = nx + (Math.random() - 0.5);
        randomOffsets[i * 3 + 1] = ny + (Math.random() - 0.5);
        randomOffsets[i * 3 + 2] = nz + (Math.random() - 0.5);
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('randomOffset', new THREE.BufferAttribute(randomOffsets, 3));

    const material = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uChaos: { value: 0 },
            uScale: { value: 1.0 },
            uBrightness: { value: 1.0 }
        },
        vertexShader: planetVertexShader,
        fragmentShader: planetFragmentShader,
        transparent: true,
        depthWrite: false, // Particles don't occlude well without sorting
        blending: THREE.NormalBlending // Solid-ish looking particles, not additive
    });

    const points = new THREE.Points(geometry, material);
    return points;
}

export function updateParticles(system, time, handState) {
    if (!system) return;

    // Update Uniforms
    system.material.uniforms.uTime.value = time;
    system.material.uniforms.uChaos.value = handState.chaos;
    system.material.uniforms.uScale.value = handState.scale;

    // Dynamic Brightness
    // Brighter when chaotic/scaled up
    system.material.uniforms.uBrightness.value = 1.0 + handState.chaos * 2.0;
}
