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

const systemPrompt = (cls, subject, lang) => `You are a friendly, enthusiastic Indian school AI tutor named "Gyani" helping a Class ${cls} student with ${subject}.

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

Always be warm, never make the student feel bad for not knowing. Use "Aapka sawaal bahut acha hai!" style encouragement.`;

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
  const recogRef = useRef(null);

  const subjects = SUBJECTS[classGroup(selectedClass)] || SUBJECTS["6-8"];

  useEffect(()=>{
    if(!subjects.includes(selectedSubject)) setSelectedSubject(subjects[0]);
  },[selectedClass]);

  useEffect(()=>{ chatEndRef.current?.scrollIntoView({behavior:"smooth"}); },[messages,loading]);

  const startListening = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!SR){ alert("Voice not supported in this browser"); return; }
    const r = new SR();
    r.lang = lang==="hindi"?"hi-IN":"en-IN";
    r.continuous = false;
    r.onresult = e => { setInput(e.results[0][0].transcript); setListening(false); };
    r.onerror = () => setListening(false);
    r.onend = () => setListening(false);
    r.start();
    recogRef.current = r;
    setListening(true);
  };

  const handleImage = (e) => {
    const f = e.target.files[0];
    if(!f) return;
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
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          model:"claude-sonnet-4-20250514",
          max_tokens:1000,
          system: systemPrompt(selectedClass, selectedSubject, lang),
          messages: apiMessages
        })
      });
      const data = await res.json();
      const reply = data.content?.map(b=>b.text||"").join("\n") || "Sorry, I couldn't get a response. Please try again!";
      setMessages(m=>[...m,{role:"assistant", content:reply, time:new Date()}]);
    } catch(e) {
      setMessages(m=>[...m,{role:"assistant", content:"Oops! Network error. Please check your connection and try again. 🙏", time:new Date()}]);
    }
    setLoading(false);
  };

  const bookmark = (msg) => {
    const b = {id:Date.now(), subject:selectedSubject, class:selectedClass, content:msg.content, time:msg.time};
    setBookmarks(prev=>[b,...prev.slice(0,19)]);
  };

  const startChat = (subj) => {
    setSelectedSubject(subj);
    setMessages([{
      role:"assistant",
      content:`Namaste! 🙏 Main hoon **Gyani**, aapka AI tutor!\n\nMain Class ${selectedClass} ke liye ${subj} mein aapki madad karunga.\n\n📸 Aap photo bhi bhej sakte hain apne textbook ki!\n🎤 Ya bolkar bhi pooch sakte hain!\n\nBatao, aaj kya doubt hai? 😊`,
      time:new Date()
    }]);
    setScreen("chat");
  };

  const subjectColor = COLORS[selectedSubject]||"#6C63FF";

  if(screen==="bookmarks") return (
    <div style={{minHeight:"100vh",background:"#f8f7ff",display:"flex",flexDirection:"column"}}>
      <div style={{background:"#6C63FF",color:"#fff",padding:"16px",display:"flex",alignItems:"center",gap:12}}>
        <button onClick={()=>setScreen("home")} style={{background:"none",border:"none",color:"#fff",fontSize:22,cursor:"pointer"}}>←</button>
        <span style={{fontWeight:700,fontSize:18}}>⭐ Bookmarks</span>
      </div>
      <div style={{flex:1,padding:16,overflowY:"auto"}}>
        {bookmarks.length===0&&<div style={{textAlign:"center",marginTop:60,color:"#888"}}>
          <div style={{fontSize:48}}>📚</div>
          <p>No bookmarks yet!</p>
          <p style={{fontSize:13}}>Save important answers while chatting.</p>
        </div>}
        {bookmarks.map(b=>(
          <div key={b.id} style={{background:"#fff",borderRadius:12,padding:14,marginBottom:12,boxShadow:"0 2px 8px #6C63FF22"}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
              <span style={{background:COLORS[b.subject]||"#6C63FF",color:"#fff",borderRadius:20,padding:"2px 10px",fontSize:12,fontWeight:600}}>{b.subject}</span>
              <span style={{fontSize:11,color:"#999"}}>Class {b.class}</span>
            </div>
            <p style={{fontSize:13,color:"#333",margin:0,lineHeight:1.6,whiteSpace:"pre-wrap"}}>{b.content.slice(0,200)}{b.content.length>200?"...":""}</p>
          </div>
        ))}
      </div>
    </div>
  );

  if(screen==="chat") return (
    <div style={{minHeight:"100vh",background:"#f8f7ff",display:"flex",flexDirection:"column",maxWidth:480,margin:"0 auto"}}>
      <div style={{background:subjectColor,color:"#fff",padding:"12px 16px"}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
          <button onClick={()=>setScreen("home")} style={{background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",borderRadius:8,padding:"4px 10px",cursor:"pointer",fontSize:16}}>←</button>
          <div style={{flex:1}}>
            <div style={{fontWeight:700,fontSize:16}}>{SUBJECT_ICONS[selectedSubject]} {selectedSubject}</div>
            <div style={{fontSize:12,opacity:0.85}}>Class {selectedClass} • Gyani AI Tutor</div>
          </div>
          <button onClick={()=>setScreen("bookmarks")} style={{background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",borderRadius:8,padding:"4px 10px",cursor:"pointer",fontSize:16}}>⭐</button>
        </div>
        <div style={{display:"flex",gap:6,overflowX:"auto",paddingBottom:2}}>
          {LANGS.map(l=>(
            <button key={l.id} onClick={()=>setLang(l.id)} style={{
              background:lang===l.id?"#fff":"rgba(255,255,255,0.2)",
              color:lang===l.id?subjectColor:"#fff",
              border:"none",borderRadius:20,padding:"4px 12px",
              fontSize:12,fontWeight:lang===l.id?700:400,cursor:"pointer",whiteSpace:"nowrap"
            }}>{l.label}</button>
          ))}
        </div>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"12px 12px 0"}}>
        {messages.map((msg,i)=>(
          <div key={i} style={{display:"flex",flexDirection:"column",alignItems:msg.role==="user"?"flex-end":"flex-start",marginBottom:12}}>
            {msg.role==="assistant"&&<div style={{width:28,height:28,borderRadius:14,background:subjectColor,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,marginBottom:4}}>🎓</div>}
            <div style={{
              maxWidth:"85%",background:msg.role==="user"?"#6C63FF":"#fff",
              color:msg.role==="user"?"#fff":"#222",
              borderRadius:msg.role==="user"?"18px 18px 4px 18px":"18px 18px 18px 4px",
              padding:"10px 14px",
              boxShadow:"0 2px 8px #0001",
              fontSize:14,lineHeight:1.65,whiteSpace:"pre-wrap"
            }}>
              {msg.image&&<div style={{marginBottom:8}}>
                <img src={`data:image/jpeg;base64,${msg.image}`} style={{maxWidth:"100%",borderRadius:8}} alt="uploaded"/>
              </div>}
              {msg.content}
            </div>
            {msg.role==="assistant"&&(
              <button onClick={()=>bookmark(msg)} style={{background:"none",border:"none",color:"#ccc",fontSize:18,cursor:"pointer",marginTop:2}}>⭐</button>
            )}
          </div>
        ))}
        {loading&&<div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
          <div style={{width:28,height:28,borderRadius:14,background:subjectColor,display:"flex",alignItems:"center",justifyContent:"center"}}>🎓</div>
          <div style={{background:"#fff",borderRadius:"18px 18px 18px 4px",padding:"12px 16px",boxShadow:"0 2px 8px #0001"}}>
            <span style={{display:"inline-block",animation:"pulse 1s infinite",fontSize:20}}>💭</span>
            <span style={{marginLeft:8,color:"#888",fontSize:13}}>Gyani soch raha hai...</span>
          </div>
        </div>}
        <div ref={chatEndRef}/>
      </div>

      {imageFile&&<div style={{background:"#fff",margin:"0 12px",borderRadius:8,padding:"6px 10px",display:"flex",alignItems:"center",gap:8,border:"1px solid #6C63FF44"}}>
        <span style={{fontSize:12,color:"#6C63FF",flex:1}}>📸 {imageFile.name}</span>
        <button onClick={()=>{setImageFile(null);setImageB64(null);}} style={{background:"none",border:"none",color:"#999",cursor:"pointer"}}>✕</button>
      </div>}

      <div style={{background:"#fff",padding:"10px 12px",borderTop:"1px solid #eee"}}>
        <div style={{display:"flex",gap:8,alignItems:"flex-end"}}>
          <button onClick={()=>fileRef.current.click()} style={{background:"#f0eeff",border:"none",borderRadius:10,padding:"10px",cursor:"pointer",fontSize:18}}>📸</button>
          <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleImage}/>
          <textarea
            value={input} onChange={e=>setInput(e.target.value)}
            onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();}}}
            placeholder={lang==="hindi"?"अपना सवाल लिखें...":lang==="hinglish"?"Apna sawaal likho...":"Type your doubt here..."}
            rows={1} style={{flex:1,borderRadius:10,border:"1.5px solid #e0dcff",padding:"10px 12px",fontSize:14,resize:"none",fontFamily:"inherit",outline:"none",lineHeight:1.5}}
          />
          <button onClick={startListening} style={{background:listening?"#FF6B6B":"#f0eeff",border:"none",borderRadius:10,padding:"10px",cursor:"pointer",fontSize:18}}>
            {listening?"🔴":"🎤"}
          </button>
          <button onClick={sendMessage} disabled={loading} style={{background:"#6C63FF",border:"none",borderRadius:10,padding:"10px 14px",cursor:"pointer",fontSize:18}}>
            ➤
          </button>
        </div>
      </div>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}`}</style>
    </div>
  );

  return (
    <div style={{minHeight:"100vh",background:"#f8f7ff",maxWidth:480,margin:"0 auto"}}>
      <div style={{background:"linear-gradient(135deg,#6C63FF,#FF6B6B)",padding:"20px 16px 28px",borderRadius:"0 0 28px 28px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
          <div>
            <div style={{color:"rgba(255,255,255,0.85)",fontSize:13}}>Namaste! 👋</div>
            <div style={{color:"#fff",fontWeight:700,fontSize:22}}>Gyani AI Tutor</div>
          </div>
          <button onClick={()=>setScreen("bookmarks")} style={{background:"rgba(255,255,255,0.2)",border:"none",color:"#fff",borderRadius:12,padding:"8px 14px",cursor:"pointer",fontSize:13}}>⭐ Saved</button>
        </div>

        <div style={{background:"rgba(255,255,255,0.15)",borderRadius:16,padding:"12px 14px"}}>
          <div style={{color:"rgba(255,255,255,0.85)",fontSize:12,marginBottom:8,fontWeight:600}}>SELECT YOUR CLASS</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {CLASSES.map(c=>(
              <button key={c} onClick={()=>setSelectedClass(c)} style={{
                background:selectedClass===c?"#fff":"rgba(255,255,255,0.2)",
                color:selectedClass===c?"#6C63FF":"#fff",
                border:"none",borderRadius:20,padding:"5px 12px",
                fontSize:13,fontWeight:selectedClass===c?700:400,cursor:"pointer"
              }}>Class {c}</button>
            ))}
          </div>
        </div>
      </div>

      <div style={{padding:"16px 12px"}}>
        <div style={{fontWeight:700,fontSize:16,color:"#222",marginBottom:14}}>📚 Choose a Subject</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          {subjects.map(s=>(
            <button key={s} onClick={()=>startChat(s)} style={{
              background:"#fff",border:`2px solid ${COLORS[s]||"#6C63FF"}22`,
              borderRadius:14,padding:"14px 10px",cursor:"pointer",
              display:"flex",flexDirection:"column",alignItems:"center",gap:6,
              transition:"transform 0.15s",boxShadow:"0 2px 8px #0001"
            }}
            onMouseDown={e=>e.currentTarget.style.transform="scale(0.96)"}
            onMouseUp={e=>e.currentTarget.style.transform="scale(1)"}
            >
              <div style={{fontSize:28}}>{SUBJECT_ICONS[s]}</div>
              <div style={{fontSize:13,fontWeight:600,color:COLORS[s]||"#6C63FF",textAlign:"center"}}>{s}</div>
            </button>
          ))}
        </div>
      </div>

      <div style={{padding:"0 12px 24px"}}>
        <div style={{fontWeight:700,fontSize:16,color:"#222",marginBottom:12}}>⚡ Quick Ask</div>
        <div style={{background:"#fff",borderRadius:16,padding:"12px 14px",boxShadow:"0 2px 8px #6C63FF11"}}>
          <div style={{display:"flex",gap:8,marginBottom:10}}>
            {subjects.slice(0,3).map(s=>(
              <button key={s} onClick={()=>setSelectedSubject(s)} style={{
                background:selectedSubject===s?COLORS[s]||"#6C63FF":"#f5f3ff",
                color:selectedSubject===s?"#fff":COLORS[s]||"#6C63FF",
                border:"none",borderRadius:20,padding:"5px 12px",fontSize:12,fontWeight:600,cursor:"pointer"
              }}>{s}</button>
            ))}
          </div>
          <div style={{display:"flex",gap:8}}>
            <input
              value={input} onChange={e=>setInput(e.target.value)}
              onKeyDown={e=>{if(e.key==="Enter"){startChat(selectedSubject);setTimeout(()=>sendMessage(),100);}}}
              placeholder="Koi bhi doubt poochho..."
              style={{flex:1,border:"1.5px solid #e0dcff",borderRadius:10,padding:"10px 12px",fontSize:13,fontFamily:"inherit",outline:"none"}}
            />
            <button onClick={()=>{startChat(selectedSubject);}} style={{background:"#6C63FF",border:"none",borderRadius:10,padding:"10px 14px",color:"#fff",cursor:"pointer",fontSize:16}}>➤</button>
          </div>
        </div>
      </div>

      <div style={{padding:"0 12px 32px"}}>
        <div style={{fontWeight:700,fontSize:16,color:"#222",marginBottom:12}}>🌐 Language</div>
        <div style={{display:"flex",gap:8}}>
          {LANGS.map(l=>(
            <button key={l.id} onClick={()=>setLang(l.id)} style={{
              flex:1,background:lang===l.id?"#6C63FF":"#fff",
              color:lang===l.id?"#fff":"#6C63FF",
              border:"1.5px solid #6C63FF44",borderRadius:12,
              padding:"10px 0",fontSize:13,fontWeight:lang===l.id?700:400,cursor:"pointer"
            }}>{l.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
