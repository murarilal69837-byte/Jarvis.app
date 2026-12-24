const MODEL_NAME = "openai/gpt-oss-120b";
const MODEL_URL = "https://api.groq.com/openai/v1/chat/completions";

const log = document.getElementById("log");
const textBox = document.getElementById("text");
const langBox = document.getElementById("lang");

function getNotes() {
  return JSON.parse(localStorage.getItem("jarvisNotes") || "[]");
}
function saveNotes(notes) {
  localStorage.setItem("jarvisNotes", JSON.stringify(notes));
}
function saveKey() {
  localStorage.setItem("jarvisKey", document.getElementById("key").value.trim());
  alert("Key saved on this phone");
}
function exportNotes() {
  const blob = new Blob([JSON.stringify(getNotes())], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "jarvis-notes.json";
  a.click();
}
function addLine(who, text) {
  const d = document.createElement("div");
  d.className = who;
  d.textContent = (who === "me" ? "You: " : "Jarvis: ") + text;
  log.appendChild(d);
  log.scrollTop = log.scrollHeight;
}

async function send() {
  const q = textBox.value.trim();
  if (!q) return;
  textBox.value = "";
  addLine("me", q);
  const key = localStorage.getItem("jarvisKey");
  if (!key) { addLine("jarvis", "Pehle key save kijiye."); return; }
  const lang = langBox ? langBox.value : "Hindi";
  try {
    const res = await fetch(MODEL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
      body: JSON.stringify({
        model: MODEL_NAME,
        messages: [
          { role: "system", content: "You are Jarvis, a helpful assistant. Reply in " + lang + ". Keep answers short." },
          { role: "user", content: q }
        ]
      })
    });
    const data = await res.json();
    if (!res.ok) { addLine("jarvis", "Error: " + (data.error ? data.error.message : res.status)); return; }
    const answer = data.choices[0].message.content;
    addLine("jarvis", answer);
    const notes = getNotes();
    notes.push({ q: q, a: answer, t: Date.now() });
    saveNotes(notes);
  } catch (e) {
    addLine("jarvis", "Network error: " + e.message);
  }
}

const micBtn = document.createElement("button");
micBtn.textContent = "🎤";
textBox.insertAdjacentElement("afterend", micBtn);

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
let listening = false;
let busy = false;

if (!SR) {
  micBtn.onclick = () => alert("Is browser mein mic support nahi hai. Chrome use kijiye.");
} else {
  rec = new SR();
  rec.continuous = true;
  rec.onresult = (e) => {
    if (busy) return;
    const t = e.results[e.results.length - 1][0].transcript.trim();
    if (!t) return;
    textBox.value = t;
    send();
  };
  rec.onerror = (e) => {
    if (e.error !== "no-speech" && e.error !== "aborted") addLine("jarvis", "Mic error: " + e.error);
  };
  rec.onend = () => {
    if (listening && !busy) setTimeout(() => { try { rec.start(); } catch (e) {} }, 300);
  };
  micBtn.onclick = () => {
    listening = !listening;
    micBtn.textContent = listening ? "🔴" : "🎤";
    const l = langBox ? langBox.value.toLowerCase() : "hindi";
    rec.lang = l.includes("eng") ? "en-IN" : "hi-IN";
    if (listening) { try { rec.start(); } catch (e) {} }
    else { rec.stop(); }
  };
}

const oldAddLine = addLine;
addLine = function (who, text) {
  oldAddLine(who, text);
  if (who !== "me" && window.speechSynthesis) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const l = langBox ? langBox.value.toLowerCase() : "hindi";
    u.lang = l.includes("eng") ? "en-IN" : "hi-IN";
    u.onstart = () => {
      busy = true;
      if (rec) { try { rec.abort(); } catch (e) {} }
    };
    u.onend = () => {
      setTimeout(() => {
        busy = false;
        if (listening && rec) { try { rec.start(); } catch (e) {} }
      }, 500);
    };
    speechSynthesis.speak(u);
  }
};
