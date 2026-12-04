'use strict';

const byId = id => document.getElementById(id);
const form = byId('config');
const canvas = byId('model');
const estimate = byId('estimate');
const region = byId('region');
const ctx = canvas.getContext('2d');
const axes = byId('axes').getContext('2d');
const presets = {iso: [0.62, 0.47], front: [0, 0], top: [0, Math.PI / 2]};
const camera = {yaw: presets.iso[0], pitch: presets.iso[1], zoom: 1};
const viewButtons = Array.from(document.querySelectorAll('[data-view]'));
const stepButtons = Array.from(document.querySelectorAll('[data-step]'));
const number = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 1});
let building;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function line(context, a, b, color, width = 1) {
  context.beginPath();
  context.moveTo(a[0], a[1]);
  context.lineTo(b[0], b[1]);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function polygon(context, points, color, edge) {
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (const point of points.slice(1)) context.lineTo(point[0], point[1]);
  context.closePath();
  context.fillStyle = color;
  context.fill();
  if (edge) {
    context.strokeStyle = edge;
    context.lineWidth = 1;
    context.stroke();
  }
}

function readBuilding() {
  const length = byId('length').valueAsNumber;
  const width = byId('width').valueAsNumber;
  const height = byId('height').valueAsNumber;
  const warm = form.elements.type.value === 'warm';
  const thickness = Number(byId('thickness').value);
  const windowCount = byId('windows').valueAsNumber;
  const gateCount = byId('gates').valueAsNumber;
  const ridge = width * 0.12;
  const x = length / 2;
  const z = width / 2;
  const walls = [
    {span: length, at: (u, y) => [-x + u, y, z], color: warm ? '#cfdae2' : '#9eafbc'},
    {span: width, at: (u, y) => [x, y, z - u], color: warm ? '#a8bbc9' : '#8295a5', gable: true},
    {span: length, at: (u, y) => [x - u, y, -z], color: warm ? '#b4c5d0' : '#8fa3b3'},
    {span: width, at: (u, y) => [-x, y, -z + u], color: warm ? '#b9c9d4' : '#8da1af', gable: true},
  ];
  const windowOpening = {
    gate: false, w: byId('windows-width').valueAsNumber, h: byId('windows-height').valueAsNumber,
  };
  const gateOpening = {
    gate: true, w: byId('gates-width').valueAsNumber, h: byId('gates-height').valueAsNumber, bottom: 0,
  };
  if (gateCount && gateOpening.h > height - .15 + 1e-8) {
    return {error: 'Уменьшите высоту ворот или увеличьте высоту стен.'};
  }
  if (windowCount && windowOpening.h > height - .45 + 1e-8) {
    return {error: 'Уменьшите высоту окон или увеличьте высоту стен.'};
  }
  windowOpening.bottom = Math.min(height * .52, height - windowOpening.h - .15);

  if (!placeOpenings(walls, gateOpening, gateCount, windowOpening, windowCount)) {
    return {error: 'Проёмы не помещаются на стенах. Уменьшите ширину или количество окон и ворот либо увеличьте здание.'};
  }
  const openingArea = (gateCount ? gateCount * gateOpening.w * gateOpening.h : 0) +
    (windowCount ? windowCount * windowOpening.w * windowOpening.h : 0);
  return {length, width, height, ridge, x, z, walls, warm, thickness, openingArea};
}

function placeOpenings(walls, gate, gateCount, windowOpening, windowCount) {
  const clearance = .25;
  const gateWidth = gateCount ? gate.w + clearance : 1;
  const windowWidth = windowCount ? windowOpening.w + clearance : 1;
  const capacity = [walls[0], walls[2], walls[1], walls[3]].map(wall => wall.span - clearance);
  const fits = (space, width) => Math.floor((space + 1e-8) / width);

  // Try gate allocations in façade order, keeping enough space for all windows.
  function allocateGates(wallIndex, remaining) {
    if (remaining === 0) {
      const windowSlots = capacity.reduce((sum, space) => sum + fits(space, windowWidth), 0);
      return windowSlots >= windowCount ? Array(walls.length - wallIndex).fill(0) : null;
    }
    if (wallIndex === walls.length) return null;
    const max = Math.min(remaining, fits(capacity[wallIndex], gateWidth));
    for (let count = max; count >= 0; count--) {
      capacity[wallIndex] -= count * gateWidth;
      const next = allocateGates(wallIndex + 1, remaining - count);
      capacity[wallIndex] += count * gateWidth;
      if (next) return [count, ...next];
    }
    return null;
  }

  const gates = allocateGates(0, gateCount);
  if (!gates) return false;
  const orderedWalls = [walls[0], walls[2], walls[1], walls[3]];
  let remainingWindows = windowCount;
  for (const index of [2, 0, 3, 1]) {
    const wall = orderedWalls[index];
    const g = gates[index];
    const win = Math.min(remainingWindows, fits(capacity[index] - g * gateWidth, windowWidth));
    remainingWindows -= win;
    const openings = [
      ...Array(Math.floor(win / 2)).fill(windowOpening),
      ...Array(g).fill(gate),
      ...Array(Math.ceil(win / 2)).fill(windowOpening),
    ];
    const usedWidth = openings.reduce((sum, opening) => sum + opening.w, 0);
    const gap = (wall.span - usedWidth) / (openings.length + 1);
    let left = gap;
    wall.openings = openings.map(opening => {
      const placed = {...opening, left};
      left += opening.w + gap;
      return placed;
    });
  }
  return true;
}

function update() {
  const cold = form.elements.type.value === 'cold';
  byId('thickness').disabled = cold;
  byId('cladding').hidden = !cold;
  for (const button of stepButtons) {
    const input = byId(button.dataset.for);
    const limit = button.dataset.step === '1' ? input.max : input.min;
    button.disabled = input.valueAsNumber === Number(limit);
  }
  for (const kind of ['windows', 'gates']) {
    const disabled = byId(kind).valueAsNumber === 0;
    byId(kind + '-size').hidden = disabled;
    byId(kind + '-width').disabled = disabled;
    byId(kind + '-height').disabled = disabled;
  }
  const next = form.checkValidity() ? readBuilding() : null;
  const openingError = byId('opening-error');
  openingError.textContent = next?.error ?? '';
  openingError.hidden = !next?.error;
  const valid = Boolean(next && !next.error);
  byId('estimate-invalid').hidden = valid;
  byId('estimate-values').hidden = !valid;
  if (!valid) return false;
  building = next;
  const {length, width, height, ridge, openingArea} = building;
  const floor = length * width;
  const areas = {
    floor, walls: 2 * (length + width) * height + width * ridge - openingArea,
    roof: 2 * length * Math.hypot(width / 2, ridge), volume: floor * (height + ridge / 2),
  };
  for (const [key, value] of Object.entries(areas)) {
    byId(key).textContent = number.format(value) + (key === 'volume' ? ' м³' : ' м²');
  }
  if (!estimate.hidden) renderEstimate(building, areas);
  draw();
  return true;
}

function renderEstimate(model, areas) {
  const {warm, thickness, height, width, walls} = model;
  const selectedRegion = region.selectedOptions[0];
  const installationFactor = Number(selectedRegion.dataset.installationFactor);
  const markup = 1.2;
  const panelRates = {50: 8400, 80: 9300, 100: 10000, 120: 10800, 150: 11900, 200: 13600};
  const wallMaterialRate = warm ? panelRates[thickness] : 1250;
  const roofMaterialRate = warm ? wallMaterialRate * 1.14 : 1250;
  const wallInstallationRate = warm ? 1300 : 480;
  const roofInstallationRate = warm ? 1700 : 480;
  // Height and span are budgeting factors for frame complexity and lifting.
  const frameFactor = 1 + (height - 3) * .016 + (width - 6) * .004;
  let fabrication = areas.floor * 23200 * frameFactor +
    areas.walls * wallMaterialRate + areas.roof * roofMaterialRate;
  let installation = areas.floor * 9000 * frameFactor +
    areas.walls * wallInstallationRate + areas.roof * roofInstallationRate;
  for (const wall of walls) {
    for (const opening of wall.openings) {
      const area = opening.w * opening.h;
      fabrication += opening.gate ? 20000 + area * (warm ? 20700 : 7200) :
        3500 + area * (warm ? 16000 : 8500);
      installation += opening.gate ? 21000 : 6500;
    }
  }
  const rounded = value => Math.round(value * markup);
  const price = value => number.format(value) + ' ₽';
  const fabricationQuote = rounded(fabrication);
  const installationQuote = rounded(installation * installationFactor);
  const total = fabricationQuote + installationQuote;
  byId('estimate-region').textContent = selectedRegion.textContent;
  byId('fabrication').textContent = price(fabricationQuote);
  byId('installation').textContent = price(installationQuote);
  byId('total').textContent = price(total);
  byId('per-area').textContent = price(Math.round(total / areas.floor)) + ' / м² пола';
}

function draw() {
  if (!building) return;
  const {x, z, length, width, height, ridge, walls, warm, thickness} = building;
  const bounds = canvas.getBoundingClientRect();
  const w = bounds.width;
  const h = bounds.height;
  if (!w || !h) return;
  const pixel = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * pixel);
  canvas.height = Math.round(h * pixel);
  ctx.setTransform(pixel, 0, 0, pixel, 0, 0);

  const cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw);
  const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
  const depth = [sy * cp, sp, cy * cp];
  const project = ([a, b, c]) => [cy * a - sy * c, -cp * b + sp * (sy * a + cy * c)];
  const corners = [];
  for (const a of [-x, x]) {
    for (const c of [-z, 0, z]) {
      corners.push(project([a, 0, c]), project([a, height + (c === 0 ? ridge : 0), c]));
    }
  }
  const left = Math.min(...corners.map(p => p[0]));
  const right = Math.max(...corners.map(p => p[0]));
  const top = Math.min(...corners.map(p => p[1]));
  const bottom = Math.max(...corners.map(p => p[1]));
  const scale = Math.min(w * .73 / (right - left), h * .67 / (bottom - top)) * camera.zoom;
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const screen = point => {
    const [a, b] = project(point);
    return [w / 2 + (a - centerX) * scale, h * .48 + (b - centerY) * scale];
  };
  const poly = (points, color, edge) => polygon(ctx, points.map(screen), color, edge);
  const trace = (a, b, color, lineWidth) => line(ctx, screen(a), screen(b), color, lineWidth);

  if (sp >= 0) {
    const spacing = Math.max(length, width) > 70 ? 10 : 2;
    const extent = Math.ceil(Math.max(x, z) / spacing) + 8;
    for (let i = -extent; i <= extent; i++) {
      const coordinate = i * spacing;
      const reach = extent * spacing;
      const color = i % 5 === 0 ? '#a9bdc9' : '#d7e2e7';
      trace([coordinate,-.04,-reach], [coordinate,-.04,reach], color);
      trace([-reach,-.04,coordinate], [reach,-.04,coordinate], color);
    }
    poly([[-x-.2,0,-z-.2],[x+.2,0,-z-.2],[x+.2,0,z+.2],[-x-.2,0,z+.2]], '#bdccd4', '#9badba');
  }

  const slab = warm ? Math.min(thickness / 1000, .2) : .025;
  const edge = '#7b8f9e';
  if (depth[1] < 0) poly([[-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z]], '#647584', edge);

  walls.forEach((wall, index) => {
    const facing = [depth[2], depth[0], -depth[2], -depth[0]][index];
    if (facing <= 0.00001) return;
    const {at, span, gable, openings} = wall;
    const wallTop = u => height + (gable ? ridge * (1 - Math.abs(2 * u / span - 1)) : 0);
    const shape = [at(0, 0), at(span, 0), at(span, height)];
    if (gable) shape.push(at(span / 2, height + ridge));
    shape.push(at(0, height));
    poly(shape, wall.color, edge);
    const seam = warm ? 1 : .36;
    if (scale * seam >= 2) {
      for (let u = seam; u < span; u += seam) {
        trace(at(u, 0), at(u, wallTop(u)), warm ? '#7d92a075' : '#5e72888c', .8);
      }
    }
    trace(at(0, .14), at(span, .14), '#637785', 1.8);
    for (const {gate, left: u, bottom: y, w: openingWidth, h: openingHeight} of openings) {
      const r = u + openingWidth;
      const t = y + openingHeight;
      poly([at(u,y),at(r,y),at(r,t),at(u,t)], gate ? '#536676' : '#26465b', '#263e50');
      if (gate) {
        for (let row = 1; row < 8; row++) {
          const level = y + openingHeight * row / 8;
          trace(at(u,level),at(r,level),'#8596a3',.9);
        }
      } else {
        trace(at(u+openingWidth/2,y),at(u+openingWidth/2,t),'#8aa7ba',1.4);
        trace(at(u,y+openingHeight*.8),at(r,y+openingHeight*.8),'#6b8da5',1);
      }
    }
  });

  for (const side of [-1, 1]) {
    if (depth[1] * z + side * depth[2] * ridge <= 0.00001) continue;
    const at = (u,t) => [u, height + ridge * (1-t) + slab, side * z * t];
    poly([at(-x,0), at(x,0), at(x,1), at(-x,1)], side === 1 ? '#849aab' : '#708697', '#a4b6c1');
    const seam = warm ? 1 : .45;
    for (let u = -x + seam; u < x && scale * seam >= 2; u += seam) {
      trace(at(u,0),at(u,1),'#435b6f91',.9);
    }
    trace(at(-x,1),at(x,1),'#b1c4cf',1.6);
    trace(at(-x,0),at(x,0),'#b9cad3',1.8);
  }

  axes.clearRect(0,0,74,68);
  axes.font = '11px HelveticaNeueCyr, Arial, sans-serif';
  for (const [axis, color, label] of [[[1,0,0],'#a83130','X'],[[0,1,0],'#397757','Y'],[[0,0,1],'#036194','Z']]) {
    const [a, b] = project(axis);
    if (Math.hypot(a,b) < .1) continue;
    line(axes,[35,34],[35+a*19,34+b*19],color,1.5);
    axes.fillStyle = color;
    axes.fillText(label,32+a*27,38+b*25);
  }
}

function selectedView(view) {
  for (const button of viewButtons) button.setAttribute('aria-pressed', button.dataset.view === view);
}

function setView(view) {
  [camera.yaw, camera.pitch] = presets[view];
  camera.zoom = 1;
  selectedView(view);
  draw();
}

function zoom(factor) {
  camera.zoom = clamp(camera.zoom * factor, .45, 3.5);
  draw();
}

function rotate(x, y) {
  camera.yaw -= x * .009;
  camera.pitch = clamp(camera.pitch + y * .009, -Math.PI / 2, Math.PI / 2);
  selectedView('');
  draw();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const wasHidden = estimate.hidden;
  estimate.hidden = false;
  if (!update()) {
    estimate.hidden = wasHidden;
    return;
  }
  estimate.focus();
});
form.addEventListener('input', update);
form.addEventListener('reset', () => {
  estimate.hidden = true;
  requestAnimationFrame(() => {update(); setView('iso');});
});
for (const button of stepButtons) button.addEventListener('click', () => {
  const input = byId(button.dataset.for);
  const current = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : Number(input.min);
  input.value = clamp(Math.round(current) + Number(button.dataset.step), Number(input.min), Number(input.max));
  update();
});
for (const button of viewButtons) button.addEventListener('click', () => setView(button.dataset.view));
byId('home').addEventListener('click', () => setView('iso'));
byId('zoom-in').addEventListener('click', () => zoom(1.2));
byId('zoom-out').addEventListener('click', () => zoom(1/1.2));
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  zoom(Math.exp(-clamp(event.deltaY, -200, 200) * .002));
}, {passive:false});
canvas.addEventListener('keydown', event => {
  const moves = {ArrowLeft:[-20,0], ArrowRight:[20,0], ArrowUp:[0,-20], ArrowDown:[0,20]};
  if (moves[event.key]) rotate(...moves[event.key]);
  else if (event.key === '+' || event.key === '=') zoom(1.2);
  else if (event.key === '-') zoom(1/1.2);
  else if (event.key === 'Home') setView('iso');
  else return;
  event.preventDefault();
});

const pointers = new Map();
const pinchDistance = () => {
  const [a,b] = pointers.values();
  return Math.hypot(a.x-b.x, a.y-b.y);
};
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || pointers.size >= 2) return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
});
canvas.addEventListener('pointermove', event => {
  const previous = pointers.get(event.pointerId);
  if (!previous) return;
  const oldDistance = pointers.size === 2 ? pinchDistance() : 0;
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if (pointers.size === 2) {
    if (oldDistance > 0 && pinchDistance() > 0) zoom(pinchDistance()/oldDistance);
  } else {
    rotate(event.clientX-previous.x,event.clientY-previous.y);
  }
});
canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId));
new ResizeObserver(draw).observe(canvas);
update();
