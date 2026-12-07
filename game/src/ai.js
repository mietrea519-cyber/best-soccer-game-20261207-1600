// Harbor Lights Cup — the brains of every player the human is not driving.
// One job: decide where each AI player runs and when it passes or shoots.
// The human's teammates use the same support logic, so the team plays as a
// team even while the human chases the ball.

import { PITCH, clamp, distance } from './config.js';

// Where a player without the ball should stand: its formation anchor,
// pushed up or dropped back with the ball, and spread toward the ball's
// lane so the team keeps its shape instead of bunching on the ball.
function supportSpot(match, p) {
  const dir = match.attackDirection(p.team);
  const ball = match.ball;
  const ownLine = dir === 1 ? PITCH.x : PITCH.x + PITCH.width;
  const ballProgress = clamp(((ball.x - ownLine) * dir) / PITCH.width, 0, 1);
  // The line shifts forward as the ball advances, but never past halfway
  // into the opponent's half for defenders.
  const shift = ballProgress * 130;
  let x = p.homeX + dir * shift;
  if (p.role === 'DF') x = clamp(x, Math.min(p.homeX, ownLine + dir * 420), Math.max(p.homeX, ownLine + dir * 420));
  const y = p.homeY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.22;
  return { x, y };
}

function moveToward(p, x, y, sprint) {
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) {
    p.intent = { x: 0, y: 0, sprint: false };
    return;
  }
  p.intent = { x: dx / d, y: dy / d, sprint: !!sprint && p.stamina > 25 };
}

// The goalkeeper shuffles along the goal line, tracking the ball's lane,
// and rushes out when a loose ball drops close to the box.
function keeperIntent(match, p) {
  const dir = match.attackDirection(p.team);
  const ownLine = dir === 1 ? PITCH.x : PITCH.x + PITCH.width;
  const cy = PITCH.y + PITCH.height / 2;
  const ball = match.ball;
  const ballClose = distance(p.x, p.y, ball.x, ball.y) < 150 && !ball.owner;
  if (ballClose) {
    moveToward(p, ball.x, ball.y, false);
    return;
  }
  const targetY = clamp(cy + (ball.y - cy) * 0.42, cy - 110, cy + 110);
  moveToward(p, ownLine + dir * 34, targetY, false);
}

function decideCarrier(match, p) {
  const ball = match.ball;
  const dir = match.attackDirection(p.team);
  const gx = match.opponentGoalX(p.team);
  const cy = PITCH.y + PITCH.height / 2;
  const distToGoal = distance(ball.x, ball.y, gx, cy);
  const nearestFoe = match.nearestToBall(1 - p.team);
  const foeClose = nearestFoe && distance(nearestFoe.x, nearestFoe.y, ball.x, ball.y) < 70;

  // Shoot when in range and the lane is open, or when the keeper is the
  // only thing between the carrier and the goal.
  if (distToGoal < 300 && (!foeClose || distToGoal < 190)) {
    const power = clamp(1 - distToGoal / 420, 0.45, 1);
    match.shootBall(p, power);
    return;
  }
  // Pressed hard and deep: pass to the best-placed mate rather than lose it.
  if (foeClose && (ball.x - (dir === 1 ? PITCH.x : PITCH.x + PITCH.width)) * dir > 130) {
    if (match.passBall(p)) return;
  }
  // Otherwise dribble toward goal, bending around the nearest defender.
  let tx = gx;
  let ty = cy;
  if (nearestFoe) {
    const dx = ball.x - nearestFoe.x;
    const dy = ball.y - nearestFoe.y;
    const d = Math.hypot(dx, dy) || 1;
    tx = ball.x + dir * 160 + (dx / d) * 90;
    ty = clamp(ball.y + (dy / d) * 90, PITCH.y + 40, PITCH.y + PITCH.height - 40);
  }
  moveToward(p, tx, ty, distToGoal < 420 && p.stamina > 40);
}

// Pick the two closest outfield players to press; the rest hold shape.
// The closest presses the carrier, the second cuts the passing lane.
export function decideTeam(match, team, controlledIndex) {
  const ball = match.ball;
  const players = match.players[team];
  const carrier = ball.owner;
  const teamHasBall = carrier && carrier.team === team;

  const chasers = players
    .filter((p) => p.role !== 'GK')
    .map((p) => ({ p, d: distance(p.x, p.y, ball.x, ball.y) }))
    .sort((a, b) => a.d - b.d);

  for (const p of players) {
    // The human's controlled player is never steered by the AI.
    if (team === match.humanTeam && p.index === controlledIndex) continue;
    if (p.role === 'GK') {
      keeperIntent(match, p);
      continue;
    }
    if (teamHasBall && carrier === p) {
      decideCarrier(match, p);
      continue;
    }
    if (teamHasBall) {
      // Support: push into space ahead of the ball, stay onside of the
      // carrier's lane, and keep a passing option open.
      const spot = supportSpot(match, p);
      const ahead = p.index >= 4;
      const tx = spot.x + (ahead ? match.attackDirection(team) * 60 : 0);
      moveToward(p, tx, spot.y, false);
      continue;
    }
    // Defending: the closest presses the ball, the second screens the lane.
    const rank = chasers.findIndex((c) => c.p === p);
    if (rank === 0) {
      const target = ball.owner ? ball : { x: ball.x, y: ball.y };
      moveToward(p, target.x, target.y, true);
    } else if (rank === 1) {
      const dir = match.attackDirection(team);
      const gx = match.opponentGoalX(team);
      const midX = (ball.x + gx) / 2;
      moveToward(p, midX - dir * 60, ball.y, false);
    } else {
      const spot = supportSpot(match, p);
      moveToward(p, spot.x, spot.y, false);
    }
  }
}

// A loose ball is a race: every outfield player near it sprints for it.
export function chaseLooseBall(match, team, controlledIndex) {
  if (match.ball.owner) return;
  const ball = match.ball;
  for (const p of match.players[team]) {
    if (p.role === 'GK') continue;
    if (team === match.humanTeam && p.index === controlledIndex) continue;
    if (distance(p.x, p.y, ball.x, ball.y) < 260) {
      moveToward(p, ball.x, ball.y, true);
    }
  }
}
