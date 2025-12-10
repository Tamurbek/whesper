// ===========================
// 1️⃣ Floating button & modal
// ===========================
function createFloatingUI() {
  if (document.getElementById("yt-whisper-btn")) return;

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

  const box = document.createElement("div");
  box.id = "yt-whisper-box";
  Object.assign(box.style, {
    position: "fixed",
    bottom: "70px",
    right: "20px",
    width: "360px",
    maxHeight: "480px",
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

  const progress = document.createElement("div");
  progress.id = "yt-whisper-progress";
  Object.assign(progress.style, {
    height: "6px",
    width: "0%",
    background: "#ff4081",
    borderRadius: "3px",
    marginTop: "6px"
  });

  const result = document.createElement("div");
  result.id = "yt-whisper-result";
  result.style.whiteSpace = "pre-wrap";
  result.style.marginTop = "10px";
  result.style.fontSize = "13px";

  box.appendChild(progress);
  box.appendChild(result);

  btn.addEventListener("click", () => {
    box.style.display = box.style.display === "block" ? "none" : "block";
  });
}

// SPA observer
const observer = new MutationObserver(() => createFloatingUI());
observer.observe(document.body, { childList: true, subtree: true });
createFloatingUI();


// ===========================
// 2️⃣ Audio Recorder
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

// Record full video
async function recordFullVideo(video) {
  return new Promise((resolve, reject) => {
    initAudio(video);
    const recorder = new MediaRecorder(dest.stream);
    let chunks = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => resolve(new Blob(chunks, { type: "audio/webm" }));
    recorder.onerror = reject;
    recorder.start();

    video.onended = () => {
      recorder.stop();
    };
  });
}


// ===========================
// 3️⃣ Transcription + Lyric Style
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
  result.textContent = "⏳ Recording full video...\n";
  progress.style.width = "0%";

  const blob = await recordFullVideo(video);
  result.textContent += "⬆️ Sending audio to server...\n";

  const formData = new FormData();
  formData.append("audio", blob, "audio.webm");

  try {
    const res = await fetch("http://localhost:8000/transcribe", {
      method: "POST",
      body: formData
    });

    const data = await res.json();
    const words = data.words || [];
    let lastEnd = 0;
    let lyricText = "";

    words.forEach((w, i) => {
      // Pauza > 0.3s → yangi satr
      if (w.start - lastEnd > 0.3) lyricText += "\n";

      // Naqoratli yozish (musiqaga qarab)
      if (w.word.match(/[.,!?:;]/)) {
        lyricText += w.word + "\n";
      } else {
        lyricText += w.word + " ";
      }

      lastEnd = w.end;
    });

    result.textContent += "\n" + lyricText;
    result.scrollTop = result.scrollHeight;

  } catch (e) {
    result.textContent += `[SERVER ERROR] ${e}\n`;
  }

  progress.style.width = "100%";
  btn.dataset.active = "false";
}


// ===========================
// 4️⃣ Button Click
// ===========================
document.addEventListener("click", e => {
  if (e.target.id === "yt-whisper-btn") {
    transcribeYouTubeVideo();
  }
});
