// Harbor Lights Cup — deterministic poses for the three screenshots.
// One job: put the match into a readable start, mid-match and end state
// from the ?shot= query, with fixed positions so the same URL always
// renders the same frame. Never used during real play.

import { PITCH } from './config.js';
import { PHASES } from './world.js';

// Spread the players into a believable open-play shape around the ball.
function spreadPlayers(match, ballX, ballY) {
  const spots = [
    [0.10, 0.50], [0.28, 0.22], [0.30, 0.78], [0.52, 0.30], [0.55, 0.68], [0.70, 0.50],
    [0.90, 0.50], [0.72, 0.24], [0.70, 0.76], [0.48, 0.34], [0.45, 0.66], [0.30, 0.50],
  ];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 6; i++) {
      const p = match.players[t][i];
      const [fx, fy] = spots[t * 6 + i];
      p.x = PITCH.x + fx * PITCH.width;
      p.y = PITCH.y + fy * PITCH.height;
      p.vx = 0;
      p.vy = 0;
      p.dirX = t === 0 ? 1 : -1;
      p.dirY = 0;
      p.stamina = t === 0 && i === 5 ? 62 : 78 + i * 3;
    }
  }
  match.ball.x = ballX;
  match.ball.y = ballY;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.owner = null;
}

export function applyShotPose(match, shot) {
  if (shot === 'start') {
    // Title screen over a kickoff line-up: the cover shot.
    match.resetPositions(0);
    match.phase = PHASES.TITLE;
    match.phaseTime = 0;
    return true;
  }
  if (shot === 'play') {
    // Mid-match: 1–0 to Harbor, 32:14 on the clock, the ball loose in the
    // middle of a passing move with the winger driving at goal.
    match.score = [1, 0];
    match.half = 1;
    match.halfTime = 64.47; // 32:14 on the scoreboard clock
    match.lastScorer = -1;
    match.crowdExcitement = 0;
    spreadPlayers(match, PITCH.x + PITCH.width * 0.62, PITCH.y + PITCH.height * 0.42);
    const winger = match.players[0][5];
    winger.x = PITCH.x + PITCH.width * 0.62;
    winger.y = PITCH.y + PITCH.height * 0.42;
    match.ball.x = winger.x + 26;
    match.ball.y = winger.y + 8;
    match.ball.owner = winger;
    match.controlled = 5;
    match.phase = PHASES.PLAY;
    match.phaseTime = 0;
    return true;
  }
  if (shot === 'end') {
    // Full time: Harbor win 2–1, the crowd still buzzing.
    match.score = [2, 1];
    match.half = 2;
    match.halfTime = 90;
    match.lastScorer = 0;
    match.crowdExcitement = 0.85;
    spreadPlayers(match, PITCH.x + PITCH.width * 0.5, PITCH.y + PITCH.height * 0.5);
    match.phase = PHASES.FULLTIME;
    match.phaseTime = 0;
    return true;
  }
  return false;
}
