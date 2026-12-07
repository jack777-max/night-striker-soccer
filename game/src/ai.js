// Team AI: every player the human does not control. One brain for both sides, so the
// match stays fair: the nearest outfield player presses the ball, the rest hold a
// formation that slides with the ball, forwards make runs when their team has it, and
// the goalkeeper guards his line and dives at hard shots.

import { BALL, GOAL, KEEPER, PITCH, PLAYER } from './config.js';

const CENTRE_Y = PITCH.y + PITCH.height / 2;

/** Where a team's goal is: the line its keeper guards. */
function ownGoalX(team) {
  return team === 'ember' ? PITCH.x : PITCH.x + PITCH.width;
}

function opponentGoalX(team) {
  return team === 'ember' ? PITCH.x + PITCH.width : PITCH.x;
}

/** A keeper's spot on his line, tracking the ball's height up the pitch. */
function keeperSpot(player, ball) {
  const goalX = ownGoalX(player.team);
  const inward = player.team === 'ember' ? 26 : -26;
  const t = (ball.y - PITCH.y) / PITCH.height;
  return { x: goalX + inward, y: PITCH.y + PITCH.height * (0.5 + (t - 0.5) * 0.45) };
}

/**
 * Steer every non-controlled player. `steer` is the world's movement helper
 * (player, dt, targetX, targetY, speedScale, sprinting). The ball carrier on the
 * AI side is steered here too: dribble at goal, shoot in range, pass when pressed.
 */
export function updateTeamAI(state, dt, random, steer) {
  const ball = state.ball;
  const carrier = ball.carrier;

  for (const player of state.players) {
    if (player.controlled) continue;
    const isKeeper = player.role === 'GK';
    const myGoal = ownGoalX(player.team);
    const theirGoal = opponentGoalX(player.team);

    // The keeper: hold the line, dive across it when a shot is coming in.
    if (isKeeper) {
      const spot = keeperSpot(player, ball);
      let speed = 0.9;
      let tx = spot.x;
      let ty = spot.y;
      const ballComing = !carrier && ball.z < BALL.trapHeight &&
        ((player.team === 'ember' && ball.vx < -260 && ball.x < PITCH.x + 320) ||
         (player.team === 'azure' && ball.vx > 260 && ball.x > PITCH.x + PITCH.width - 320));
      if (ballComing) {
        if (!player.diving) {
          // First sight of the shot: a beat of reaction time, then commit to
          // the dive. A well placed shot beats a dive to the wrong corner.
          if (player.react <= 0) player.react = KEEPER.reaction;
          player.react -= dt;
          if (player.react > 0) {
            steer(player, dt, spot.x, spot.y, 0.9, false);
            continue;
          }
          player.diving = true;
          player.diveError = (random() - 0.5) * 48;
        }
        const timeToLine = Math.abs((myGoal - ball.x) / (ball.vx || 1));
        const crossY = ball.y + ball.vy * timeToLine + player.diveError;
        tx = myGoal + (player.team === 'ember' ? 14 : -14);
        ty = Math.max(PITCH.y + 30, Math.min(PITCH.y + PITCH.height - 30, crossY));
        speed = KEEPER.diveSpeed;
      } else {
        player.diving = false;
        player.react = 0;
        player.diveError = 0;
      }
      if (ballComing) {
        steer(player, dt, tx, ty, speed, false);
        continue;
      }
      if (!carrier && Math.hypot(player.x - ball.x, player.y - ball.y) < 90 &&
                 ball.z < BALL.trapHeight) {
        // A loose ball near the box: come and claim it.
        tx = ball.x;
        ty = ball.y;
        speed = 1.2;
      }
      steer(player, dt, tx, ty, speed, false);
      continue;
    }

    // With the ball: drive at goal, shoot from range, pass when crowded.
    if (carrier === player) {
      const distToGoal = Math.hypot(theirGoal - player.x, CENTRE_Y - player.y);
      const pressers = state.players.filter(
        (p) => p.team !== player.team &&
          Math.hypot(p.x - player.x, p.y - player.y) < 60,
      ).length;
      const goalDir = {
        x: theirGoal - player.x,
        y: CENTRE_Y - player.y + (random() - 0.5) * 40,
      };
      const len = Math.hypot(goalDir.x, goalDir.y) || 1;
      if (distToGoal < 280 && random() < dt * 0.45) {
        // Shoot: aim for the far post, with lift.
        const farPost = CENTRE_Y + (player.y < CENTRE_Y ? GOAL.halfHeight - 14 : -(GOAL.halfHeight - 14));
        const angle = Math.atan2(farPost - player.y, theirGoal - player.x);
        const power = Math.min(1, 0.45 + (330 - distToGoal) / 600);
        shootFromAI(state, player, angle, power);
      } else if (pressers >= 2 && random() < dt * 2.2) {
        passFromAI(state, player, { x: goalDir.x / len, y: goalDir.y / len });
      } else {
        const runX = player.x + (goalDir.x / len) * 70;
        const runY = player.y + (goalDir.y / len) * 70;
        steer(player, dt, runX, runY, PLAYER.dribbleMultiplier, pressers === 0);
      }
      continue;
    }

    // Without the ball: the two nearest outfield players press, the rest hold shape.
    const myTeam = state.players.filter((p) => p.team === player.team && p.role !== 'GK');
    const sorted = [...myTeam].sort(
      (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y),
    );
    const pressers = sorted.slice(0, 2);
    const weHaveIt = carrier && carrier.team === player.team;
    if (pressers.includes(player) && !weHaveIt) {
      // Press: chase the carrier (or the loose ball) at full tilt.
      const target = carrier ?? ball;
      const speed = player === pressers[0] ? 1.02 : 0.95;
      steer(player, dt, target.x, target.y, speed, true);
      continue;
    }

    // Hold a home spot that slides toward the ball, so the team keeps its shape.
    const slide = 0.38;
    const shiftX = (ball.x - (PITCH.x + PITCH.width / 2)) * slide;
    let tx = player.homeX + shiftX * (player.team === 'ember' ? 1 : 1);
    let ty = player.homeY + (ball.y - CENTRE_Y) * 0.3;
    if (weHaveIt && player.role === 'FW') {
      // A forward run: stretch toward the opponent's goal when we attack.
      tx = player.homeX + (theirGoal - player.homeX) * 0.22;
      ty = player.homeY + (ball.y - CENTRE_Y) * 0.45;
    }
    if (!weHaveIt && player.role === 'FW') {
      // Drop goal-side when defending, so the press has cover behind it.
      tx = player.homeX - (theirGoal - player.homeX) * 0.08;
    }
    tx = Math.max(PITCH.x + 10, Math.min(PITCH.x + PITCH.width - 10, tx));
    ty = Math.max(PITCH.y + 10, Math.min(PITCH.y + PITCH.height - 10, ty));
    steer(player, dt, tx, ty, 0.85, false);
  }
}

// The AI shoots and passes through the world's own ball helpers, reached off the
// state so ai.js never duplicates the physics. They are attached by world.js.
function shootFromAI(state, player, angle, power) {
  if (typeof state.shoot === 'function') state.shoot(player, angle, power);
}

function passFromAI(state, player, dir) {
  if (typeof state.pass === 'function') state.pass(player, dir);
}
