// The screenshot scenes behind ?shot=start|play|goal|end. Each one sets the real world
// to a fixed, hand-placed state (seed 1), so the frame is what a real match looks like
// at that moment and the same seed always gives the same frame.

import { GOAL, MATCH_SECONDS, PALETTE, PITCH } from './config.js';
import { createRandom } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

function playerBy(state, team, role) {
  return state.players.find((p) => p.team === team && p.role === role);
}

function place(state, team, role, x, y, faceX = 1) {
  const player = playerBy(state, team, role);
  if (!player) return null;
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.fx = faceX;
  player.fy = 0;
  return player;
}

function placeDefenders(state) {
  // Spread the two defenders of each side across their own half.
  const emberDf = state.players.filter((p) => p.team === 'ember' && p.role === 'DF');
  const azureDf = state.players.filter((p) => p.team === 'azure' && p.role === 'DF');
  if (emberDf[0]) { emberDf[0].x = 330; emberDf[0].y = 210; }
  if (emberDf[1]) { emberDf[1].x = 330; emberDf[1].y = 520; }
  if (azureDf[0]) { azureDf[0].x = 950; azureDf[0].y = 210; }
  if (azureDf[1]) { azureDf[1].x = 950; azureDf[1].y = 520; }
}

function makeConfetti(random, x, y) {
  const pieces = [];
  for (let i = 0; i < 130; i += 1) {
    pieces.push({
      x: x + (random() - 0.5) * 260,
      y: y + (random() - 0.5) * 160 - 60,
      vx: (random() - 0.5) * 120,
      vy: 20 + random() * 90,
      rot: random() * Math.PI * 2,
      vr: (random() - 0.5) * 6,
      colour: PALETTE.confetti[Math.floor(random() * PALETTE.confetti.length)],
      size: 4 + random() * 5,
      life: 1.2 + random() * 1.2,
    });
  }
  return pieces;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: title over the stadium at kick-off. play: 63:00, Ember 1-0 up, Elang
 * driving at the Azure goal. goal: the ball in the net, GOAL! banner, confetti,
 * crowd on its feet, Ember 2-0. end: full time, Ember 2-1 Azure.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name === 'play') {
    state.time = (63 / 90) * MATCH_SECONDS;
    state.score = { ember: 1, azure: 0 };
    state.scorers = [{ team: 'ember', name: 'Elang', number: 9, minute: "23'" }];
    state.mode = 'play';
    state.modeTimer = 0;
    const elang = place(state, 'ember', 'FW', 990, 332, 1);
    place(state, 'ember', 'MF', 820, 300, 1);
    place(state, 'azure', 'MF', 700, 430, -1);
    place(state, 'azure', 'FW', 560, 250, -1);
    place(state, 'azure', 'GK', 1150, 352, -1);
    place(state, 'ember', 'GK', 130, 360, 1);
    placeDefenders(state);
    const chaser = state.players.find((p) => p.team === 'azure' && p.role === 'DF');
    if (chaser) { chaser.x = 930; chaser.y = 380; chaser.fx = -1; }
    if (elang) {
      state.ball.carrier = elang;
      state.ball.x = elang.x + 18;
      state.ball.y = elang.y;
      state.ball.z = 0;
      world.updateControl();
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    state.time = (71 / 90) * MATCH_SECONDS;
    state.score = { ember: 2, azure: 0 };
    state.scorers = [
      { team: 'ember', name: 'Elang', number: 9, minute: "23'" },
      { team: 'ember', name: 'Elang', number: 9, minute: "71'" },
    ];
    state.mode = 'goal';
    state.modeTimer = 2.2;
    state.goalTeam = 'ember';
    state.goalScorer = playerBy(state, 'ember', 'FW');
    state.excitement = 1;
    state.ball.carrier = null;
    state.ball.x = PITCH.x + PITCH.width + 14;
    state.ball.y = CENTRE.y - 8;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.confetti = makeConfetti(createRandom(7), PITCH.x + PITCH.width, CENTRE.y);
    const elang = place(state, 'ember', 'FW', 1080, 300, 1);
    place(state, 'ember', 'MF', 980, 430, 1);
    place(state, 'azure', 'GK', 1152, 420, -1);
    place(state, 'ember', 'GK', 130, 360, 1);
    placeDefenders(state);
    if (elang) world.updateControl();
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    state.time = MATCH_SECONDS;
    state.score = { ember: 2, azure: 1 };
    state.scorers = [
      { team: 'ember', name: 'Elang', number: 9, minute: "23'" },
      { team: 'ember', name: 'Raka', number: 8, minute: "67'" },
      { team: 'azure', name: 'Luka', number: 10, minute: "81'" },
    ];
    state.mode = 'over';
    state.modeTimer = 0;
    state.excitement = 0.25;
    state.ball.carrier = null;
    state.ball.x = CENTRE.x + 120;
    state.ball.y = CENTRE.y + 60;
    state.ball.z = 0;
    place(state, 'ember', 'FW', CENTRE.x - 40, CENTRE.y - 40, 1);
    place(state, 'ember', 'MF', CENTRE.x - 160, CENTRE.y + 80, 1);
    place(state, 'azure', 'FW', CENTRE.x + 200, CENTRE.y - 60, -1);
    return { screen: SCREEN_OVER };
  }
  // start (and any unknown name): the title over a stadium at kick-off.
  state.time = 0;
  state.score = { ember: 0, azure: 0 };
  state.mode = 'kickoff';
  state.modeTimer = 1.4;
  return { screen: SCREEN_TITLE };
}
