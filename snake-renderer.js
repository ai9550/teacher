const renderStates = new WeakMap();
const DEFAULT_TICK_MS = 135;
const PLAYER_VIEW_COLUMNS = 44;
const PLAYER_VIEW_ROWS = 28;
const FOOD_COLORS = ["#facc15", "#38bdf8", "#fb7185"];
const TRAIL_STEP = 0.1;

const DIR_VECTORS = {
  right: { x: 1, y: 0, angle: 0 },
  left: { x: -1, y: 0, angle: Math.PI },
  up: { x: 0, y: -1, angle: -Math.PI / 2 },
  down: { x: 0, y: 1, angle: Math.PI / 2 }
};

export function renderMathSnake(canvas, state, playerId) {
  if (!canvas || !state) return;

  const now = performance.now();
  let view = renderStates.get(canvas);
  if (!view) {
    view = {
      state,
      receivedAt: now,
      lastUpdateAt: now,
      tickMs: DEFAULT_TICK_MS,
      camera: null,
      lastFrameAt: 0,
      frameId: 0,
      visualSnakes: new Map()
    };
    renderStates.set(canvas, view);
    syncVisualSnakes(view, state, now);
  } else if (view.state !== state) {
    const dt = now - view.lastUpdateAt;
    if (dt >= 40 && dt <= 360) {
      view.tickMs = view.tickMs * 0.72 + dt * 0.28;
    }
    view.state = state;
    view.lastUpdateAt = now;
    view.receivedAt = now;
    syncVisualSnakes(view, state, now);
  }

  if (!view.frameId) {
    view.frameId = requestAnimationFrame((time) => drawFrame(canvas, view, playerId, time));
  }
}

function syncVisualSnakes(view, state, now) {
  const activeIds = new Set();

  for (const snake of state.players || []) {
    if (!snake.connected || !snake.segments?.length) continue;
    activeIds.add(snake.id);

    const headCell = snake.segments[0];
    const currHead = { x: headCell.x + 0.5, y: headCell.y + 0.5 };
    const dirVec = DIR_VECTORS[snake.dir] ?? DIR_VECTORS.right;
    const targetArcLength = Math.max(0.8, (snake.segments.length - 1) * 0.94);

    let vs = view.visualSnakes.get(snake.id);
    const jumped = vs ? Math.hypot(currHead.x - vs.currHead.x, currHead.y - vs.currHead.y) > 2.5 : true;

    if (!vs || jumped) {
      const initialTrail = buildSmoothInitialTrail(snake.segments);
      const startAngle = computeInitialAngle(snake.segments, dirVec.angle);
      vs = {
        id: snake.id,
        prevHead: { ...currHead },
        currHead: { ...currHead },
        headX: currHead.x,
        headY: currHead.y,
        angle: startAngle,
        targetAngle: startAngle,
        trail: initialTrail,
        arcLength: targetArcLength,
        targetArcLength,
        hsl: hexToHsl(snake.color || "#38bdf8"),
        colorHex: snake.color || "#38bdf8",
        tickReceivedAt: now
      };
      view.visualSnakes.set(snake.id, vs);
    } else {
      const moved = currHead.x !== vs.currHead.x || currHead.y !== vs.currHead.y;
      if (moved) {
        vs.prevHead = { ...vs.currHead };
        vs.currHead = { ...currHead };
        vs.tickReceivedAt = now;
      } else {
        vs.prevHead = { ...currHead };
        vs.currHead = { ...currHead };
      }
      vs.targetArcLength = targetArcLength;
      if (snake.color && snake.color !== vs.colorHex) {
        vs.colorHex = snake.color;
        vs.hsl = hexToHsl(snake.color);
      }
    }
  }

  for (const id of view.visualSnakes.keys()) {
    if (!activeIds.has(id)) {
      view.visualSnakes.delete(id);
    }
  }
}

function buildSmoothInitialTrail(segments) {
  const raw = segments.map((seg) => ({ x: seg.x + 0.5, y: seg.y + 0.5 }));
  if (raw.length <= 1) return raw;

  let smoothed = raw;
  for (let pass = 0; pass < 2; pass++) {
    smoothed = chaikinSmooth(smoothed);
  }
  return resamplePolyline(smoothed, TRAIL_STEP);
}

function chaikinSmooth(points) {
  if (points.length < 3) return points;
  const result = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    result.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
    result.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
  }
  result.push(points[points.length - 1]);
  return result;
}

function resamplePolyline(points, step) {
  if (points.length <= 1) return points.slice();
  const out = [{ x: points[0].x, y: points[0].y }];
  let carry = 0;

  for (let i = 1; i < points.length; i++) {
    let ax = points[i - 1].x;
    let ay = points[i - 1].y;
    const bx = points[i].x;
    const by = points[i].y;
    const segLen = Math.hypot(bx - ax, by - ay);
    if (segLen < 1e-6) continue;

    let dist = step - carry;
    while (dist <= segLen) {
      const t = dist / segLen;
      out.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t });
      dist += step;
    }
    carry = segLen - (dist - step);
  }
  const last = points[points.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last.x - prev.x, last.y - prev.y) > step * 0.25) {
    out.push({ x: last.x, y: last.y });
  }
  return out;
}

function computeInitialAngle(segments, fallbackAngle) {
  if (segments.length >= 2) {
    const dx = segments[0].x - segments[1].x;
    const dy = segments[0].y - segments[1].y;
    if (dx !== 0 || dy !== 0) return Math.atan2(dy, dx);
  }
  return fallbackAngle;
}

function drawFrame(canvas, view, playerId, time) {
  view.frameId = 0;
  if (!canvas.isConnected) return;

  const state = view.state;
  if (!state || !state.gridWidth || !state.gridHeight) return;

  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    view.frameId = requestAnimationFrame((nextTime) => drawFrame(canvas, view, playerId, nextTime));
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(rect.width * dpr);
  const pixelHeight = Math.round(rect.height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);

  const dtSec = view.lastFrameAt ? clamp((time - view.lastFrameAt) / 1000, 0.001, 0.05) : 1 / 60;
  updateVisualSnakes(view, state, time, dtSec);
  paintArena(ctx, rect.width, rect.height, state, view, playerId, time, dtSec);

  view.lastFrameAt = time;
  view.frameId = requestAnimationFrame((nextTime) => drawFrame(canvas, view, playerId, nextTime));
}

function updateVisualSnakes(view, state, time, dtSec) {
  const tickMs = Math.max(70, view.tickMs || DEFAULT_TICK_MS);

  for (const snake of state.players || []) {
    if (!snake.connected || !snake.segments?.length) continue;
    const vs = view.visualSnakes.get(snake.id);
    if (!vs) continue;

    const dirVec = DIR_VECTORS[snake.dir] ?? DIR_VECTORS.right;
    const rawProgress = (time - vs.tickReceivedAt) / tickMs;
    const isMoving = vs.currHead.x !== vs.prevHead.x || vs.currHead.y !== vs.prevHead.y;

    let targetX;
    let targetY;
    if (!isMoving || snake.answeringMath) {
      targetX = vs.currHead.x;
      targetY = vs.currHead.y;
    } else if (rawProgress <= 1) {
      const p = clamp(rawProgress, 0, 1);
      targetX = vs.prevHead.x + (vs.currHead.x - vs.prevHead.x) * p;
      targetY = vs.prevHead.y + (vs.currHead.y - vs.prevHead.y) * p;
    } else {
      // Gentle bounded extrapolation during tiny network jitter so motion never stalls
      const extra = Math.min(0.32, (rawProgress - 1) * 0.65);
      targetX = clamp(vs.currHead.x + dirVec.x * extra, 0.4, state.gridWidth - 0.4);
      targetY = clamp(vs.currHead.y + dirVec.y * extra, 0.4, state.gridHeight - 0.4);
    }

    // Smooth pursuit naturally rounds 90-degree grid turns into fluid curves
    const followAlpha = 1 - Math.exp(-dtSec * 16.5);
    const prevX = vs.headX;
    const prevY = vs.headY;
    vs.headX += (targetX - vs.headX) * followAlpha;
    vs.headY += (targetY - vs.headY) * followAlpha;

    const moveDx = vs.headX - prevX;
    const moveDy = vs.headY - prevY;
    const moveDist = Math.hypot(moveDx, moveDy);

    if (moveDist > 0.0025) {
      vs.targetAngle = Math.atan2(moveDy, moveDx);
    } else {
      vs.targetAngle = dirVec.angle;
    }

    const angleDiff = wrapAngle(vs.targetAngle - vs.angle);
    const turnAlpha = 1 - Math.exp(-dtSec * 15);
    vs.angle = wrapAngle(vs.angle + angleDiff * turnAlpha);

    // Smoothly adjust visual length
    const lenAlpha = 1 - Math.exp(-dtSec * 10);
    vs.arcLength += (vs.targetArcLength - vs.arcLength) * lenAlpha;

    // Advance dense trail
    if (vs.trail.length === 0) {
      vs.trail.push({ x: vs.headX, y: vs.headY });
    } else {
      const lead = vs.trail[0];
      const dLead = Math.hypot(vs.headX - lead.x, vs.headY - lead.y);
      if (dLead >= TRAIL_STEP * 0.5) {
        const steps = Math.max(1, Math.ceil(dLead / TRAIL_STEP));
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          vs.trail.unshift({
            x: lead.x + (vs.headX - lead.x) * t,
            y: lead.y + (vs.headY - lead.y) * t
          });
        }
      } else {
        lead.x = vs.headX;
        lead.y = vs.headY;
      }
    }

    trimTrailToLength(vs.trail, vs.arcLength);
  }
}

function trimTrailToLength(trail, maxLen) {
  if (trail.length <= 1) return;
  let acc = 0;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + segLen >= maxLen) {
      const remain = Math.max(0, maxLen - acc);
      const t = segLen > 1e-6 ? remain / segLen : 0;
      trail[i] = {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t
      };
      trail.length = i + 1;
      return;
    }
    acc += segLen;
  }
}

function paintArena(ctx, width, height, state, view, playerId, time, dtSec) {
  const worldWidth = state.gridWidth;
  const worldHeight = state.gridHeight;
  const isPlayerView = playerId !== null && playerId !== undefined;
  const viewColumns = isPlayerView ? Math.min(PLAYER_VIEW_COLUMNS, worldWidth) : worldWidth;
  const viewRows = isPlayerView ? Math.min(PLAYER_VIEW_ROWS, worldHeight) : worldHeight;
  const cellSize = Math.min(width / viewColumns, height / viewRows);
  const offsetX = (width - viewColumns * cellSize) / 2;
  const offsetY = (height - viewRows * cellSize) / 2;

  const activeSnake = isPlayerView ? state.players.find((snake) => snake.id === playerId) : null;
  const activeVisual = activeSnake ? view.visualSnakes.get(activeSnake.id) : null;
  const activeHead = activeVisual
    ? { x: activeVisual.headX, y: activeVisual.headY }
    : activeSnake?.segments?.[0]
      ? { x: activeSnake.segments[0].x + 0.5, y: activeSnake.segments[0].y + 0.5 }
      : { x: worldWidth / 2, y: worldHeight / 2 };

  if (!view.camera) view.camera = { x: activeHead.x, y: activeHead.y };
  if (isPlayerView) {
    const minX = Math.min(viewColumns / 2, worldWidth / 2);
    const maxX = Math.max(minX, worldWidth - viewColumns / 2);
    const minY = Math.min(viewRows / 2, worldHeight / 2);
    const maxY = Math.max(minY, worldHeight - viewRows / 2);
    const desiredX = clamp(activeHead.x, minX, maxX);
    const desiredY = clamp(activeHead.y, minY, maxY);
    const follow = 1 - Math.exp(-dtSec * 11);
    view.camera.x += (desiredX - view.camera.x) * follow;
    view.camera.y += (desiredY - view.camera.y) * follow;
  } else {
    view.camera.x = worldWidth / 2;
    view.camera.y = worldHeight / 2;
  }

  const worldLeft = isPlayerView ? view.camera.x - viewColumns / 2 : 0;
  const worldTop = isPlayerView ? view.camera.y - viewRows / 2 : 0;
  const toX = (x) => offsetX + (x - worldLeft) * cellSize;
  const toY = (y) => offsetY + (y - worldTop) * cellSize;
  const right = offsetX + viewColumns * cellSize;
  const bottom = offsetY + viewRows * cellSize;

  const background = ctx.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#050817");
  background.addColorStop(0.52, "#070b1c");
  background.addColorStop(1, "#050817");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.beginPath();
  ctx.rect(offsetX, offsetY, viewColumns * cellSize, viewRows * cellSize);
  ctx.clip();
  ctx.fillStyle = "rgba(8, 13, 34, 0.34)";
  ctx.fillRect(offsetX, offsetY, viewColumns * cellSize, viewRows * cellSize);

  const gridStep = Math.max(1, Math.ceil(viewColumns / 22));
  ctx.beginPath();
  for (let x = Math.ceil(worldLeft / gridStep) * gridStep; x <= worldLeft + viewColumns; x += gridStep) {
    const px = toX(x);
    ctx.moveTo(px, offsetY);
    ctx.lineTo(px, bottom);
  }
  for (let y = Math.ceil(worldTop / gridStep) * gridStep; y <= worldTop + viewRows; y += gridStep) {
    const py = toY(y);
    ctx.moveTo(offsetX, py);
    ctx.lineTo(right, py);
  }
  ctx.strokeStyle = "rgba(80, 130, 220, 0.09)";
  ctx.lineWidth = 1;
  ctx.stroke();

  drawArenaBorder(ctx, toX, toY, cellSize, worldWidth, worldHeight);
  drawResources(ctx, state.resources, toX, toY, cellSize, time, width, height);

  // Draw shorter snakes first, longer snakes on top (like 多人貪食蛇)
  const sortedPlayers = [...(state.players || [])]
    .filter((snake) => snake.connected && snake.segments?.length)
    .sort((a, b) => a.segments.length - b.segments.length);

  for (const snake of sortedPlayers) {
    const vs = view.visualSnakes.get(snake.id);
    if (!vs || !vs.trail.length) continue;
    drawSmoothSnake(ctx, snake, vs, toX, toY, cellSize, time, snake.id === playerId, width, height);
  }
  ctx.restore();

  const shade = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.18,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72
  );
  shade.addColorStop(0, "rgba(0, 0, 0, 0)");
  shade.addColorStop(1, "rgba(1, 7, 15, 0.34)");
  ctx.fillStyle = shade;
  ctx.fillRect(offsetX, offsetY, viewColumns * cellSize, viewRows * cellSize);

  if (isPlayerView) drawLocalViewLabel(ctx, activeSnake, width, height);
}

function drawArenaBorder(ctx, toX, toY, cellSize, worldWidth, worldHeight) {
  ctx.save();
  ctx.shadowColor = "#ff3b88";
  ctx.shadowBlur = Math.min(20, cellSize * 0.85);
  ctx.strokeStyle = "rgba(255, 75, 145, 0.72)";
  ctx.lineWidth = Math.max(2, cellSize * 0.14);
  ctx.strokeRect(toX(0), toY(0), worldWidth * cellSize, worldHeight * cellSize);
  ctx.restore();
}

function drawResources(ctx, resources, toX, toY, cellSize, time, viewW, viewH) {
  for (const resource of resources || []) {
    const sx = toX(resource.x + 0.5);
    const sy = toY(resource.y + 0.5);
    if (sx < -24 || sx > viewW + 24 || sy < -24 || sy > viewH + 24) continue;

    const pulse = 0.88 + 0.14 * Math.sin(time * 0.005 + (resource.id ?? resource.x * 17 + resource.y));
    const r = Math.max(2.6, cellSize * 0.24 * pulse);
    const color = FOOD_COLORS[resource.kind] ?? FOOD_COLORS[0];

    // Lightweight multi-layer neon glow (smooth 60fps on tablets)
    ctx.fillStyle = hexToRgba(color, 0.16);
    ctx.beginPath();
    ctx.arc(sx, sy, r * 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hexToRgba(color, 0.34);
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Bright core
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();

    // Glossy specular dot
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.beginPath();
    ctx.arc(sx - r * 0.28, sy - r * 0.28, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSmoothSnake(ctx, snake, vs, toX, toY, cellSize, time, isMine, viewW, viewH) {
  const trail = vs.trail;
  if (!trail.length) return;

  const baseRadius = Math.max(4.5, cellSize * 0.43);
  const { h, s, l } = vs.hsl;
  const isShielded = snake.invulnerableTicks > 0 || snake.answeringMath;

  ctx.save();

  // Golden pulsing shield aura (lightweight layered halo)
  if (isShielded) {
    const pulse = 0.65 + Math.sin(time * 0.012) * 0.35;
    ctx.fillStyle = `rgba(255, 220, 80, ${(0.24 * pulse).toFixed(3)})`;
    for (let i = 0; i < trail.length; i += 4) {
      const pt = trail[i];
      const sx = toX(pt.x);
      const sy = toY(pt.y);
      if (sx < -baseRadius * 3 || sx > viewW + baseRadius * 3 || sy < -baseRadius * 3 || sy > viewH + baseRadius * 3) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, baseRadius * 1.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw dense overlapping glossy circular segments from tail to head (like 多人貪食蛇)
  const sampleStride = Math.max(1, Math.round(0.16 / TRAIL_STEP));
  const indices = [];
  for (let i = trail.length - 1; i >= 0; i -= sampleStride) {
    indices.push(i);
  }
  if (indices[indices.length - 1] !== 0) indices.push(0);

  const totalCount = trail.length;
  for (let k = 0; k < indices.length; k++) {
    const i = indices[k];
    const pt = trail[i];
    const sx = toX(pt.x);
    const sy = toY(pt.y);
    if (sx < -baseRadius * 2.5 || sx > viewW + baseRadius * 2.5 || sy < -baseRadius * 2.5 || sy > viewH + baseRadius * 2.5) {
      continue;
    }

    // Gentle tail taper on the last 18% of the body for an organic rounded feel
    const tailFrac = totalCount > 4 ? i / (totalCount - 1) : 0;
    const taper = tailFrac > 0.82 ? 1 - ((tailFrac - 0.82) / 0.18) * 0.32 : 1;
    const r = baseRadius * taper;

    const stripe = Math.floor(i / 4) % 2;
    const sat = Math.min(100, Math.max(68, s + 8));
    const lightness = stripe ? Math.min(68, l + 8) : Math.max(34, l - 8);

    // Subtle soft glow for player's own snake
    if (isMine && k % 3 === 0) {
      ctx.fillStyle = `hsla(${h}, 100%, 68%, 0.14)`;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 1.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main glossy circular segment
    ctx.fillStyle = `hsl(${h}, ${sat}%, ${lightness}%)`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();

    // Specular highlight (identical style to 多人貪食蛇)
    ctx.fillStyle = `hsla(${h}, 100%, 86%, 0.34)`;
    ctx.beginPath();
    ctx.arc(sx - r * 0.28, sy - r * 0.28, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head + smooth expressive eyes (like 多人貪食蛇)
  const head = trail[0];
  const hx = toX(head.x);
  const hy = toY(head.y);
  const headR = baseRadius * 1.06;

  // Slight bright rim on own snake head
  if (isMine) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = Math.max(1.5, cellSize * 0.08);
    ctx.beginPath();
    ctx.arc(hx, hy, headR, 0, Math.PI * 2);
    ctx.stroke();
  }

  const eyeOff = headR * 0.54;
  const eyeR = Math.max(2, headR * 0.4);
  const e1x = hx + Math.cos(vs.angle - 0.65) * eyeOff;
  const e1y = hy + Math.sin(vs.angle - 0.65) * eyeOff;
  const e2x = hx + Math.cos(vs.angle + 0.65) * eyeOff;
  const e2y = hy + Math.sin(vs.angle + 0.65) * eyeOff;

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(e1x, e1y, eyeR, 0, Math.PI * 2);
  ctx.arc(e2x, e2y, eyeR, 0, Math.PI * 2);
  ctx.fill();

  const pOffX = Math.cos(vs.targetAngle) * eyeR * 0.46;
  const pOffY = Math.sin(vs.targetAngle) * eyeR * 0.46;
  ctx.fillStyle = "#081224";
  ctx.beginPath();
  ctx.arc(e1x + pOffX, e1y + pOffY, eyeR * 0.54, 0, Math.PI * 2);
  ctx.arc(e2x + pOffX, e2y + pOffY, eyeR * 0.54, 0, Math.PI * 2);
  ctx.fill();

  if (snake.answeringMath) {
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = Math.max(2, cellSize * 0.12);
    ctx.shadowColor = "#fde047";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(hx, hy, headR * 1.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  drawNameTag(ctx, snake, hx, hy, cellSize, headR, isMine);
  ctx.restore();
}

function drawNameTag(ctx, snake, x, y, cellSize, headR, isMine) {
  const label = snake.answeringMath ? `🧮 ${snake.name}` : snake.name;
  ctx.font = `700 ${Math.max(11, Math.min(15, cellSize * 0.58))}px "Noto Sans TC", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const textWidth = ctx.measureText(label).width;
  const tagWidth = textWidth + 18;
  const tagHeight = Math.max(20, cellSize * 0.82);
  const tagX = x - tagWidth / 2;
  const tagY = y - headR - tagHeight - 6;

  ctx.fillStyle = isMine ? "rgba(14, 116, 144, 0.9)" : "rgba(7, 18, 33, 0.82)";
  roundedRect(ctx, tagX, tagY, tagWidth, tagHeight, tagHeight / 2);
  ctx.fill();
  ctx.strokeStyle = isMine ? "rgba(165, 243, 252, 0.86)" : "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = isMine ? "#ffea66" : "#ffffff";
  ctx.fillText(label, x, tagY + tagHeight / 2 + 0.5);
}

function drawLocalViewLabel(ctx, snake, width, height) {
  const text = snake ? `📍 ${snake.name} 的附近視野` : "📍 個人局部視野";
  ctx.save();
  ctx.font = '700 12px "Noto Sans TC", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const boxWidth = ctx.measureText(text).width + 24;
  const x = Math.max(10, width - boxWidth - 14);
  const y = height - 40;
  ctx.fillStyle = "rgba(5, 18, 31, 0.78)";
  roundedRect(ctx, x, y, boxWidth, 26, 13);
  ctx.fill();
  ctx.strokeStyle = "rgba(103, 232, 209, 0.42)";
  ctx.stroke();
  ctx.fillStyle = "#cffafe";
  ctx.fillText(text, x + 12, y + 13);
  ctx.restore();
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function hexToHsl(hex) {
  const clean = (hex || "#38bdf8").replace("#", "");
  if (!/^[\da-f]{6}$/i.test(clean)) return { h: 198, s: 93, l: 60 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hexToRgba(hex, alpha) {
  const clean = (hex || "#facc15").replace("#", "");
  if (!/^[\da-f]{6}$/i.test(clean)) return `rgba(250, 204, 21, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}
