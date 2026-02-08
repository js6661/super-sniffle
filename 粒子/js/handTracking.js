import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

let handLandmarker;
let video;
let lastVideoTime = -1;
let onResultsCallback;

export async function initHandTracking(config) {
    video = config.videoEl;
    onResultsCallback = config.onResults;

    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm"
    );

    handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
            modelAssetPath: `./assets/hand_landmarker.task`,
            delegate: "GPU"
        },
        runningMode: "VIDEO",
        numHands: 1
    });

    return {
        start: startWebcam
    };
}

async function startWebcam() {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    video.srcObject = stream;
    video.play();

    video.addEventListener("loadeddata", predictWebcam);
}

async function predictWebcam() {
    let startTimeMs = performance.now();

    if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const results = handLandmarker.detectForVideo(video, startTimeMs);

        processResults(results);
    }

    requestAnimationFrame(predictWebcam);
}

function processResults(results) {
    // Default state
    let data = {
        palmOpen: 0.0, // 0 = Closed, 1 = Open
        chaos: 0.0,
        handPresent: false
    };

    if (results.landmarks && results.landmarks.length > 0) {
        data.handPresent = true;
        const landmarks = results.landmarks[0]; // First hand

        // Calculate "Openness"
        // Key points:
        // 0: Wrist
        // 4: Thumb Tip
        // 8: Index Tip
        // 12: Middle Tip
        // 20: Pinky Tip

        // Simple heuristic: Distance between Wrist(0) and MiddleTip(12)
        // Normalized against Wrist(0) to IndexMCP(5) (palm size reference)

        const wrist = landmarks[0];
        const thumbTip = landmarks[4];
        const indexTip = landmarks[8];
        const middleTip = landmarks[12];
        const pinkyTip = landmarks[20];

        // 1. Pinch Distance (Thumb to Index) logic?
        // User asked for "Palm Open/Close"
        // Closed fist: Tips are close to wrist/palm center.
        // Open palm: Tips are far.

        // Let's use bounding box or average distance of tips from wrist
        const tips = [thumbTip, indexTip, middleTip, pinkyTip];
        let totalDist = 0;
        for (let tip of tips) {
            const d = distance(wrist, tip);
            totalDist += d;
        }
        const avgDist = totalDist / 4.0;

        // Normalize
        // Approximate range: 0.2 (Fist) to 0.7 (Open) ? Depends on camera scale
        // Let's rely on relative changes or pinch.

        // Alternative: Distance between Thumb and Index (Pinch)
        // This is more robust for "Zoom" control metaphors
        const pinchDist = distance(thumbTip, indexTip);

        // Map 0.02 (Touch) to 0.15 (Open)
        let openVal = (pinchDist - 0.02) / 0.15;
        openVal = Math.max(0, Math.min(1, openVal)); // Clamp 0-1

        data.palmOpen = openVal;
        data.chaos = openVal; // Direct mapping for now
    }

    if (onResultsCallback) {
        onResultsCallback(data);
    }
}

function distance(p1, p2) {
    return Math.sqrt(
        Math.pow(p1.x - p2.x, 2) +
        Math.pow(p1.y - p2.y, 2) +
        Math.pow(p1.z - p2.z, 2)
    );
}
