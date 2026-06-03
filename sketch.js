let video;
let pg;
let particles = [];

let heading = 0;
let lastHeading = 0;
let headingMovement = 0;

let magneticNorth = 0;
let signal = 0;
let smoothedSignal = 0;

let sensorsActive = false;
let sensorReceiving = false;

let gpsLat = null;
let gpsLon = null;

const PARTICLE_COUNT = 8500;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);

  pg = createGraphics(width, height);
  pg.pixelDensity(1);
  pg.clear();

  video = createCapture({
    video: { facingMode: "environment" },
    audio: false
  });

  video.size(width, height);
  video.hide();

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(new RetinalParticle());
  }

  document.getElementById("startBtn").addEventListener("click", startExperience);

  requestGPS();
}

function draw() {
  updateSignal();

  drawWebcam();
  drawCinematicDarkening();

  // Layer persistente per scie luminose
  pg.push();
  pg.noStroke();
  pg.fill(0, map(smoothedSignal, 0, 1, 38, 10));
  pg.rect(0, 0, width, height);
  pg.blendMode(ADD);

  drawGranularRetinalMist();
  drawFlowParticles();
  drawCoherentAuroraBands();

  pg.blendMode(BLEND);
  pg.pop();

  image(pg, 0, 0);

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

      // Nord magnetico simulato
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
  sensorReceiving = true;

  let newHeading = heading;

  if (event.webkitCompassHeading !== undefined) {
    newHeading = event.webkitCompassHeading;
  } else if (event.alpha !== null) {
    newHeading = 360 - event.alpha;
  }

  headingMovement = angleDiff(newHeading, lastHeading);
  lastHeading = newHeading;
  heading = newHeading;
}

function updateSignal() {
  let diff = angleDiff(heading, magneticNorth);

  signal = map(diff, 180, 0, 0, 1);
  signal = constrain(signal, 0, 1);
  signal = signal * signal * (3 - 2 * signal);

  let movementBoost = constrain(headingMovement / 10, 0, 1);

  smoothedSignal = lerp(
    smoothedSignal,
    signal,
    0.07 + movementBoost * 0.25
  );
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

  fill(0, map(smoothedSignal, 0, 1, 150, 70));
  rect(0, 0, width, height);

  for (let i = 0; i < 18; i++) {
    noFill();
    stroke(0, map(i, 0, 18, 5, 25));
    strokeWeight(42);
    ellipse(
      width / 2,
      height / 2,
      width * (0.75 + i * 0.05),
      height * (0.75 + i * 0.05)
    );
  }
}

function drawGranularRetinalMist() {
  let density = floor(map(smoothedSignal, 0, 1, 500, 3200));

  pg.noStroke();

  for (let i = 0; i < density; i++) {
    let x = random(width);
    let y = random(height);

    let n = noise(x * 0.002, y * 0.002, frameCount * 0.008);
    let wave = sin(x * 0.008 + y * 0.004 + frameCount * 0.025);

    let mask = n + wave * 0.28;

    if (mask > map(smoothedSignal, 0, 1, 0.8, 0.36)) {
      let cyan = color(20, 240, 255, map(smoothedSignal, 0, 1, 8, 70));
      let yellow = color(240, 220, 110, map(smoothedSignal, 0, 1, 2, 45));

      let c = lerpColor(cyan, yellow, noise(x * 0.001, y * 0.001));

      pg.fill(c);
      pg.circle(x, y, random(0.6, 2.8 + smoothedSignal * 3.5));
    }
  }
}

function drawFlowParticles() {
  for (let p of particles) {
    p.update(smoothedSignal);
    p.display(smoothedSignal);
  }

  // Raddoppia il glow quando il segnale è forte
  if (smoothedSignal > 0.7) {
    for (let i = 0; i < particles.length; i += 2) {
      particles[i].display(smoothedSignal);
    }
  }

  if (smoothedSignal > 0.9) {
    for (let i = 0; i < particles.length; i += 3) {
      particles[i].display(smoothedSignal);
    }
  }
}

function drawCoherentAuroraBands() {
  let bandCount = 9;

  for (let b = 0; b < bandCount; b++) {
    let yBase = map(b, 0, bandCount - 1, height * 0.08, height * 0.92);

    pg.noFill();

    let alpha = map(smoothedSignal, 0, 1, 5, 125);
    let weight = map(smoothedSignal, 0, 1, 0.8, 4.2);

    pg.strokeWeight(weight);

    let c1 = color(0, 235, 255, alpha);
    let c2 = color(240, 220, 110, alpha * 0.55);
    pg.stroke(lerpColor(c1, c2, b / bandCount));

    pg.beginShape();

    for (let x = -120; x <= width + 120; x += 12) {
      let coherent =
        sin(x * 0.006 + frameCount * 0.035 + b * 1.4) *
        height *
        0.11 *
        smoothedSignal;

      let turbulence =
        noise(x * 0.004, b * 0.23, frameCount * 0.012) *
        height *
        map(smoothedSignal, 0, 1, 0.28, 0.035);

      let y = yBase + coherent + turbulence;

      pg.curveVertex(x, y);
    }

    pg.endShape();
  }
}

class RetinalParticle {
  constructor() {
    this.reset();
  }

  reset() {
    this.pos = createVector(random(width), random(height));
    this.prev = this.pos.copy();
    this.vel = p5.Vector.random2D().mult(random(0.5, 2));
    this.life = random(120, 320);
  }

  update(strength) {
    this.prev.set(this.pos);

    let chaosAngle =
      noise(
        this.pos.x * 0.006,
        this.pos.y * 0.006,
        frameCount * 0.012
      ) *
      TWO_PI *
      5;

    let headingAngle = map(heading, 0, 360, 0, TWO_PI);

    let coherentAngle =
      headingAngle +
      sin(this.pos.y * 0.008 + frameCount * 0.025) * 0.65 +
      noise(this.pos.x * 0.002, this.pos.y * 0.002) * 0.4;

    let angle = lerpAngle(chaosAngle, coherentAngle, strength);

    let force = p5.Vector.fromAngle(angle);

    let speed = map(strength, 0, 1, 1.1, 7.2);
    force.mult(speed);

    this.vel.lerp(force, map(strength, 0, 1, 0.04, 0.22));
    this.pos.add(this.vel);

    this.life--;

    if (
      this.pos.x < -80 ||
      this.pos.x > width + 80 ||
      this.pos.y < -80 ||
      this.pos.y > height + 80 ||
      this.life <= 0
    ) {
      this.reset();
    }
  }

  display(strength) {
    let alpha = map(strength, 0, 1, 10, 135);
    let w = map(strength, 0, 1, 0.45, 2.7);

    let cyan = color(20, 240, 255, alpha);
    let violet = color(130, 80, 255, alpha * 0.55);
    let gold = color(245, 220, 100, alpha * 0.4);

    let mix = noise(this.pos.x * 0.003, this.pos.y * 0.003);

    let c =
      mix < 0.65
        ? lerpColor(cyan, violet, mix)
        : lerpColor(cyan, gold, mix);

    pg.stroke(c);
    pg.strokeWeight(w);
    pg.line(this.prev.x, this.prev.y, this.pos.x, this.pos.y);
  }
}

function lerpAngle(a, b, t) {
  let diff = atan2(sin(b - a), cos(b - a));
  return a + diff * t;
}

function updateStatus() {
  const status = document.getElementById("status");
  if (!status) return;

  let diff = angleDiff(heading, magneticNorth);

  status.innerHTML =
    `Heading: ${heading.toFixed(1)}° · ` +
    `Deviazione: ${diff.toFixed(0)}° · ` +
    `Segnale: ${smoothedSignal.toFixed(2)} · ` +
    `${sensorReceiving ? "sensori ricevuti" : "nessun dato sensore"}`;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);

  pg = createGraphics(width, height);
  pg.pixelDensity(1);
  pg.clear();

  video.size(width, height);

  particles = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(new RetinalParticle());
  }
}