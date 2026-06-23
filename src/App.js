import { useState, useEffect, useRef, useCallback } from "react";

// ─── CATEGORIES ───────────────────────────────────────────────────────────────
const CATEGORIES = {
  trabalho:   { label: "Trabalho",   emoji: "💼", color: "#3b82f6", bg: "rgba(59,130,246,0.15)" },
  pessoal:    { label: "Pessoal",    emoji: "🙋", color: "#a855f7", bg: "rgba(168,85,247,0.15)" },
  saude:      { label: "Saúde",      emoji: "❤️", color: "#ef4444", bg: "rgba(239,68,68,0.15)"  },
  financeiro: { label: "Financeiro", emoji: "💰", color: "#f59e0b", bg: "rgba(245,158,11,0.15)" },
  estudo:     { label: "Estudo",     emoji: "📚", color: "#10b981", bg: "rgba(16,185,129,0.15)" },
  outros:     { label: "Outros",     emoji: "📌", color: "#6b7280", bg: "rgba(107,114,128,0.15)"},
};

const CAT_KEYWORDS = {
  trabalho:   ["reunião","meeting","trabalho","projeto","cliente","relatório","apresentação","sprint","email","prazo","entrega","chefe","empresa"],
  saude:      ["médico","consulta","remédio","academia","exercício","exame","dentista","farmácia","treino","saúde"],
  financeiro: ["pagar","boleto","conta","banco","transferência","investimento","imposto","salário","financeiro","dinheiro"],
  estudo:     ["estudar","curso","aula","prova","faculdade","leitura","livro","pesquisa","estudo","certificado"],
  pessoal:    ["aniversário","festa","família","amigo","viagem","compras","casa","limpar","mercado"],
};

// ─── SOUND ENGINE (Web Audio API) ─────────────────────────────────────────────
function createSound(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const sounds = {
      add: () => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = "sine"; o.frequency.setValueAtTime(523, ctx.currentTime);
        o.frequency.setValueAtTime(659, ctx.currentTime + 0.1);
        g.gain.setValueAtTime(0.3, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        o.start(); o.stop(ctx.currentTime + 0.35);
      },
      done: () => {
        [523, 659, 784].forEach((freq, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g); g.connect(ctx.destination);
          o.type = "sine"; o.frequency.value = freq;
          const t = ctx.currentTime + i * 0.12;
          g.gain.setValueAtTime(0.3, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
          o.start(t); o.stop(t + 0.25);
        });
      },
      alert: () => {
        [880, 880].forEach((freq, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g); g.connect(ctx.destination);
          o.type = "square"; o.frequency.value = freq;
          const t = ctx.currentTime + i * 0.22;
          g.gain.setValueAtTime(0.15, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
          o.start(t); o.stop(t + 0.18);
        });
      },
      delete: () => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = "sawtooth"; o.frequency.setValueAtTime(300, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.2);
        g.gain.setValueAtTime(0.2, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        o.start(); o.stop(ctx.currentTime + 0.2);
      },
    };
    sounds[type]?.();
  } catch(e) {}
}

// ─── DATE PARSER (Portuguese) ──────────────────────────────────────────────────
const MONTHS_PT = {
  janeiro:1,fevereiro:2,março:3,marco:3,abril:4,maio:5,junho:6,
  julho:7,agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12
};
const DAYS_PT = { segunda:1,terça:2,terca:2,quarta:3,quinta:4,sexta:5,sábado:6,sabado:6,domingo:0 };

function parseDateTime(text) {
  const lower = text.toLowerCase();
  const now = new Date();
  let date = null;
  let time = null;

  // "amanhã"
  if (/amanhã|amanha/.test(lower)) {
    date = new Date(now); date.setDate(date.getDate() + 1);
  }
  // "hoje"
  else if (/\bhoje\b/.test(lower)) {
    date = new Date(now);
  }
  // "próxima segunda/terça..."
  else {
    for (const [name, dow] of Object.entries(DAYS_PT)) {
      if (lower.includes(name)) {
        date = new Date(now);
        const diff = (dow - date.getDay() + 7) % 7 || 7;
        date.setDate(date.getDate() + diff);
        break;
      }
    }
  }

  // "dia 05 de julho" / "05/07" / "5 julho"
  if (!date) {
    const m1 = lower.match(/dia\s+(\d{1,2})\s+de\s+(\w+)/);
    const m2 = lower.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
    const m3 = lower.match(/(\d{1,2})\s+de\s+(\w+)/);
    const m4 = lower.match(/(\d{1,2})\s+(\w+)/);

    if (m1) {
      const mo = MONTHS_PT[m1[2]];
      if (mo) { date = new Date(now.getFullYear(), mo-1, parseInt(m1[1])); }
    } else if (m2) {
      const yr = m2[3] ? parseInt(m2[3]) + (m2[3].length===2 ? 2000 : 0) : now.getFullYear();
      date = new Date(yr, parseInt(m2[2])-1, parseInt(m2[1]));
    } else if (m3) {
      const mo = MONTHS_PT[m3[2]];
      if (mo) { date = new Date(now.getFullYear(), mo-1, parseInt(m3[1])); }
    } else if (m4) {
      const mo = MONTHS_PT[m4[2]];
      if (mo) { date = new Date(now.getFullYear(), mo-1, parseInt(m4[1])); }
    }
  }

  // Time "às 15h" / "15:30" / "3 da tarde"
  const tMatch = lower.match(/às?\s*(\d{1,2})(?::(\d{2}))?h?/) ||
                 lower.match(/(\d{1,2}):(\d{2})/);
  if (tMatch) {
    let h = parseInt(tMatch[1]);
    const min = parseInt(tMatch[2] || "0");
    if (/tarde|noite/.test(lower) && h < 12) h += 12;
    time = { h, min };
    if (date) { date.setHours(h, min, 0, 0); }
  }

  if (date && isNaN(date.getTime())) date = null;
  return { date, time };
}

function guessCategory(text) {
  const lower = text.toLowerCase();
  for (const [cat, kws] of Object.entries(CAT_KEYWORDS)) {
    if (kws.some(kw => lower.includes(kw))) return cat;
  }
  return "outros";
}

function removeDateTimeWords(text) {
  return text
    .replace(/\b(dia\s+)?\d{1,2}\s+de\s+\w+(\s+de\s+\d{2,4})?\b/gi, "")
    .replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, "")
    .replace(/\b(amanhã|amanha|hoje|próxima?|proxima?)\b/gi, "")
    .replace(/\b(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo)\b/gi, "")
    .replace(/\bàs?\s*\d{1,2}(?::\d{2})?h?\b/gi, "")
    .replace(/\b\d{1,2}:\d{2}\b/g, "")
    .replace(/\b(de manhã|de tarde|de noite|da tarde|da manhã|da noite)\b/gi, "")
    .replace(/\b(adicionar|adiciona|lembrar|lembrete|criar|anotar|anota|registrar)\b/gi, "")
    .replace(/\s{2,}/g, " ").trim();
}

function formatDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate()+1);
  const dDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  const timeStr = d.getHours() || d.getMinutes()
    ? ` às ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`
    : "";

  if (dDay.getTime() === today.getTime()) return `Hoje${timeStr}`;
  if (dDay.getTime() === tomorrow.getTime()) return `Amanhã${timeStr}`;
  return d.toLocaleDateString("pt-BR", { day:"2-digit", month:"short" }) + timeStr;
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date();
}

function isToday(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  const now = new Date();
  return d.getFullYear()===now.getFullYear() && d.getMonth()===now.getMonth() && d.getDate()===now.getDate();
}

// ─── VOICE COMMANDS ────────────────────────────────────────────────────────────
const CMD_DONE   = ["concluir","concluída","concluido","feito","feita","finalizar","finalizado","terminei","terminar","terminado","pronto","done","completo","completa"];
const CMD_DELETE = ["deletar","excluir","remover","apagar","delete"];
const CMD_NEXT   = ["próxima","proxima","próximo","proximo","avançar","avancar","pular"];

function parseVoiceCommand(text) {
  const lower = text.toLowerCase().trim();
  for (const c of CMD_DONE)   if (lower.includes(c)) return { type:"done" };
  for (const c of CMD_DELETE) if (lower.includes(c)) return { type:"delete" };
  for (const c of CMD_NEXT)   if (lower.includes(c)) return { type:"next" };
  return { type:"add", text };
}

// ─── MINI MODAL ────────────────────────────────────────────────────────────────
function TaskModal({ initial, onSave, onClose }) {
  const [text, setText]       = useState(initial?.text || "");
  const [dateVal, setDateVal] = useState(initial?.date ? initial.date.split("T")[0] : "");
  const [timeVal, setTimeVal] = useState(
    initial?.date && initial.date.includes("T")
      ? initial.date.split("T")[1].slice(0,5) : ""
  );
  const [cat, setCat]         = useState(initial?.category || "outros");

  function save() {
    if (!text.trim()) return;
    let dateISO = null;
    if (dateVal) {
      dateISO = timeVal ? `${dateVal}T${timeVal}:00` : `${dateVal}T00:00:00`;
    }
    onSave({ text: text.trim(), date: dateISO, category: cat });
  }

  return (
    <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:999,display:"flex",alignItems:"center",justifyContent:"center",padding:16 }}>
      <div style={{ background:"#1e1b3a",borderRadius:20,padding:24,width:"100%",maxWidth:420,border:"1px solid rgba(255,255,255,0.12)" }}>
        <h3 style={{ margin:"0 0 20px",fontSize:18,color:"#e9d5ff" }}>
          {initial ? "✏️ Editar tarefa" : "➕ Nova tarefa"}
        </h3>

        <label style={labelStyle}>Descrição</label>
        <input value={text} onChange={e=>setText(e.target.value)}
          placeholder="O que precisa ser feito?"
          style={inputStyle} autoFocus
        />

        <div style={{ display:"flex",gap:10,marginBottom:14 }}>
          <div style={{ flex:1 }}>
            <label style={labelStyle}>Data</label>
            <input type="date" value={dateVal} onChange={e=>setDateVal(e.target.value)} style={inputStyle} />
          </div>
          <div style={{ flex:1 }}>
            <label style={labelStyle}>Hora</label>
            <input type="time" value={timeVal} onChange={e=>setTimeVal(e.target.value)} style={inputStyle} />
          </div>
        </div>

        <label style={labelStyle}>Categoria</label>
        <div style={{ display:"flex",flexWrap:"wrap",gap:6,marginBottom:20 }}>
          {Object.entries(CATEGORIES).map(([k,v]) => (
            <button key={k} onClick={()=>setCat(k)} style={{
              padding:"6px 12px", borderRadius:20, border:"1px solid",
              borderColor: cat===k ? v.color : "rgba(255,255,255,0.15)",
              background: cat===k ? v.bg : "transparent",
              color: cat===k ? v.color : "#9ca3af",
              cursor:"pointer", fontSize:13,
            }}>
              {v.emoji} {v.label}
            </button>
          ))}
        </div>

        <div style={{ display:"flex",gap:10 }}>
          <button onClick={onClose} style={{ flex:1,padding:"10px",borderRadius:10,border:"1px solid rgba(255,255,255,0.15)",background:"transparent",color:"#9ca3af",cursor:"pointer",fontSize:14 }}>
            Cancelar
          </button>
          <button onClick={save} style={{ flex:2,padding:"10px",borderRadius:10,border:"none",background:"linear-gradient(135deg,#7c3aed,#a855f7)",color:"#fff",cursor:"pointer",fontSize:14,fontWeight:600 }}>
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
const labelStyle = { display:"block",fontSize:11,color:"#8b7cb8",letterSpacing:1,textTransform:"uppercase",marginBottom:6 };
const inputStyle  = { width:"100%",background:"rgba(255,255,255,0.07)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:10,padding:"9px 12px",color:"#fff",fontSize:14,marginBottom:14,boxSizing:"border-box",outline:"none" };

// ─── MAIN APP ──────────────────────────────────────────────────────────────────
export default function VoiceReminders() {
  const [tasks, setTasks]           = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [listening, setListening]   = useState(false);
  const [transcript, setTranscript] = useState("");
  const [feedback, setFeedback]     = useState("👋 Pressione o microfone e fale seu lembrete.");
  const [supported, setSupported]   = useState(true);
  const [inputText, setInputText]   = useState("");
  const [modal, setModal]           = useState(null); // null | "new" | {task,idx}
  const [filterCat, setFilterCat]   = useState("all");
  const [activeTab, setActiveTab]   = useState("pending"); // pending | future | done
  const [notifications, setNotifications] = useState([]);

  const recRef         = useRef(null);
  const feedbackTimer  = useRef(null);
  const notifyTimer    = useRef(null);

  // ── Notification checker ──
  useEffect(() => {
    notifyTimer.current = setInterval(() => {
      const now = new Date();
      setTasks(prev => prev.map(t => {
        if (!t.date || t.done || t.notified) return t;
        const due = new Date(t.date);
        const diff = (due - now) / 1000 / 60; // minutes
        if (diff <= 0 && diff > -2) {
          createSound("alert");
          setNotifications(n => [...n, { id:Date.now(), text:`⏰ Agora: ${t.text}`, cat:t.category }]);
          setTimeout(()=>setNotifications(n=>n.slice(1)), 6000);
          return { ...t, notified:true };
        }
        if (diff <= 15 && diff > 13 && !t.warned) {
          createSound("alert");
          setNotifications(n => [...n, { id:Date.now(), text:`⚠️ Em 15min: ${t.text}`, cat:t.category }]);
          setTimeout(()=>setNotifications(n=>n.slice(1)), 5000);
          return { ...t, warned:true };
        }
        return t;
      }));
    }, 30000);
    return () => clearInterval(notifyTimer.current);
  }, []);

  const showFeedback = useCallback((msg) => {
    setFeedback(msg);
    clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setFeedback("🎤 Pronto. Pressione o microfone."), 4000);
  }, []);

  // ── Speech recognition ──
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setSupported(false); setFeedback("⚠️ Navegador sem suporte a voz. Use o campo de texto."); return; }
    const rec = new SR();
    rec.lang = "pt-BR"; rec.continuous = false; rec.interimResults = true;
    rec.onstart = () => setListening(true);
    rec.onend   = () => { setListening(false); setTranscript(""); };
    rec.onerror = (e) => { setListening(false); if(e.error!=="no-speech") showFeedback("❌ Erro. Tente novamente."); };
    rec.onresult = (e) => {
      const r = Array.from(e.results).map(x=>x[0].transcript).join(" ");
      setTranscript(r);
      if (e.results[e.results.length-1].isFinal) processVoice(r);
    };
    recRef.current = rec;
  }, []);

  const processVoice = useCallback((text) => {
    const cmd = parseVoiceCommand(text);
    if (cmd.type === "add") {
      addTask(text);
    } else {
      setTasks(prev => {
        const pending = prev.filter(t=>!t.done);
        if (!pending.length) return prev;
        const target = pending[0];
        const idx = prev.findIndex(t=>t.id===target.id);
        if (cmd.type==="done") return doneTask(prev, idx);
        if (cmd.type==="delete") { createSound("delete"); showFeedback("🗑️ Removida."); return prev.filter((_,i)=>i!==idx); }
        if (cmd.type==="next") { showFeedback("⏭️ Pulando..."); return prev; }
        return prev;
      });
    }
  }, []);

  // keep rec handler fresh
  useEffect(()=>{
    if (!recRef.current) return;
    recRef.current.onresult = (e) => {
      const r = Array.from(e.results).map(x=>x[0].transcript).join(" ");
      setTranscript(r);
      if (e.results[e.results.length-1].isFinal) processVoice(r);
    };
  }, [processVoice]);

  function addTask(rawText, overrides={}) {
    const { date, time } = parseDateTime(rawText);
    const cleanText = overrides.text || removeDateTimeWords(rawText) || rawText;
    const category  = overrides.category || guessCategory(rawText);
    let dateISO = overrides.date !== undefined ? overrides.date : null;
    if (date && dateISO === null) {
      dateISO = date.toISOString();
    }
    const newTask = { id:Date.now(), text:cleanText, done:false, date:dateISO, category, notified:false, warned:false };
    setTasks(prev => [...prev, newTask]);
    createSound("add");
    showFeedback(`✅ Adicionado: "${cleanText}"${dateISO ? " 📅 "+formatDate(dateISO) : ""}`);
    return newTask;
  }

  function doneTask(taskList, idx) {
    createSound("done");
    const updated = taskList.map((t,i)=>i===idx ? {...t,done:true} : t);
    const nextPending = updated.find((t,i)=>i>idx&&!t.done);
    showFeedback(nextPending ? `🎉 Feito! Próxima: "${nextPending.text}"` : "🏆 Tudo concluído!");
    return updated;
  }

  function handleSaveModal(data) {
    if (modal === "new") {
      const task = { id:Date.now(), text:data.text, done:false, date:data.date, category:data.category, notified:false, warned:false };
      setTasks(prev=>[...prev,task]);
      createSound("add");
      showFeedback(`✅ Adicionado: "${data.text}"`);
    } else {
      setTasks(prev=>prev.map((t,i)=>i===modal.idx ? {...t,...data} : t));
      showFeedback("✏️ Tarefa atualizada.");
    }
    setModal(null);
  }

  function handleTextSubmit() {
    if (!inputText.trim()) return;
    addTask(inputText.trim());
    setInputText("");
  }

  function toggleListen() {
    if (!recRef.current) return;
    if (listening) { recRef.current.stop(); }
    else { try { recRef.current.start(); showFeedback("🎙️ Ouvindo..."); } catch(e){} }
  }

  // ── Derived lists ──
  const now = new Date();
  const filtered = filterCat==="all" ? tasks : tasks.filter(t=>t.category===filterCat);
  const pendingNow    = filtered.filter(t=>!t.done && (!t.date || new Date(t.date)<=now));
  const futureTasks   = filtered.filter(t=>!t.done && t.date && new Date(t.date)>now).sort((a,b)=>new Date(a.date)-new Date(b.date));
  const doneTasks     = filtered.filter(t=>t.done);
  const overdueCount  = tasks.filter(t=>!t.done && isOverdue(t.date) && t.date).length;

  const tabData = { pending: pendingNow, future: futureTasks, done: doneTasks };
  const currentList = tabData[activeTab];

  return (
    <div style={{ minHeight:"100vh", background:"#0d0b1e", fontFamily:"'Inter','Segoe UI',system-ui,sans-serif", color:"#fff", padding:"20px 14px 40px" }}>
      <div style={{ maxWidth:540, margin:"0 auto" }}>

        {/* ── Header ── */}
        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:22 }}>
          <div>
            <h1 style={{ margin:0,fontSize:22,fontWeight:700,letterSpacing:"-0.5px" }}>🎙️ Lembretes</h1>
            <p style={{ margin:"3px 0 0",color:"#6b7280",fontSize:12 }}>
              {tasks.filter(t=>!t.done).length} pendente{tasks.filter(t=>!t.done).length!==1?"s":""} · {tasks.filter(t=>t.done).length} concluída{tasks.filter(t=>t.done).length!==1?"s":""}
              {overdueCount>0 && <span style={{ color:"#ef4444" }}> · {overdueCount} atrasada{overdueCount!==1?"s":""}</span>}
            </p>
          </div>
          <button onClick={()=>setModal("new")} style={{ background:"linear-gradient(135deg,#7c3aed,#a855f7)",border:"none",borderRadius:12,padding:"9px 16px",color:"#fff",cursor:"pointer",fontSize:14,fontWeight:600 }}>
            + Nova
          </button>
        </div>

        {/* ── Toast notifications ── */}
        <div style={{ position:"fixed",top:16,right:16,zIndex:1000,display:"flex",flexDirection:"column",gap:8 }}>
          {notifications.map(n=>(
            <div key={n.id} style={{ background:CATEGORIES[n.cat]?.bg||"rgba(124,58,237,0.3)",border:`1px solid ${CATEGORIES[n.cat]?.color||"#7c3aed"}`,borderRadius:12,padding:"10px 16px",fontSize:13,color:"#fff",maxWidth:260,backdropFilter:"blur(10px)" }}>
              {n.text}
            </div>
          ))}
        </div>

        {/* ── Feedback bar ── */}
        <div style={{ background:"rgba(255,255,255,0.05)",borderRadius:12,padding:"10px 14px",marginBottom:16,fontSize:13,color:"#c4b5fd",display:"flex",alignItems:"center",gap:8,minHeight:40 }}>
          {listening && <span style={{ width:8,height:8,borderRadius:"50%",background:"#a855f7",animation:"pulse 1s infinite",flexShrink:0 }} />}
          {transcript ? <em style={{ color:"#e9d5ff" }}>"{transcript}"</em> : feedback}
        </div>

        {/* ── Mic + Text input ── */}
        <div style={{ display:"flex",gap:10,marginBottom:20,alignItems:"center" }}>
          <button onClick={toggleListen} disabled={!supported} style={{ width:50,height:50,borderRadius:"50%",border:"none",background:listening?"#ef4444":"#7c3aed",color:"#fff",fontSize:20,cursor:supported?"pointer":"not-allowed",flexShrink:0,boxShadow:listening?"0 0 0 6px rgba(239,68,68,0.25)":"0 4px 14px rgba(124,58,237,0.4)",transition:"all 0.2s" }}>
            {listening?"⏹":"🎤"}
          </button>
          <input value={inputText} onChange={e=>setInputText(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleTextSubmit()}
            placeholder='Digite ou diga: "Reunião dia 5 de julho às 14h"'
            style={{ flex:1,background:"rgba(255,255,255,0.07)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:12,padding:"12px 14px",color:"#fff",fontSize:13,outline:"none" }}
          />
          <button onClick={handleTextSubmit} style={{ background:"#7c3aed",border:"none",borderRadius:10,padding:"12px 14px",color:"#fff",cursor:"pointer",fontSize:16,flexShrink:0 }}>＋</button>
        </div>

        {/* ── Category filter ── */}
        <div style={{ display:"flex",gap:6,overflowX:"auto",paddingBottom:4,marginBottom:18,scrollbarWidth:"none" }}>
          <button onClick={()=>setFilterCat("all")} style={{ padding:"5px 12px",borderRadius:20,border:"1px solid",borderColor:filterCat==="all"?"#a855f7":"rgba(255,255,255,0.12)",background:filterCat==="all"?"rgba(168,85,247,0.2)":"transparent",color:filterCat==="all"?"#e9d5ff":"#6b7280",cursor:"pointer",fontSize:12,whiteSpace:"nowrap" }}>
            Todas
          </button>
          {Object.entries(CATEGORIES).map(([k,v])=>(
            <button key={k} onClick={()=>setFilterCat(k)} style={{ padding:"5px 12px",borderRadius:20,border:"1px solid",borderColor:filterCat===k?v.color:"rgba(255,255,255,0.12)",background:filterCat===k?v.bg:"transparent",color:filterCat===k?v.color:"#6b7280",cursor:"pointer",fontSize:12,whiteSpace:"nowrap" }}>
              {v.emoji} {v.label}
            </button>
          ))}
        </div>

        {/* ── Tabs ── */}
        <div style={{ display:"flex",borderBottom:"1px solid rgba(255,255,255,0.08)",marginBottom:18,gap:0 }}>
          {[
            { key:"pending", label:`Pendentes (${pendingNow.length})` },
            { key:"future",  label:`Agendadas (${futureTasks.length})` },
            { key:"done",    label:`Concluídas (${doneTasks.length})` },
          ].map(tab=>(
            <button key={tab.key} onClick={()=>setActiveTab(tab.key)} style={{ flex:1,padding:"9px 4px",border:"none",borderBottom:`2px solid ${activeTab===tab.key?"#a855f7":"transparent"}`,background:"transparent",color:activeTab===tab.key?"#e9d5ff":"#6b7280",cursor:"pointer",fontSize:12,fontWeight:activeTab===tab.key?600:400,transition:"all 0.15s" }}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Task list ── */}
        {currentList.length === 0 && (
          <div style={{ textAlign:"center",padding:"40px 0",color:"#4b5563" }}>
            <div style={{ fontSize:36,marginBottom:8 }}>{activeTab==="done"?"✅":activeTab==="future"?"📅":"🌟"}</div>
            <div style={{ fontSize:14 }}>
              {activeTab==="pending"?"Nenhuma tarefa pendente agora!":activeTab==="future"?"Nenhuma tarefa agendada.":"Nada concluído ainda."}
            </div>
          </div>
        )}

        {currentList.map((task) => {
          const tidx = tasks.findIndex(t=>t.id===task.id);
          const cat = CATEGORIES[task.category] || CATEGORIES.outros;
          const overdue = isOverdue(task.date) && !task.done;
          const today = isToday(task.date);

          return (
            <div key={task.id} style={{ background:"rgba(255,255,255,0.04)",border:`1px solid ${overdue?"rgba(239,68,68,0.4)":today?"rgba(245,158,11,0.3)":"rgba(255,255,255,0.08)"}`,borderRadius:14,padding:"14px 16px",marginBottom:10,display:"flex",alignItems:"flex-start",gap:12 }}>
              {/* check circle */}
              <button onClick={()=>{ if(!task.done) setTasks(prev=>doneTask(prev,tidx)); }} style={{ width:24,height:24,borderRadius:"50%",border:`2px solid ${task.done?"#10b981":cat.color}`,background:task.done?"#10b981":"transparent",flexShrink:0,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",marginTop:1,transition:"all 0.15s" }}>
                {task.done && <span style={{ color:"#fff",fontSize:12 }}>✓</span>}
              </button>

              <div style={{ flex:1,minWidth:0 }}>
                <div style={{ fontSize:15,color:task.done?"#6b7280":"#f3f0ff",textDecoration:task.done?"line-through":"none",lineHeight:1.4 }}>{task.text}</div>
                <div style={{ display:"flex",gap:6,marginTop:6,flexWrap:"wrap",alignItems:"center" }}>
                  <span style={{ fontSize:11,padding:"2px 8px",borderRadius:20,background:cat.bg,color:cat.color }}>
                    {cat.emoji} {cat.label}
                  </span>
                  {task.date && (
                    <span style={{ fontSize:11,padding:"2px 8px",borderRadius:20,background:overdue?"rgba(239,68,68,0.15)":today?"rgba(245,158,11,0.15)":"rgba(255,255,255,0.06)",color:overdue?"#f87171":today?"#fbbf24":"#9ca3af" }}>
                      {overdue?"⚠️ ":today?"🔔 ":"📅 "}{formatDate(task.date)}
                    </span>
                  )}
                </div>
              </div>

              {/* actions */}
              <div style={{ display:"flex",gap:4,flexShrink:0 }}>
                <button onClick={()=>setModal({ task, idx:tidx })} style={{ background:"rgba(255,255,255,0.06)",border:"none",borderRadius:8,padding:"5px 8px",color:"#9ca3af",cursor:"pointer",fontSize:13 }}>✏️</button>
                <button onClick={()=>{ createSound("delete"); setTasks(prev=>prev.filter((_,i)=>i!==tidx)); }} style={{ background:"rgba(239,68,68,0.1)",border:"none",borderRadius:8,padding:"5px 8px",color:"#f87171",cursor:"pointer",fontSize:13 }}>🗑</button>
              </div>
            </div>
          );
        })}

        {/* ── Commands guide ── */}
        <div style={{ marginTop:24,background:"rgba(255,255,255,0.03)",borderRadius:12,padding:"12px 14px",fontSize:12,color:"#4b5563",lineHeight:1.9 }}>
          <div style={{ color:"#7c6ab0",fontWeight:600,marginBottom:4 }}>💡 Exemplos de voz:</div>
          <div>🎤 <span style={{ color:"#8b7cb8" }}>"Reunião dia 5 de julho às 14h"</span> → agenda com data</div>
          <div>🎤 <span style={{ color:"#8b7cb8" }}>"Comprar remédio amanhã às 9h"</span> → detecta categoria</div>
          <div>🎤 <span style={{ color:"#8b7cb8" }}>"Feito" / "Pronto"</span> → conclui a tarefa</div>
          <div>🎤 <span style={{ color:"#8b7cb8" }}>"Próxima" / "Pular"</span> → avança</div>
          <div>🎤 <span style={{ color:"#8b7cb8" }}>"Remover" / "Excluir"</span> → deleta</div>
        </div>

      </div>

      {/* ── Modal ── */}
      {modal && (
        <TaskModal
          initial={modal==="new" ? null : modal.task}
          onSave={handleSaveModal}
          onClose={()=>setModal(null)}
        />
      )}

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.5;transform:scale(1.4)} }
        input::placeholder { color:rgba(255,255,255,0.25); }
        input:focus { border-color:rgba(168,85,247,0.5)!important; }
        ::-webkit-scrollbar { display:none; }
      `}</style>
    </div>
  );
}
