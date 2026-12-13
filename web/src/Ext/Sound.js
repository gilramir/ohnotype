// Sound's externs: short sounds made with the Web Audio API.

var context = null;

function audio() {
  if (context === null) {
    var Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) {
      return null;
    }
    context = new Context();
  }
  if (context.state === "suspended") {
    context.resume();
  }
  return context;
}

// A tone gliding from one frequency to another, fading out.
function tone(c, type, from, to, seconds, volume, delay) {
  var start = c.currentTime + (delay || 0);
  var osc = c.createOscillator();
  var gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

// A burst of noise through a filter: low-pass for explosions, high-pass for
// the music's hi-hat. It starts after delay seconds, into dest (the speakers
// unless given).
function noise(c, seconds, volume, cutoff, delay, dest, type) {
  var length = Math.floor(c.sampleRate * seconds);
  var buffer = c.createBuffer(1, length, c.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  var source = c.createBufferSource();
  var filter = c.createBiquadFilter();
  var gain = c.createGain();
  source.buffer = buffer;
  filter.type = type || "lowpass";
  filter.frequency.value = cutoff;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(dest || c.destination);
  source.start(c.currentTime + (delay || 0));
}

// A shaped gain: a quick rise to peak, then a fall to silence at the end.
function envelope(c, t, peak, attack, length) {
  var g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  g.connect(c.destination);
  return g;
}

// An oscillator gliding from one frequency to another over its length.
function glide(c, type, from, to, t, length) {
  var o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  o.start(t);
  o.stop(t + length + 0.05);
  return o;
}

// The lasers, one picked at random for each shot so they do not tire: a
// classic pew, a phaser, a zap, a ray gun, a blaster and a bloop. Each gives
// its length, for the enemy's end to follow it.
var LASERS = [
  function pew(c, t) {
    var length = 0.23;
    glide(c, "square", 1800, 260, t, length).connect(envelope(c, t, 0.2, 0.003, length));
    return length;
  },
  function phaser(c, t) {
    var length = 0.4;
    var f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 8;
    f.frequency.setValueAtTime(4000, t);
    f.frequency.exponentialRampToValueAtTime(300, t + length);
    f.connect(envelope(c, t, 0.45, 0.005, length));
    glide(c, "sawtooth", 900, 160, t, length).connect(f);
    glide(c, "sawtooth", 905, 163, t, length).connect(f);
    return length;
  },
  function zap(c, t) {
    var length = 0.3;
    var carrier = glide(c, "sine", 1300, 180, t, length);
    var mod = glide(c, "sine", 3300, 450, t, length);
    var depth = c.createGain();
    depth.gain.setValueAtTime(2200, t);
    depth.gain.exponentialRampToValueAtTime(30, t + length);
    mod.connect(depth).connect(carrier.frequency);
    carrier.connect(envelope(c, t, 0.26, 0.002, length));
    return length;
  },
  function rayGun(c, t) {
    var length = 0.42;
    var o = glide(c, "triangle", 1600, 380, t, length);
    var lfo = c.createOscillator();
    var depth = c.createGain();
    lfo.frequency.value = 32;
    depth.gain.value = 260;
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + length + 0.05);
    o.connect(envelope(c, t, 0.3, 0.004, length));
    return length;
  },
  function blaster(c, t) {
    var length = 0.27;
    noise(c, 0.03, 0.22, 2500, t - c.currentTime, null, "highpass");
    var g = envelope(c, t, 0.16, 0.002, length);
    glide(c, "square", 700, 110, t, length).connect(g);
    glide(c, "square", 712, 104, t, length).connect(g);
    return length;
  },
  function bloop(c, t) {
    var length = 0.22;
    glide(c, "sine", 500, 1400, t, length).connect(envelope(c, t, 0.32, 0.01, length));
    return length;
  },
];

function laser(c) {
  return LASERS[Math.floor(Math.random() * LASERS.length)](c, c.currentTime + 0.005);
}

// An enemy blowing up, once the beam reaches it: a soft, deep puff.
function pop(c, delay) {
  noise(c, 0.3, 0.16, 700, delay);
  tone(c, "sine", 180, 50, 0.25, 0.12, delay);
}

// Something hitting a shield: a deep boom, a metallic clang of tones that
// don't agree, a long rumble of noise and a crackle on top.
function crash(c) {
  tone(c, "sine", 140, 32, 0.7, 0.35);
  [431, 617, 893, 1291].forEach(function (f, i) {
    tone(c, i % 2 ? "square" : "triangle", f, f * 0.94, 0.45 - i * 0.06, 0.05);
  });
  noise(c, 0.9, 0.42, 1400);
  noise(c, 0.25, 0.12, 3500, 0.02, null, "highpass");
}

var SOUNDS = {
  key: function (c) {
    tone(c, "square", 1200, 1100, 0.025, 0.025);
  },
  miss: function (c) {
    tone(c, "sawtooth", 150, 110, 0.14, 0.07);
  },
  shot: function (c) {
    pop(c, laser(c) * 0.8);
  },
  // a word let go: a soft blip falling away, quieter than a miss
  release: function (c) {
    tone(c, "sine", 700, 350, 0.12, 0.05);
  },
  shield: function (c) {
    crash(c);
  },
  lose: function (c) {
    crash(c);
    tone(c, "sawtooth", 240, 35, 1.4, 0.12, 0.15);
    noise(c, 1.4, 0.3, 400, 0.15);
  },
  win: function (c) {
    [523, 659, 784, 1047].forEach(function (f, i) {
      tone(c, "triangle", f, f * 1.01, 0.18, 0.1, i * 0.12);
    });
  },
};

// Danger, as it nears: an alarm for the enemy nearest a shield, and a
// warble for the UFOs on the board. Each is a nearness from 0 (just come) to
// 1 (at the shield), or below 0 for none; the game sends them as they change.
// The alarm is a two-tone siren from a little past halfway, and a rising
// whoop from four-fifths of the way, each faster the closer it is. The warble is one
// voice however many UFOs there are, louder and faster as the nearest comes.
var danger = { alarm: -1, ufo: -1, timer: null, warble: null };
var SIREN_FROM = 0.55;
var WHOOP_FROM = 0.8;

function alarmBeat() {
  danger.timer = null;
  var n = danger.alarm;
  if (n < SIREN_FROM) {
    return;
  }
  var c = audio();
  if (c === null) {
    return;
  }
  var t = c.currentTime + 0.01;
  var period;
  if (n < WHOOP_FROM) {
    var near = (n - SIREN_FROM) / (WHOOP_FROM - SIREN_FROM);
    [[960, 0], [740, 0.22]].forEach(function (pair) {
      glide(c, "square", pair[0], pair[0], t + pair[1], 0.2).connect(envelope(c, t + pair[1], 0.05 + 0.04 * near, 0.01, 0.2));
    });
    period = 0.9 - 0.3 * near;
  } else {
    var close = (n - WHOOP_FROM) / (1 - WHOOP_FROM);
    var lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2000;
    lp.connect(envelope(c, t, 0.1 + 0.06 * close, 0.05, 0.5));
    glide(c, "sawtooth", 260, 820, t, 0.5).connect(lp);
    period = 0.6 - 0.15 * close;
  }
  danger.timer = setTimeout(alarmBeat, period * 1000);
}

function warble(c, n) {
  if (n < 0) {
    if (danger.warble !== null) {
      var w = danger.warble;
      danger.warble = null;
      w.gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.08);
      setTimeout(function () {
        w.osc.stop();
        w.lfo.stop();
      }, 500);
    }
    return;
  }
  if (danger.warble === null) {
    var osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = 620;
    var lfo = c.createOscillator();
    lfo.frequency.value = 7;
    var depth = c.createGain();
    depth.gain.value = 140;
    lfo.connect(depth).connect(osc.frequency);
    var gain = c.createGain();
    gain.gain.value = 0.0001;
    osc.connect(gain).connect(c.destination);
    osc.start();
    lfo.start();
    danger.warble = { osc: osc, lfo: lfo, gain: gain };
  }
  danger.warble.gain.gain.setTargetAtTime(0.015 + 0.05 * n, c.currentTime, 0.1);
  danger.warble.lfo.frequency.setTargetAtTime(6 + 6 * n, c.currentTime, 0.1);
}

function threat(alarm, ufo, succeed, fail) {
  try {
    var c = audio();
    if (c !== null) {
      danger.alarm = alarm;
      if (alarm >= SIREN_FROM && danger.timer === null) {
        alarmBeat();
      }
      warble(c, ufo);
    }
  } catch (e) {
    // Danger that cannot sound is silence.
  }
  succeed({});
}

function play(name, succeed, fail) {
  try {
    var c = audio();
    if (c !== null && SOUNDS[name]) {
      SOUNDS[name](c);
    }
  } catch (e) {
    // A sound that cannot play is silence.
  }
  succeed({});
}

// The music: a loop of eight bars in A minor, made on the spot and scheduled
// a little ahead of the audio clock, so the timer's jitter does not reach
// the beat. An arpeggio, a bass, a hi-hat and a soft pad under each chord. It
// stops where it is and goes on from there, fading out and in.

var TEMPO = 104; // beats a minute
var SIXTEENTH = 60 / TEMPO / 4;

// Am F C G Am F G E, as MIDI notes
var CHORDS = [
  [57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62],
  [57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59],
];

// The arpeggio, sixteen steps to a bar: indexes into the chord's notes, then
// the same an octave up.
var ARPEGGIO = [0, 1, 2, 3, 2, 1, 0, 1, 0, 2, 3, 4, 3, 2, 1, 2];
var BASS_STEPS = [0, 6, 8, 14];
var HAT_STEPS = [2, 6, 10, 14];

var tune = { timer: null, step: 0, next: 0, gain: null };

function midi(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}

function note(c, type, frequency, start, length, volume, attack) {
  var osc = c.createOscillator();
  var gain = c.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + (attack || 0.01));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(tune.gain);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

function scheduleStep(c, step, time) {
  var chord = CHORDS[Math.floor(step / 16) % CHORDS.length];
  var s = step % 16;
  var notes = [chord[0], chord[1], chord[2], chord[0] + 12, chord[1] + 12];
  note(c, "triangle", midi(notes[ARPEGGIO[s]] + 12), time, SIXTEENTH * 0.9, 0.07);
  if (BASS_STEPS.indexOf(s) >= 0) {
    note(c, "triangle", midi(chord[0] - 12), time, SIXTEENTH * 1.8, 0.16);
  }
  if (HAT_STEPS.indexOf(s) >= 0) {
    noise(c, 0.04, 0.05, 7000, time - c.currentTime, tune.gain, "highpass");
  }
  if (s === 0) {
    chord.forEach(function (n) {
      note(c, "sine", midi(n), time, SIXTEENTH * 16, 0.035, 0.5);
    });
  }
}

function scheduleAhead() {
  var c = context;
  while (tune.next < c.currentTime + 0.15) {
    scheduleStep(c, tune.step, tune.next);
    tune.next += SIXTEENTH;
    tune.step++;
  }
}

function music(on, succeed, fail) {
  try {
    var c = audio();
    if (c !== null) {
      if (on && tune.timer === null) {
        tune.gain = c.createGain();
        tune.gain.gain.setValueAtTime(0.0001, c.currentTime);
        tune.gain.gain.linearRampToValueAtTime(0.55, c.currentTime + 1.2);
        tune.gain.connect(c.destination);
        tune.next = c.currentTime + 0.05;
        tune.timer = setInterval(scheduleAhead, 25);
      } else if (!on && tune.timer !== null) {
        clearInterval(tune.timer);
        tune.timer = null;
        // what is already scheduled fades out with the loop's own gain
        tune.gain.gain.setValueAtTime(tune.gain.gain.value, c.currentTime);
        tune.gain.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.3);
      }
    }
  } catch (e) {
    // Music that cannot play is silence.
  }
  succeed({});
}
