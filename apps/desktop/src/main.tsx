import { useEffect, useState, type FormEvent } from "react";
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

const copy = {
  fa: {
    title: "فضای برنامه‌ریزی", objective: "هدف مأموریت", run: "اجرای برنامه‌ریز",
    running: "در حال اجرا…", model: "مدل محلی", timeline: "رویدادهای اجرا", result: "نتیجه",
    placeholder: "مثلاً برای راه‌اندازی یک پروژهٔ تست با pytest برنامه بده.",
    empty: "با اجرای برنامه‌ریز، رویدادها اینجا ثبت می‌شوند.",
    emptyResult: "برنامه پس از خواندن محدودیت‌های مأموریت در این بخش نمایش داده می‌شود.",
    desktop: "برای اجرای Agent، برنامهٔ دسکتاپ AION را باز کنید.",
    local: "پردازش محلی · Ollama", theme: "تغییر پوسته",
    brief: "ثبت هدف", policy: "تأیید مدل محلی", execute: "اجرای OpenCode", verify: "بررسی نتیجه",
    session: "نشست", tool: "ابزار",
  },
  en: {
    title: "Planning workspace", objective: "Mission objective", run: "Run planner",
    running: "Running…", model: "Local model", timeline: "Run events", result: "Result",
    placeholder: "For example, plan a new pytest project.",
    empty: "Run the planner to see its events here.",
    emptyResult: "The plan appears here after the agent reads the mission constraints.",
    desktop: "Open the AION desktop app to run the agent.",
    local: "Local inference · Ollama", theme: "Toggle theme",
    brief: "Capture objective", policy: "Authorize local model", execute: "Run OpenCode", verify: "Verify result",
    session: "Session", tool: "Tool",
  },
};

function App() {
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  const [theme, setTheme] = useState("dark");
  const [objective, setObjective] = useState("");
  const [modelID, setModel] = useState("qwen3:0.6b");
  const [events, setEvents] = useState<WorkerEvent[]>([]);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const t = copy[language];
  const desktop = isTauri();

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
    document.documentElement.dataset.theme = theme;
  }, [language, theme]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running || !objective.trim() || !desktop) return;
    setEvents([]);
    setResult("");
    setError("");
    setRunning(true);
    const onEvent = new Channel<WorkerEvent>((message) => {
      if (message.type === "result") setResult(message.text);
      else if (message.type === "error") setError(message.message);
      else setEvents((previous) => [...previous, message]);
    });
    try {
      await invoke("plan_mission", { objective, language, modelId: modelID, onEvent });
    } catch (reason) {
      setError((previous) => previous || String(reason));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="shell">
      <header className="top">
        <div className="brand"><span className="mark" aria-hidden="true">✦</span><strong>AION</strong><small>Alpha 1.0</small></div>
        <div className="controls">
          <button type="button" onClick={() => setLanguage(language === "fa" ? "en" : "fa")}>{language === "fa" ? "English" : "فارسی"}</button>
          <button type="button" aria-label={t.theme} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>◐</button>
        </div>
      </header>
      <main>
        <div className="heading"><span className="local">{t.local}</span><h1>{t.title}</h1></div>
        <div className="columns">
          <div className="stack">
            <form className="panel" onSubmit={submit}>
              <label htmlFor="objective">{t.objective}</label>
              <textarea id="objective" placeholder={t.placeholder} value={objective} maxLength={4000} required disabled={running} onChange={(event) => setObjective(event.target.value)} />
              <div className="form-footer">
                <label className="model">{t.model}<select dir="ltr" value={modelID} disabled={running} onChange={(event) => setModel(event.target.value)}>
                  <option>qwen3:0.6b</option><option>qwen3:4b</option>
                </select></label>
                <button className="primary" type="submit" disabled={!desktop || running || !objective.trim()}>{running ? t.running : t.run}</button>
              </div>
              {!desktop && <p className="muted">{t.desktop}</p>}
              {error && <p className="error" dir="auto" role="alert">{error}</p>}
            </form>
            <section className="panel" aria-live="polite">
              <h2>{t.result}</h2>
              {result ? <pre dir="auto">{result}</pre> : <p className="muted">{t.emptyResult}</p>}
            </section>
          </div>
          <section className="panel timeline" aria-live="polite">
            <h2>{t.timeline}</h2>
            {events.length === 0 && <p className="muted">{t.empty}</p>}
            <ol>
              {events.map((item, index) => {
                if (item.type === "stage") return <li key={index}>{t[item.stage]}</li>;
                if (item.type === "tool") return <li key={index}>{t.tool} <code>{item.name}</code></li>;
                if (item.type === "session") return <li key={index}>{t.session} <code>{item.agent}</code><small dir="ltr">{item.sessionId}</small></li>;
                return null;
              })}
            </ol>
          </section>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
