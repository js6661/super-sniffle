import * as THREE from 'three';
import { initScene, animateScene, setHandData } from './scene.js';
import { initHandTracking } from './handTracking.js';

const loadingEl = document.getElementById('loading');
const loadingText = document.getElementById('loading-text');
const startBtn = document.getElementById('start-btn');

async function main() {
    try {
        // 1. Initialize Three.js Scene
        loadingText.innerText = "Simulating Physics...";
        await initScene(document.getElementById('canvas-container'));
        
        // 2. Initialize Hand Tracking
        loadingText.innerText = "Loading Vision Models...";
        const handTracker = await initHandTracking({
            videoEl: document.getElementById('video-preview'),
            onResults: (data) => {
                // data contains { palmOpen: float [0-1], handPresent: boolean }
                setHandData(data); 
                updateUI(data);
            }
        });

        // 3. Ready
        loadingEl.style.display = 'none';
        startBtn.style.display = 'block';

        startBtn.addEventListener('click', async () => {
            startBtn.style.display = 'none';
            await handTracker.start();
            animateScene();
        });

    } catch (err) {
        console.error(err);
        loadingText.innerText = "Error: " + err.message;
    }
}

function updateUI(data) {
    const stability = Math.max(0, 100 - (data.chaos * 100)).toFixed(0);
    document.getElementById('stability-val').innerText = `${stability}%`;
    document.getElementById('chaos-val').innerText = data.chaos.toFixed(2);
}

main();
