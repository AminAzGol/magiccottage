(function () {
  const castButton = document.getElementById("cast");
  const listenState = document.getElementById("listen-state");
  const transcriptEl = document.getElementById("transcript");
  const matchEl = document.getElementById("match");
  const keyBanner = document.getElementById("key-banner");
  const secureBanner = document.getElementById("secure-banner");
  const typedForm = document.getElementById("typed-form");
  const typedInput = document.getElementById("typed");
  const spellList = document.getElementById("spell-list");

  const spells = (window.SpellMatch && window.SpellMatch.SPELLS) || [];
  for (const spell of spells) {
    const item = document.createElement("li");
    item.textContent = spell;
    spellList.appendChild(item);
  }

  let liveRecognition = false;
  let holding = false;
  let session = null;
  let micDenied = false;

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

  function setListen(text) {
    listenState.textContent = text;
  }

  function isSecureEnough() {
    return window.isSecureContext === true;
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
        "Could not reach the spell server. Reload the page after starting it.";
    }
  }

  function showTypedFallback(reason) {
    typedInput.focus();
    if (reason) setListen(reason);
  }

  function localMatch(text) {
    if (window.SpellMatch) return window.SpellMatch.matchSpell(text);
    return { spell: null };
  }

  typedForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const text = typedInput.value;
    const matched = localMatch(text);
    showMatch(text, matched.spell, "—");
    setListen("Typed cast");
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
    if (holding) return;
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
      showTypedFallback("Microphone needs HTTPS or localhost. Type a spell instead.");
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
      showTypedFallback("This browser cannot open the microphone. Type a spell instead.");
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
      showTypedFallback(
        denied
          ? "Microphone denied. Type a spell instead."
          : "Could not open the microphone. Type a spell instead."
      );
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
        showTypedFallback("Live recognition needs the key. Type a spell instead.");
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
        showMatch(msg.transcript, msg.spell, "(no speech heard)");
        setListen(msg.spell ? "Cast complete" : "No spell matched");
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
      } else if (!micDenied) {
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

  loadStatus();
})();
