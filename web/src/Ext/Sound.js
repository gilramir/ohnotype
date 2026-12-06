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

// A burst of noise through a low-pass filter, for explosions.
function noise(c, seconds, volume, cutoff) {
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
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(c.destination);
  source.start();
}

var SOUNDS = {
  key: function (c) {
    tone(c, "square", 1200, 1100, 0.025, 0.025);
  },
  miss: function (c) {
    tone(c, "sawtooth", 150, 110, 0.14, 0.07);
  },
  shot: function (c) {
    tone(c, "square", 1600, 250, 0.12, 0.05);
    noise(c, 0.3, 0.25, 900);
  },
  shield: function (c) {
    tone(c, "triangle", 320, 70, 0.4, 0.15);
    noise(c, 0.35, 0.2, 500);
  },
  lose: function (c) {
    tone(c, "sawtooth", 240, 35, 1.1, 0.12);
    noise(c, 1.0, 0.3, 400);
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
