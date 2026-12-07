// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and full time.
//
// Shooting is a charge: holding Space builds power (shown on the meter); releasing it
// strikes toward the far post, or toward the cursor on a click. X passes to the
// teammate best aligned with where you are running.
//
// ?seed=N fixes the crowd and the AI's dice. ?shot=start|play|goal|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { GOAL, MATCH_SECONDS, PITCH, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_PASS, EVENT_SAVE,
  EVENT_WHISTLE,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import {
  playCheer, playGroan, playKick, playPass, playWhistle, setCrowdExcitement,
  startCrowdBed, unlockAudio,
} from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds of holding Space to reach full shot power. */
const CHARGE_SECONDS = 0.85;

const CENTRE_Y = PITCH.y + PITCH.height / 2;
const GOAL_RIGHT_X = PITCH.x + PITCH.width;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// A handle for automated checks (and curious players): the live world state.
window.__nightStriker = world;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { charge: null });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let charge = null;
  let wasCharging = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    unlockAudio();
    world.reset();
    accumulator = 0;
    charge = null;
    wasCharging = false;
    screen = SCREEN_PLAY;
    startCrowdBed();
    playWhistle(1);
    announce('Playing. Ember FC versus Azure FC. Two minutes, ninety minutes on the clock.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    charge = null;
    const s = world.state.score;
    const result = s.ember > s.azure ? 'Ember FC win' : s.azure > s.ember ? 'Azure FC win' : 'a draw';
    announce(`Full time. Ember ${s.ember}, Azure ${s.azure}. ${result}. Press Enter to play again.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      playCheer(3);
      playWhistle(1);
      const s = world.state.score;
      announce(`Goal! ${world.state.goalScorer ? world.state.goalScorer.name : ''}. Ember ${s.ember}, Azure ${s.azure}.`);
    }
    if (events & EVENT_FULLTIME) {
      playWhistle(3);
      endGame();
    }
    if (events & EVENT_SAVE) playGroan();
    if (events & EVENT_KICK) playKick(0.5);
    if (events & EVENT_PASS) playPass();
    if (events & EVENT_WHISTLE) playWhistle(1);
  }

  function shootAngleFor(player) {
    // Far post by default; steer toward the near post by holding up or down.
    const move = input.moveVector();
    const post = GOAL.halfHeight - 8;
    const aimY = move.y < 0 ? CENTRE_Y - post : move.y > 0 ? CENTRE_Y + post : CENTRE_Y + (player.y < CENTRE_Y ? post : -post);
    return Math.atan2(aimY - player.y, GOAL_RIGHT_X - player.x);
  }

  function step(actions) {
    const state = world.state;
    const controlled = state.players.find((p) => p.controlled);
    const hasBall = controlled && state.ball.carrier === controlled;

    // Shot charging: hold Space to build power, release to strike.
    const charging = input.chargingShot() && screen === SCREEN_PLAY && hasBall;
    if (charging) {
      charge = Math.min(1, (charge ?? 0) + STEP / CHARGE_SECONDS);
    } else if (wasCharging && charge !== null && charge > 0.08 && hasBall) {
      world.shootBall(controlled, shootAngleFor(controlled), charge);
      state.ball.lastTouch = controlled;
      playKick(charge);
      charge = null;
    } else if (!input.chargingShot()) {
      charge = null;
    }
    wasCharging = input.chargingShot();

    // Click to shoot at the cursor.
    const click = input.takeClickShot();
    if (click && screen === SCREEN_PLAY && hasBall) {
      const dx = click.x - controlled.x;
      const dy = click.y - controlled.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 10) {
        const power = Math.min(1, 0.45 + dist / 1400);
        world.shootBall(controlled, Math.atan2(dy, dx), power);
        state.ball.lastTouch = controlled;
        playKick(power);
        charge = null;
      }
    }

    const control = {
      move: input.moveVector(),
      sprint: input.sprinting(),
      shoot: null,
      pass: Boolean(actions & ACTION_PASS),
      passDir: input.moveVector(),
    };
    const events = world.step(STEP, control);
    setCrowdExcitement(state.excitement);
    handleEvents(events);
    if (events & EVENT_FULLTIME) screen = SCREEN_OVER;
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM) unlockAudio();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { charge });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Night Striker. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
