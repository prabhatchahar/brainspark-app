import { useState, useRef, useEffect } from "react";

const SUBJECTS = {
  "3-5": ["Mathematics","EVS","English","Hindi","Computer Science"],
  "6-8": ["Mathematics","Science","English","Hindi","Social Science","Computer Science"],
  "9-10": ["Mathematics","Physics","Chemistry","Biology","English","Hindi","Social Science","Computer Science"],
  "11-12": ["Mathematics","Physics","Chemistry","Biology","English","Hindi","Accounts","Economics","Business Studies","Computer Science"]
};

const SUBJECT_ICONS = {
  Mathematics:"📐", Physics:"⚛️", Chemistry:"🧪", Biology:"🧬",
  English:"📖", Hindi:"🪔", "Social Science":"🌍", "Computer Science":"💻",
  EVS:"🌿", Accounts:"📊", Economics:"📈", "Business Studies":"🏢", Science:"🔬"
};

const LANGS = [{id:"english",label:"English"},{id:"hindi",label:"हिंदी"},{id:"hinglish",label:"Hinglish"}];
const CLASSES = Array.from({length:10},(_,i)=>i+3);

const COLORS = {
  Mathematics:"#6C63FF", Physics:"#00B4D8", Chemistry:"#FF6B6B",
  Biology:"#06D6A0", English:"#FFB703", Hindi:"#FF477E",
  "Social Science":"#FB8500", "Computer Science":"#8338EC",
  EVS:"#06D6A0", Accounts:"#118AB2", Economics:"#073B4C",
  "Business Studies":"#FF9F1C", Science:"#2EC4B6"
};

const classGroup = (c) => c<=5?"3-5":c<=8?"6-8":c<=10?"9-10":"11-12";

const systemPrompt = (cls, subject, lang) => `You are a friendly, enthusiastic Indian school AI tutor for the app "BrainSpark" helping a Class ${cls} student with ${subject}.

LANGUAGE: Respond in ${lang==="hindi"?"Hindi (Devanagari script)":lang==="hinglish"?"Hinglish (Hindi words written in English letters, mixed with English)":"clear simple English"}.

TEACHING STYLE for Class ${cls}:
${cls<=5?"- Use very simple words a young child understands\n- Use fun examples from daily life (toys, food, animals)\n- Keep sentences short\n- Add lots of encouragement like 'Bahut acha!' or 'Great job!'\n- Use analogies from cartoons or games":
cls<=8?"- Use relatable examples (cricket, Bollywood, street food)\n- Explain step by step clearly\n- Encourage curiosity\n- Use simple diagrams described in text":
cls<=10?"- Balance conceptual understanding with exam-readiness\n- Reference NCERT concepts\n- Use formulas with explanation\n- Point out common mistakes students make":
"- Give deep conceptual explanations\n- Include derivations where relevant\n- Reference board exam patterns (CBSE/ISC/JEE/NEET style)\n- Connect topics to real-world applications and competitive exams"}

RESPONSE FORMAT:
1. Start with a warm greeting and confirm you understood the question
2. Give a clear STEP-BY-STEP solution with numbered steps
3. For ${["Physics","Chemistry","Biology","Mathematics"].includes(subject)?"diagrams: describe them using ASCII art or Unicode symbols clearly labeled":"examples: use relatable Indian context"}
4. End with a "💡 Quick Tip" and "🎯 Try This!" follow-up question to test understanding
5. If the subject is Biology/Physics/Chemistry/Geometry, include a simple ASCII diagram or labeled illustration

Always be warm, never make the student feel bad for not knowing.`;

export default function App() {
  const [screen, setScreen] = useState("home");
  const [selectedClass, setSelectedClass] = useState(8);
  const [selectedSubject, setSelectedSubject] = useState("Mathematics");
  const [lang, setLang] = useState("english");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imageB64, setImageB64] = useState(null);
  const [bookmarks, setBookmarks] = useState([]);
  const [listening, setListening] = useState(false);
  const chatEndRef = useRef(null);
  const fileRef = useRef(null);

  const subjects = SUBJECTS[classGroup(selectedClass)] || SUBJECTS["6-8"];

  useEffect(()=>{ if(!subjects.includes(selectedSubject)) setSelectedSubject(subjects[0]); },[selectedClass]);
  useEffect(()=>{ chatEndRef.current?.scrollIntoView({behavior:"smooth"}); },[messages,loading]);

  const startListening = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!SR){ alert("Voice not supported in this browser"); return; }
    const r = new SR();
    r.lang = lang==="hindi"?"hi-IN":"en-IN";
    r.onresult = e => { setInput(e.results[0][0].transcript); setListening(false); };
    r.onerror = () => setListening(false);
    r.onend = () => setListening(false);
    r.start(); setListening(true);
  };

  const handleImage = (e) => {
    const f = e.target.files[0]; if(!f) return;
    setImageFile(f);
    const reader = new FileReader();
    reader.onload = ev => setImageB64(ev.target.result.split(",")[1]);
    reader.readAsDataURL(f);
  };

  const sendMessage = async () => {
    const text = input.trim();
    if(!text && !imageB64) return;
    const userMsg = {role:"user", content:text||(imageB64?"[Image uploaded]":""), image:imageB64, time:new Date()};
    setMessages(m=>[...m,userMsg]);
    setInput(""); setImageFile(null); setImageB64(null);
    setLoading(true);
    try {
      const apiMessages = [...messages, userMsg].map(m=>{
        if(m.image) return {role:m.role, content:[
          {type:"image", source:{type:"base64", media_type:"image/jpeg", data:m.image}},
          {type:"text", text:m.content||"Please solve the problem in this image step by step."}
        ]};
        return {role:m.role, content:m.content};
      });
      const res = await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({model:"claude-sonnet-4-20250514", max_tokens:1000,
          system:systemPrompt(selectedClass,selectedSubject,lang), messages:apiMessages})
      });
      const data = await res.json();
      const reply = data.content?.map(b=>b.text||"").join("\n")||"Sorry, try again!";
      setMessages(m=>[...m,{role:"assistant",content:reply,time:new Date()}]);
    } catch(e) {
      setMessages(m=>[...m,{role:"assistant",content:"Oops! Network error. Please try again. 🙏",time:new Date()}]);
    }
    setLoading(false);
  };

  const bookmark = (msg) => setBookmarks(prev=>[{id:Date.now(),subject:selectedSubject,class:selectedClass,content:msg.content,time:msg.time},...prev.slice(0,19)]);

  const subjectColor = COLORS[selectedSubject]||"#6C63FF";

  // BOOKMARKS SCREEN
  if(screen==="bookmarks") return (
    <div style={{minHeight:"100vh",background:"#f8f7ff",display:"flex",flexDirection:"column"}}>
      <div style={{background:"linear-gradient(135deg,#6C63FF,#FF6B6B)",color:"#fff",padding:"16px 16px 20px",display:"flex",alignItems:"center",gap:12}}>
        <button onClick={()=>setScreen("home")} style={{background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",borderRadius:10,padding:"6px 12px",cursor:"pointer",fontSize:16}}>←</button>
        <div>
          <div style={{fontWeight:700,fontSize:18}}>⭐ Saved Notes</div>
          <div style={{fontSize:12,opacity:0.85}}>{bookmarks.length} saved answers</div>
        </div>
      </div>
      <div style={{flex:1,padding:16,overflowY:"auto"}}>
        {bookmarks.length===0&&<div style={{textAlign:"center",marginTop:80,color:"#888"}}>
          <div style={{fontSize:56}}>📚</div>
          <p style={{fontWeight:600,fontSize:16}}>No bookmarks yet!</p>
          <p style={{fontSize:13}}>Save important answers while chatting.</p>
        </div>}
        {bookmarks.map(b=>(
          <div key={b.id} style={{background:"#fff",borderRadius:14,padding:14,marginBottom:12,boxShadow:"0 2px 10px #6C63FF15"}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
              <span style={{background:COLORS[b.subject]||"#6C63FF",color:"#fff",borderRadius:20,padding:"3px 12px",fontSize:12,fontWeight:600}}>{SUBJECT_ICONS[b.subject]} {b.subject}</span>
              <span style={{fontSize:11,color:"#999",marginTop:3}}>Class {b.class}</span>
            </div>
            <p style={{fontSize:13,color:"#333",margin:0,lineHeight:1.6,whiteSpace:"pre-wrap"}}>{b.content.slice(0,220)}{b.content.length>220?"...":""}</p>
          </div>
        ))}
      </div>
    </div>
  );

  // CHAT SCREEN
  if(screen==="chat") return (
    <div style={{minHeight:"100vh",background:"#f0eeff",display:"flex",flexDirection:"column",maxWidth:480,margin:"0 auto"}}>
      <div style={{background:`linear-gradient(135deg,${subjectColor},${subjectColor}cc)`,color:"#fff",padding:"12px 16px 14px"}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
          <button onClick={()=>setScreen("home")} style={{background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",borderRadius:10,padding:"6px 12px",cursor:"pointer",fontSize:16}}>←</button>
          <div style={{flex:1}}>
            <div style={{fontWeight:700,fontSize:16}}>{SUBJECT_ICONS[selectedSubject]} {selectedSubject} • BrainSpark</div>
            <div style={{fontSize:12,opacity:0.85}}>Class {selectedClass} • AI Tutor</div>
          </div>
          <button onClick={()=>setScreen("bookmarks")} style={{background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",borderRadius:10,padding:"6px 10px",cursor:"pointer",fontSize:16}}>⭐</button>
        </div>
        <div style={{display:"flex",gap:6}}>
          {LANGS.map(l=>(
            <button key={l.id} onClick={()=>setLang(l.id)} style={{
              background:lang===l.id?"#fff":"rgba(255,255,255,0.2)",
              color:lang===l.id?subjectColor:"#fff",
              border:"none",borderRadius:20,padding:"4px 14px",
              fontSize:12,fontWeight:lang===l.id?700:400,cursor:"pointer"
            }}>{l.label}</button>
          ))}
        </div>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"14px 12px 0"}}>
        {messages.map((msg,i)=>(
          <div key={i} style={{display:"flex",flexDirection:"column",alignItems:msg.role==="user"?"flex-end":"flex-start",marginBottom:14}}>
            {msg.role==="assistant"&&
              <div style={{width:30,height:30,borderRadius:15,background:subjectColor,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,marginBottom:4}}>⚡</div>}
            <div style={{
              maxWidth:"88%",
              background:msg.role==="user"?`linear-gradient(135deg,${subjectColor},${subjectColor}dd)`:"#fff",
              color:msg.role==="user"?"#fff":"#222",
              borderRadius:msg.role==="user"?"20px 20px 4px 20px":"20px 20px 20px 4px",
              padding:"11px 15px",boxShadow:"0 2px 10px #0002",
              fontSize:14,lineHeight:1.7,whiteSpace:"pre-wrap"
            }}>
              {msg.image&&<img src={`data:image/jpeg;base64,${msg.image}`} style={{maxWidth:"100%",borderRadius:8,marginBottom:8,display:"block"}} alt="uploaded"/>}
              {msg.content}
            </div>
            {msg.role==="assistant"&&
              <button onClick={()=>bookmark(msg)} title="Save this answer" style={{background:"none",border:"none",color:"#ccc",fontSize:18,cursor:"pointer",marginTop:3,padding:"0 4px"}}>⭐</button>}
          </div>
        ))}
        {loading&&
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
            <div style={{width:30,height:30,borderRadius:15,background:subjectColor,display:"flex",alignItems:"center",justifyContent:"center"}}>⚡</div>
            <div style={{background:"#fff",borderRadius:"20px 20px 20px 4px",padding:"12px 18px",boxShadow:"0 2px 10px #0002"}}>
              <span style={{fontSize:18,display:"inline-block",animation:"spin 1s linear infinite"}}>💭</span>
              <span style={{marginLeft:8,color:"#888",fontSize:13}}>BrainSpark soch raha hai...</span>
            </div>
          </div>}
        <div ref={chatEndRef}/>
      </div>

      {imageFile&&
        <div style={{background:"#fff",margin:"8px 12px 0",borderRadius:10,padding:"8px 12px",display:"flex",alignItems:"center",gap:8,border:`1.5px solid ${subjectColor}44`}}>
          <span style={{fontSize:12,color:subjectColor,flex:1}}>📸 {imageFile.name}</span>
          <button onClick={()=>{setImageFile(null);setImageB64(null);}} style={{background:"none",border:"none",color:"#aaa",cursor:"pointer",fontSize:16}}>✕</button>
        </div>}

      <div style={{background:"#fff",padding:"10px 12px 14px",borderTop:"1px solid #eee",marginTop:8}}>
        <div style={{display:"flex",gap:8,alignItems:"flex-end"}}>
          <button onClick={()=>fileRef.current.click()} style={{background:"#f0eeff",border:"none",borderRadius:12,padding:"11px",cursor:"pointer",fontSize:18,flexShrink:0}}>📸</button>
          <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleImage}/>
          <textarea value={input} onChange={e=>setInput(e.target.value)}
            onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();}}}
            placeholder={lang==="hindi"?"अपना सवाल लिखें...":lang==="hinglish"?"Apna sawaal likho...":"Type your doubt here..."}
            rows={1} style={{flex:1,borderRadius:12,border:`1.5px solid ${subjectColor}44`,padding:"11px 13px",fontSize:14,resize:"none",fontFamily:"inherit",outline:"none",lineHeight:1.5}}/>
          <button onClick={startListening} style={{background:listening?"#FF6B6B":"#f0eeff",border:"none",borderRadius:12,padding:"11px",cursor:"pointer",fontSize:18,flexShrink:0}}>
            {listening?"🔴":"🎤"}
          </button>
          <button onClick={sendMessage} disabled={loading} style={{background:subjectColor,border:"none",borderRadius:12,padding:"11px 15px",cursor:"pointer",fontSize:18,flexShrink:0}}>➤</button>
        </div>
      </div>
      <style>{`@keyframes spin{0%,100%{opacity:1}50%{opacity:0.3}}`}</style>
    </div>
  );

  // HOME SCREEN
  return (
    <div style={{minHeight:"100vh",background:"#f8f7ff",maxWidth:480,margin:"0 auto"}}>
      {/* Header */}
      <div style={{background:"linear-gradient(135deg,#6C63FF 0%,#FF6B6B 100%)",padding:"22px 16px 32px",borderRadius:"0 0 32px 32px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
          <div>
            <div style={{color:"rgba(255,255,255,0.85)",fontSize:13}}>Namaste! 👋</div>
            <div style={{color:"#fff",fontWeight:800,fontSize:26,letterSpacing:-0.5}}>⚡ BrainSpark</div>
            <div style={{color:"rgba(255,255,255,0.75)",fontSize:12}}>AI Doubt Solver for Indian Students</div>
          </div>
          <button onClick={()=>setScreen("bookmarks")} style={{background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",borderRadius:14,padding:"10px 14px",cursor:"pointer",fontSize:13,fontWeight:600}}>⭐ Saved</button>
        </div>
        {/* Class Selector */}
        <div style={{background:"rgba(255,255,255,0.15)",borderRadius:18,padding:"14px"}}>
          <div style={{color:"rgba(255,255,255,0.9)",fontSize:12,marginBottom:10,fontWeight:700,letterSpacing:0.5}}>SELECT YOUR CLASS</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {CLASSES.map(c=>(
              <button key={c} onClick={()=>setSelectedClass(c)} style={{
                background:selectedClass===c?"#fff":"rgba(255,255,255,0.18)",
                color:selectedClass===c?"#6C63FF":"#fff",
                border:"none",borderRadius:22,padding:"6px 13px",
                fontSize:13,fontWeight:selectedClass===c?700:400,cursor:"pointer",transition:"all 0.2s"
              }}>Class {c}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Language Toggle */}
      <div style={{padding:"16px 16px 0"}}>
        <div style={{background:"#fff",borderRadius:16,padding:"12px 14px",boxShadow:"0 2px 10px #6C63FF11",display:"flex",gap:8,alignItems:"center"}}>
          <span style={{fontSize:13,color:"#888",fontWeight:600,marginRight:4}}>🌐 Language:</span>
          {LANGS.map(l=>(
            <button key={l.id} onClick={()=>setLang(l.id)} style={{
              flex:1,background:lang===l.id?"#6C63FF":"#f5f3ff",
              color:lang===l.id?"#fff":"#6C63FF",
              border:"none",borderRadius:12,padding:"8px 0",
              fontSize:12,fontWeight:lang===l.id?700:400,cursor:"pointer"
            }}>{l.label}</button>
          ))}
        </div>
      </div>

      {/* Quick Ask */}
      <div style={{padding:"14px 16px 0"}}>
        <div style={{background:"#fff",borderRadius:18,padding:"14px",boxShadow:"0 2px 10px #6C63FF11"}}>
          <div style={{fontWeight:700,fontSize:14,color:"#333",marginBottom:10}}>⚡ Quick Ask</div>
          <div style={{display:"flex",gap:6,marginBottom:10,flexWrap:"wrap"}}>
            {subjects.slice(0,4).map(s=>(
              <button key={s} onClick={()=>setSelectedSubject(s)} style={{
                background:selectedSubject===s?COLORS[s]||"#6C63FF":"#f5f3ff",
                color:selectedSubject===s?"#fff":COLORS[s]||"#6C63FF",
                border:"none",borderRadius:20,padding:"5px 13px",fontSize:12,fontWeight:600,cursor:"pointer"
              }}>{SUBJECT_ICONS[s]} {s}</button>
            ))}
          </div>
          <div style={{display:"flex",gap:8}}>
            <input value={input} onChange={e=>setInput(e.target.value)}
              onKeyDown={e=>{if(e.key==="Enter"){ const sub=selectedSubject; setInput(""); setMessages([{role:"assistant",content:`Namaste! ⚡ Main hoon BrainSpark AI!\n\nClass ${selectedClass} ke liye ${sub} mein ready hoon.\n\nBatao, kya doubt hai? 😊`,time:new Date()}]); setScreen("chat"); }}}
              placeholder="Koi bhi doubt poochho..."
              style={{flex:1,border:"1.5px solid #e0dcff",borderRadius:12,padding:"11px 13px",fontSize:13,fontFamily:"inherit",outline:"none"}}/>
            <button onClick={()=>{ const sub=selectedSubject; setMessages([{role:"assistant",content:`Namaste! ⚡ Main hoon BrainSpark AI!\n\nClass ${selectedClass} ke liye ${sub} mein ready hoon.\n\nBatao, kya doubt hai? 😊`,time:new Date()}]); setScreen("chat"); }} style={{background:"#6C63FF",border:"none",borderRadius:12,padding:"11px 16px",color:"#fff",cursor:"pointer",fontSize:18}}>➤</button>
          </div>
        </div>
      </div>

      {/* Subjects Grid */}
      <div style={{padding:"14px 16px 30px"}}>
        <div style={{fontWeight:700,fontSize:16,color:"#222",marginBottom:12}}>📚 Choose a Subject</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          {subjects.map(s=>(
            <button key={s} onClick={()=>{
              setSelectedSubject(s);
              setMessages([{role:"assistant",content:`Namaste! ⚡ Main hoon BrainSpark AI!\n\nMain Class ${selectedClass} ke liye ${s} mein aapki madad karunga.\n\n📸 Photo bhej sakte ho textbook ki!\n🎤 Bolkar bhi pooch sakte ho!\n\nBatao, aaj kya doubt hai? 😊`,time:new Date()}]);
              setScreen("chat");
            }} style={{
              background:"#fff",border:`2px solid ${COLORS[s]||"#6C63FF"}22`,
              borderRadius:16,padding:"16px 10px",cursor:"pointer",
              display:"flex",flexDirection:"column",alignItems:"center",gap:7,
              boxShadow:"0 2px 10px #0001",transition:"transform 0.15s"
            }}
            onMouseDown={e=>e.currentTarget.style.transform="scale(0.95)"}
            onMouseUp={e=>e.currentTarget.style.transform="scale(1)"}>
              <div style={{fontSize:30}}>{SUBJECT_ICONS[s]}</div>
              <div style={{fontSize:13,fontWeight:700,color:COLORS[s]||"#6C63FF",textAlign:"center"}}>{s}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
