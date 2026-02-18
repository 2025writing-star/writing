import { useState, useRef } from "react";

const GRADE_OPTIONS = [
  { value: "초3", label: "초3" },
  { value: "초4", label: "초4" },
  { value: "초5", label: "초5" },
  { value: "초6", label: "초6" },
  { value: "중1", label: "중1" },
  { value: "중2", label: "중2" },
  { value: "중3", label: "중3" },
];

const TYPE_META = {
  spell:  { label: "맞춤법·문법", color: "#c8140a", bg: "#fff5f5", dot: "#c8140a", icon: "✏️" },
  struct: { label: "문장 구조",   color: "#1a4fa0", bg: "#f0f4ff", dot: "#1a4fa0", icon: "🔤" },
  logic:  { label: "논리성",      color: "#1a7a40", bg: "#f0fff5", dot: "#1a7a40", icon: "🧠" },
};

function buildPrompt(grade) {
  const gradeMap = {
    "초3": "초등학교 3학년", "초4": "초등학교 4학년",
    "초5": "초등학교 5학년", "초6": "초등학교 6학년",
    "중1": "중학교 1학년",   "중2": "중학교 2학년",
    "중3": "중학교 3학년",
  };
  const g = gradeMap[grade] ?? grade;
  const isElemLow  = ["초3","초4"].includes(grade);
  const isElemHigh = ["초5","초6"].includes(grade);

  const criteria = isElemLow
    ? `- 맞춤법·문법: 기본 받침 오류, 띄어쓰기, 간단한 조사 오용\n- 문장 구조: 주어·서술어 존재 여부, 지나친 구어체\n- 논리성: 기준을 매우 낮게 적용. 자신의 생각이 한 문장이라도 있으면 긍정 평가`
    : isElemHigh
    ? `- 맞춤법·문법: 받침·띄어쓰기·조사 오용, 연결 어미 구어체\n- 문장 구조: 주술 호응, 나열형 구어체 → 문어체 연결\n- 논리성: 이유가 있는지 확인. 근거 없는 단정 지적`
    : `- 맞춤법·문법: 맞춤법·문법 전반, 피동/사동 오용, 외래어 표기\n- 문장 구조: 주술 호응, 복문 구조, 접속어 적절성\n- 논리성: 서론·본론·결론 구조, 근거의 타당성, 단락 연결성`;

  return `당신은 ${g} 국어 작문 전문 교사입니다.
첨부된 손글씨 작문 이미지를 분석하여 다음 3가지 영역에서 첨삭하세요.

## 학년 기준 (${g})
${criteria}

## 출력 형식 (반드시 JSON만, 다른 텍스트 없이)
{
  "ocr": "이미지에서 인식한 전체 텍스트 (줄바꿈 \\n으로 표현)",
  "title": "글 제목 (있으면, 없으면 빈 문자열)",
  "errors": [
    {
      "id": 1,
      "type": "spell | struct | logic",
      "original": "오류가 있는 원문 구절 (5단어 이내)",
      "correction": "수정안 (없으면 빈 문자열)",
      "explanation": "${g} 수준에 맞는 짧고 친절한 설명 (1~2문장)"
    }
  ],
  "overall": "${g} 눈높이에 맞는 격려 한마디 (1문장)"
}

오류가 없으면 errors는 빈 배열로 반환하세요.
JSON 외 어떤 텍스트도 출력하지 마세요.`;
}

function EssayRenderer({ ocr, errors, title, overall, studentName, grade }) {
  const [activeId, setActiveId] = useState(null);
  const gradeLabel = GRADE_OPTIONS.find(g => g.value === grade)?.label ?? grade;

  const renderAnnotated = () => {
    if (!ocr) return null;
    const parts = [];
    let cursor = 0;
    const sorted = [...errors].sort((a, b) => ocr.indexOf(a.original) - ocr.indexOf(b.original));
    sorted.forEach((err) => {
      const idx = ocr.indexOf(err.original, cursor);
      if (idx === -1) return;
      if (idx > cursor) parts.push({ type: "text", content: ocr.slice(cursor, idx) });
      parts.push({ type: "err", err });
      cursor = idx + err.original.length;
    });
    if (cursor < ocr.length) parts.push({ type: "text", content: ocr.slice(cursor) });

    return parts.map((p, i) => {
      if (p.type === "text") return <span key={i} style={{ whiteSpace: "pre-wrap" }}>{p.content}</span>;
      const { err } = p;
      const meta = TYPE_META[err.type];
      const isActive = activeId === err.id;
      let deco = {};
      if (err.type === "spell") deco = { borderBottom: `2.5px solid ${meta.color}`, paddingBottom: "1px" };
      else if (err.type === "struct") deco = { borderTop: `2px solid ${meta.color}`, borderLeft: `2px solid ${meta.color}`, borderRight: `2px solid ${meta.color}`, borderRadius: "3px 3px 0 0", padding: "2px 3px 0" };
      else if (err.type === "logic") deco = { backgroundImage: `repeating-linear-gradient(-45deg,transparent,transparent 3px,${meta.color} 3px,${meta.color} 4px)`, backgroundSize: "6px 2px", backgroundPosition: "0 100%", backgroundRepeat: "repeat-x", paddingBottom: "3px" };

      return (
        <span key={i} style={{ position: "relative", display: "inline", cursor: "pointer", ...deco, background: isActive ? meta.bg : "transparent", transition: "background 0.15s" }} onClick={() => setActiveId(isActive ? null : err.id)}>
          {err.type === "spell" && err.correction && (
            <span style={{ position: "absolute", top: "-22px", left: "50%", transform: "translateX(-50%)", fontFamily: "'Nanum Pen Script', cursive", fontSize: "15px", color: meta.color, whiteSpace: "nowrap", pointerEvents: "none", lineHeight: 1 }}>{err.correction}</span>
          )}
          <span style={err.type === "spell" && err.correction ? { textDecoration: "line-through", opacity: 0.5 } : {}}>{err.original}</span>
          <span style={{ display: "inline-block", width: "17px", height: "17px", border: `1.5px solid ${meta.color}`, borderRadius: "50%", fontSize: "9px", fontFamily: "'IBM Plex Mono', monospace", color: isActive ? "#fff" : meta.color, background: isActive ? meta.color : "transparent", textAlign: "center", lineHeight: "15px", verticalAlign: "middle", marginLeft: "2px", transition: "all 0.15s" }}>{err.id}</span>
        </span>
      );
    });
  };

  const counts = { spell: 0, struct: 0, logic: 0 };
  errors.forEach(e => { if (counts[e.type] !== undefined) counts[e.type]++; });

  return (
    <div style={{ background: "#fdfaf4", borderRadius: "2px", boxShadow: "0 2px 4px rgba(0,0,0,0.08), 0 8px 24px rgba(0,0,0,0.13)", position: "relative", overflow: "hidden", fontFamily: "'Nanum Myeongjo', serif" }}>
      <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(transparent,transparent 31px,#ddd8cc 31px,#ddd8cc 32px)", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "absolute", top: 0, bottom: 0, left: "64px", width: "1.5px", background: "rgba(200,20,10,0.15)", pointerEvents: "none", zIndex: 1 }} />

      {/* Header */}
      <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "13px 22px 13px 80px", borderBottom: "1.5px solid #ccc5b0", background: "rgba(253,250,244,0.95)" }}>
        <div style={{ display: "flex", gap: "20px", alignItems: "center" }}>
          {studentName && <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "12px", color: "#8a8070" }}>이름 <strong style={{ fontFamily: "'Nanum Myeongjo', serif", fontSize: "14px", color: "#1a1410" }}>{studentName}</strong></span>}
          <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "12px", color: "#8a8070" }}>{new Date().toLocaleDateString("ko-KR")}</span>
        </div>
        <span style={{ background: "#fff3f3", border: "1.5px solid #c8140a", color: "#c8140a", fontFamily: "'IBM Plex Mono', monospace", fontSize: "11px", fontWeight: 600, padding: "3px 10px", borderRadius: "10px" }}>{gradeLabel}</span>
      </div>

      {/* Body */}
      <div style={{ position: "relative", zIndex: 2, display: "grid", gridTemplateColumns: "1fr 290px" }}>
        <div style={{ padding: "28px 20px 28px 80px", borderRight: "1.5px solid #ccc5b0" }}>
          {title && <div style={{ fontSize: "16px", fontWeight: 700, textAlign: "center", letterSpacing: "2px", marginBottom: "24px" }}>{title}</div>}
          <div style={{ fontSize: "17px", lineHeight: "32px", letterSpacing: "0.5px", wordBreak: "keep-all", position: "relative" }}>{renderAnnotated()}</div>
          <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", marginTop: "24px", padding: "10px 14px", background: "rgba(255,255,255,0.5)", borderRadius: "4px", border: "1px solid #ccc5b0" }}>
            {[
              { label: "맞춤법·문법", el: <div style={{ width: 22, height: 2.5, background: "#c8140a", borderRadius: 2 }} /> },
              { label: "문장 구조",   el: <div style={{ width: 18, height: 10, borderTop: "2px solid #1a4fa0", borderLeft: "2px solid #1a4fa0", borderRight: "2px solid #1a4fa0", borderRadius: "3px 3px 0 0" }} /> },
              { label: "논리성",      el: <div style={{ width: 22, height: 8, backgroundImage: "repeating-linear-gradient(-45deg,transparent,transparent 3px,#1a7a40 3px,#1a7a40 4px)", backgroundSize: "6px 2px", backgroundRepeat: "repeat-x", backgroundPosition: "0 100%" }} /> },
            ].map(({ label, el }) => (
              <div key={label} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "10px", color: "#8a8070", fontFamily: "'IBM Plex Mono', monospace" }}>{el}{label}</div>
            ))}
          </div>
        </div>
        <div style={{ padding: "18px 16px", background: "rgba(253,250,244,0.6)" }}>
          {["spell","struct","logic"].map(type => {
            const meta = TYPE_META[type];
            const errs = errors.filter(e => e.type === type);
            if (!errs.length) return null;
            return (
              <div key={type} style={{ marginBottom: "18px" }}>
                <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "9px", letterSpacing: "2px", textTransform: "uppercase", color: meta.color, borderBottom: `1.5px solid ${meta.color}`, paddingBottom: "5px", marginBottom: "8px", display: "flex", justifyContent: "space-between" }}>
                  <span>{meta.icon} {meta.label}</span><span>{errs.length}건</span>
                </div>
                {errs.map(err => (
                  <div key={err.id} onClick={() => setActiveId(activeId === err.id ? null : err.id)}
                    style={{ padding: "8px 10px", borderRadius: "4px", marginBottom: "6px", fontSize: "12px", lineHeight: 1.6, cursor: "pointer", background: activeId === err.id ? meta.bg : `${meta.bg}88`, borderLeft: `3px solid ${meta.color}`, outline: activeId === err.id ? `1px solid ${meta.color}` : "none", transform: activeId === err.id ? "translateX(3px)" : "none", transition: "all 0.15s" }}>
                    <span style={{ display: "inline-block", width: "15px", height: "15px", border: `1.5px solid ${meta.color}`, borderRadius: "50%", fontSize: "9px", fontFamily: "'IBM Plex Mono', monospace", color: meta.color, textAlign: "center", lineHeight: "13px", verticalAlign: "middle", marginRight: "5px" }}>{err.id}</span>
                    {err.correction ? (<><span style={{ fontWeight: 700, textDecoration: "line-through", opacity: 0.55 }}>{err.original}</span><span style={{ margin: "0 3px", opacity: 0.4 }}>→</span><span style={{ fontWeight: 700, color: meta.color }}>{err.correction}</span></>) : <span style={{ fontWeight: 700, color: meta.color }}>{err.original}</span>}
                    <div style={{ fontSize: "11px", color: "#8a8070", marginTop: "3px" }}>{err.explanation}</div>
                  </div>
                ))}
              </div>
            );
          })}
          {overall && <div style={{ marginTop: "12px", padding: "10px 12px", background: "rgba(255,255,255,0.7)", border: "1px dashed #ccc5b0", borderRadius: "4px", fontSize: "12px", color: "#5a5040", lineHeight: 1.7, fontStyle: "italic" }}>💬 {overall}</div>}
        </div>
      </div>

      {/* Summary */}
      <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 22px", borderTop: "1.5px solid #ccc5b0", background: "rgba(253,250,244,0.97)" }}>
        <div style={{ display: "flex", gap: "14px" }}>
          {Object.entries(counts).map(([type, cnt]) => {
            const meta = TYPE_META[type];
            return <div key={type} style={{ display: "flex", alignItems: "center", gap: "5px", fontFamily: "'IBM Plex Mono', monospace", fontSize: "11px", color: "#5a5040" }}><div style={{ width: 8, height: 8, borderRadius: "50%", background: meta.dot }} />{meta.label} <strong style={{ marginLeft: 3 }}>{cnt}</strong></div>;
          })}
        </div>
        <div style={{ fontFamily: "'Nanum Pen Script', cursive", fontSize: "18px", color: "#c8140a", opacity: 0.7, transform: "rotate(-2deg)" }}>잘 읽었습니다 ✓</div>
      </div>
    </div>
  );
}

export default function App() {
  const [grade, setGrade] = useState("초4");
  const [studentName, setStudentName] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [status, setStatus] = useState("idle");
  const [loadingStep, setLoadingStep] = useState(0);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const fileRef = useRef();

  const STEPS = ["📷 이미지 읽는 중...", "✏️ 첨삭 생성 중...", "✅ 거의 완료..."];

  const handleFile = (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    setImageFile(file); setImagePreview(URL.createObjectURL(file));
    setStatus("idle"); setResult(null);
  };

  const toBase64 = (file) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result.split(",")[1]);
    r.onerror = rej; r.readAsDataURL(file);
  });

  const analyse = async () => {
    if (!imageFile) return;
    setStatus("loading"); setLoadingStep(0);
    const t1 = setTimeout(() => setLoadingStep(1), 8000);
    const t2 = setTimeout(() => setLoadingStep(2), 20000);
    try {
      const b64 = await toBase64(imageFile);
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514", max_tokens: 1000,
          messages: [{ role: "user", content: [
            { type: "image", source: { type: "base64", media_type: imageFile.type, data: b64 } },
            { type: "text", text: buildPrompt(grade) },
          ]}],
        }),
      });
      clearTimeout(t1); clearTimeout(t2);
      const data = await response.json();
      const raw = data.content?.map(c => c.text || "").join("") || "";
      const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
      parsed.errors = (parsed.errors || []).map((e, i) => ({ ...e, id: i + 1 }));
      setResult(parsed); setStatus("done");
    } catch {
      clearTimeout(t1); clearTimeout(t2);
      setErrorMsg("분석 중 오류가 발생했습니다. 이미지를 확인하고 다시 시도해 주세요.");
      setStatus("error");
    }
  };

  const reset = () => { setStatus("idle"); setResult(null); setImageFile(null); setImagePreview(null); setErrorMsg(""); };

  const elemGrades = GRADE_OPTIONS.filter(o => o.value.startsWith("초"));
  const middleGrades = GRADE_OPTIONS.filter(o => o.value.startsWith("중"));

  const gradeBtn = (opt) => (
    <button key={opt.value} onClick={() => setGrade(opt.value)}
      style={{ flex: 1, padding: "7px 0", border: `1.5px solid ${grade === opt.value ? "#c8140a" : "#ccc5b0"}`, borderRadius: "3px", background: grade === opt.value ? "#fff3f3" : "rgba(255,255,255,0.7)", color: grade === opt.value ? "#c8140a" : "#5a5040", fontFamily: "'Nanum Myeongjo', serif", fontSize: "13px", cursor: "pointer", fontWeight: grade === opt.value ? 700 : 400, transition: "all 0.15s" }}>
      {opt.label}
    </button>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#e8e2d8", backgroundImage: "radial-gradient(ellipse at 20% 50%, rgba(200,180,140,0.3) 0%, transparent 60%)", fontFamily: "'Nanum Myeongjo', serif", padding: "36px 20px 60px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;700&family=Nanum+Pen+Script&family=IBM+Plex+Mono:wght@400;600&display=swap');
        * { box-sizing: border-box; }
        button:hover { opacity: 0.88; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.45} }
        @media print { .no-print { display: none !important; } body { background: white !important; padding: 0 !important; } }
      `}</style>

      <div style={{ textAlign: "center", marginBottom: "28px" }} className="no-print">
        <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "10px", letterSpacing: "3px", color: "#7a7060", marginBottom: "8px" }}>// AI 빨간 펜 첨삭 · 국어 작문</div>
        <h1 style={{ fontSize: "26px", fontWeight: 800, color: "#1a1208", margin: 0 }}>손글씨 작문 첨삭</h1>
      </div>

      {status !== "done" && (
        <div style={{ maxWidth: "520px", margin: "0 auto" }} className="no-print">
          <div style={{ background: "#fdfaf4", borderRadius: "4px", boxShadow: "0 2px 4px rgba(0,0,0,0.08), 0 8px 24px rgba(0,0,0,0.1)", padding: "28px", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(transparent,transparent 31px,#ddd8cc 31px,#ddd8cc 32px)", pointerEvents: "none", zIndex: 0 }} />
            <div style={{ position: "absolute", top: 0, bottom: 0, left: "56px", width: "1.5px", background: "rgba(200,20,10,0.12)", pointerEvents: "none", zIndex: 0 }} />

            <div style={{ position: "relative", zIndex: 1 }}>
              {/* Name */}
              <label style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "10px", letterSpacing: "1.5px", color: "#8a8070", display: "block", marginBottom: "5px" }}>이름 (선택)</label>
              <input value={studentName} onChange={e => setStudentName(e.target.value)} placeholder="홍길동"
                style={{ width: "100%", padding: "8px 10px", background: "rgba(255,255,255,0.7)", border: "1.5px solid #ccc5b0", borderRadius: "3px", fontFamily: "'Nanum Myeongjo', serif", fontSize: "14px", color: "#1a1208", outline: "none", marginBottom: "16px" }} />

              {/* Grade — 2 rows */}
              <label style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "10px", letterSpacing: "1.5px", color: "#8a8070", display: "block", marginBottom: "7px" }}>학년</label>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "18px" }}>
                <div style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "9px", color: "#aaa090", width: "24px", flexShrink: 0 }}>초등</span>
                  {elemGrades.map(gradeBtn)}
                </div>
                <div style={{ display: "flex", gap: "5px", alignItems: "center" }}>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "9px", color: "#aaa090", width: "24px", flexShrink: 0 }}>중등</span>
                  {middleGrades.map(gradeBtn)}
                </div>
              </div>

              {/* Upload */}
              <div onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); }} onClick={() => fileRef.current.click()}
                style={{ border: "2px dashed #ccc5b0", borderRadius: "4px", padding: imagePreview ? "10px" : "32px 20px", textAlign: "center", cursor: "pointer", background: "rgba(255,255,255,0.5)", marginBottom: "16px", minHeight: imagePreview ? "auto" : "130px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", transition: "border-color 0.2s" }}>
                {imagePreview
                  ? <img src={imagePreview} alt="preview" style={{ maxWidth: "100%", maxHeight: "240px", objectFit: "contain", borderRadius: "2px" }} />
                  : <><div style={{ fontSize: "32px", marginBottom: "8px" }}>📷</div><div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "11px", color: "#8a8070", lineHeight: 1.7 }}>사진을 드래그하거나 클릭해서 업로드<br /><span style={{ fontSize: "10px", opacity: 0.7 }}>JPG · PNG · HEIC 지원</span></div></>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => handleFile(e.target.files[0])} />

              {status === "loading" && (
                <div style={{ marginBottom: "14px", padding: "12px 16px", background: "#fff3f3", border: "1.5px solid #c8140a", borderRadius: "4px" }}>
                  {STEPS.map((step, i) => <div key={i} style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "12px", color: i <= loadingStep ? "#c8140a" : "#ccc5b0", fontWeight: i === loadingStep ? 600 : 400, marginBottom: i < 2 ? "5px" : 0, animation: i === loadingStep ? "pulse 1.2s ease-in-out infinite" : "none" }}>{step}</div>)}
                </div>
              )}
              {status === "error" && <div style={{ marginBottom: "14px", padding: "10px 14px", background: "#fff3f3", border: "1.5px solid #c8140a", borderRadius: "4px", fontSize: "12px", color: "#c8140a", fontFamily: "'IBM Plex Mono', monospace" }}>⚠️ {errorMsg}</div>}

              <button onClick={analyse} disabled={!imageFile || status === "loading"}
                style={{ width: "100%", padding: "13px", background: imageFile ? "#c8140a" : "#ccc5b0", color: "#fff", border: "none", borderRadius: "3px", fontFamily: "'Nanum Myeongjo', serif", fontSize: "15px", fontWeight: 700, cursor: imageFile ? "pointer" : "not-allowed", letterSpacing: "1px" }}>
                {status === "loading"
                  ? <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}><span style={{ display: "inline-block", width: "14px", height: "14px", border: "2px solid rgba(255,255,255,0.35)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />분석 중...</span>
                  : "✏️ 빨간 펜 첨삭 시작"}
              </button>
            </div>
          </div>
        </div>
      )}

      {status === "done" && result && (
        <div style={{ maxWidth: "900px", margin: "0 auto" }}>
          <div className="no-print" style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px" }}>
            <button onClick={reset} style={{ padding: "8px 16px", background: "transparent", border: "1.5px solid #ccc5b0", borderRadius: "3px", fontFamily: "'IBM Plex Mono', monospace", fontSize: "11px", color: "#7a7060", cursor: "pointer", letterSpacing: "1px" }}>← 새 글 분석</button>
            <button onClick={() => window.print()} style={{ padding: "8px 16px", background: "transparent", border: "1.5px solid #c8140a", borderRadius: "3px", fontFamily: "'IBM Plex Mono', monospace", fontSize: "11px", color: "#c8140a", cursor: "pointer", letterSpacing: "1px" }}>🖨 인쇄</button>
          </div>
          <EssayRenderer ocr={result.ocr} errors={result.errors || []} title={result.title} overall={result.overall} studentName={studentName} grade={grade} />
        </div>
      )}
    </div>
  );
}
