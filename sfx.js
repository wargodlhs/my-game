/* 효과음: Web Audio로 직접 만든 소리 (파일 없이 재생)
 * 일반 스크립트라서 index.html을 더블클릭(file://)해도 동작합니다. */
(function () {
  'use strict';

  var MUTE_KEY = 'maegam-cleanup:muted';
  var ctx = null;
  var master = null;
  var noiseBuffer = null;
  var muted = false;

  try {
    muted = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch (e) {
    muted = false;
  }

  function ensure() {
    if (!ctx) {
      var AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      ctx = new AudioContextClass();
      master = ctx.createGain();
      master.gain.value = 0.8;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function getNoiseBuffer(c) {
    if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) return noiseBuffer;
    var length = Math.floor(c.sampleRate * 0.6);
    var buffer = c.createBuffer(1, length, c.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffer = buffer;
    return buffer;
  }

  function playTone(c, dest, o) {
    var osc = c.createOscillator();
    var env = c.createGain();
    var attack = o.attack === undefined ? 0.008 : o.attack;
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, o.start);
    if (o.endFreq !== undefined && o.endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.endFreq), o.start + o.duration);
    }
    env.gain.setValueAtTime(0.0001, o.start);
    env.gain.linearRampToValueAtTime(o.gain, o.start + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, o.start + o.duration);
    osc.connect(env);
    env.connect(dest);
    osc.start(o.start);
    osc.stop(o.start + o.duration + 0.02);
  }

  function playFilteredNoise(c, dest, o) {
    var src = c.createBufferSource();
    var filter = c.createBiquadFilter();
    var env = c.createGain();
    var attack = o.attack === undefined ? 0.005 : o.attack;
    src.buffer = getNoiseBuffer(c);
    filter.type = o.filterType || 'bandpass';
    filter.frequency.setValueAtTime(o.freq, o.start);
    filter.Q.setValueAtTime(o.q, o.start);
    env.gain.setValueAtTime(0.0001, o.start);
    env.gain.linearRampToValueAtTime(o.gain, o.start + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, o.start + o.duration);
    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    src.start(o.start);
    src.stop(o.start + o.duration + 0.02);
  }

  /* type: scratch(카운트다운), clear(정답), hazard(오답), item(분실물), fanfare(최고 기록) */
  function play(type) {
    if (muted) return;
    var c = ensure();
    if (!c || !master) return;
    var now = c.currentTime;

    if (type === 'scratch') {
      playFilteredNoise(c, master, { start: now, duration: 0.04, filterType: 'bandpass', freq: 650, q: 1.0, gain: 0.03 });
    } else if (type === 'hazard') {
      playTone(c, master, { type: 'sawtooth', freq: 185, endFreq: 95, start: now, duration: 0.13, gain: 0.17, attack: 0.003 });
      playTone(c, master, { type: 'square', freq: 145, endFreq: 76, start: now + 0.09, duration: 0.16, gain: 0.14, attack: 0.003 });
    } else if (type === 'clear') {
      playTone(c, master, { type: 'sine', freq: 587.33, endFreq: 880, start: now, duration: 0.14, gain: 0.1, attack: 0.004 });
    } else if (type === 'item') {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, idx) {
        playTone(c, master, { type: 'triangle', freq: freq, start: now + idx * 0.05, duration: 0.22, gain: 0.15, attack: 0.004 });
      });
    } else if (type === 'fanfare') {
      [440, 554.37, 659.25, 880].forEach(function (freq, idx) {
        playTone(c, master, { type: 'sine', freq: freq, start: now + idx * 0.09, duration: 0.3, gain: 0.14, attack: 0.005 });
      });
    }
  }

  function setMuted(value) {
    muted = Boolean(value);
    try {
      window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch (e) {
      /* 저장할 수 없어도 소리 끄기는 이번 방문 동안 유지됩니다. */
    }
    return muted;
  }

  window.Sfx = {
    unlock: ensure,
    play: play,
    isMuted: function () { return muted; },
    toggleMute: function () { return setMuted(!muted); }
  };
})();
