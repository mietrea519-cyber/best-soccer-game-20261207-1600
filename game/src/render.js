// Harbor Lights Cup — everything the eye sees, drawn on one canvas.
// One job: turn the match state into the pitch, the crowd, the players,
// the ball and the scoreboard. It never changes the match.

import { BALL, GOAL, MATCH, PITCH, PLAYER, VIEW, clamp, lerp, mulberry32 } from './config.js';
import { PHASES } from './world.js';

const CROWD_COLORS = ['#ffd166', '#ef476f', '#ffffff', '#8ecae6', '#ffb703', '#f4a261', '#e0fbfc'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = this.buildCrowd();
    this.confetti = this.buildConfetti();
  }

  buildCrowd() {
    const rand = mulberry32(20261207);
    const seats = [];
    // Four stands around the pitch: north, south and the two ends.
    const zones = [
      { x0: PITCH.x - 70, y0: 6, x1: PITCH.x + PITCH.width + 70, y1: PITCH.y - 22, rows: 3 },
      { x0: PITCH.x - 70, y0: PITCH.y + PITCH.height + 22, x1: PITCH.x + PITCH.width + 70, y1: VIEW.height - 8, rows: 3 },
      { x0: 8, y0: PITCH.y + 10, x1: PITCH.x - 26, y1: PITCH.y + PITCH.height - 10, rows: 2 },
      { x0: PITCH.x + PITCH.width + 26, y0: PITCH.y + 10, x1: VIEW.width - 8, y1: PITCH.y + PITCH.height - 10, rows: 2 },
    ];
    for (const z of zones) {
      for (let r = 0; r < z.rows; r++) {
        const t = z.rows === 1 ? 0.5 : r / (z.rows - 1);
        const y = lerp(z.y0 + 8, z.y1 - 8, t);
        const step = 15;
        for (let x = z.x0 + 8; x < z.x1 - 4; x += step) {
          seats.push({
            x: x + rand() * 6,
            y: y + rand() * 4,
            color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
            phase: rand() * Math.PI * 2,
            amp: 3 + rand() * 5,
          });
        }
      }
    }
    return seats;
  }

  buildConfetti() {
    const rand = mulberry32(777);
    const pieces = [];
    for (let i = 0; i < 160; i++) {
      pieces.push({
        x: rand() * VIEW.width,
        y: -rand() * 200,
        vx: (rand() - 0.5) * 60,
        vy: 90 + rand() * 140,
        color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
        size: 4 + rand() * 5,
        spin: rand() * Math.PI * 2,
      });
    }
    return pieces;
  }

  draw(match, now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    this.drawStands(match, now);
    this.drawPitch();
    this.drawGoals();
    this.drawPlayers(match);
    this.drawBall(match);
    this.drawScoreboard(match);
    this.drawOverlays(match, now);
  }

  drawStands(match, now) {
    const ctx = this.ctx;
    ctx.fillStyle = PITCH.surround;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // The crowd: dots that sit still in open play and jump when a goal
    // goes in, scaled by the match's excitement.
    const jump = match.crowdExcitement;
    for (const s of this.crowd) {
      const bounce = jump > 0 ? Math.abs(Math.sin(now * 9 + s.phase)) * s.amp * jump : 0;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y - bounce, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Advertising boards around the pitch edge.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const boards = [
      { text: 'HARBOR LIGHTS CUP', x: VIEW.width / 2, y: PITCH.y - 12 },
      { text: 'MAKE.FUN', x: VIEW.width / 2, y: PITCH.y + PITCH.height + 12 },
    ];
    for (const b of boards) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(b.text, b.x, b.y);
    }
  }

  drawPitch() {
    const ctx = this.ctx;
    const { x, y, width, height } = PITCH;
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? PITCH.stripeA : PITCH.stripeB;
      ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
    }
    ctx.strokeStyle = PITCH.line;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, width, height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + width / 2, y);
    ctx.lineTo(x + width / 2, y + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PITCH.line;
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 150), y + height / 2 - 165, 150, 330);
      ctx.strokeRect(Math.min(gx, gx + dir * 62), y + height / 2 - 96, 62, 192);
      ctx.beginPath();
      ctx.arc(gx + dir * 150, y + height / 2, 58, dir === 1 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, dir === 1 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      ctx.stroke();
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(gx + dir * 106, y + height / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs.
    for (const [cx, cy] of [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawGoals() {
    const ctx = this.ctx;
    const cy = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      // Net: a pale mesh box behind the line.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(lineX, lineX + dir * GOAL.depth), cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const nx = lineX + (dir * GOAL.depth * i) / 4;
        ctx.beginPath();
        ctx.moveTo(nx, cy - GOAL.mouth / 2);
        ctx.lineTo(nx, cy + GOAL.mouth / 2);
        ctx.stroke();
      }
      for (let i = 1; i < 5; i++) {
        const ny = cy - GOAL.mouth / 2 + (GOAL.mouth * i) / 5;
        ctx.beginPath();
        ctx.moveTo(lineX, ny);
        ctx.lineTo(lineX + dir * GOAL.depth, ny);
        ctx.stroke();
      }
      // Posts and crossbar, bright white so the mouth reads at a glance.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(lineX, cy - GOAL.mouth / 2);
      ctx.lineTo(lineX, cy + GOAL.mouth / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lineX, cy - GOAL.mouth / 2);
      ctx.lineTo(lineX + dir * GOAL.depth, cy - GOAL.mouth / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lineX, cy + GOAL.mouth / 2);
      ctx.lineTo(lineX + dir * GOAL.depth, cy + GOAL.mouth / 2);
      ctx.stroke();
    }
  }

  drawPlayers(match) {
    const ctx = this.ctx;
    for (let t = 0; t < 2; t++) {
      for (const p of match.players[t]) {
        const team = match.teams[t];
        // Shadow grounds the player on the grass.
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + PLAYER.radius * 0.85, PLAYER.radius * 0.9, PLAYER.radius * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        // Controlled player: a bright ring so the human always knows who
        // they are driving.
        if (t === match.humanTeam && p.index === match.controlled && match.phase !== PHASES.TITLE) {
          ctx.strokeStyle = '#ffe45c';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Kit: a filled circle with a trim ring and the shirt number.
        ctx.fillStyle = team.kit;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = team.trim;
        ctx.lineWidth = 2;
        ctx.stroke();
        // Facing tick: a short nose in the direction of travel.
        ctx.strokeStyle = team.trim;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x + p.dirX * (PLAYER.radius - 4), p.y + p.dirY * (PLAYER.radius - 4));
        ctx.lineTo(p.x + p.dirX * (PLAYER.radius + 5), p.y + p.dirY * (PLAYER.radius + 5));
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(p.index + 1), p.x, p.y + 0.5);
        // Goalkeeper wears gloves: a white band instead of a number ring.
        if (p.role === 'GK') {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.fillRect(p.x - 8, p.y - PLAYER.radius - 3, 16, 3);
        }
        // Stamina bar under the controlled player.
        if (t === match.humanTeam && p.index === match.controlled && match.phase !== PHASES.TITLE) {
          const w = 44;
          const ratio = p.stamina / PLAYER.staminaMax;
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 9, w, 5);
          ctx.fillStyle = ratio < 0.3 ? '#ff5a4e' : ratio < 0.6 ? '#ffb703' : '#7ee081';
          ctx.fillRect(p.x - w / 2, p.y + PLAYER.radius + 9, w * ratio, 5);
        }
      }
    }
  }

  drawBall(match) {
    const ctx = this.ctx;
    const b = match.ball;
    // A fast ball leaves a short trail so it reads at speed.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 300 && !b.owner) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - b.z);
      ctx.lineTo(b.x - (b.vx / speed) * 34, b.y - b.z - (b.vy / speed) * 34);
      ctx.stroke();
    }
    // The shadow stays on the grass while the ball itself rises with z.
    const scale = 1 + b.z / 320;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 4, BALL.radius * (1 - Math.min(0.4, b.z / 400)), BALL.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, BALL.radius * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Pentagon patch and seams, the classic ball read.
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(b.x, by, BALL.radius * 0.34 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34,34,34,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(a) * BALL.radius * 0.34 * scale, by + Math.sin(a) * BALL.radius * 0.34 * scale);
      ctx.lineTo(b.x + Math.cos(a) * BALL.radius * 0.85 * scale, by + Math.sin(a) * BALL.radius * 0.85 * scale);
      ctx.stroke();
    }
  }

  drawScoreboard(match) {
    const ctx = this.ctx;
    const w = 460;
    const h = 56;
    const x = (VIEW.width - w) / 2;
    const y = 8;
    ctx.fillStyle = 'rgba(10,20,14,0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Team colour chips and names.
    ctx.fillStyle = match.teams[0].kit;
    ctx.beginPath();
    ctx.arc(x + 26, y + h / 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = match.teams[1].kit;
    ctx.beginPath();
    ctx.arc(x + w - 26, y + h / 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(match.teams[0].short, x + 76, y + h / 2);
    ctx.fillText(match.teams[1].short, x + w - 76, y + h / 2);
    // The score, big in the middle.
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, x + w / 2, y + h / 2 - 8);
    // Clock and half, small beneath the score.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8d4';
    const halfLabel = match.phase === PHASES.FULLTIME ? 'FULL TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';
    ctx.fillText(`${match.clockText()}   ${halfLabel}`, x + w / 2, y + h - 13);
  }

  overlayPanel(title, lines, accent) {
    const ctx = this.ctx;
    const w = 560;
    const h = 92 + lines.length * 30;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2 - 30;
    ctx.fillStyle = 'rgba(8,18,12,0.86)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, y + 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, y + 92 + i * 30);
    });
  }

  drawOverlays(match, now) {
    const ctx = this.ctx;
    // Confetti rains while a goal is celebrated.
    if (match.phase === PHASES.GOAL) {
      const t = match.phaseTime;
      for (const c of this.confetti) {
        const cy = ((c.y + c.vy * t) % (VIEW.height + 40)) - 20;
        ctx.fillStyle = c.color;
        ctx.save();
        ctx.translate(c.x + c.vx * t * 0.4, cy);
        ctx.rotate(c.spin + t * 2);
        ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
        ctx.restore();
      }
    }
    if (match.phase === PHASES.TITLE) {
      ctx.fillStyle = 'rgba(6,14,10,0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe45c';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('HARBOR LIGHTS CUP', VIEW.width / 2, 218);
      ctx.fillStyle = '#ffffff';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText('Harbor United  vs  Ember Rovers', VIEW.width / 2, 268);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillStyle = '#cfe8d4';
      ctx.fillText('WASD / Arrows — move     Space tap — pass     Hold Space — shoot', VIEW.width / 2, 330);
      ctx.fillText('Click — pass to a spot (or shoot at the goal)     Shift — sprint     P — pause', VIEW.width / 2, 358);
      ctx.fillText('First to the final whistle wins. Two 45-minute halves, 90 seconds each.', VIEW.width / 2, 386);
      const pulse = 0.65 + 0.35 * Math.sin(now * 3);
      ctx.fillStyle = `rgba(255,228,92,${pulse.toFixed(2)})`;
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText('Press ENTER to kick off', VIEW.width / 2, 452);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('An original game — no real clubs, no copied art, no copied music.', VIEW.width / 2, 512);
      return;
    }
    if (match.phase === PHASES.COUNTDOWN) {
      const remaining = Math.max(0, MATCH.kickoffCountdownSeconds - match.phaseTime);
      const n = Math.ceil(remaining);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 84px system-ui, sans-serif';
      ctx.fillText(String(n), VIEW.width / 2, VIEW.height / 2 - 60);
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillStyle = '#cfe8d4';
      const kicker = match.teams[match.kickoffTeam].name;
      ctx.fillText(`${kicker} to kick off — ${match.half === 1 ? '1st' : '2nd'} half`, VIEW.width / 2, VIEW.height / 2 + 8);
      return;
    }
    if (match.phase === PHASES.GOAL) {
      const scorer = match.teams[match.lastScorer];
      this.overlayPanel('GOAL!', [`${scorer.name} score — ${match.score[0]} : ${match.score[1]}`, 'The crowd is on its feet'], '#ffe45c');
      return;
    }
    if (match.phase === PHASES.HALFTIME) {
      this.overlayPanel('HALF TIME', [`${match.teams[0].name} ${match.score[0]} — ${match.score[1]} ${match.teams[1].name}`, 'Second half kicks off shortly — teams swap ends'], '#8ecae6');
      return;
    }
    if (match.phase === PHASES.FULLTIME) {
      const [a, b] = match.score;
      const result = a === b
        ? 'It ends all square.'
        : `${match.teams[a > b ? 0 : 1].name} take the Harbor Lights Cup!`;
      this.overlayPanel('FULL TIME', [`${match.teams[0].name} ${a} — ${b} ${match.teams[1].name}`, result, 'Press R to play again'], '#ffe45c');
      return;
    }
    if (match.phase === PHASES.PAUSED) {
      this.overlayPanel('PAUSED', ['Press P to resume', 'R restarts the match'], '#ffffff');
      return;
    }
    // Open play: a one-line hint along the bottom, fading after kickoff.
    if (match.phase === PHASES.PLAY && match.halfTime < 6) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('Space tap — pass · hold Space — shoot · Shift — sprint · click — pass to a spot', VIEW.width / 2, VIEW.height - 14);
    }
    // Shot-charge meter above the carrier while Space is held.
    if (match.phase === PHASES.PLAY && match.shotHold > 0 && match.ball.owner) {
      const o = match.ball.owner;
      const w = 54;
      const ratio = clamp(match.shotHold / 0.9, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(o.x - w / 2, o.y - PLAYER.radius - 16, w, 7);
      ctx.fillStyle = ratio < 0.5 ? '#7ee081' : ratio < 0.85 ? '#ffb703' : '#ff5a4e';
      ctx.fillRect(o.x - w / 2, o.y - PLAYER.radius - 16, w * ratio, 7);
    }
  }
}
