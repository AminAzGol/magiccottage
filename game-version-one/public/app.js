(function () {
  const puzzle = window.LevelPuzzle;
  const STUN_MS = (puzzle && puzzle.WRONG_SPELL_PENALTY_MS) || 4000;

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
  const doorLabel = document.getElementById("door-label");
  const roomStatus = document.getElementById("room-status");
  const stations = document.getElementById("stations");
  const keeperLineEl = document.getElementById("keeper-line");
  const bubble = document.getElementById("cast-bubble");
  const stick = document.getElementById("stick");
  const stickKnob = document.getElementById("stick-knob");
  const gameRoot = document.getElementById("game");

  const spells = (window.SpellMatch && window.SpellMatch.SPELLS) || [];
  if (spellList) {
    for (const spell of spells) {
      const item = document.createElement("li");
      item.textContent = spell;
      spellList.appendChild(item);
    }
  }

  window.GameInput = window.GameInput || { x: 0, y: 0 };

  let liveRecognition = false;
  let holding = false;
  let session = null;
  let micDenied = false;
  let puzzleState = puzzle
    ? puzzle.initialState()
    : { room: "storeroom", lit: false, crateMoved: false, doorOpen: false };
  let stunnedUntil = 0;
  let stunTimer = null;
  let bubbleTimer = null;
  let stickPointer = null;
  let askedFullscreen = false;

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

  function requestPlayFullscreen() {
    if (askedFullscreen) return;
    askedFullscreen = true;
    const root = document.documentElement;
    const request =
      root.requestFullscreen ||
      root.webkitRequestFullscreen ||
      root.webkitRequestFullScreen;
    if (request && !document.fullscreenElement && !document.webkitFullscreenElement) {
      Promise.resolve(request.call(root)).catch(function () {});
    }
  }

  function showBubble() {
    if (!bubble) return;
    bubble.hidden = false;
    if (bubbleTimer) {
      clearTimeout(bubbleTimer);
      bubbleTimer = null;
    }
  }

  function hideBubbleLater() {
    if (bubbleTimer) clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () {
      if (!holding && bubble) bubble.hidden = true;
    }, 5200);
  }

  function heardText(transcript, emptyLabel) {
    const text = transcript && String(transcript).trim();
    return text || emptyLabel || "—";
  }

  function showMatch(transcript, spell, emptyLabel) {
    const heard = heardText(transcript, emptyLabel);
    transcriptEl.textContent = heard;
    matchEl.classList.remove("hit", "miss");
    if (bubble) bubble.classList.remove("listening");
    if (!transcript || !String(transcript).trim()) {
      matchEl.textContent = spell ? spell : "No spell matched";
      matchEl.classList.add("miss");
      showBubble();
      hideBubbleLater();
      return;
    }
    if (spell) {
      matchEl.textContent = spell;
      matchEl.classList.add("hit");
    } else {
      matchEl.textContent = "No spell matched";
      matchEl.classList.add("miss");
    }
    showBubble();
    hideBubbleLater();
  }

  function showListening(transcript, spell) {
    transcriptEl.textContent = heardText(transcript, "Listening…");
    matchEl.classList.remove("hit", "miss");
    if (bubble) bubble.classList.add("listening");
    if (spell) {
      matchEl.textContent = spell;
      matchEl.classList.add("hit");
    } else if (transcript && String(transcript).trim()) {
      matchEl.textContent = "No spell matched";
      matchEl.classList.add("miss");
    } else {
      matchEl.textContent = "Listening…";
    }
    showBubble();
  }

  function setOutcome(text, kind) {
    outcomeEl.textContent = text;
    outcomeEl.classList.remove("hit", "miss");
    if (kind) outcomeEl.classList.add(kind);
  }

  function clearRoomEntryFeedback() {
    if (bubbleTimer) {
      clearTimeout(bubbleTimer);
      bubbleTimer = null;
    }
    if (bubble) {
      bubble.hidden = true;
      bubble.classList.remove("listening");
    }
    transcriptEl.textContent = "—";
    matchEl.textContent = "—";
    matchEl.classList.remove("hit", "miss");
    typedInput.value = "";
    const fallback = document.querySelector(".fallback");
    if (fallback) fallback.open = false;
    setOutcome("Walk with the stick. Hold Cast.");
    setListen("Microphone idle");
  }

  function roomHint() {
    if (puzzle && puzzle.roomHint) return puzzle.roomHint(puzzleState);
    if (puzzleState.doorOpen) return "Mira's storeroom door is open.";
    if (!puzzleState.lit) return "Mira's storeroom is dark.";
    if (!puzzleState.crateMoved) return "Mira's trunk blocks the door she locked.";
    return "Mira's lock is still sealed.";
  }

  function renderKeeper() {
    if (!keeperLineEl) return;
    keeperLineEl.textContent = puzzle && puzzle.keeperLine
      ? puzzle.keeperLine(puzzleState)
      : "Mira Vale is waiting in the storeroom.";
  }

  function syncScene() {
    if (window.GameScene && window.GameScene.setPuzzle) {
      window.GameScene.setPuzzle(puzzleState, isStunned());
    }
  }

  function roomIsOpen() {
    if (puzzle && puzzle.roomComplete) return puzzle.roomComplete(puzzleState);
    return Boolean(puzzleState.doorOpen);
  }

  function renderPuzzle() {
    if (doorLabel) doorLabel.textContent = roomIsOpen() ? "Open" : "Locked";
    roomStatus.textContent = roomHint();
    renderKeeper();
    syncScene();
  }

  function applyResult(result) {
    if (!result || result.kind === "idle") return;
    puzzleState = result.state;
    renderPuzzle();
    if (result.kind === "unmatched") {
      setOutcome(result.message);
      setListen("No spell matched");
      return;
    }
    if (result.penalty) {
      stunnedUntil = Date.now() + STUN_MS;
      window.GameInput.x = 0;
      window.GameInput.y = 0;
      setCastEnabled(false);
      setOutcome(result.message, "miss");
      roomStatus.textContent = "Wrong spell. Stunned — the room stays as it is.";
      setListen("Stunned");
      syncScene();
      if (stunTimer) clearTimeout(stunTimer);
      stunTimer = setTimeout(function () {
        setCastEnabled(true);
        if (!roomIsOpen()) {
          roomStatus.textContent = roomHint();
          setListen("Microphone idle");
        }
        syncScene();
      }, STUN_MS);
      return;
    }
    setOutcome(result.message, result.kind === "blocked" ? "miss" : "hit");
    setListen(result.kind === "complete" || result.kind === "advance" ? "Puzzle complete" : "Cast complete");
  }

  function applyCast(transcript, spell) {
    showMatch(transcript, spell, "(no speech heard)");
    const aim = window.GameScene && window.GameScene.getAim ? window.GameScene.getAim() : null;
    const result = puzzle
      ? puzzle.applySpell(puzzleState, spell, { target: aim, now: Date.now() })
      : { state: puzzleState, kind: "unmatched", penalty: false, message: "The puzzle is not ready." };
    applyResult(result);
  }

  window.GameChapter = {
    tryAdvance: function () {
      if (!puzzle) return;
      const result = puzzle.advance(puzzleState);
      if (result.kind === "advance") {
        applyResult(result);
        clearRoomEntryFeedback();
      }
    },
    onNear: function (near) {
      if (!puzzle || isStunned()) return;
      applyResult(puzzle.interact(puzzleState, near, { now: Date.now() }));
    },
    onBump: function (message) {
      if (message) setOutcome(message, "miss");
    },
  };

  setInterval(function () {
    if (!puzzle || !puzzle.wakeDummy) return;
    const woke = puzzle.wakeDummy(puzzleState, Date.now());
    if (woke.kind !== "idle") applyResult(woke);
  }, 400);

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
    showListening("", null);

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
        transcriptEl.textContent = heardText(msg.transcript, "Listening…");
        showListening(msg.transcript, msg.spell);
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
      hideBubbleLater();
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

  function setStick(clientX, clientY) {
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const max = rect.width * 0.36;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    stickKnob.style.transform = "translate(" + dx + "px, " + dy + "px)";
    window.GameInput.x = dx / max;
    window.GameInput.y = -dy / max;
  }

  function resetStick() {
    stickPointer = null;
    stickKnob.style.transform = "translate(0px, 0px)";
    window.GameInput.x = 0;
    window.GameInput.y = 0;
  }

  stick.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    requestPlayFullscreen();
    stickPointer = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    setStick(event.clientX, event.clientY);
  });
  stick.addEventListener("pointermove", function (event) {
    if (stickPointer !== event.pointerId) return;
    event.preventDefault();
    setStick(event.clientX, event.clientY);
  });
  stick.addEventListener("pointerup", function (event) {
    if (stickPointer !== event.pointerId) return;
    resetStick();
  });
  stick.addEventListener("pointercancel", function () {
    resetStick();
  });

  castButton.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    requestPlayFullscreen();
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

  if (gameRoot) {
    gameRoot.addEventListener("pointerdown", requestPlayFullscreen, { once: false });
  }

  const sceneWait = setInterval(function () {
    if (window.GameScene && window.GameScene.ready) {
      syncScene();
      clearInterval(sceneWait);
    }
  }, 80);

  renderPuzzle();
  loadStatus();
})();
