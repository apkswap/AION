import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import "./style.css";

type Stage = "brief" | "policy" | "execute" | "verify";
type WorkerEvent =
  | { type: "stage"; stage: Stage }
  | { type: "session"; sessionId: string; agent: string; model: string }
  | { type: "tool"; name: string; status: string }
  | { type: "result"; text: string }
  | { type: "error"; message: string };

type View = "overview" | "gateway" | "planner" | "models";
type NodeState = "idle" | "active" | "complete" | "error";

const copy = {
  fa: {
    overview: "نمای کلی", gateway: "درگاه اجرا", planner: "فضای برنامه‌ریزی", models: "مدل‌ها",
    title: "مرکز فرماندهی هوشمند", subtitle: "نمای زنده و شفاف از اجرای محلی AION",
    connected: "رابط دسکتاپ", browser: "حالت پیش‌نمایش مرورگر", local: "استنتاج محلی · Ollama",
    activeRun: "اجرای فعال", noRun: "اجرایی فعال نیست", objective: "هدف مأموریت",
    run: "اجرای برنامه‌ریز", running: "در حال اجرا…", model: "مدل محلی",
    timeline: "خط زمانی رویدادها", result: "خروجی نهایی", empty: "با شروع اجرا، رویدادهای واقعی اینجا نمایش داده می‌شوند.",
    emptyResult: "پس از پایان اجرای موفق، خروجی اینجا قرار می‌گیرد.",
    placeholder: "هدف مأموریت را دقیق بنویسید…", desktop: "برای اجرای Agent، برنامه دسکتاپ AION را باز کنید.",
    theme: "تغییر پوسته", stages: { brief: "ثبت هدف", policy: "بررسی سیاست مدل", execute: "اجرای OpenCode", verify: "اعتبارسنجی" },
    nodes: { request: "درخواست کاربر", coordinator: "هماهنگ‌کننده", model: "مدل محلی", tool: "فراخوانی ابزار", verify: "اعتبارسنجی", output: "خروجی" },
    inspector: "بازرس اجرا", selectNode: "برای مشاهده جزئیات، یک گره را انتخاب کنید.",
    status: { idle: "آماده", active: "در حال اجرا", complete: "تکمیل‌شده", error: "ناموفق" },
    waiting: "در انتظار رویداد", session: "نشست OpenCode", toolName: "ابزار", modelName: "مدل",
    sessionId: "شناسه نشست", eventCount: "رویداد ثبت‌شده", noOutput: "هنوز خروجی‌ای ثبت نشده است.",
    modelTitle: "مدل‌های مجاز محلی", modelNote: "فقط مدل‌های موجود در فهرست مجاز محلی قابل انتخاب هستند. هیچ سرویس پولی به‌صورت خودکار فعال نمی‌شود.",
    navGroup: "محیط کار", system: "سیستم محلی", disconnected: "وضعیت اتصال در این پیش‌نمایش قابل بررسی نیست.",
    success: "اجرا با موفقیت پایان یافت", failed: "اجرا با خطا متوقف شد",
  },
  en: {
    overview: "Overview", gateway: "Execution Gateway", planner: "Planning Workspace", models: "Models",
    title: "AI Operations Center", subtitle: "A transparent live view of AION local execution",
    connected: "Desktop runtime", browser: "Browser preview", local: "Local inference · Ollama",
    activeRun: "Active execution", noRun: "No active execution", objective: "Mission objective",
    run: "Run planner", running: "Running…", model: "Local model",
    timeline: "Execution timeline", result: "Final output", empty: "Real runtime events will appear here when an execution starts.",
    emptyResult: "The result appears here after a successful run.",
    placeholder: "Describe the mission objective…", desktop: "Open the AION desktop app to run the agent.",
    theme: "Toggle theme", stages: { brief: "Capture objective", policy: "Model policy", execute: "OpenCode execution", verify: "Verification" },
    nodes: { request: "User request", coordinator: "Coordinator", model: "Local model", tool: "Tool invocation", verify: "Verification", output: "Output" },
    inspector: "Execution inspector", selectNode: "Select a node to inspect its details.",
    status: { idle: "Idle", active: "Running", complete: "Completed", error: "Failed" },
    waiting: "Waiting for event", session: "OpenCode session", toolName: "Tool", modelName: "Model",
    sessionId: "Session ID", eventCount: "Recorded events", noOutput: "No output has been recorded yet.",
    modelTitle: "Allowed local models", modelNote: "Only models in the local allowlist can be selected. No paid provider is enabled automatically.",
    model: "Local model", navGroup: "Workspace", system: "Local system",
    disconnected: "Connection state cannot be verified in browser preview.",
    success: "Execution completed successfully", failed: "Execution stopped with an error",
  },
};

function App() {
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  const [theme, setTheme] = useState("dark");
  const [view, setView] = useState<View>("gateway");
  const [objective, setObjective] = useState("");
  const [modelID, setModel] = useState("qwen3:0.6b");
  const [events, setEvents] = useState<WorkerEvent[]>([]);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [selectedNode, setSelectedNode] = useState("coordinator");
  const t = copy[language];
  const desktop = isTauri();
  const stage = [...events].reverse().find((item): item is Extract<WorkerEvent, {type:"stage"}> => item.type === "stage")?.stage;
  const session = events.find((item): item is Extract<WorkerEvent, {type:"session"}> => item.type === "session");
  const tools = events.filter((item): item is Extract<WorkerEvent, {type:"tool"}> => item.type === "tool");
  const nodes = useMemo(() => {
    const state = (activeAt: Stage, completedAt?: Stage): NodeState => {
      if (error) return stage === activeAt ? "error" : "idle";
      if (result && completedAt === "verify") return "complete";
      if (stage === activeAt) return "active";
      const order: Stage[] = ["brief", "policy", "execute", "verify"];
      if (stage && order.indexOf(stage) > order.indexOf(activeAt)) return "complete";
      return "idle";
    };
    return [
      { id:"request", title:t.nodes.request, detail:objective || t.waiting, state:state("brief") },
      { id:"coordinator", title:t.nodes.coordinator, detail:stage ? t.stages[stage] : t.waiting, state:state("policy") },
      { id:"model", title:t.nodes.model, detail:session?.model || modelID, state:session ? (result ? "complete" : "active") : state("execute") },
      { id:"tool", title:t.nodes.tool, detail:tools.length ? tools.map(x=>x.name).join(", ") : t.waiting, state:tools.length ? "complete" : "idle" },
      { id:"verify", title:t.nodes.verify, detail:result ? t.success : error || t.waiting, state:state("verify") },
      { id:"output", title:t.nodes.output, detail:result ? t.success : t.noOutput, state:result ? "complete" : "idle" },
    ] as {id:string;title:string;detail:string;state:NodeState}[];
  }, [events, error, result, objective, modelID, stage, session, tools, t]);
  const selected = nodes.find(node => node.id === selectedNode) ?? nodes[1];

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
    document.documentElement.dataset.theme = theme;
  }, [language, theme]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running || !objective.trim() || !desktop) return;
    setEvents([]); setResult(""); setError(""); setRunning(true); setView("gateway");
    const onEvent = new Channel<WorkerEvent>((message) => {
      if (message.type === "result") setResult(message.text);
      else if (message.type === "error") setError(message.message);
      else setEvents(previous => [...previous, message]);
    });
    try { await invoke("plan_mission", { objective, language, modelId: modelID, onEvent }); }
    catch (reason) { setError(previous => previous || String(reason)); }
    finally { setRunning(false); }
  }

  const nav: {id:View; label:string; icon:string}[] = [
    {id:"overview",label:t.overview,icon:"◫"}, {id:"gateway",label:t.gateway,icon:"⌘"},
    {id:"planner",label:t.planner,icon:"✎"}, {id:"models",label:t.models,icon:"◈"},
  ];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">✦</span><div><strong>AION</strong><small>INTELLIGENCE OS</small></div></div>
      <div className="nav-caption">{t.navGroup}</div>
      <nav aria-label={t.navGroup}>{nav.map(item=><button key={item.id} className={view===item.id?"nav-item active":"nav-item"} onClick={()=>setView(item.id)}><span>{item.icon}</span>{item.label}</button>)}</nav>
      <div className="sidebar-bottom"><span className="status-dot"/><div><strong>{t.system}</strong><small>{desktop?t.connected:t.browser}</small></div></div>
    </aside>
    <section className="workspace">
      <header className="topbar">
        <div className="crumb"><span>AION</span><b>/</b>{nav.find(item=>item.id===view)?.label}</div>
        <div className="top-actions"><span className="runtime-pill"><i/> {t.local}</span>
          <button type="button" onClick={()=>setLanguage(language==="fa"?"en":"fa")}>{language==="fa"?"EN":"فا"}</button>
          <button type="button" aria-label={t.theme} onClick={()=>setTheme(theme==="dark"?"light":"dark")}>◐</button>
        </div>
      </header>
      <main className="main-content">
        <div className="page-heading"><div><div className="eyebrow">AION CONTROL PLANE</div><h1>{view==="overview"?t.title:view==="gateway"?t.gateway:view==="planner"?t.planner:t.models}</h1><p>{t.subtitle}</p></div>
          <div className={running?"run-state live":"run-state"}><i/>{running?t.activeRun:t.noRun}</div>
        </div>

        {(view==="planner" || view==="overview") && <section className="panel mission-panel">
          <div className="section-title"><div><span className="eyebrow">MISSION CONTROL</span><h2>{t.objective}</h2></div><span className="tiny-tag">{t.local}</span></div>
          <form onSubmit={submit}>
            <textarea aria-label={t.objective} placeholder={t.placeholder} value={objective} maxLength={4000} required disabled={running} onChange={event=>setObjective(event.target.value)}/>
            <div className="form-row"><label className="model-select">{t.model}<select dir="ltr" value={modelID} disabled={running} onChange={event=>setModel(event.target.value)}><option>qwen3:0.6b</option><option>qwen3:4b</option></select></label>
              <button className="primary-button" type="submit" disabled={!desktop || running || !objective.trim()}>{running?t.running:t.run}<span>↗</span></button>
            </div>
            {!desktop && <p className="muted">{t.desktop}</p>}
            {error && <p className="error" role="alert" dir="auto">{error}</p>}
          </form>
        </section>}

        {(view==="gateway" || view==="overview") && <>
          <div className="stats-row">
            <div className="stat-card"><span>{t.activeRun}</span><strong>{running?"01":"00"}</strong><small>{running?t.status.active:t.status.idle}</small></div>
            <div className="stat-card"><span>{t.eventCount}</span><strong>{events.length}</strong><small>{t.timeline}</small></div>
            <div className="stat-card"><span>{t.modelName}</span><strong className="model-value" dir="ltr">{session?.model||modelID}</strong><small>{t.local}</small></div>
          </div>
          <div className="gateway-layout">
            <section className="panel graph-panel">
              <div className="section-title"><div><span className="eyebrow">LIVE EXECUTION TRACE</span><h2>{t.gateway}</h2></div><span className={running?"live-tag":"idle-tag"}><i/>{running?t.status.active:t.status.idle}</span></div>
              <div className="graph-canvas" aria-label={t.gateway}>
                <div className="graph-column">
                  {nodes.slice(0,3).map((node,index)=><div className="graph-step" key={node.id}>
                    <button className={`graph-node ${node.state} ${selectedNode===node.id?"selected":""}`} onClick={()=>setSelectedNode(node.id)}>
                      <span className="node-icon">{["◎","✧","◈"][index]}</span><span className="node-copy"><strong>{node.title}</strong><small>{node.detail}</small></span><span className="node-status">{t.status[node.state]}</span>
                    </button>{index<2&&<div className={`edge ${node.state==="complete"?"passed":""}`}/>}
                  </div>)}
                  <div className="branch-row">
                    <div className="branch-line"/>
                    <button className={`graph-node compact ${nodes[3].state} ${selectedNode==="tool"?"selected":""}`} onClick={()=>setSelectedNode("tool")}><span className="node-icon">⌁</span><span className="node-copy"><strong>{nodes[3].title}</strong><small>{nodes[3].detail}</small></span><span className="node-status">{t.status[nodes[3].state]}</span></button>
                    <div className="branch-line"/>
                  </div>
                  {nodes.slice(4).map((node,index)=><div className="graph-step" key={node.id}><div className={`edge ${nodes[3].state==="complete"?"passed":""}`}/><button className={`graph-node ${node.state} ${selectedNode===node.id?"selected":""}`} onClick={()=>setSelectedNode(node.id)}><span className="node-icon">{index===0?"✓":"⇢"}</span><span className="node-copy"><strong>{node.title}</strong><small>{node.detail}</small></span><span className="node-status">{t.status[node.state]}</span></button></div>)}
                </div>
              </div>
              <div className="graph-legend"><span><i className="legend-active"/> {t.status.active}</span><span><i className="legend-done"/> {t.status.complete}</span><span><i className="legend-idle"/> {t.status.idle}</span></div>
            </section>
            <aside className="panel inspector">
              <span className="eyebrow">NODE DETAILS</span><h2>{t.inspector}</h2>
              <div className="inspector-icon">◇</div><h3>{selected.title}</h3><span className={`detail-status ${selected.state}`}>{t.status[selected.state]}</span>
              <p className="detail-text" dir="auto">{selected.detail}</p>
              <div className="detail-divider"/>
              {session&&<div className="detail-field"><span>{t.sessionId}</span><code>{session.sessionId}</code></div>}
              {session&&<div className="detail-field"><span>{t.modelName}</span><code>{session.model}</code></div>}
              {tools.map((tool,index)=><div className="detail-field" key={index}><span>{t.toolName}</span><code>{tool.name} · {tool.status}</code></div>)}
              {!session&&!tools.length&&<p className="muted">{t.selectNode}</p>}
            </aside>
          </div>
          <div className="lower-grid">
            <section className="panel event-panel"><div className="section-title"><h2>{t.timeline}</h2><span className="count-pill">{events.length}</span></div>
              {events.length===0?<p className="muted">{t.empty}</p>:<ol className="event-list">{events.map((item,index)=><li key={index}><i/>{item.type==="stage"?t.stages[item.stage]:item.type==="session"?t.session:item.type==="tool"?t.toolName+" · "+item.name:item.type==="error"?item.message:t.result}<time>{String(index+1).padStart(2,"0")}</time></li>)}</ol>}
            </section>
            <section className="panel result-panel"><div className="section-title"><h2>{t.result}</h2><span className="count-pill">{result?"01":"00"}</span></div>{result?<pre dir="auto">{result}</pre>:<p className="muted">{t.emptyResult}</p>}</section>
          </div>
        </>}

        {view==="models"&&<section className="panel model-panel"><span className="eyebrow">LOCAL MODEL POLICY</span><h2>{t.modelTitle}</h2><p className="muted">{t.modelNote}</p><div className="model-list">{["qwen3:0.6b","qwen3:4b"].map((model,index)=><button key={model} className={modelID===model?"model-option chosen":"model-option"} onClick={()=>setModel(model)}><span className="model-symbol">◈</span><span><strong dir="ltr">{model}</strong><small>{index===0?"Default lightweight model":"Higher-capacity local option"}</small></span><span>{modelID===model?"✓":"+"}</span></button>)}</div></section>}
      </main>
    </section>
  </div>;
}

createRoot(document.getElementById("root")!).render(<App />);
