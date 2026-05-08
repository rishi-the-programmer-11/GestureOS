// script.js

const videoElement = document.querySelector('.input_video');
const canvasElement = document.querySelector('.output_canvas');
const canvasCtx = canvasElement.getContext('2d');

canvasElement.width = window.innerWidth;
canvasElement.height = window.innerHeight;

function openWindow(app){
  document.getElementById(`${app}-window`).style.display='block';
}

function closeWindow(app){
  document.getElementById(`${app}-window`).style.display='none';
}

function updateClock(){
  const clock=document.getElementById('clock');
  const now=new Date();
  clock.innerText=now.toLocaleTimeString();
}

setInterval(updateClock,1000);
updateClock();

function onResults(results){

  canvasCtx.save();
  canvasCtx.clearRect(0,0,canvasElement.width,canvasElement.height);

  if(results.multiHandLandmarks){

    for(const landmarks of results.multiHandLandmarks){

      const finger=landmarks[8];

      const x=finger.x*canvasElement.width;
      const y=finger.y*canvasElement.height;

      canvasCtx.beginPath();
      canvasCtx.arc(x,y,20,0,2*Math.PI);
      canvasCtx.fillStyle='cyan';
      canvasCtx.fill();

      const apps=document.querySelectorAll('.app');

      apps.forEach(app=>{

        const rect=app.getBoundingClientRect();

        if(
          x>rect.left &&
          x<rect.right &&
          y>rect.top &&
          y<rect.bottom
        ){
          app.style.boxShadow='0 0 40px cyan';
        }else{
          app.style.boxShadow='none';
        }

      });

    }

  }

  canvasCtx.restore();
}

const hands = new Hands({
  locateFile:(file)=>{
    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
  }
});

hands.setOptions({
  maxNumHands:1,
  modelComplexity:1,
  minDetectionConfidence:0.7,
  minTrackingConfidence:0.7
});

hands.onResults(onResults);

const camera = new Camera(videoElement,{
  onFrame:async()=>{
    await hands.send({image:videoElement});
  },
  width:1280,
  height:720
});

camera.start();

const windows=document.querySelectorAll('.window');

windows.forEach(win=>{

  const header=win.querySelector('.window-header');

  let isDragging=false;
  let offsetX=0;
  let offsetY=0;

  header.addEventListener('mousedown',(e)=>{
    isDragging=true;
    offsetX=e.clientX-win.offsetLeft;
    offsetY=e.clientY-win.offsetTop;
  });

  document.addEventListener('mousemove',(e)=>{
    if(isDragging){
      win.style.left=`${e.clientX-offsetX}px`;
      win.style.top=`${e.clientY-offsetY}px`;
    }
  });

  document.addEventListener('mouseup',()=>{
    isDragging=false;
  });

});
