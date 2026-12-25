(function () {
  const puzzle = window.LevelPuzzle;
  const STUN_MS = (puzzle && puzzle.WRONG_SPELL_PENALTY_MS) || 4000;
  const LEVEL_SPELLS = (puzzle && puzzle.LEVEL_SPELLS) || [
    "Lumos",
    "Wingardium Leviosa",
    "Alohomora",
  ];

  const castButton = document.getElementById("cast");
  const listenState = document.getElementById("listen-state");
  const transcriptEl = document.getElementById("transcript");
  const matchEl = document.getElementById("match");
  const outcomeEl = document.getElementById("outcome");
  const keyBanner = document.getElementById("key-banner");
  const secureBanner = document.getElementById("secure-banner");
  const typedForm = document.getElementById("typed-form");
  const typedInput = document.getElementById("typed");
  const spellList = document.getElementById("spell-list");
  const room = document.getElementById("room");
  const door = document.getElementById("door");
  const doorLabel = document.getElementById("door-label");
  const roomStatus = document.getElementById("room-status");
  const crate = document.getElementById("crate");
  const stations = document.getElementById("stations");

  const spells = (window.SpellMatch && window.SpellMatch.SPELLS) || [];
  for (const spell of spells) {
    if (LEVEL_SPELLS.includes(spell)) continue;
    const item = document.createElement("li");
    item.textContent = spell;
    spellList.appendChild(item);
  }

  let liveRecognition = false;
  let holding = false;
  let session = null;
  let micDenied = false;
  let puzzleState = puzzle ? puzzle.initialState() : { lit: false, crateMoved: false, doorOpen: false };
  let stunnedUntil = 0;
  let stunTimer = null;

  function setListen(text) {
    listenState.textContent = text;
  }

  function isSecureEnough() {
    return window.isSecureContext === true;
  }

  function isStunned() {
    return Date.now() < stunnedUntil;
  }

  function setCastEnabled(enabled) {
    castButton.disabled = !enabled;
    typedInput.disabled = !enabled;
  }

  function showMatch(transcript, spell, emptyLabel) {
    transcriptEl.textContent = transcript && transcript.trim() ? transcript : emptyLabel || "—";
    matchEl.classList.remove("hit", "miss");
    if (!transcript || !String(transcript).trim()) {
      matchEl.textContent = "—";
      return;
    }
    if (spell) {
      matchEl.textContent = spell;
      matchEl.classList.add("hit");
    } else {
      matchEl.textContent = "No match";
      matchEl.classList.add("miss");
    }
  }

  function setOutcome(text, kind) {
    outcomeEl.textContent = text;
    outcomeEl.classList.remove("hit", "miss");
    if (kind) outcomeEl.classList.add(kind);
  }

  function roomHint() {
    if (puzzleState.doorOpen) return "The way is open.";
    if (!puzzleState.lit) return "The room is dark.";
    if (!puzzleState.crateMoved) return "A heavy crate blocks the door.";
    return "The door is locked.";
  }

  function renderPuzzle() {
    room.classList.toggle("dark", !puzzleState.lit);
    room.classList.toggle("lit", puzzleState.lit);
    crate.hidden = !puzzleState.lit;
    crate.classList.toggle("lifted", puzzleState.crateMoved);
    if (puzzleState.doorOpen) {
      door.classList.remove("locked");
      door.classList.add("open");
      doorLabel.textContent = "Open";
    } else {
      door.classList.add("locked");
      door.classList.remove("open");
      doorLabel.textContent = "Locked";
    }
    roomStatus.textContent = roomHint();
    const steps = [
      { key: "lumos", done: puzzleState.lit },
      { key: "leviosa", done: puzzleState.crateMoved },
      { key: "alohomora", done: puzzleState.doorOpen },
    ];
    let currentSet = false;
    for (const step of steps) {
      const item = stations.querySelector('[data-step="' + step.key + '"]');
      if (!item) continue;
      item.classList.toggle("done", step.done);
      item.classList.toggle("current", !step.done && !currentSet && !puzzleState.doorOpen);
      if (!step.done) currentSet = true;
    }
  }

  function applyCast(transcript, spell) {
    showMatch(transcript, spell, "(no speech heard)");
    const result = puzzle
      ? puzzle.applySpell(puzzleState, spell)
      : { state: puzzleState, kind: "unmatched", penalty: false, message: "The puzzle is not ready." };
    puzzleState = result.state;
    renderPuzzle();

    if (result.kind === "unmatched") {
      setOutcome(result.message);
      setListen("No spell matched");
      return;
    }
    if (result.penalty) {
      stunnedUntil = Date.now() + STUN_MS;
      room.classList.add("stunned");
      setCastEnabled(false);
      setOutcome(result.message, "miss");
      roomStatus.textContent = "Wrong spell. Stunned — the lock stays shut.";
      setListen("Stunned");
      if (stunTimer) clearTimeout(stunTimer);
      stunTimer = setTimeout(function () {
        room.classList.remove("stunned");
        setCastEnabled(true);
        if (!puzzleState.doorOpen) {
          roomStatus.textContent = roomHint();
          setListen("Microphone idle");
        }
      }, STUN_MS);
      return;
    }

    setOutcome(result.message, result.kind === "blocked" ? "miss" : "hit");
    setListen(result.kind === "complete" ? "Puzzle complete" : "Cast complete");
  }

  async function loadStatus() {
    if (!isSecureEnough()) secureBanner.hidden = false;
    try {
      const res = await fetch("/api/status");
      const data = await res.json();
      liveRecognition = Boolean(data.liveRecognition);
      if (!liveRecognition) {
        keyBanner.hidden = false;
        keyBanner.textContent = data.message;
      } else {
        keyBanner.hidden = true;
      }
    } catch {
      keyBanner.hidden = false;
      keyBanner.textContent =
        "Could not reach the game server. Reload the page after starting it.";
    }
  }

  async function serverMatch(text) {
    try {
      const res = await fetch("/api/match?q=" + encodeURIComponent(text));
      return await res.json();
    } catch {
      if (window.SpellMatch) return window.SpellMatch.matchSpell(text);
      return { spell: null };
    }
  }

  typedForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (isStunned()) return;
    const text = typedInput.value;
    const matched = await serverMatch(text);
    applyCast(text, matched.spell);
    if (!isStunned()) setListen("Typed cast");
  });

  function wsUrl() {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    return proto + "//" + location.host + "/ws/cast";
  }

  function floatTo16BitPCM(float32) {
    const out = new Int16Array(float32.length);
    for (let i = 0; i < float32.length; i += 1) {
      const s = Math.max(-1, Math.min(1, float32[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  async function startHold() {
    if (holding || isStunned()) return;
    holding = true;
    castButton.classList.add("listening");
    castButton.setAttribute("aria-pressed", "true");
    castButton.textContent = "Listening…";
    transcriptEl.textContent = "—";
    matchEl.textContent = "—";
    matchEl.classList.remove("hit", "miss");

    if (!isSecureEnough()) {
      holding = false;
      resetButton();
      secureBanner.hidden = false;
      setListen("Microphone needs HTTPS or localhost. Type a spell instead.");
      typedInput.focus();
      return;
    }

    if (!liveRecognition) {
      keyBanner.hidden = false;
      setListen("Holding — live recognition needs the key. Type a spell instead.");
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      holding = false;
      resetButton();
      setListen("This browser cannot open the microphone. Type a spell instead.");
      typedInput.focus();
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      });
    } catch (err) {
      holding = false;
      resetButton();
      micDenied = true;
      const denied =
        err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
      setListen(
        denied
          ? "Microphone denied. Type a spell instead."
          : "Could not open the microphone. Type a spell instead."
      );
      typedInput.focus();
      return;
    }

    if (!holding) {
      stream.getTracks().forEach(function (track) {
        track.stop();
      });
      resetButton();
      return;
    }

    const audioContext = new AudioContext();
    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    const socket = new WebSocket(wsUrl());
    socket.binaryType = "arraybuffer";

    const current = {
      stream: stream,
      audioContext: audioContext,
      socket: socket,
      source: null,
      worklet: null,
      processor: null,
    };
    session = current;

    socket.addEventListener("message", function (event) {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.type === "missing_key") {
        keyBanner.hidden = false;
        keyBanner.textContent = msg.message;
        liveRecognition = false;
        setListen("Live recognition needs the key. Type a spell instead.");
        stopHold();
        return;
      }
      if (msg.type === "error") {
        setListen(msg.message);
        return;
      }
      if (msg.type === "transcript") {
        transcriptEl.textContent = msg.transcript || "—";
        if (msg.spell) {
          matchEl.textContent = msg.spell;
          matchEl.classList.add("hit");
          matchEl.classList.remove("miss");
        }
        return;
      }
      if (msg.type === "result") {
        if (msg.reason === "missing_key") return;
        applyCast(msg.transcript, msg.spell);
      }
    });

    socket.addEventListener("open", function () {
      socket.send(
        JSON.stringify({
          type: "start",
          sampleRate: audioContext.sampleRate,
        })
      );
    });

    socket.addEventListener("close", function () {
      if (session === current) {
        cleanupMedia(current);
        session = null;
      }
    });

    try {
      await audioContext.audioWorklet.addModule("/pcm-worklet.js");
      const source = audioContext.createMediaStreamSource(stream);
      const worklet = new AudioWorkletNode(audioContext, "pcm-capture");
      worklet.port.onmessage = function (event) {
        if (!holding || socket.readyState !== WebSocket.OPEN) return;
        const pcm = floatTo16BitPCM(event.data);
        socket.send(pcm.buffer);
      };
      source.connect(worklet);
      const mute = audioContext.createGain();
      mute.gain.value = 0;
      worklet.connect(mute);
      mute.connect(audioContext.destination);
      current.source = source;
      current.worklet = worklet;
    } catch {
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      const source = audioContext.createMediaStreamSource(stream);
      processor.onaudioprocess = function (event) {
        if (!holding || socket.readyState !== WebSocket.OPEN) return;
        const pcm = floatTo16BitPCM(event.inputBuffer.getChannelData(0));
        socket.send(pcm.buffer);
      };
      source.connect(processor);
      processor.connect(audioContext.destination);
      current.source = source;
      current.processor = processor;
    }

    setListen("Listening — say a spell, then release");
  }

  function cleanupMedia(current) {
    if (!current) return;
    try {
      if (current.worklet) current.worklet.disconnect();
      if (current.processor) current.processor.disconnect();
      if (current.source) current.source.disconnect();
    } catch {
      /* already disconnected */
    }
    if (current.stream) {
      current.stream.getTracks().forEach(function (track) {
        track.stop();
      });
    }
    if (current.audioContext && current.audioContext.state !== "closed") {
      current.audioContext.close();
    }
  }

  function resetButton() {
    castButton.classList.remove("listening");
    castButton.setAttribute("aria-pressed", "false");
    castButton.textContent = "Hold to cast";
  }

  function stopHold() {
    if (!holding && !session) {
      resetButton();
      return;
    }
    holding = false;
    resetButton();
    const current = session;
    if (!current) {
      if (!liveRecognition) {
        setListen("Live recognition needs the key. Type a spell instead.");
        typedInput.focus();
      } else if (!micDenied && !isStunned()) {
        setListen("Microphone idle");
      }
      return;
    }
    if (current.socket && current.socket.readyState === WebSocket.OPEN) {
      current.socket.send(JSON.stringify({ type: "stop" }));
      setListen("Finishing cast…");
    } else if (current.socket && current.socket.readyState === WebSocket.CONNECTING) {
      current.socket.close();
    }
    cleanupMedia(current);
  }

  castButton.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    if (isStunned()) return;
    castButton.setPointerCapture(event.pointerId);
    startHold();
  });
  castButton.addEventListener("pointerup", function (event) {
    event.preventDefault();
    stopHold();
  });
  castButton.addEventListener("pointercancel", function () {
    stopHold();
  });
  castButton.addEventListener("keydown", function (event) {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (!holding) startHold();
    }
  });
  castButton.addEventListener("keyup", function (event) {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      stopHold();
    }
  });

  renderPuzzle();
  loadStatus();
})();
