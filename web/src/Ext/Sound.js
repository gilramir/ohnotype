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

// A laser: a clean tone diving from a whine to a hum, with a fast wobble
// in it, and a quieter copy a moment later as its echo. Tonal through and
// through, with no noise: noise is what makes a shot sound like a gun.
function laser(c) {
  [[0, 0.16], [0.07, 0.05]].forEach(function (copy) {
    var t = c.currentTime + copy[0];
    var length = 0.2;
    var gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(copy[1], t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    var filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 3800;
    filter.connect(gain).connect(c.destination);
    [["sine", 1], ["triangle", 1.5]].forEach(function (voice) {
      var osc = c.createOscillator();
      osc.type = voice[0];
      osc.frequency.setValueAtTime(1700 * voice[1], t);
      osc.frequency.exponentialRampToValueAtTime(240 * voice[1], t + length);
      var wobble = c.createOscillator();
      var depth = c.createGain();
      wobble.frequency.value = 55;
      depth.gain.value = 60 * voice[1];
      wobble.connect(depth).connect(osc.frequency);
      osc.connect(filter);
      osc.start(t);
      wobble.start(t);
      osc.stop(t + length + 0.02);
      wobble.stop(t + length + 0.02);
    });
  });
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
    laser(c);
    pop(c, 0.18);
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
