const videoElement = document.querySelector('.input_video');
const canvasElement = document.querySelector('.output_canvas');
const canvasCtx = canvasElement.getContext('2d');
const cameraStatus = document.getElementById('camera-status');
const gestureStatus = document.getElementById('gesture-status');
const notes = document.getElementById('notes');
const notesStatus = document.getElementById('notes-status');
const musicFile = document.getElementById('music-file');
const musicPlayer = document.getElementById('music-player');
const musicStatus = document.getElementById('music-status');

let nextWindowZIndex = 3;
let pinchFrames = 0;
let pinchArmed = true;
let hoveredApp = null;
let musicObjectUrl = null;

function resizeCanvas() {
  canvasElement.width = window.innerWidth;
  canvasElement.height = window.innerHeight;
}

function openWindow(app) {
  const win = document.getElementById(`${app}-window`);
  if (!win) return;
  win.style.display = 'block';
  win.style.zIndex = String(nextWindowZIndex++);
}

function closeWindow(app) {
  const win = document.getElementById(`${app}-window`);
  if (win) win.style.display = 'none';
}

document.querySelectorAll('[data-app]').forEach((button) => {
  button.addEventListener('click', () => openWindow(button.dataset.app));
});

document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => closeWindow(button.dataset.close));
});

function updateClock() {
  document.getElementById('clock').textContent = new Date().toLocaleTimeString();
}

updateClock();
setInterval(updateClock, 1000);
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

try {
  notes.value = localStorage.getItem('gestureos-notes') || '';
} catch (error) {
  notesStatus.textContent = 'Notes cannot be loaded from this browser.';
}

notes.addEventListener('input', () => {
  try {
    localStorage.setItem('gestureos-notes', notes.value);
    notesStatus.textContent = 'Saved';
  } catch (error) {
    notesStatus.textContent = 'Unable to save notes in this browser.';
  }
});

musicFile.addEventListener('change', () => {
  const file = musicFile.files[0];
  if (!file) return;

  if (musicObjectUrl) URL.revokeObjectURL(musicObjectUrl);
  musicObjectUrl = URL.createObjectURL(file);
  musicPlayer.src = musicObjectUrl;
  musicStatus.textContent = `Ready to play: ${file.name}`;
  musicPlayer.play()
    .then(() => {
      musicStatus.textContent = `Playing: ${file.name}`;
    })
    .catch(() => {
      musicStatus.textContent = 'File loaded. Press play to start listening.';
    });
});

function getTargetAtPoint(x, y) {
  const targets = document.querySelectorAll('[data-app], [data-close]');
  for (let i = targets.length - 1; i >= 0; i -= 1) {
    const target = targets[i];
    if (target.getClientRects().length === 0) continue;
    const rect = target.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
      return target;
    }
  }
  return null;
}

function onResults(results) {
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

  const landmarks = results.multiHandLandmarks?.[0];
  if (!landmarks) {
    pinchFrames = 0;
    pinchArmed = true;
    gestureStatus.textContent = 'Show one hand';
    if (hoveredApp) hoveredApp.classList.remove('gesture-hover');
    hoveredApp = null;
    return;
  }

  const indexTip = landmarks[8];
  const thumbTip = landmarks[4];
  const x = indexTip.x * canvasElement.width;
  const y = indexTip.y * canvasElement.height;
  const target = getTargetAtPoint(x, y);
  const app = target?.matches('[data-app]') ? target : null;

  if (hoveredApp !== app) {
    hoveredApp?.classList.remove('gesture-hover');
    app?.classList.add('gesture-hover');
    hoveredApp = app;
  }

  canvasCtx.beginPath();
  canvasCtx.arc(x, y, 14, 0, 2 * Math.PI);
  canvasCtx.fillStyle = pinchArmed ? 'cyan' : '#7dff8a';
  canvasCtx.fill();

  const palmScale = Math.hypot(landmarks[0].x - landmarks[9].x, landmarks[0].y - landmarks[9].y);
  const pinchDistance = Math.hypot(indexTip.x - thumbTip.x, indexTip.y - thumbTip.y);
  const pinchRatio = pinchDistance / Math.max(palmScale, 0.001);

  if (pinchRatio < 0.32) {
    pinchFrames += 1;
    gestureStatus.textContent = 'Pinch detected · release to reset';
    if (pinchArmed && pinchFrames >= 2 && target) {
      target.click();
      pinchArmed = false;
    }
  } else if (pinchRatio > 0.48) {
    pinchFrames = 0;
    pinchArmed = true;
    gestureStatus.textContent = app ? 'Hand ready · pinch to select' : 'Hand detected';
  }
}

function startHandTracking() {
  if (typeof Hands === 'undefined' || typeof Camera === 'undefined') {
    cameraStatus.textContent = 'Gesture tracking unavailable: camera libraries did not load.';
    return;
  }

  const hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  });

  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.7,
  });

  hands.onResults(onResults);
  const camera = new Camera(videoElement, {
    onFrame: async () => {
      await hands.send({ image: videoElement });
    },
    width: 1280,
    height: 720,
  });

  camera.start()
    .then(() => {
      cameraStatus.textContent = 'Camera ready · pinch to select';
    })
    .catch((error) => {
      console.error('Unable to start the camera:', error);
      cameraStatus.textContent = 'Camera unavailable. Allow camera access and reload.';
    });
}

document.querySelectorAll('.window').forEach((win) => {
  const header = win.querySelector('.window-header');

  header.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button')) return;
    win.style.zIndex = String(nextWindowZIndex++);
    const rect = win.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;

    header.setPointerCapture(event.pointerId);
    const moveWindow = (moveEvent) => {
      const maxLeft = Math.max(0, window.innerWidth - win.offsetWidth);
      const maxTop = Math.max(0, window.innerHeight - win.offsetHeight);
      win.style.left = `${Math.min(maxLeft, Math.max(0, moveEvent.clientX - offsetX))}px`;
      win.style.top = `${Math.min(maxTop, Math.max(0, moveEvent.clientY - offsetY))}px`;
    };

    const stopDragging = () => {
      header.removeEventListener('pointermove', moveWindow);
      header.removeEventListener('pointerup', stopDragging);
      header.removeEventListener('pointercancel', stopDragging);
    };

    header.addEventListener('pointermove', moveWindow);
    header.addEventListener('pointerup', stopDragging, { once: true });
    header.addEventListener('pointercancel', stopDragging, { once: true });
  });
});

startHandTracking();
