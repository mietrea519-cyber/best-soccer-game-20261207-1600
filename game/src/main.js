// Harbor Lights Cup — boot and the frame loop.
// One job: wire input, world, AI, sound and rendering together, and own
// the top-level keys (start, pause, restart, mute). The match itself lives
// in world.js; this file only drives it.

import { VIEW } from './config.js';
import { Input } from './input.js';
import { Match, PHASES } from './world.js';
import { decideTeam, chaseLooseBall } from './ai.js';
import { Renderer } from './render.js';
import { SoundEngine } from './audio.js';
import { applyShotPose } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = new Input(canvas);
const sound = new SoundEngine();
const match = new Match(sound);
const renderer = new Renderer(canvas);
const status = document.getElementById('status');

// Test hooks: headless play-tests read the match through these.
window.__match = match;
window.__sound = sound;

// A screenshot pose (?shot=start|play|end) freezes the match in that state
// and never advances it: the same URL always renders the same frame.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const posed = shot ? applyShotPose(match, shot) : false;

function announce(text) {
  if (status) status.textContent = text;
}

function drainEvents() {
  for (const event of match.events) {
    if (event.type === 'kick') sound.kick(event.power ?? 0.5);
    else if (event.type === 'whistle') sound.whistle(event.blasts ?? 2);
    else if (event.type === 'cheer') sound.cheer(event.intensity ?? 1);
    else if (event.type === 'post') sound.post();
    else if (event.type === 'goal') {
      announce(`Goal! ${match.teams[event.team].name} score. ${match.score[0]} ${match.score[1]}`);
    }
  }
  match.events.length = 0;
}

function handleTopLevelKeys() {
  if (input.wasPressed('Enter')) {
    sound.ensure();
    if (match.phase === PHASES.TITLE) {
      sound.click();
      match.startMatch();
      announce('Kickoff. Harbor United against Ember Rovers.');
    }
  }
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
    match.pauseToggle();
  }
  if (input.wasPressed('KeyR')) {
    if (match.phase === PHASES.FULLTIME || match.phase === PHASES.PAUSED || match.phase === PHASES.TITLE) {
      sound.click();
      match.startMatch();
    }
  }
  if (input.wasPressed('KeyM')) {
    const muted = sound.toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
  }
  if (input.wasPressed('Tab')) {
    // Cycle the controlled player to the next outfield player.
    const team = match.players[match.humanTeam];
    let next = match.controlled;
    for (let step = 1; step < team.length; step++) {
      const candidate = team[(match.controlled + step) % team.length];
      if (candidate.role !== 'GK') {
        next = candidate.index;
        break;
      }
    }
    match.controlled = next;
  }
  // Any key or click wakes the audio context, as browsers require.
  if (input.pressed.size > 0 || input.mouse.clicked) sound.ensure();
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleTopLevelKeys();
  if (!posed && match.phase !== PHASES.PAUSED) {
    // AI steers every player the human is not driving, both teams.
    decideTeam(match, 0, match.controlled);
    decideTeam(match, 1, -1);
    chaseLooseBall(match, 0, match.controlled);
    chaseLooseBall(match, 1, -1);
    match.step(dt, { input });
  }
  drainEvents();
  renderer.draw(match, now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
