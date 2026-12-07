// Boot, fixed-timestep 60Hz loop, audio/UI bindings, and screenshot mode entry.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudioEngine } from './audio.js';
import { ACT_CONFIRM, ACT_MUTE, ACT_PAUSE, createInput } from './input.js';
import {
  createMatchWorld,
  EVT_GOAL,
  EVT_KICK,
  EVT_NET,
  EVT_PASS,
  EVT_POST,
  EVT_TACKLE,
  EVT_WHISTLE_FULLTIME,
  EVT_WHISTLE_KICKOFF,
  PHASE_FULLTIME,
  PHASE_PAUSED,
  PHASE_PLAYING,
  PHASE_TITLE,
} from './match.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME_DT = 0.25;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

const world = createMatchWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudioEngine();

function announce(msg) {
  statusEl.textContent = msg;
}

function runShotMode(name) {
  stageShot(name, world);
  let frames = 0;
  function paint() {
    renderer.draw(world.state, false);
    frames += 1;
    if (frames < 2) {
      requestAnimationFrame(paint);
    } else {
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runInteractiveGame() {
  const input = createInput(canvas, renderer.clientToStage);
  let accumulator = 0;
  let lastTime = performance.now();

  function handleSoundEvents(events) {
    if (events & EVT_KICK) audio.playKick(0.85);
    if (events & EVT_PASS) audio.playPass();
    if (events & EVT_TACKLE) audio.playTackle();
    if (events & EVT_POST) audio.playPostHit();
    if (events & EVT_NET) audio.playNetSwish();
    if (events & EVT_WHISTLE_KICKOFF) audio.playWhistle('kickoff');
    if (events & EVT_WHISTLE_FULLTIME) {
      audio.playWhistle('fulltime');
      audio.playCrowdRoar(0.8);
      announce(`Full time. Solaris ${world.state.score[0]}, Nebula ${world.state.score[1]}.`);
    }
    if (events & EVT_GOAL) {
      audio.playWhistle('goal');
      audio.playCrowdRoar(1.0);
      announce(`Goal! Solaris ${world.state.score[0]}, Nebula ${world.state.score[1]}.`);
    }
  }

  function startOrRestart() {
    audio.unlock();
    world.resetMatch(true);
    accumulator = 0;
    announce('Kick off! Solaris FC versus Nebula United.');
  }

  function processUiClicks(clicks) {
    for (const click of clicks) {
      const btn = renderer.hitButton(click.x, click.y);
      if (!btn) continue;
      input.cancelMouseCharge();
      audio.unlock();
      if (btn === 'start' || btn === 'playAgain' || btn === 'restart') {
        startOrRestart();
        return true;
      }
      if (btn === 'resume' && world.state.phase === PHASE_PAUSED) {
        world.state.phase = PHASE_PLAYING;
        announce('Match resumed.');
        return true;
      }
      if (btn === 'pause') {
        if (world.state.phase === PHASE_PLAYING) {
          world.state.phase = PHASE_PAUSED;
          announce('Match paused.');
        } else if (world.state.phase === PHASE_PAUSED) {
          world.state.phase = PHASE_PLAYING;
          announce('Match resumed.');
        }
        return true;
      }
      if (btn === 'mute') {
        const muted = audio.toggleMute();
        announce(muted ? 'Sound muted.' : 'Sound enabled.');
        return true;
      }
    }
    return false;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - lastTime) / 1000, MAX_FRAME_DT);
    lastTime = now;
    accumulator += dt;

    const inputState = input.takeState();

    if (inputState.actions & ACT_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound enabled.');
    }

    const clickedButton = processUiClicks(inputState.clicks);

    if (!clickedButton) {
      if (
        (inputState.actions & ACT_CONFIRM) &&
        (world.state.phase === PHASE_TITLE || world.state.phase === PHASE_FULLTIME)
      ) {
        startOrRestart();
      } else if (inputState.actions & ACT_PAUSE) {
        if (world.state.phase === PHASE_PLAYING) {
          world.state.phase = PHASE_PAUSED;
          announce('Match paused.');
        } else if (world.state.phase === PHASE_PAUSED) {
          world.state.phase = PHASE_PLAYING;
          announce('Match resumed.');
        }
      }
    }

    let firstStep = true;
    while (accumulator >= STEP) {
      const stepInput = firstStep
        ? inputState
        : {
            ...inputState,
            actions: 0,
            clicks: [],
          };
      const events = world.step(STEP, stepInput, false);
      handleSoundEvents(events);
      firstStep = false;
      accumulator -= STEP;
    }

    renderer.draw(world.state, audio.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.phase === PHASE_PLAYING) {
      world.state.phase = PHASE_PAUSED;
      announce('Match paused.');
    }
  });

  // Expose lightweight read-only telemetry for automated browser verification.
  window.__floodlightState = () => ({
    phase: world.state.phase,
    clock: Number(world.state.clock.toFixed(2)),
    score: [...world.state.score],
    ball: {
      x: Math.round(world.state.ball.x),
      y: Math.round(world.state.ball.y),
      z: Math.round(world.state.ball.z),
      ownerId: world.state.ball.ownerId,
    },
    controlled: {
      id: world.state.controlledId,
      x: Math.round(world.state.players[world.state.controlledId].x),
      y: Math.round(world.state.players[world.state.controlledId].y),
      stamina: Math.round(world.state.players[world.state.controlledId].stamina),
    },
    stats: world.state.stats,
  });

  announce('Floodlight Five ready. Press Space or click Kick Off to start.');
  requestAnimationFrame(frame);
}

if (shotName) runShotMode(shotName);
else runInteractiveGame();
