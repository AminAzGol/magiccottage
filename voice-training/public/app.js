(function () {
  const castButton = document.getElementById("cast");
  const listenState = document.getElementById("listen-state");
  const keyBanner = document.getElementById("key-banner");
  const secureBanner = document.getElementById("secure-banner");
  const typedForm = document.getElementById("typed-form");
  const typedInput = document.getElementById("typed");
  const targetSpellList = document.getElementById("target-spell-list");
  const trainTranscript = document.getElementById("train-transcript");
  const trainState = document.getElementById("train-state");
  const trainBatch = document.getElementById("train-batch");
  const saveBatchBtn = document.getElementById("save-batch");
  const variantReview = document.getElementById("variant-review");

  const spells = (window.SpellMatch && window.SpellMatch.SPELLS) || [];
  for (const spell of spells) {
    const pick = document.createElement("button");
    pick.type = "button";
    pick.setAttribute("role", "option");
    pick.dataset.spell = spell;
    pick.textContent = spell;
    pick.addEventListener("click", function () {
      selectTargetSpell(spell);
    });
    targetSpellList.appendChild(pick);
  }

  let liveRecognition = false;
  let holding = false;
  let session = null;
  let micDenied = false;
  let targetSpell = "";
  let batch = [];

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
        "Could not reach the training server. Reload the page after starting it.";
    }
  }

  function setTrainState(text) {
    trainState.textContent = text;
  }

  function fillTrainTranscript(text) {
    trainTranscript.value = text && String(text).trim() ? String(text).trim() : "";
  }

  function highlightTargetSpell() {
    const buttons = targetSpellList.querySelectorAll("button");
    for (const button of buttons) {
      const selected = button.dataset.spell === targetSpell;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-selected", selected ? "true" : "false");
    }
  }

  function readyForNextVariant() {
    highlightTargetSpell();
    if (targetSpell) {
      setTrainState(
        "Target stays " + targetSpell + ". Hold and say the next variant."
      );
      setListen("Ready for the next variant of " + targetSpell);
    } else {
      setTrainState("Select a spell from the list.");
      setListen("Select a spell, then hold and speak.");
    }
  }

  function renderBatch() {
    trainBatch.replaceChildren();
    if (!batch.length) {
      const empty = document.createElement("li");
      empty.textContent = "No variants in this batch yet.";
      trainBatch.appendChild(empty);
    }
    batch.forEach(function (transcript, index) {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = transcript;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      remove.addEventListener("click", function () {
        batch.splice(index, 1);
        renderBatch();
        readyForNextVariant();
      });
      item.appendChild(label);
      item.appendChild(remove);
      trainBatch.appendChild(item);
    });
    saveBatchBtn.disabled = !targetSpell || batch.length === 0;
  }

  function addToBatch(transcript) {
    const text = String(transcript || "").trim();
    if (!text) return;
    const exists = batch.some(function (row) {
      return row.toLowerCase() === text.toLowerCase();
    });
    if (!exists) batch.push(text);
    renderBatch();
  }

  function selectTargetSpell(spell) {
    if (targetSpell && targetSpell !== spell) {
      batch = [];
    }
    targetSpell = spell;
    highlightTargetSpell();
    renderBatch();
    setTrainState("Target is " + targetSpell + ". Hold and say a variant.");
    setListen("Training " + targetSpell + ". Hold and say a variant.");
  }

  async function saveBatch() {
    if (!targetSpell || !batch.length) return;
    saveBatchBtn.disabled = true;
    try {
      const res = await fetch("/api/variants/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spell: targetSpell, transcripts: batch.slice() }),
      });
      const result = await res.json();
      if (result.ok) {
        batch = [];
        renderBatch();
        loadVariants();
        setTrainState(
          "Saved " + result.saved.length + " variant" +
            (result.saved.length === 1 ? "" : "s") +
            " for " + targetSpell + "."
        );
        setListen("Ready for the next variant of " + targetSpell);
      } else {
        setTrainState(result.error || "Could not save the batch.");
        renderBatch();
      }
    } catch {
      setTrainState("Could not save the batch.");
      renderBatch();
    }
  }

  function renderVariants(data) {
    variantReview.replaceChildren();
    const trained = (data && data.trained) || [];
    const seeded = (data && data.seeded) || [];
    const groups = {};
    for (const spell of spells) groups[spell] = { trained: [], seeded: [] };
    for (const row of trained) {
      if (groups[row.spell]) groups[row.spell].trained.push(row);
    }
    for (const row of seeded) {
      if (groups[row.spell]) groups[row.spell].seeded.push(row);
    }
    for (const spell of spells) {
      const block = document.createElement("div");
      const heading = document.createElement("h3");
      heading.textContent = spell;
      block.appendChild(heading);
      const list = document.createElement("ul");
      const rows = groups[spell].trained.concat(groups[spell].seeded);
      if (!rows.length) {
        const empty = document.createElement("li");
        empty.textContent = "No variants";
        list.appendChild(empty);
      }
      for (const row of rows) {
        const item = document.createElement("li");
        const label = document.createElement("span");
        label.textContent =
          row.variant + (row.source === "trained" ? " · trained" : " · built-in");
        item.appendChild(label);
        if (row.removable) {
          const remove = document.createElement("button");
          remove.type = "button";
          remove.textContent = "Remove";
          remove.addEventListener("click", function () {
            removeVariant(row.variant);
          });
          item.appendChild(remove);
        }
        list.appendChild(item);
      }
      block.appendChild(list);
      variantReview.appendChild(block);
    }
  }

  async function loadVariants() {
    try {
      const res = await fetch("/api/variants");
      renderVariants(await res.json());
    } catch {
      variantReview.textContent = "Could not load stored variants.";
    }
  }

  async function removeVariant(variant) {
    await fetch("/api/variants?variant=" + encodeURIComponent(variant), {
      method: "DELETE",
    });
    loadVariants();
    readyForNextVariant();
  }

  typedForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!targetSpell) {
      setTrainState("Select a spell from the list.");
      setListen("Select a spell, then hold and speak.");
      return;
    }
    const text = typedInput.value;
    fillTrainTranscript(text);
    addToBatch(text);
    typedInput.value = "";
    readyForNextVariant();
  });

  saveBatchBtn.addEventListener("click", function () {
    saveBatch();
  });
  renderBatch();
  loadVariants();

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
    fillTrainTranscript("");

    if (!isSecureEnough()) {
      holding = false;
      resetButton();
      secureBanner.hidden = false;
      setListen("Microphone needs HTTPS or localhost. Type a variant instead.");
      typedInput.focus();
      return;
    }

    if (!targetSpell) {
      holding = false;
      resetButton();
      setListen("Select a spell from the list, then hold and speak.");
      setTrainState("Select a spell from the list.");
      return;
    }

    if (!liveRecognition) {
      keyBanner.hidden = false;
      setListen("Holding — live recognition needs the key. Type a variant instead.");
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      holding = false;
      resetButton();
      setListen("This browser cannot open the microphone. Type a variant instead.");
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
          ? "Microphone denied. Type a variant instead."
          : "Could not open the microphone. Type a variant instead."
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
        setListen("Live recognition needs the key. Type a variant instead.");
        stopHold();
        return;
      }
      if (msg.type === "error") {
        setListen(msg.message);
        return;
      }
      if (msg.type === "transcript") {
        fillTrainTranscript(msg.transcript || "");
        return;
      }
      if (msg.type === "result") {
        if (msg.reason === "missing_key") return;
        fillTrainTranscript(msg.transcript || "");
        addToBatch(msg.transcript || "");
        readyForNextVariant();
      }
    });

    socket.addEventListener("open", function () {
      socket.send(
        JSON.stringify({
          type: "start",
          sampleRate: audioContext.sampleRate,
          targetSpell: targetSpell,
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

    setListen("Listening — say a variant of " + targetSpell + ", then release");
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
    castButton.textContent = "Hold to train";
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
        setListen("Live recognition needs the key. Type a variant instead.");
        typedInput.focus();
      } else {
        readyForNextVariant();
      }
      return;
    }
    if (current.socket && current.socket.readyState === WebSocket.OPEN) {
      current.socket.send(JSON.stringify({ type: "stop" }));
      setListen("Adding variant to the batch…");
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
