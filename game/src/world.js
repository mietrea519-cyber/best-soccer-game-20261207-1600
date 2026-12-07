// Harbor Lights Cup — the match itself: players, ball, clock and rules.
// One job: the state machine (title, countdown, play, goal, half-time,
// full time) plus the physics every other module reads. It never draws.

import { BALL, FORMATION, GOAL, MATCH, PITCH, PLAYER, TEAMS, clamp, distance } from './config.js';

export const PHASES = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  PLAY: 'play',
  GOAL: 'goal',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

function makePlayer(team, index, role) {
  return {
    team,
    index,
    role,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    dirX: team === 0 ? 1 : -1,
    dirY: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleCooldown: 0,
    passCooldown: 0,
    // AI and input both write here; the step below reads it.
    intent: { x: 0, y: 0, sprint: false },
    homeX: 0,
    homeY: 0,
  };
}

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.events = [];
    this.teams = [TEAMS[0], TEAMS[1]];
    this.players = [[], []];
    for (let t = 0; t < 2; t++) {
      for (let i = 0; i < FORMATION.length; i++) {
        this.players[t].push(makePlayer(t, i, FORMATION[i].role));
      }
    }
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 };
    this.phase = PHASES.TITLE;
    this.phaseBeforePause = PHASES.TITLE;
    this.phaseTime = 0; // seconds spent in the current phase
    this.half = 1;
    this.halfTime = 0; // seconds played in this half
    this.score = [0, 0];
    this.controlled = 2; // index of the Harbor player the human drives
    this.kickoffTeam = 0;
    this.lastScorer = -1;
    this.crowdExcitement = 0; // 0..1, decays; render makes the crowd jump
    this.shotHold = 0; // how long Space has been held for a charged shot
    this.clickTarget = null; // mouse click the controlled player runs to
    this.humanTeam = 0;
    this.resetPositions(0);
  }

  // +1 attacks the right-hand goal, -1 the left. Swaps at half-time.
  attackDirection(team) {
    const attacksRight = this.teams[team].attackRight;
    const flipped = this.half === 2;
    return (attacksRight !== flipped ? 1 : -1);
  }

  goalX(team) {
    // The x of the goal line the team defends.
    return this.attackDirection(team) === 1 ? PITCH.x : PITCH.x + PITCH.width;
  }

  opponentGoalX(team) {
    return this.attackDirection(team) === 1 ? PITCH.x + PITCH.width : PITCH.x;
  }

  resetPositions(kickoffTeam) {
    this.kickoffTeam = kickoffTeam;
    for (let t = 0; t < 2; t++) {
      const dir = this.attackDirection(t);
      for (let i = 0; i < FORMATION.length; i++) {
        const p = this.players[t][i];
        const f = FORMATION[i];
        // Formation x runs from the team's own goal towards the opponent's.
        const fx = dir === 1 ? f.x : 1 - f.x;
        // Kickoff side stands just behind the centre spot; everyone else
        // starts in their own half.
        const kx = i === 5 ? 0.5 - dir * 0.012 : Math.min(fx, 0.48);
        p.x = PITCH.x + kx * PITCH.width;
        p.y = PITCH.y + f.y * PITCH.height;
        p.vx = 0;
        p.vy = 0;
        p.dirX = dir;
        p.dirY = 0;
        p.homeX = p.x;
        p.homeY = p.y;
        p.intent = { x: 0, y: 0, sprint: false };
      }
    }
    const kicker = this.players[kickoffTeam][5];
    this.ball.x = PITCH.x + PITCH.width / 2 - this.attackDirection(kickoffTeam) * 14;
    this.ball.y = PITCH.y + PITCH.height / 2;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.owner = kicker;
    this.ball.lastTouch = kickoffTeam;
    this.controlled = this.nearestOutfieldToBall(this.humanTeam).index;
    this.clickTarget = null;
  }

  startMatch() {
    this.score = [0, 0];
    this.half = 1;
    this.halfTime = 0;
    this.lastScorer = -1;
    this.resetPositions(0);
    this.setPhase(PHASES.COUNTDOWN);
    this.events.push({ type: 'whistle', blasts: 2 });
  }

  setPhase(phase) {
    this.phase = phase;
    this.phaseTime = 0;
  }

  pauseToggle() {
    if (this.phase === PHASES.PAUSED) {
      this.phase = this.phaseBeforePause;
      this.phaseTime = 0;
    } else if (this.phase === PHASES.PLAY || this.phase === PHASES.COUNTDOWN || this.phase === PHASES.GOAL) {
      this.phaseBeforePause = this.phase;
      this.setPhase(PHASES.PAUSED);
    }
  }

  // Match clock shown on the scoreboard: 00:00 to 45:00, then 45:00 to 90:00.
  clockMinutes() {
    return (this.half - 1) * 45 + this.halfTime * 0.5;
  }

  clockText() {
    const total = this.clockMinutes();
    const m = Math.floor(total);
    const s = Math.floor((total - m) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  nearestOutfieldToBall(team) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players[team]) {
      if (p.role === 'GK') continue;
      const d = distance(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  nearestToBall(team) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players[team]) {
      const d = distance(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  ballCarrier() {
    return this.ball.owner;
  }

  // ---- actions: pass, shoot, tackle -------------------------------------

  // A pass to the teammate best placed ahead of the carrier, in the
  // direction the carrier is facing. Returns true when a pass left the foot.
  passBall(carrier) {
    if (this.ball.owner !== carrier || carrier.passCooldown > 0) return false;
    const dir = this.attackDirection(carrier.team);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.players[carrier.team]) {
      if (mate === carrier) continue;
      const dx = mate.x - carrier.x;
      const dy = mate.y - carrier.y;
      const d = Math.hypot(dx, dy);
      if (d < 30 || d > 620) continue;
      // Prefer a mate ahead of the carrier, roughly in the facing direction.
      const facing = (dx * carrier.dirX + dy * carrier.dirY) / d;
      const forward = (dx * dir) / d;
      const score = facing * 1.4 + forward * 0.8 - d / 900;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return false;
    this.releaseBall(carrier, best.x, best.y, PLAYER.passSpeed, 0);
    carrier.passCooldown = 0.35;
    return true;
  }

  // A shot at the opponent's goal. Power 0..1 lifts the ball (vz) and adds
  // speed, so a charged shot rises over the keeper's reach.
  shootBall(carrier, power) {
    if (this.ball.owner !== carrier || carrier.passCooldown > 0) return false;
    const gx = this.opponentGoalX(carrier.team);
    const cy = PITCH.y + PITCH.height / 2;
    // Aim slightly off-centre so shots vary: low power goes central, full
    // power picks a corner.
    const aimY = cy + (power > 0.6 ? (carrier.y < cy ? -1 : 1) * 42 : 0);
    const speed = PLAYER.shootSpeed * (0.55 + 0.45 * power);
    this.releaseBall(carrier, gx, aimY, speed, 260 * power);
    carrier.passCooldown = 0.5;
    return true;
  }

  // A mouse-click pass: the ball travels toward the clicked spot, and a
  // click inside the opponent's goal mouth becomes a shot instead.
  passTowardPoint(carrier, x, y) {
    if (this.ball.owner !== carrier || carrier.passCooldown > 0) return false;
    const gx = this.opponentGoalX(carrier.team);
    const cy = PITCH.y + PITCH.height / 2;
    const inMouth = Math.abs(x - gx) < 60 && Math.abs(y - cy) < GOAL.mouth / 2;
    if (inMouth) return this.shootBall(carrier, 0.85);
    const d = distance(carrier.x, carrier.y, x, y);
    if (d < 40) return false;
    this.releaseBall(carrier, x, y, PLAYER.passSpeed, 0);
    carrier.passCooldown = 0.35;
    return true;
  }

  releaseBall(carrier, tx, ty, speed, vz) {
    const dx = tx - carrier.x;
    const dy = ty - carrier.y;
    const d = Math.hypot(dx, dy) || 1;
    this.ball.owner = null;
    this.ball.vx = (dx / d) * speed;
    this.ball.vy = (dy / d) * speed;
    this.ball.vz = vz;
    this.ball.lastTouch = carrier.team;
    this.events.push({ type: 'kick', power: Math.min(1, speed / PLAYER.shootSpeed) });
  }

  // A defender close to the carrier can win the ball; a tired carrier loses
  // it more easily. A failed tackle pokes the ball loose instead.
  tryTackle(defender) {
    const carrier = this.ball.owner;
    if (!carrier || carrier.team === defender.team) return;
    if (defender.tackleCooldown > 0) return;
    if (distance(defender.x, defender.y, carrier.x, carrier.y) > BALL.tackleRadius) return;
    defender.tackleCooldown = 0.9;
    const carrierTired = carrier.stamina < PLAYER.tiredBelow;
    const winChance = carrierTired ? 0.75 : 0.5;
    if (Math.random() < winChance) {
      this.ball.owner = defender;
      this.ball.lastTouch = defender.team;
      this.events.push({ type: 'kick', power: 0.25 });
    } else {
      this.ball.owner = null;
      const dx = this.ball.x - defender.x;
      const dy = this.ball.y - defender.y;
      const d = Math.hypot(dx, dy) || 1;
      this.ball.vx = (dx / d) * 260;
      this.ball.vy = (dy / d) * 260;
      this.ball.vz = 60;
    }
  }

  // ---- per-frame update ---------------------------------------------------

  step(dt, human) {
    this.phaseTime += dt;
    this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.25);

    if (this.phase === PHASES.COUNTDOWN && this.phaseTime >= MATCH.kickoffCountdownSeconds) {
      this.setPhase(PHASES.PLAY);
    } else if (this.phase === PHASES.GOAL && this.phaseTime >= MATCH.goalCelebrationSeconds) {
      this.resetPositions(1 - this.lastScorer);
      this.setPhase(PHASES.COUNTDOWN);
    } else if (this.phase === PHASES.HALFTIME && this.phaseTime >= MATCH.halftimeSeconds) {
      this.half = 2;
      this.halfTime = 0;
      this.resetPositions(1);
      this.setPhase(PHASES.COUNTDOWN);
      this.events.push({ type: 'whistle', blasts: 2 });
    }

    if (this.phase !== PHASES.PLAY) return;
    this.halfTime += dt;

    // Human control: drive the nearest outfield player, or run to a click.
    const controlled = this.players[this.humanTeam][this.controlled];
    const move = human.input.moveVector();
    if (move.x !== 0 || move.y !== 0) {
      controlled.intent = { x: move.x, y: move.y, sprint: human.input.sprinting };
      this.clickTarget = null;
    } else if (this.clickTarget) {
      const dx = this.clickTarget.x - controlled.x;
      const dy = this.clickTarget.y - controlled.y;
      const d = Math.hypot(dx, dy);
      if (d < 12) {
        this.clickTarget = null;
        controlled.intent = { x: 0, y: 0, sprint: false };
      } else {
        controlled.intent = { x: dx / d, y: dy / d, sprint: human.input.sprinting };
      }
    } else {
      controlled.intent = { x: 0, y: 0, sprint: false };
    }

    // Space: tap passes, holding charges a shot that rises.
    const carrier = this.ball.owner;
    if (carrier === controlled) {
      if (human.input.actionHeld) {
        this.shotHold += dt;
      } else if (this.shotHold > 0) {
        if (this.shotHold >= 0.35) {
          this.shootBall(carrier, clamp(this.shotHold / PLAYER.maxShotHold, 0, 1));
        } else {
          this.passBall(carrier);
        }
        this.shotHold = 0;
      }
      if (human.input.mouse.clicked) {
        this.passTowardPoint(carrier, human.input.mouse.x, human.input.mouse.y);
      }
    } else if (human.input.mouse.clicked) {
      this.clickTarget = { x: human.input.mouse.x, y: human.input.mouse.y };
    }

    // Auto-switch the controlled player to the closest outfield player when
    // the ball changes hands or runs loose.
    const nearest = this.nearestOutfieldToBall(this.humanTeam);
    if (nearest && nearest.index !== this.controlled) {
      const cur = this.players[this.humanTeam][this.controlled];
      const dCur = distance(cur.x, cur.y, this.ball.x, this.ball.y);
      const dNew = distance(nearest.x, nearest.y, this.ball.x, this.ball.y);
      if (dNew + 40 < dCur) this.controlled = nearest.index;
    }

    for (const team of this.players) {
      for (const p of team) this.stepPlayer(p, dt);
    }
    this.stepBall(dt);
    this.checkGoal();
    this.checkHalfEnd();
  }

  stepPlayer(p, dt) {
    p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    p.passCooldown = Math.max(0, p.passCooldown - dt);
    const intent = p.intent;
    const wantMove = intent.x !== 0 || intent.y !== 0;
    const tired = p.stamina < PLAYER.tiredBelow;
    const sprint = intent.sprint && p.stamina > 1 && wantMove;
    p.sprinting = sprint;
    if (sprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    const top = (sprint ? PLAYER.sprintSpeed : PLAYER.baseSpeed) * (tired ? 0.82 : 1);
    if (wantMove) {
      p.vx += intent.x * PLAYER.accel * dt;
      p.vy += intent.y * PLAYER.accel * dt;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > top) {
        p.vx = (p.vx / speed) * top;
        p.vy = (p.vy / speed) * top;
      }
      if (speed > 20) {
        p.dirX = p.vx / speed;
        p.dirY = p.vy / speed;
      }
    } else {
      // No input: friction stops the player quickly.
      p.vx *= Math.pow(0.0001, dt);
      p.vy *= Math.pow(0.0001, dt);
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Keep players on the pitch; goalkeepers stay near their own goal.
    const margin = PLAYER.radius + 2;
    p.x = clamp(p.x, PITCH.x + margin, PITCH.x + PITCH.width - margin);
    p.y = clamp(p.y, PITCH.y + margin, PITCH.y + PITCH.height - margin);
    if (p.role === 'GK') {
      const dir = this.attackDirection(p.team);
      const ownLine = dir === 1 ? PITCH.x : PITCH.x + PITCH.width;
      const boxEdge = ownLine + dir * 170;
      const lo = Math.min(ownLine, boxEdge) + margin;
      const hi = Math.max(ownLine, boxEdge) - margin;
      p.x = clamp(p.x, lo, hi);
      const cy = PITCH.y + PITCH.height / 2;
      p.y = clamp(p.y, cy - 150, cy + 150);
    }

    // Tackling is automatic when a defender closes on the carrier.
    if (this.ball.owner && this.ball.owner.team !== p.team) this.tryTackle(p);
  }

  stepBall(dt) {
    const b = this.ball;
    if (b.owner) {
      const o = b.owner;
      b.x = o.x + o.dirX * (PLAYER.radius + BALL.dribbleGap);
      b.y = o.y + o.dirY * (PLAYER.radius + BALL.dribbleGap);
      b.z = 0;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      return;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.z > 0 || b.vz !== 0) {
      b.vz -= 1500 * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = b.vz < -120 ? -b.vz * 0.35 : 0;
      }
    }
    const friction = b.z > 0 ? BALL.airFriction : BALL.friction;
    b.vx *= Math.pow(friction, dt * 60);
    b.vy *= Math.pow(friction, dt * 60);
    if (Math.hypot(b.vx, b.vy) < 8) {
      b.vx = 0;
      b.vy = 0;
    }

    const cy = PITCH.y + PITCH.height / 2;
    const inMouth = Math.abs(b.y - cy) < GOAL.mouth / 2;
    // Top and bottom touchlines always bounce the ball back in.
    if (b.y < PITCH.y + BALL.radius) {
      b.y = PITCH.y + BALL.radius;
      b.vy = Math.abs(b.vy) * 0.55;
    } else if (b.y > PITCH.y + PITCH.height - BALL.radius) {
      b.y = PITCH.y + PITCH.height - BALL.radius;
      b.vy = -Math.abs(b.vy) * 0.55;
    }
    // Goal lines: through the mouth the ball flies into the net; outside it
    // the ball bounces, and a post hit clangs. A shot rising over the
    // crossbar (z above 60) sails past the line and comes back off the
    // stands instead of stopping at an invisible wall.
    if (b.x < PITCH.x + BALL.radius) {
      if (inMouth && b.z < 60) {
        if (b.x < PITCH.x - GOAL.depth) {
          b.x = PITCH.x - GOAL.depth;
          b.vx = 0;
          b.vy *= 0.3;
        }
      } else if (inMouth && b.z >= 60 && b.x > PITCH.x - GOAL.depth - 44) {
        // Flying over the goal: let it travel, the stand wall stops it.
      } else {
        b.x = PITCH.x + BALL.radius;
        if (b.vx < 0) {
          if (Math.abs(b.y - (cy - GOAL.mouth / 2)) < 14 || Math.abs(b.y - (cy + GOAL.mouth / 2)) < 14) {
            this.events.push({ type: 'post' });
          }
          b.vx = Math.abs(b.vx) * 0.55;
        }
      }
      if (b.x <= PITCH.x - GOAL.depth - 44) {
        b.x = PITCH.x - GOAL.depth - 44;
        b.vx = Math.abs(b.vx) * 0.4;
      }
    } else if (b.x > PITCH.x + PITCH.width - BALL.radius) {
      if (inMouth && b.z < 60) {
        if (b.x > PITCH.x + PITCH.width + GOAL.depth) {
          b.x = PITCH.x + PITCH.width + GOAL.depth;
          b.vx = 0;
          b.vy *= 0.3;
        }
      } else if (inMouth && b.z >= 60 && b.x < PITCH.x + PITCH.width + GOAL.depth + 44) {
        // Flying over the goal: let it travel, the stand wall stops it.
      } else {
        b.x = PITCH.x + PITCH.width - BALL.radius;
        if (b.vx > 0) {
          if (Math.abs(b.y - (cy - GOAL.mouth / 2)) < 14 || Math.abs(b.y - (cy + GOAL.mouth / 2)) < 14) {
            this.events.push({ type: 'post' });
          }
          b.vx = -Math.abs(b.vx) * 0.55;
        }
      }
      if (b.x >= PITCH.x + PITCH.width + GOAL.depth + 44) {
        b.x = PITCH.x + PITCH.width + GOAL.depth + 44;
        b.vx = -Math.abs(b.vx) * 0.4;
      }
    }

    // A loose ball close to a player's feet is theirs.
    for (const team of this.players) {
      for (const p of team) {
        if (b.z > 24) continue; // a rising shot cannot be trapped
        if (distance(p.x, p.y, b.x, b.y) < BALL.controlRadius) {
          b.owner = p;
          b.lastTouch = p.team;
          return;
        }
      }
    }
  }

  checkGoal() {
    const b = this.ball;
    if (b.owner) return;
    const cy = PITCH.y + PITCH.height / 2;
    if (Math.abs(b.y - cy) >= GOAL.mouth / 2 || b.z >= 60) return;
    if (b.x <= PITCH.x - GOAL.depth + 2) {
      this.onGoal(1); // ball crossed Harbor's left goal: Ember scores... resolved below
    } else if (b.x >= PITCH.x + PITCH.width + GOAL.depth - 2) {
      this.onGoal(0);
    }
  }

  // The team attacking a goal scores when the ball crosses its line.
  onGoal(side) {
    // side 0: ball went in the right-hand net; side 1: the left-hand net.
    const scorer = side === 0
      ? (this.attackDirection(0) === 1 ? 0 : 1)
      : (this.attackDirection(0) === -1 ? 0 : 1);
    this.score[scorer] += 1;
    this.lastScorer = scorer;
    this.crowdExcitement = 1;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.events.push({ type: 'goal', team: scorer });
    this.events.push({ type: 'cheer', intensity: 1 });
    this.events.push({ type: 'whistle', blasts: 1 });
    this.setPhase(PHASES.GOAL);
  }

  checkHalfEnd() {
    if (this.halfTime < MATCH.halfSeconds) return;
    if (this.half === 1) {
      this.setPhase(PHASES.HALFTIME);
      this.events.push({ type: 'whistle', blasts: 2 });
    } else {
      this.setPhase(PHASES.FULLTIME);
      this.events.push({ type: 'whistle', blasts: 3 });
      this.events.push({ type: 'cheer', intensity: 0.8 });
    }
  }
}
