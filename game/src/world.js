// The game's rules and state, with no drawing and no browser in it: two 5v5 teams, ball
// physics with lift and bounce, dribbling, passing, shooting, tackling, stamina, kick-offs,
// goals and the full-time whistle. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react (sounds, banners) without the world
// knowing about screens. Team AI lives in ai.js and steers every player the human
// does not control.

import {
  BALL, CONFETTI_COUNT, CROWD_COUNT, FORMATION, GOAL, KEEPER, KICKOFF_FREEZE,
  GOAL_CELEBRATION, MATCH_SECONDS, PALETTE, PITCH, PLAYER, SQUADS,
} from './config.js';
import { updateTeamAI } from './ai.js';

export const EVENT_KICK = 1;
export const EVENT_PASS = 2;
export const EVENT_GOAL = 4;
export const EVENT_FULLTIME = 8;
export const EVENT_SAVE = 16;
export const EVENT_WHISTLE = 32;

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
const CROWD_COLOURS = ['#ff8a7a', '#ffd166', '#7fd4ff', '#f4f6ff', '#8dff6a', '#ff9ecf', '#c9b8ff'];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function homeSpot(team, index) {
  const spot = FORMATION[index];
  const across = team === 'ember' ? spot.x : 1 - spot.x;
  return {
    x: PITCH.x + across * PITCH.width,
    y: PITCH.y + spot.y * PITCH.height,
  };
}

function makePlayer(team, index, random) {
  const [name, number, role] = SQUADS[team][index];
  const home = homeSpot(team, index);
  return {
    team, index, name, number, role,
    x: home.x, y: home.y, vx: 0, vy: 0,
    fx: team === 'ember' ? 1 : -1, fy: 0,
    homeX: home.x, homeY: home.y,
    stamina: 100, tackle: 0, hold: 0, receiveTimer: 0, react: 0,
    controlled: false, targetX: home.x, targetY: home.y, targetSpeed: 1,
  };
}

function makeCrowd(random) {
  const crowd = [];
  for (let i = 0; i < CROWD_COUNT; i += 1) {
    const top = random() < 0.5;
    crowd.push({
      x: 8 + random() * (1280 - 16),
      y: top ? 6 + random() * 52 : 664 + random() * 48,
      colour: CROWD_COLOURS[Math.floor(random() * CROWD_COLOURS.length)],
      phase: random() * Math.PI * 2,
      size: 2.5 + random() * 2.5,
    });
  }
  return crowd;
}

export function createWorld(random) {
  const players = [];
  for (const team of ['ember', 'azure']) {
    for (let i = 0; i < 5; i += 1) players.push(makePlayer(team, i, random));
  }
  const state = {
    mode: 'kickoff',
    modeTimer: KICKOFF_FREEZE,
    time: 0,
    score: { ember: 0, azure: 0 },
    scorers: [],
    goalTeam: null,
    goalScorer: null,
    players,
    ball: {
      x: CENTRE.x, y: CENTRE.y, z: 0, vx: 0, vy: 0, vz: 0,
      carrier: null, freeTimer: 0, trail: [],
    },
    crowd: makeCrowd(random),
    confetti: [],
    excitement: 0,
  };

  /** Events the AI's own kicks raised during this step, collected by step(). */
  let aiEvents = 0;

  // The AI shoots and passes through these, so a kick it makes sounds and scores
  // exactly like a human kick.
  state.shoot = (player, angle, power) => {
    aiEvents |= shootBall(player, angle, power);
    state.ball.lastTouch = player;
  };
  state.pass = (player, dir) => {
    const events = passBall(player, dir);
    if (events) state.ball.lastTouch = player;
    aiEvents |= events;
  };

  function reset() {
    state.mode = 'kickoff';
    state.modeTimer = KICKOFF_FREEZE;
    state.time = 0;
    state.score = { ember: 0, azure: 0 };
    state.scorers = [];
    state.goalTeam = null;
    state.goalScorer = null;
    state.confetti = [];
    state.excitement = 0;
    for (const player of players) {
      const home = homeSpot(player.team, player.index);
      player.x = home.x;
      player.y = home.y;
      player.vx = 0;
      player.vy = 0;
      player.fx = player.team === 'ember' ? 1 : -1;
      player.fy = 0;
      player.homeX = home.x;
      player.homeY = home.y;
      player.stamina = 100;
      player.tackle = 0;
      player.hold = 0;
      player.receiveTimer = 0;
      player.react = 0;
      player.diving = false;
      player.controlled = false;
    }
    state.ball.x = CENTRE.x;
    state.ball.y = CENTRE.y;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.carrier = null;
    state.ball.freeTimer = 0;
    state.ball.trail = [];
    kickoff('azure');
  }

  /** Line the teams up and give the conceding side the ball at the centre spot. */
  function kickoff(concedingTeam) {
    for (const player of players) {
      const home = homeSpot(player.team, player.index);
      // The kick-off taker stands on the spot; everyone else takes their home spot.
      if (player.team === concedingTeam && player.role === 'FW') {
        player.x = CENTRE.x + (concedingTeam === 'ember' ? -22 : 22);
        player.y = CENTRE.y;
      } else {
        player.x = home.x;
        player.y = home.y;
      }
      player.vx = 0;
      player.vy = 0;
      player.tackle = 0;
      player.hold = 0;
      player.receiveTimer = 0;
    }
    state.ball.x = CENTRE.x;
    state.ball.y = CENTRE.y;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.freeTimer = 0;
    state.ball.trail = [];
    state.ball.carrier = players.find(
      (p) => p.team === concedingTeam && p.role === 'FW',
    ) ?? null;
    state.mode = 'kickoff';
    state.modeTimer = KICKOFF_FREEZE;
  }

  function goalLineY() {
    return CENTRE.y;
  }

  function minuteLabel() {
    const minutes = Math.min(90, Math.floor((state.time / MATCH_SECONDS) * 90));
    return `${minutes}'`;
  }

  function spawnConfetti(x, y) {
    state.confetti = [];
    for (let i = 0; i < CONFETTI_COUNT; i += 1) {
      state.confetti.push({
        x: x + (random() - 0.5) * 120,
        y: y + (random() - 0.5) * 60,
        vx: (random() - 0.5) * 260,
        vy: -40 - random() * 220,
        rot: random() * Math.PI * 2,
        vr: (random() - 0.5) * 12,
        colour: PALETTE.confetti[Math.floor(random() * PALETTE.confetti.length)],
        size: 4 + random() * 5,
        life: 1.6 + random() * 1.4,
      });
    }
  }

  function scoreGoal(team, scorer) {
    state.score[team] += 1;
    state.goalTeam = team;
    state.goalScorer = scorer;
    state.scorers.push({ team, name: scorer.name, number: scorer.number, minute: minuteLabel() });
    state.mode = 'goal';
    state.modeTimer = GOAL_CELEBRATION;
    state.excitement = 1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    const gx = team === 'ember' ? PITCH.x + PITCH.width + 10 : PITCH.x - 10;
    spawnConfetti(gx, CENTRE.y);
  }

  /** Shoot the ball from `player` along `angle` with `power` 0..1. */
  function shootBall(player, angle, power) {
    const ball = state.ball;
    const speed = BALL.shotMinSpeed + (BALL.shotMaxSpeed - BALL.shotMinSpeed) * power;
    ball.carrier = null;
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.vz = 30 + BALL.shotLift * power;
    ball.freeTimer = 0.3;
    ball.trail = [];
    player.receiveTimer = 0.4;
    return EVENT_KICK;
  }

  /** Pass to the teammate best aligned with `dir`; returns EVENT_PASS or 0. */
  function passBall(player, dir) {
    const mates = players.filter((p) => p.team === player.team && p !== player);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const dx = mate.x - player.x;
      const dy = mate.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      const align = (dx * dir.x + dy * dir.y) / dist;
      const score = align * 2 - dist * 0.0012 - (mate.role === 'GK' ? 0.8 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best || bestScore < -0.4) return 0;
    const ball = state.ball;
    const lead = 0.28;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    ball.carrier = null;
    ball.vx = (dx / dist) * BALL.passSpeed;
    ball.vy = (dy / dist) * BALL.passSpeed;
    ball.vz = 34;
    ball.freeTimer = 0.22;
    ball.trail = [];
    player.receiveTimer = 0.4;
    best.receiveTimer = 0.1;
    return EVENT_PASS;
  }

  function updateControl() {
    const ball = state.ball;
    let controlled = null;
    if (ball.carrier && ball.carrier.team === 'ember') {
      controlled = ball.carrier;
    } else {
      let bestDist = Infinity;
      for (const player of players) {
        if (player.team !== 'ember') continue;
        const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
        if (dist < bestDist) {
          bestDist = dist;
          controlled = player;
        }
      }
    }
    for (const player of players) player.controlled = player === controlled;
    return controlled;
  }

  function steerPlayer(player, dt, tx, ty, speedScale, sprinting) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    let wantX = 0;
    let wantY = 0;
    if (dist > 6) {
      wantX = (dx / dist) * PLAYER.speed * speedScale;
      wantY = (dy / dist) * PLAYER.speed * speedScale;
    }
    if (sprinting && player.stamina > 1) {
      wantX *= PLAYER.sprintMultiplier;
      wantY *= PLAYER.sprintMultiplier;
    }
    const rate = Math.min(1, PLAYER.acceleration * dt / PLAYER.speed);
    player.vx += (wantX - player.vx) * rate;
    player.vy += (wantY - player.vy) * rate;
    const speed = Math.hypot(player.vx, player.vy);
    const max = PLAYER.speed * (sprinting && player.stamina > 1 ? PLAYER.sprintMultiplier : 1.15);
    if (speed > max) {
      player.vx = (player.vx / speed) * max;
      player.vy = (player.vy / speed) * max;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = clamp(player.x, PITCH.x + 6, PITCH.x + PITCH.width - 6);
    player.y = clamp(player.y, PITCH.y + 6, PITCH.y + PITCH.height - 6);
    if (speed > 24) {
      player.fx = player.vx / speed;
      player.fy = player.vy / speed;
    }
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.freeTimer > 0) ball.freeTimer -= dt;
    if (ball.carrier) {
      const carrier = ball.carrier;
      const reach = 18;
      ball.x = carrier.x + carrier.fx * reach;
      ball.y = carrier.y + carrier.fy * reach;
      ball.z = 0;
      ball.vx = carrier.vx;
      ball.vy = carrier.vy;
      ball.vz = 0;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Gravity only while the ball is up or rising; the ground stops it, with a
    // bounce while it still has pace. z never goes below the grass.
    if (ball.z > 0 || ball.vz > 0) ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z < 0) {
      ball.z = 0;
      ball.vz = ball.vz < -70 ? -ball.vz * 0.42 : 0;
    }
    const drag = Math.exp(-BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed && ball.z === 0) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Motion trail for fast balls, so a shot reads at speed.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 420) {
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 7) ball.trail.shift();
    } else if (ball.trail.length > 0) {
      ball.trail.shift();
    }

    const leftLine = PITCH.x;
    const rightLine = PITCH.x + PITCH.width;
    const inMouth = Math.abs(ball.y - goalLineY()) < GOAL.halfHeight;
    // A goal: across the line, inside the mouth, under the bar.
    if (ball.x - BALL.radius < leftLine && inMouth && ball.z < GOAL.crossbar && ball.vx < 0) {
      const scorer = ball.lastTouch;
      scoreGoal('azure', scorer ?? players[8]);
      return;
    }
    if (ball.x + BALL.radius > rightLine && inMouth && ball.z < GOAL.crossbar && ball.vx > 0) {
      const scorer = ball.lastTouch;
      scoreGoal('ember', scorer ?? players[4]);
      return;
    }
    // The net holds a ball that is already a goal; the boards bounce the rest.
    if (ball.x < leftLine - GOAL.depth || ball.x > rightLine + GOAL.depth) {
      ball.vx = -ball.vx * 0.5;
      ball.x = clamp(ball.x, leftLine - GOAL.depth + BALL.radius, rightLine + GOAL.depth - BALL.radius);
    } else if (ball.x - BALL.radius < leftLine && !inMouth) {
      ball.x = leftLine + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
    } else if (ball.x + BALL.radius > rightLine && !inMouth) {
      ball.x = rightLine - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    } else if (ball.x - BALL.radius < leftLine && inMouth && ball.z >= GOAL.crossbar) {
      ball.x = leftLine + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.5;
    } else if (ball.x + BALL.radius > rightLine && inMouth && ball.z >= GOAL.crossbar) {
      ball.x = rightLine - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.5;
    }
    if (ball.y - BALL.radius < PITCH.y) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    } else if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
  }

  function stepPickups(dt) {
    const ball = state.ball;
    if (ball.carrier || ball.freeTimer > 0 || ball.z > BALL.trapHeight) return;
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    let best = null;
    let bestDist = PLAYER.pickupRadius;
    for (const player of players) {
      if (player.receiveTimer > 0) continue;
      // A hard shot can only be smothered if it comes right at the keeper.
      const radius = player.role === 'GK' && ballSpeed > 520 ? KEEPER.fastTrapRadius : PLAYER.pickupRadius;
      const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (dist < radius && dist < bestDist) {
        bestDist = dist;
        best = player;
      }
    }
    if (!best) return;
    let events = 0;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (best.role === 'GK' && speed > 480) {
      // A diving save: the keeper smothers a hard shot.
      events |= EVENT_SAVE;
    }
    ball.carrier = best;
    ball.lastTouch = best;
    best.hold = 0;
    best.tackle = 0;
    return events;
  }

  function stepTackles(dt) {
    const ball = state.ball;
    const carrier = ball.carrier;
    if (!carrier || ball.z > 0) return 0;
    if (carrier.receiveTimer > 0) return 0;
    for (const player of players) {
      if (player.team === carrier.team) continue;
      const dist = Math.hypot(player.x - carrier.x, player.y - carrier.y);
      if (dist < 19) {
        player.tackle += dt * (player.controlled ? 1.5 : 1);
        if (player.tackle >= PLAYER.tackleTime) {
          player.tackle = 0;
          ball.carrier = null;
          ball.lastTouch = player;
          const angle = random() * Math.PI * 2;
          ball.vx = Math.cos(angle) * 300;
          ball.vy = Math.sin(angle) * 300;
          ball.vz = 130;
          ball.freeTimer = 0.35;
          carrier.receiveTimer = 0.5;
          return EVENT_KICK;
        }
      } else {
        player.tackle = Math.max(0, player.tackle - dt * 2);
      }
    }
    return 0;
  }

  /**
   * One fixed step. `control` is the human's input for this step:
   * { move:{x,y}, sprint, shoot:{angle,power}|null, pass:boolean, passDir:{x,y} }.
   * Returns EVENT_* flags.
   */
  function step(dt, control) {
    let events = 0;
    aiEvents = 0;
    const ball = state.ball;

    if (state.mode === 'goal') {
      state.modeTimer -= dt;
      state.excitement = Math.max(0, state.excitement - dt * 0.45);
      updateConfetti(dt);
      if (state.modeTimer <= 0) {
        kickoff(state.goalTeam === 'ember' ? 'azure' : 'ember');
        events |= EVENT_WHISTLE;
      }
      return events;
    }
    if (state.mode === 'over') {
      state.excitement = Math.max(0, state.excitement - dt * 0.3);
      updateConfetti(dt);
      return events;
    }
    if (state.mode === 'kickoff') {
      state.modeTimer -= dt;
      updateControl();
      if (state.modeTimer <= 0) {
        state.mode = 'play';
        events |= EVENT_WHISTLE;
      }
      // Players hold their kick-off spots until the whistle.
      updateConfetti(dt);
      return events;
    }

    // Play: the clock runs, and only here.
    state.time += dt;
    if (state.time >= MATCH_SECONDS) {
      state.time = MATCH_SECONDS;
      state.mode = 'over';
      state.ball.carrier = null;
      return events | EVENT_FULLTIME;
    }
    state.excitement = Math.max(0, state.excitement - dt * 0.12);

    const controlled = updateControl();

    // Human control: steer, sprint on stamina, shoot and pass.
    if (controlled) {
      const sprinting = control.sprint && controlled.stamina > 1 &&
        (control.move.x !== 0 || control.move.y !== 0);
      const speedScale = ball.carrier === controlled ? PLAYER.dribbleMultiplier : 1;
      const tx = controlled.x + control.move.x * 60;
      const ty = controlled.y + control.move.y * 60;
      steerPlayer(controlled, dt, tx, ty, speedScale, sprinting);
      if (sprinting) {
        controlled.stamina = Math.max(0, controlled.stamina - PLAYER.staminaDrain * dt);
      } else if (control.move.x === 0 && control.move.y === 0) {
        controlled.stamina = Math.min(100, controlled.stamina + PLAYER.staminaRegen * dt);
      } else {
        controlled.stamina = Math.min(100, controlled.stamina + PLAYER.staminaRegenMoving * dt);
      }
      if (control.shoot && ball.carrier === controlled) {
        events |= shootBall(controlled, control.shoot.angle, control.shoot.power);
        ball.lastTouch = controlled;
      } else if (control.pass && ball.carrier === controlled) {
        const dir = control.passDir.x !== 0 || control.passDir.y !== 0
          ? control.passDir
          : { x: controlled.fx, y: controlled.fy };
        events |= passBall(controlled, dir);
        if (events & EVENT_PASS) ball.lastTouch = controlled;
      }
    }

    // Everyone else plays their AI; the keeper punts when he holds the ball too long.
    updateTeamAI(state, dt, random, steerPlayer);
    for (const player of players) {
      if (player.role === 'GK' && ball.carrier === player) {
        player.hold += dt;
        if (player.hold > 0.7) {
          player.hold = 0;
          const dir = { x: player.team === 'ember' ? 1 : -1, y: (random() - 0.5) * 0.8 };
          const len = Math.hypot(dir.x, dir.y);
          events |= passBall(player, { x: dir.x / len, y: dir.y / len });
        }
      }
      if (player.receiveTimer > 0) player.receiveTimer -= dt;
    }

    stepBall(dt);
    if (state.mode === 'goal') return events | EVENT_GOAL | aiEvents;
    const pickupEvents = stepPickups(dt) ?? 0;
    events |= pickupEvents;
    events |= stepTackles(dt);
    events |= aiEvents;

    updateConfetti(dt);
    return events;
  }

  function updateConfetti(dt) {
    for (const piece of state.confetti) {
      piece.vy += 320 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rot += piece.vr * dt;
      piece.life -= dt;
    }
    state.confetti = state.confetti.filter((p) => p.life > 0 && p.y < 720);
  }

  reset();
  return {
    state, reset, step, kickoff, shootBall, passBall, updateControl,
    /** "67'" style minute for the current clock. */
    minuteLabel,
    /** Match minutes 0..90 as a float, for the scoreboard. */
    matchMinutes() {
      return (state.time / MATCH_SECONDS) * 90;
    },
  };
}
