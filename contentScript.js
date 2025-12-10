// ===========================
// 1️⃣ Floating button & modal
// ===========================
function createFloatingUI() {
  if (document.getElementById("yt-whisper-btn")) return;

  // Floating Button
  const btn = document.createElement("div");
  btn.id = "yt-whisper-btn";
  btn.textContent = "📝";
  Object.assign(btn.style, {
    position: "fixed",
    bottom: "20px",
    right: "20px",
    padding: "12px",
    background: "#ff4081",
    color: "#fff",
    borderRadius: "50%",
    cursor: "pointer",
    zIndex: 99999,
    fontSize: "18px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.3)"
  });
  document.body.appendChild(btn);

  // Modal box
  const box = document.createElement("div");
  box.id = "yt-whisper-box";
  Object.assign(box.style, {
    position: "fixed",
    bottom: "70px",
    right: "20px",
    width: "350px",
    maxHeight: "450px",
    overflowY: "auto",
    background: "#fff",
    color: "#000",
    padding: "12px",
    borderRadius: "10px",
    boxShadow: "0 2px 10px rgba(0,0,0,0.2)",
    display: "none",
    zIndex: 99999,
    fontSize: "14px"
  });
  document.body.appendChild(box);

  // Progress bar
  const progress = document.createElement("div");
  progress.id = "yt-whisper-progress";
  Object.assign(progress.style, {
    height: "6px",
    width: "0%",
    background: "#ff4081",
    borderRadius: "3px",
    marginTop: "6px"
  });

  // Real-time result text container
  const result = document.createElement("div");
  result.id = "yt-whisper-result";
  result.style.whiteSpace = "pre-wrap";
  result.style.marginTop = "10px";
  result.style.fontSize = "13px";

  box.appendChild(progress);
  box.appendChild(result);

  // Toggle modal
  btn.addEventListener("click", () => {
    box.style.display = box.style.display === "block" ? "none" : "block";
  });
}

// SPA Support
const observer = new MutationObserver(() => createFloatingUI());
observer.observe(document.body, { childList: true, subtree: true });
createFloatingUI();


// ===========================
// 2️⃣ Audio Recorder Helper
// ===========================
let audioCtx, source, dest;

function initAudio(video) {
  if (!audioCtx) {
    audioCtx = new AudioContext();
    source = audioCtx.createMediaElementSource(video);
    dest = audioCtx.createMediaStreamDestination();
    source.connect(dest);
    source.connect(audioCtx.destination);
  }
}

// Convert Blob → Base64
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Record N seconds of audio
async function recordSegment(duration) {
  return new Promise((resolve, reject) => {
    const recorder = new MediaRecorder(dest.stream);
    let chunks = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => resolve(new Blob(chunks, { type: "audio/webm" }));
    recorder.onerror = reject;

    recorder.start();
    setTimeout(() => recorder.stop(), duration * 1000);
  });
}


// ===========================
// 3️⃣ Full Transcription Process (REAL-TIME)
// ===========================
async function transcribeYouTubeVideo() {
  const btn = document.getElementById("yt-whisper-btn");
  const box = document.getElementById("yt-whisper-box");
  const progress = document.getElementById("yt-whisper-progress");
  const result = document.getElementById("yt-whisper-result");

  if (btn.dataset.active === "true") return;
  btn.dataset.active = "true";

  const video = document.querySelector("video");
  if (!video) {
    box.style.display = "block";
    result.textContent = "❌ Video not found.";
    btn.dataset.active = "false";
    return;
  }

  box.style.display = "block";
  result.textContent = "⏳ Initializing audio...\n";
  progress.style.width = "0%";

  initAudio(video);

  const SEGMENT_SECONDS = 40;
  const total = Math.floor(video.duration);

  for (let start = 0; start < total; start += SEGMENT_SECONDS) {
    const duration = Math.min(SEGMENT_SECONDS, total - start);

    result.textContent += `🎧 Recording segment ${Math.floor(start / SEGMENT_SECONDS) + 1}...\n`;

    // ---- RECORD ----
    let blob;
    try {
      blob = await recordSegment(duration);
    } catch (e) {
      result.textContent += `❌ Audio error: ${e}\n`;
      btn.dataset.active = "false";
      return;
    }

    result.textContent += "⬆️ Sending segment to server...\n";

    const base64 = await blobToBase64(blob);

    // ---- SEND TO PYTHON SERVER ----
    try {
      const res = await fetch("http://localhost:8000/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audio: base64 })
      });

      const data = await res.json();

      // 🔥 REAL-TIME APPEND
      if (data.text) {
        result.textContent += data.text + "\n\n";
      } else {
        result.textContent += "[EMPTY RESPONSE]\n\n";
      }

    } catch (e) {
      result.textContent += `[SERVER ERROR] ${e}\n`;
    }

    // Progress bar
    progress.style.width =
      `${Math.min(100, Math.round(((start + duration) / total) * 100))}%`;

    // Auto-scroll
    result.scrollTop = result.scrollHeight;
  }

  result.textContent += "✅ Finished!\n";
  progress.style.width = "100%";
  btn.dataset.active = "false";
}


// ===========================
// 4️⃣ Button Click → Start
// ===========================
document.addEventListener("click", e => {
  if (e.target.id === "yt-whisper-btn") {
    transcribeYouTubeVideo();
  }
});