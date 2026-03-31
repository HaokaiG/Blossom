// --- GLOBAL VARIABLES ---
let layers = [];
let imageSize = 80;
let phase = 1;
let phaseStart;
let expandDuration = 3000;
let zoomDuration = 3000;
let totalImages = 52;
let loadedImages = [];
let loadCounter = 0; // Tracks successful loads

function preload() {
  for (let i = 1; i <= totalImages; i++) {
    let num = nf(i, 5); 
    // We explicitly point to the "images/" folder
    loadImage(`images/img${num}.png`, img => {
      // Success Callback: Store image and increment counter
      loadedImages[i - 1] = {
        id: i,
        img: img
      };
      loadCounter++;
    }, () => {
      // Error Callback
      console.error(`Failed to load: images/img${num}.png`);
    });
  }
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  imageMode(CENTER);
  phaseStart = millis();
}

function draw() {
  background(0);

  // 1. LOADING GUARD: Wait until all 52 images are fully in memory
  if (loadCounter < totalImages) {
    fill(255);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(20);
    text(`LOADING GALLERY... ${round((loadCounter/totalImages)*100)}%`, width/2, height/2);
    return; 
  }

  // 2. INITIALIZATION SAFETY: Create rings only once images are ready
  if (layers.length === 0) {
    initRings();
    return; // Skip one frame to let objects stabilize
  }

  // Handle Zoom Logic for Phase 2
  let currentZoom = 1;
  if (phase === 2) {
    let t = constrain((millis() - phaseStart) / zoomDuration, 0, 1);
    currentZoom = 1 + easeOutExpo(t) * 1.2;
  }

  push();
  translate(width / 2, height / 2);
  scale(currentZoom);

  // Calculate mouse position relative to zoom/translation
  let mx = (mouseX - width / 2) / currentZoom;
  let my = (mouseY - height / 2) / currentZoom;

  // Transition from Expansion (Phase 1) to Zoom/Spin (Phase 2)
  if (phase === 1 && (millis() - phaseStart) > expandDuration) {
    phase = 2;
    phaseStart = millis();
  }

  // Find which image is hovered across all rings
  let hoveredId = null;
  for (let i = layers.length - 1; i >= 0; i--) {
    let id = layers[i].getHoveredId(mx, my);
    if (id !== null) {
      hoveredId = id;
      break;
    }
  }

  // Update and Display Rings
  for (let ring of layers) {
    if (phase === 2) {
      let t = constrain((millis() - phaseStart) / zoomDuration, 0, 1);
      ring.setSpeedScale(1 - easeOutExpo(t) * 0.9);
    }
    ring.update();
    ring.display(mx, my, hoveredId);
  }
  pop();
}

function initRings() {
  Ring.imageIndex = 0; 
  // Ring 1 (Inner): Shortest images (img00001 - img00012)
  layers.push(new Ring(12, 70, 0.015));
  // Ring 2 (Middle): Medium height images
  layers.push(new Ring(18, 150, 0.012));
  // Ring 3 (Outer): Tallest images
  layers.push(new Ring(22, 240, 0.010));
}

function mousePressed() {
  // Don't allow clicking while loading
  if (layers.length === 0) return;

  let currentZoom = 1;
  if (phase === 2) {
    let t = constrain((millis() - phaseStart) / zoomDuration, 0, 1);
    currentZoom = 1 + easeOutExpo(t) * 1.2;
  }

  let mx = (mouseX - width / 2) / currentZoom;
  let my = (mouseY - height / 2) / currentZoom;

  for (let i = layers.length - 1; i >= 0; i--) {
    let clickedId = layers[i].checkClick(mx, my);
    if (clickedId !== null) {
      window.location.href = `pages/image_${clickedId}.html`;
      break;
    }
  }
}

function easeOutExpo(t) {
  return t === 1 ? 1 : 1 - pow(2, -10 * t);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// --- RING CLASS ---
class Ring {
  constructor(num, targetRadius, baseSpeed) {
    this.num = num;
    this.targetRadius = targetRadius;
    this.currentRadius = 0;
    this.baseSpeed = baseSpeed;
    this.angle = 0;
    this.speedScale = 1;
    this.startTime = millis();
    this.tiles = [];

    for (let i = 0; i < num; i++) {
      let data = loadedImages[Ring.imageIndex];
      Ring.imageIndex++;
      this.tiles.push({ ...data, currentScale: 1.0 });
    }
  }

  setSpeedScale(s) {
    this.speedScale = s;
  }

  update() {
    let t = constrain((millis() - this.startTime) / expandDuration, 0, 1);
    this.currentRadius = this.targetRadius * (1 - pow(1 - t, 3));
    this.angle += this.baseSpeed * this.speedScale;
  }

  getHoveredId(mx, my) {
    for (let i = 0; i < this.num; i++) {
      let a = (TWO_PI / this.num) * i + this.angle;
      let x = cos(a) * this.currentRadius;
      let y = sin(a) * this.currentRadius;

      let r = imageSize / 2;
      if (mx > x - r && mx < x + r && my > y - r && my < y + r) {
        return this.tiles[i].id;
      }
    }
    return null;
  }

  display(mx, my, globalHoveredId) {
    for (let i = 0; i < this.num; i++) {
      let tile = this.tiles[i];
      let a = (TWO_PI / this.num) * i + this.angle;
      let x = cos(a) * this.currentRadius;
      let y = sin(a) * this.currentRadius;

      let isHovered = (tile.id === globalHoveredId);
      let targetScale = isHovered ? 1.4 : 1.0;
      tile.currentScale = lerp(tile.currentScale, targetScale, 0.15);

      if (tile.img) {
        let aspectRatio = tile.img.height / tile.img.width;
        let dw = imageSize * tile.currentScale;
        let dh = (imageSize * aspectRatio) * tile.currentScale;
        image(tile.img, x, y, dw, dh);
      }
    }
  }

  checkClick(mx, my) {
    return this.getHoveredId(mx, my);
  }
}

Ring.imageIndex = 0;