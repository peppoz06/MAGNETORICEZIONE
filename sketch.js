let video;
let particles = [];

let heading = 0;
let magneticNorth = 0;
let signal = 0;
let smoothedSignal = 0;

let sensorsActive = false;
let gpsLat = null;
let gpsLon = null;

const PARTICLE_COUNT = 4200;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);

  video = createCapture(
    {
      video: {
        facingMode: "environment"
      },
      audio: false
    }
  );

  video.size(width, height);
  video.hide();

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(new RetinalParticle());
  }

  document
    .getElementById("startBtn")
    .addEventListener("click", startExperience);

  requestGPS();
}

function draw() {
  background(0);

  drawWebcam();
  drawCinematicDarkening();

  updateSignal();

  blendMode(ADD);

  drawGranularRetinalMist();
  drawFlowParticles();
  drawCoherentAuroraBands();

  blendMode(BLEND);

  updateStatus();
}

function startExperience() {
  requestOrientationPermission();
  document.getElementById("startBtn").style.display = "none";
}

function requestGPS() {
  if (!navigator.geolocation) return;

  navigator.geolocation.getCurrentPosition(
    position => {
      gpsLat = position.coords.latitude;
      gpsLon = position.coords.longitude;

      // GPS dà solo posizione, non direzione.
      // Qui il nord magnetico è simulato come 0°.
      magneticNorth = 0;
    },
    () => {
      gpsLat = null;
      gpsLon = null;
    },
    {
      enableHighAccuracy: true,
      timeout: 8000
    }
  );
}

function requestOrientationPermission() {
  if (
    typeof DeviceOrientationEvent !== "undefined" &&
    typeof DeviceOrientationEvent.requestPermission === "function"
  ) {
    DeviceOrientationEvent.requestPermission().then(response => {
      if (response === "granted") {
        sensorsActive = true;
        window.addEventListener("deviceorientation", handleOrientation, true);
      }
    });
  } else {
    sensorsActive = true;
    window.addEventListener("deviceorientationabsolute", handleOrientation, true);
    window.addEventListener("deviceorientation", handleOrientation, true);
  }
}

function handleOrientation(event) {
  if (event.webkitCompassHeading !== undefined) {
    heading = event.webkitCompassHeading;
  } else if (event.alpha !== null) {
    heading = 360 - event.alpha;
  }
}

function updateSignal() {
  let diff = angleDiff(heading, magneticNorth);

  signal = map(diff, 180, 0, 0, 1);
  signal = constrain(signal, 0, 1);
  signal = signal * signal * (3 - 2 * signal);

  smoothedSignal = lerp(smoothedSignal, signal, 0.045);
}

function angleDiff(a, b) {
  let d = abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function drawWebcam() {
  push();
  translate(width, 0);
  scale(-1, 1);
  image(video, 0, 0, width, height);
  pop();
}

function drawCinematicDarkening() {
  noStroke();

  fill(0, 90);
  rect(0, 0, width, height);

  let vignetteSteps = 22;

  for (let i = 0; i < vignetteSteps; i++) {
    let alpha = map(i, 0, vignetteSteps, 4, 22);
    noFill();
    stroke(0, alpha);
    strokeWeight(38);
    ellipse(
      width / 2,
      height / 2,
      width * (0.75 + i * 0.045),
      height * (0.75 + i * 0.045)
    );
  }
}

function drawGranularRetinalMist() {
  let density = floor(map(smoothedSignal, 0, 1, 900, 2600));

  noStroke();

  for (let i = 0; i < density; i++) {
    let x = random(width);
    let y = random(height);

    let n = noise(
      x * 0.0025,
      y * 0.0025,
      frameCount * 0.006
    );

    let wave = sin(
      x * 0.007 +
      y * 0.004 +
      frameCount * 0.015
    );

    let mask = n + wave * 0.25;

    if (mask > map(smoothedSignal, 0, 1, 0.72, 0.42)) {
      let cyan = color(35, 230, 255, map(smoothedSignal, 0, 1, 8, 45));
      let yellow = color(230, 220, 120, map(smoothedSignal, 0, 1, 4, 32));

      let c = lerpColor(cyan, yellow, noise(x * 0.001, y * 0.001));

      fill(c);
      circle(x, y, random(0.8, 2.6 + smoothedSignal * 2));
    }
  }
}

function drawFlowParticles() {
  for (let p of particles) {
    p.update(smoothedSignal);
    p.display(smoothedSignal);
  }
}

function drawCoherentAuroraBands() {
  let bandCount = 7;

  for (let b = 0; b < bandCount; b++) {
    let yBase = map(b, 0, bandCount - 1, height * 0.15, height * 0.85);

    noFill();

    let alpha = map(smoothedSignal, 0, 1, 4, 70);
    let weight = map(smoothedSignal, 0, 1, 0.6, 2.4);

    strokeWeight(weight);

    let c1 = color(0, 220, 255, alpha);
    let c2 = color(210, 190, 90, alpha * 0.45);
    stroke(lerpColor(c1, c2, b / bandCount));

    beginShape();

    for (let x = -100; x <= width + 100; x += 16) {
      let coherent =
        sin(x * 0.006 + frameCount * 0.018 + b * 1.7) *
        height *
        0.08 *
        smoothedSignal;

      let turbulence =
        noise(x * 0.004, b * 0.2, frameCount * 0.01) *
        height *
        map(smoothedSignal, 0, 1, 0.22, 0.04);

      let y = yBase + coherent + turbulence;

      curveVertex(x, y);
    }

    endShape();
  }
}

class RetinalParticle {
  constructor() {
    this.reset();
    this.prev = createVector(this.pos.x, this.pos.y);
  }

  reset() {
    this.pos = createVector(random(width), random(height));
    this.vel = p5.Vector.random2D().mult(random(0.2, 1.2));
    this.prev = createVector(this.pos.x, this.pos.y);
    this.life = random(80, 240);
  }

  update(strength) {
    this.prev.set(this.pos);

    let chaosAngle = noise(
      this.pos.x * 0.006,
      this.pos.y * 0.006,
      frameCount * 0.008
    ) * TWO_PI * 4;

    let coherentAngle =
      sin(this.pos.y * 0.006 + frameCount * 0.012) * 0.8 +
      map(heading, 0, 360, 0, TWO_PI);

    let angle = lerpAngle(chaosAngle, coherentAngle, strength);

    let force = p5.Vector.fromAngle(angle);

    let speed = map(strength, 0, 1, 0.35, 2.9);
    force.mult(speed);

    this.vel.lerp(force, map(strength, 0, 1, 0.02, 0.16));
    this.pos.add(this.vel);

    this.life--;

    if (
      this.pos.x < -30 ||
      this.pos.x > width + 30 ||
      this.pos.y < -30 ||
      this.pos.y > height + 30 ||
      this.life <= 0
    ) {
      this.reset();
    }
  }

  display(strength) {
    let alpha = map(strength, 0, 1, 12, 95);
    let w = map(strength, 0, 1, 0.4, 1.8);

    let cyan = color(20, 230, 255, alpha);
    let violet = color(130, 80, 255, alpha * 0.65);
    let gold = color(230, 210, 110, alpha * 0.35);

    let mix = noise(this.pos.x * 0.003, this.pos.y * 0.003);
    let c = mix < 0.65
      ? lerpColor(cyan, violet, mix)
      : lerpColor(cyan, gold, mix);

    stroke(c);
    strokeWeight(w);

    line(this.prev.x, this.prev.y, this.pos.x, this.pos.y);
  }
}

function lerpAngle(a, b, t) {
  let diff = atan2(sin(b - a), cos(b - a));
  return a + diff * t;
}

function updateStatus() {
  const status = document.getElementById("status");

  let diff = angleDiff(heading, magneticNorth);

  status.innerHTML =
    `Segnale retinico: ${smoothedSignal.toFixed(2)} · ` +
    `Deviazione: ${diff.toFixed(0)}° · ` +
    `${sensorsActive ? "sensori attivi" : "attiva i sensori"}`;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  video.size(width, height);

  particles = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(new RetinalParticle());
  }
}