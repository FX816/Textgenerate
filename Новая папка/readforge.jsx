import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  ShieldCheck, Terminal, Code2, Cpu, TrendingUp, Crown, Rocket, Briefcase,
  Zap, Building2, Landmark, Brain, Orbit, FlaskConical, LineChart, Siren,
  Lightbulb, Sparkles, Clock, BookOpen, Check, X, ChevronRight, Star,
  Download, Copy, Sun, Moon, History, RotateCcw, ArrowLeft, Trophy,
  BarChart3, Volume2, Loader2, RefreshCw, ChevronLeft, BookmarkPlus, Bookmark
} from "lucide-react";

/* ---------------------------------- DATA ---------------------------------- */

const TOPICS = [
  { id: "cybersecurity", name: "Cybersecurity", desc: "Breaches, defenses & digital heists", icon: ShieldCheck, hue: "#5B8DEF" },
  { id: "hacking", name: "Hacking", desc: "Exploits, intrusions & the people who chase them", icon: Terminal, hue: "#33D6A6" },
  { id: "programming", name: "Programming", desc: "Code that quietly rewired an industry", icon: Code2, hue: "#9B6BFF" },
  { id: "artificial-intelligence", name: "Artificial Intelligence", desc: "Machines learning to think and decide", icon: Cpu, hue: "#5B8DEF" },
  { id: "money", name: "Money & Investing", desc: "Fortunes made, lost, and rebuilt", icon: TrendingUp, hue: "#33D6A6" },
  { id: "billionaires", name: "Billionaires", desc: "The people behind unimaginable wealth", icon: Crown, hue: "#F0B429" },
  { id: "startups", name: "Startups", desc: "Small ideas that outgrew every expectation", icon: Rocket, hue: "#9B6BFF" },
  { id: "business", name: "Business", desc: "Strategy, rivalry and reinvention", icon: Briefcase, hue: "#5B8DEF" },
  { id: "technology", name: "Technology", desc: "Inventions that changed daily life", icon: Zap, hue: "#F0B429" },
  { id: "famous-companies", name: "Famous Companies", desc: "How household names really began", icon: Building2, hue: "#33D6A6" },
  { id: "history", name: "History", desc: "Overlooked moments with lasting weight", icon: Landmark, hue: "#C97B4A" },
  { id: "psychology", name: "Psychology", desc: "Why people think and act as they do", icon: Brain, hue: "#9B6BFF" },
  { id: "space", name: "Space", desc: "Exploration at the edge of the possible", icon: Orbit, hue: "#5B8DEF" },
  { id: "science", name: "Science", desc: "Discoveries that shifted what we know", icon: FlaskConical, hue: "#33D6A6" },
  { id: "economics", name: "Economics", desc: "The forces behind markets and choices", icon: LineChart, hue: "#F0B429" },
  { id: "crime", name: "Crime Stories", desc: "Investigations, mysteries & consequences", icon: Siren, hue: "#FF6B6B" },
  { id: "entrepreneurship", name: "Entrepreneurship", desc: "Risk, grit, and building from nothing", icon: Lightbulb, hue: "#F0B429" },
];

const LOADING_MESSAGES = [
  "Sparking a new story...",
  "Choosing an angle...",
  "Drafting the passage...",
  "Writing comprehension questions...",
  "Selecting vocabulary...",
  "Polishing final details...",
];

const QUESTION_TYPE_LABELS = {
  main_idea: "Main Idea",
  detail: "Detail",
  inference: "Inference",
  vocabulary: "Vocabulary in Context",
  purpose: "Purpose / Author's Intention",
};

/* ------------------------------ HELPER LOGIC ------------------------------ */

function stripFences(text) {
  let t = text.trim();
  t = t.replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "");
  return t.trim();
}

async function callClaude(system, userMsg, maxTokens) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userMsg }],
    }),
  });
  if (!response.ok) throw new Error("Generation request failed");
  const data = await response.json();
  const textBlock = (data.content || []).find((b) => b.type === "text");
  if (!textBlock) throw new Error("No content returned");
  return JSON.parse(stripFences(textBlock.text));
}

// Fast, small call: just the passage. This is the only thing the reader waits on.
async function generateArticleCore(topic) {
  const schema = `{
  "title": "string, a specific evocative headline (not the topic name itself)",
  "content": "string, 300-350 words, plain paragraphs separated by \\n\\n",
  "difficulty": "B2" | "B2-C1" | "C1"
}`;

  const system = `You are the content engine for ReadForge AI, an English reading-comprehension app for SAT/IELTS learners. You generate completely original material every time — never reuse phrasing, characters, companies, or scenarios from previous generations. Respond with ONLY raw JSON matching the schema below. No markdown fences, no commentary, no preamble or trailing text.

Schema:
${schema}

Rules:
- The article must be 300-350 words, B2-C1 level, with a clear introduction, body, and conclusion, rich but natural vocabulary, and an engaging, specific narrative or scenario (avoid generic, cliché framing of the topic).
- Output must be valid, parseable JSON and nothing else.`;

  const userMsg = `Generate a brand-new, completely original reading passage on the topic: "${topic.name}". Take a specific, creative angle (a particular event, person, or scenario) rather than a generic overview. Return JSON only, matching the schema exactly.`;

  return callClaude(system, userMsg, 900);
}

// Slower call: questions + vocabulary. Kicked off in the background as soon as the
// article text exists, so it's usually ready before the reader finishes reading.
async function generateQuizAndVocab(topic, articleContent) {
  const schema = `{
  "questions": [
    {
      "type": "main_idea" | "detail" | "inference" | "vocabulary" | "purpose",
      "question": "string",
      "choices": { "A": "string", "B": "string", "C": "string", "D": "string" },
      "correct": "A" | "B" | "C" | "D",
      "explanation": "string, 1-2 sentences explaining why the correct answer is correct"
    }
  ],
  "vocabulary": [
    {
      "word": "string, exact word/phrase as it appears in the article",
      "pos": "noun" | "verb" | "adjective" | "adverb" | "phrase",
      "level": "B1" | "B2" | "C1" | "C2",
      "definition": "string, simple plain-English definition",
      "synonym": "string, one close synonym",
      "example": "string, a NEW example sentence, different from the article",
      "ipa": "string, IPA pronunciation with slashes, e.g. /briːtʃ/"
    }
  ]
}`;

  const system = `You are the content engine for ReadForge AI, an English reading-comprehension app for SAT/IELTS learners. Respond with ONLY raw JSON matching the schema below. No markdown fences, no commentary, no preamble or trailing text.

Schema:
${schema}

Rules:
- Generate exactly 5 questions, one of each type in this order: main_idea, detail, inference, vocabulary, purpose, based only on the article below.
- Each question must have exactly 4 distinct, plausible choices with exactly one correct answer.
- Choose exactly 10 important vocabulary words or short phrases that actually appear verbatim in the article.
- Output must be valid, parseable JSON and nothing else.`;

  const userMsg = `Topic: "${topic.name}"\n\nArticle:\n${articleContent}\n\nGenerate the questions and vocabulary JSON for this article now.`;

  return callClaude(system, userMsg, 2200);
}

function wordCount(text) {
  return (text.trim().match(/\S+/g) || []).length;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, "0");
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

async function storageGet(key, fallback) {
  try {
    const res = await window.storage.get(key, false);
    return res ? JSON.parse(res.value) : fallback;
  } catch {
    return fallback;
  }
}
async function storageSet(key, value) {
  try {
    await window.storage.set(key, JSON.stringify(value), false);
  } catch {
    /* ignore */
  }
}

/* --------------------------------- STYLES --------------------------------- */

const GlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

    .rf-root {
      font-family: 'Inter', sans-serif;
      background: #06070B;
      color: #EDEEF3;
      min-height: 100vh;
      position: relative;
      overflow-x: hidden;
    }
    .rf-root.light {
      background: #F5F6FA;
      color: #1B1D28;
    }
    .rf-bg-glow {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      background:
        radial-gradient(ellipse 900px 600px at 85% -5%, rgba(155,107,255,0.16), transparent 60%),
        radial-gradient(ellipse 800px 700px at -10% 40%, rgba(91,141,239,0.14), transparent 60%),
        radial-gradient(ellipse 600px 500px at 50% 110%, rgba(91,141,239,0.08), transparent 60%);
    }
    .light .rf-bg-glow {
      background:
        radial-gradient(ellipse 900px 600px at 85% -5%, rgba(155,107,255,0.10), transparent 60%),
        radial-gradient(ellipse 800px 700px at -10% 40%, rgba(91,141,239,0.10), transparent 60%);
    }
    .rf-font-display { font-family: 'Space Grotesk', sans-serif; }
    .rf-font-mono { font-family: 'JetBrains Mono', monospace; }

    .rf-gradient-text {
      background: linear-gradient(90deg, #6EA8FE, #B78CFF 60%, #6EA8FE);
      background-size: 200% auto;
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      animation: rf-shine 6s linear infinite;
    }
    @keyframes rf-shine { to { background-position: 200% center; } }

    .rf-glass {
      background: rgba(255,255,255,0.045);
      border: 1px solid rgba(255,255,255,0.09);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-radius: 20px;
    }
    .light .rf-glass {
      background: rgba(255,255,255,0.75);
      border: 1px solid rgba(20,20,40,0.08);
      box-shadow: 0 8px 30px rgba(20,20,50,0.06);
    }

    .rf-topic-card {
      transition: transform .25s ease, border-color .25s ease, background .25s ease;
      cursor: pointer;
    }
    .rf-topic-card:hover {
      transform: translateY(-4px);
      border-color: rgba(255,255,255,0.22);
    }
    .light .rf-topic-card:hover { border-color: rgba(20,20,50,0.18); }

    .rf-btn {
      font-family: 'Inter', sans-serif;
      font-weight: 600;
      border-radius: 12px;
      transition: transform .15s ease, box-shadow .15s ease, background .15s ease, opacity .15s ease;
      cursor: pointer;
      border: none;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      white-space: nowrap;
    }
    .rf-btn:active { transform: scale(0.97); }
    .rf-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .rf-btn-primary {
      background: linear-gradient(135deg, #5B8DEF, #9B6BFF);
      color: #fff;
      box-shadow: 0 6px 24px rgba(91,141,239,0.28);
    }
    .rf-btn-primary:hover:not(:disabled) { box-shadow: 0 8px 30px rgba(155,107,255,0.4); }
    .rf-btn-ghost {
      background: rgba(255,255,255,0.06);
      color: #EDEEF3;
      border: 1px solid rgba(255,255,255,0.12);
    }
    .light .rf-btn-ghost { background: rgba(20,20,50,0.05); color: #1B1D28; border: 1px solid rgba(20,20,50,0.12); }
    .rf-btn-ghost:hover:not(:disabled) { background: rgba(255,255,255,0.12); }

    .rf-fadein { animation: rf-fadein .5s ease both; }
    @keyframes rf-fadein { from { opacity: 0; transform: translateY(10px);} to { opacity: 1; transform: translateY(0);} }

    .rf-spark-line {
      height: 3px;
      width: 90px;
      border-radius: 2px;
      background: linear-gradient(90deg, transparent, #6EA8FE, #B78CFF, transparent);
      background-size: 200% 100%;
      animation: rf-spark 2.2s ease-in-out infinite;
    }
    @keyframes rf-spark { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

    .rf-ember {
      width: 64px; height: 64px; border-radius: 50%;
      background: radial-gradient(circle, #B78CFF 0%, #5B8DEF 45%, transparent 75%);
      filter: blur(2px);
      animation: rf-pulse 1.6s ease-in-out infinite;
    }
    @keyframes rf-pulse { 0%,100% { transform: scale(0.85); opacity: 0.7; } 50% { transform: scale(1.15); opacity: 1; } }

    .rf-spin { animation: rf-spin-anim 0.9s linear infinite; }
    @keyframes rf-spin-anim { to { transform: rotate(360deg); } }

    .rf-scroll::-webkit-scrollbar { width: 8px; }
    .rf-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 8px; }

    .rf-choice {
      transition: border-color .15s ease, background .15s ease;
      cursor: pointer;
    }
    .rf-choice:hover { border-color: rgba(255,255,255,0.25); }
    .light .rf-choice:hover { border-color: rgba(20,20,50,0.25); }

    .rf-progress-bar {
      position: fixed; top: 0; left: 0; height: 3px;
      background: linear-gradient(90deg, #5B8DEF, #9B6BFF);
      z-index: 50; transition: width .1s ease;
    }

    @media (prefers-reduced-motion: reduce) {
      .rf-fadein, .rf-spark-line, .rf-ember, .rf-gradient-text { animation: none !important; }
    }
  `}</style>
);

/* ------------------------------- SUBCOMPONENTS ------------------------------ */

function LoadingScreen({ topic }) {
  const [msgIdx, setMsgIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setMsgIdx((i) => (i + 1) % LOADING_MESSAGES.length), 1400);
    return () => clearInterval(t);
  }, []);
  const Icon = topic?.icon || Sparkles;
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 px-6">
      <div className="relative flex items-center justify-center">
        <div className="rf-ember" />
        <Icon size={26} style={{ position: "absolute", color: "#fff" }} />
      </div>
      <div className="text-center">
        <p className="rf-font-display text-lg font-semibold mb-1">Forging your reading</p>
        <p className="text-sm opacity-60 rf-font-mono">{LOADING_MESSAGES[msgIdx]}</p>
      </div>
      <div className="rf-spark-line" />
    </div>
  );
}

function ErrorScreen({ onRetry, onBack }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-5 px-6 text-center">
      <p className="rf-font-display text-xl font-semibold">Generation didn't finish</p>
      <p className="text-sm opacity-60 max-w-sm">The AI couldn't put together a reading that time. Try again, or pick a different topic.</p>
      <div className="flex gap-3">
        <button className="rf-btn rf-btn-ghost px-4 py-2.5" onClick={onBack}><ArrowLeft size={16} /> Topics</button>
        <button className="rf-btn rf-btn-primary px-4 py-2.5" onClick={onRetry}><RefreshCw size={16} /> Try again</button>
      </div>
    </div>
  );
}

function StatPill({ icon: Icon, label, value }) {
  return (
    <div className="rf-glass flex items-center gap-2 px-3.5 py-2">
      <Icon size={15} style={{ opacity: 0.65 }} />
      <span className="text-xs opacity-60">{label}</span>
      <span className="text-sm font-semibold rf-font-mono">{value}</span>
    </div>
  );
}

function TopBar({ view, onHome, theme, setTheme, timer, showTimer }) {
  return (
    <div className="flex items-center justify-between px-6 md:px-10 py-5 relative z-10">
      <button onClick={onHome} className="flex items-center gap-2 group">
        <Sparkles size={18} style={{ color: "#9B6BFF" }} />
        <span className="rf-font-display font-semibold text-base">ReadForge <span className="rf-gradient-text">AI</span></span>
      </button>
      <div className="flex items-center gap-3">
        {showTimer && (
          <div className="rf-glass px-3 py-1.5 flex items-center gap-1.5 text-xs rf-font-mono opacity-80">
            <Clock size={13} /> {formatTime(timer)}
          </div>
        )}
        <button
          className="rf-btn rf-btn-ghost p-2.5"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </div>
  );
}

function TopicCard({ topic, onClick }) {
  const Icon = topic.icon;
  return (
    <button
      onClick={() => onClick(topic)}
      className="rf-glass rf-topic-card rf-fadein text-left p-5 flex flex-col gap-3 w-full"
    >
      <div
        className="flex items-center justify-center rounded-xl"
        style={{ width: 42, height: 42, background: `${topic.hue}22`, color: topic.hue }}
      >
        <Icon size={20} />
      </div>
      <div>
        <p className="font-semibold text-sm mb-1">{topic.name}</p>
        <p className="text-xs opacity-55 leading-relaxed">{topic.desc}</p>
      </div>
    </button>
  );
}

function Landing({ onSelectTopic, stats, favorites, onOpenFavorite, onRemoveFavorite }) {
  return (
    <div className="max-w-5xl mx-auto px-6 md:px-10 pb-24">
      <div className="text-center pt-6 pb-12 rf-fadein">
        <p className="rf-font-mono text-xs tracking-widest uppercase opacity-45 mb-4">SAT · IELTS · Academic English</p>
        <h1 className="rf-font-display text-4xl md:text-6xl font-semibold mb-4">
          ReadForge <span className="rf-gradient-text">AI</span>
        </h1>
        <div className="flex justify-center mb-5"><div className="rf-spark-line" /></div>
        <p className="opacity-60 text-base md:text-lg max-w-md mx-auto">
          Improve your English through stories you'll actually enjoy.
        </p>
      </div>

      {stats.articlesRead > 0 && (
        <div className="flex flex-wrap justify-center gap-3 mb-12 rf-fadein">
          <StatPill icon={BookOpen} label="Read" value={stats.articlesRead} />
          <StatPill icon={Trophy} label="Avg score" value={`${stats.avgScore}%`} />
          <StatPill icon={BarChart3} label="Words read" value={stats.totalWordsRead.toLocaleString()} />
        </div>
      )}

      {favorites.length > 0 && (
        <div className="mb-12 rf-fadein">
          <p className="text-xs uppercase tracking-wider opacity-45 mb-3 flex items-center gap-2">
            <Bookmark size={13} /> Saved readings
          </p>
          <div className="flex gap-3 overflow-x-auto rf-scroll pb-2">
            {favorites.map((f) => (
              <div key={f.id} className="rf-glass p-4 flex-shrink-0" style={{ minWidth: 220, maxWidth: 220 }}>
                <p className="text-sm font-semibold mb-1" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{f.title}</p>
                <p className="text-xs opacity-50 mb-3 capitalize">{f.topicName}</p>
                <div className="flex gap-2">
                  <button onClick={() => onOpenFavorite(f)} className="rf-btn rf-btn-primary text-xs px-3 py-1.5 flex-1 justify-center">Read</button>
                  <button onClick={() => onRemoveFavorite(f.id)} className="rf-btn rf-btn-ghost text-xs px-2.5 py-1.5"><X size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs uppercase tracking-wider opacity-45 mb-4">Pick a topic to begin</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {TOPICS.map((t) => <TopicCard key={t.id} topic={t} onClick={onSelectTopic} />)}
      </div>
    </div>
  );
}

function ArticleView({ article, topic, onStartQuiz, onCopy, onDownload, onSave, isSaved, quizStatus, wantsQuiz, onRetryQuiz }) {
  const scrollRef = useRef(null);
  const [progress, setProgress] = useState(0);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setProgress(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 100);
  };

  const preparing = wantsQuiz && quizStatus !== "ready";

  return (
    <div className="max-w-3xl mx-auto px-6 md:px-10 pb-24 rf-fadein">
      <div className="rf-progress-bar" style={{ width: `${progress}%` }} />
      <div className="flex flex-wrap gap-2 mb-6">
        <StatPill icon={BookOpen} label="Words" value={article.wordCount} />
        <StatPill icon={Clock} label="Read time" value={`${article.readingTime} min`} />
        <StatPill icon={BarChart3} label="Level" value={article.difficulty} />
        <StatPill icon={Sparkles} label="Topic" value={topic.name} />
      </div>

      <div ref={scrollRef} onScroll={handleScroll} className="rf-glass p-6 md:p-9 overflow-y-auto rf-scroll mb-6" style={{ maxHeight: "52vh" }}>
        <h2 className="rf-font-display text-2xl md:text-3xl font-semibold mb-5">{article.title}</h2>
        {article.content.split(/\n\n+/).map((p, i) => (
          <p key={i} className="leading-8 opacity-90 mb-4" style={{ fontSize: 15 }}>{p}</p>
        ))}
      </div>

      <div className="flex flex-wrap gap-2.5 mb-8">
        <button onClick={onSave} className="rf-btn rf-btn-ghost px-3.5 py-2.5 text-sm">
          {isSaved ? <BookmarkPlus size={15} style={{ color: "#B78CFF" }} /> : <BookmarkPlus size={15} />} {isSaved ? "Saved" : "Save"}
        </button>
        <button onClick={onCopy} className="rf-btn rf-btn-ghost px-3.5 py-2.5 text-sm"><Copy size={15} /> Copy</button>
        <button onClick={onDownload} className="rf-btn rf-btn-ghost px-3.5 py-2.5 text-sm"><Download size={15} /> Download</button>
      </div>

      {quizStatus === "error" ? (
        <div className="flex flex-col sm:flex-row gap-3">
          <p className="text-xs opacity-55 flex items-center">Couldn't prepare the quiz for this reading.</p>
          <button onClick={onRetryQuiz} className="rf-btn rf-btn-primary px-6 py-3.5 justify-center"><RefreshCw size={15} /> Retry quiz</button>
        </div>
      ) : (
        <button onClick={onStartQuiz} disabled={preparing} className="rf-btn rf-btn-primary px-6 py-3.5 w-full md:w-auto justify-center">
          {preparing ? (<><Loader2 size={16} className="rf-spin" /> Preparing questions...</>) : (<>Start Comprehension Quiz <ChevronRight size={16} /></>)}
        </button>
      )}
    </div>
  );
}

function QuizView({ article, answers, setAnswers, onSubmit }) {
  const allAnswered = article.questions.every((_, i) => answers[i]);
  return (
    <div className="max-w-2xl mx-auto px-6 md:px-10 pb-24 rf-fadein">
      <p className="text-xs uppercase tracking-wider opacity-45 mb-1">Comprehension Quiz</p>
      <h2 className="rf-font-display text-2xl font-semibold mb-8">{article.title}</h2>

      <div className="flex flex-col gap-6">
        {article.questions.map((q, qi) => (
          <div key={qi} className="rf-glass p-5">
            <p className="text-xs mb-2 rf-font-mono opacity-45">{QUESTION_TYPE_LABELS[q.type] || q.type}</p>
            <p className="font-semibold mb-4 leading-relaxed">{qi + 1}. {q.question}</p>
            <div className="flex flex-col gap-2.5">
              {Object.entries(q.choices).map(([letter, text]) => {
                const selected = answers[qi] === letter;
                return (
                  <div
                    key={letter}
                    onClick={() => setAnswers((prev) => ({ ...prev, [qi]: letter }))}
                    className="rf-choice rf-glass flex items-start gap-3 px-4 py-3"
                    style={selected ? { borderColor: "#9B6BFF", background: "rgba(155,107,255,0.12)" } : {}}
                  >
                    <span
                      className="rf-font-mono text-xs flex-shrink-0 flex items-center justify-center rounded-full"
                      style={{
                        width: 22, height: 22,
                        background: selected ? "#9B6BFF" : "rgba(255,255,255,0.08)",
                        color: selected ? "#fff" : "inherit",
                      }}
                    >{letter}</span>
                    <span className="text-sm leading-relaxed">{text}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <button
        disabled={!allAnswered}
        onClick={onSubmit}
        className="rf-btn rf-btn-primary px-6 py-3.5 w-full mt-8 justify-center"
      >
        Submit Answers <ChevronRight size={16} />
      </button>
    </div>
  );
}

function ResultsView({ article, answers, onRetakeReading, onNextTopic }) {
  const score = article.questions.reduce((acc, q, i) => acc + (answers[i] === q.correct ? 1 : 0), 0);
  const pct = Math.round((score / article.questions.length) * 100);
  return (
    <div className="max-w-2xl mx-auto px-6 md:px-10 pb-24 rf-fadein">
      <div className="rf-glass p-7 text-center mb-8">
        <Trophy size={28} style={{ color: "#F0B429", margin: "0 auto 10px" }} />
        <p className="rf-font-display text-3xl font-semibold mb-1">{score} / {article.questions.length}</p>
        <p className="text-sm opacity-55">You scored {pct}% on this reading</p>
      </div>

      <div className="flex flex-col gap-5 mb-8">
        {article.questions.map((q, qi) => {
          const userAns = answers[qi];
          const correct = userAns === q.correct;
          return (
            <div key={qi} className="rf-glass p-5">
              <p className="text-xs mb-2 rf-font-mono opacity-45">{QUESTION_TYPE_LABELS[q.type] || q.type}</p>
              <p className="font-semibold mb-4 leading-relaxed flex items-start gap-2">
                {correct ? <Check size={17} style={{ color: "#33D6A6", marginTop: 2, flexShrink: 0 }} /> : <X size={17} style={{ color: "#FF6B6B", marginTop: 2, flexShrink: 0 }} />}
                <span>{qi + 1}. {q.question}</span>
              </p>
              <div className="flex flex-col gap-2 mb-3">
                {Object.entries(q.choices).map(([letter, text]) => {
                  let style = {};
                  if (letter === q.correct) style = { borderColor: "#33D6A6", background: "rgba(51,214,166,0.10)" };
                  else if (letter === userAns) style = { borderColor: "#FF6B6B", background: "rgba(255,107,107,0.10)" };
                  return (
                    <div key={letter} className="rf-glass flex items-start gap-3 px-4 py-2.5" style={style}>
                      <span className="rf-font-mono text-xs opacity-60 flex-shrink-0">{letter}</span>
                      <span className="text-sm leading-relaxed opacity-90">{text}</span>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs opacity-60 leading-relaxed pl-1">{q.explanation}</p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <button onClick={onRetakeReading} className="rf-btn rf-btn-ghost px-5 py-3 flex-1 justify-center"><History size={15} /> View vocabulary</button>
        <button onClick={onNextTopic} className="rf-btn rf-btn-primary px-5 py-3 flex-1 justify-center"><RotateCcw size={15} /> New reading</button>
      </div>
    </div>
  );
}

function VocabView({ article, onNextTopic, onChangeTopic }) {
  return (
    <div className="max-w-3xl mx-auto px-6 md:px-10 pb-24 rf-fadein">
      <p className="text-xs uppercase tracking-wider opacity-45 mb-1">New Vocabulary</p>
      <h2 className="rf-font-display text-2xl font-semibold mb-8">10 words from this reading</h2>

      <div className="grid sm:grid-cols-2 gap-4 mb-8">
        {article.vocabulary.map((v, i) => (
          <div key={i} className="rf-glass p-5">
            <div className="flex items-start justify-between mb-1">
              <p className="rf-font-display font-semibold text-base">{v.word}</p>
              <span className="rf-font-mono px-2 py-0.5 rounded-full" style={{ background: "rgba(91,141,239,0.15)", color: "#6EA8FE", fontSize: 11 }}>{v.level}</span>
            </div>
            <p className="text-xs opacity-45 mb-3 italic">{v.pos} · <span className="rf-font-mono">{v.ipa}</span></p>
            <p className="text-sm opacity-85 mb-2 leading-relaxed">{v.definition}</p>
            <p className="text-xs opacity-55 mb-2"><span className="opacity-70 font-medium">Synonym:</span> {v.synonym}</p>
            <p className="text-xs opacity-55 leading-relaxed">"{v.example}"</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <button onClick={onChangeTopic} className="rf-btn rf-btn-ghost px-5 py-3 flex-1 justify-center"><ArrowLeft size={15} /> Change topic</button>
        <button onClick={onNextTopic} className="rf-btn rf-btn-primary px-5 py-3 flex-1 justify-center"><RotateCcw size={15} /> Generate another</button>
      </div>
    </div>
  );
}

/* ---------------------------------- APP ---------------------------------- */

export default function App() {
  const [theme, setTheme] = useState("dark");
  const [view, setView] = useState("landing"); // landing | loading | error | reading | quiz | results | vocab
  const [topic, setTopic] = useState(null);
  const [article, setArticle] = useState(null);
  const [answers, setAnswers] = useState({});
  const [timer, setTimer] = useState(0);
  const [favorites, setFavorites] = useState([]);
  const [stats, setStats] = useState({ articlesRead: 0, totalWordsRead: 0, totalScore: 0, quizCount: 0, avgScore: 0 });
  const timerRef = useRef(null);
  const countedRef = useRef(new Set());
  const currentArticleId = useRef(null);
  const [quizStatus, setQuizStatus] = useState("idle"); // idle | loading | ready | error
  const [wantsQuiz, setWantsQuiz] = useState(false);

  useEffect(() => {
    (async () => {
      const favs = await storageGet("favorites", []);
      const st = await storageGet("stats", { articlesRead: 0, totalWordsRead: 0, totalScore: 0, quizCount: 0, avgScore: 0 });
      setFavorites(favs);
      setStats(st);
    })();
  }, []);

  useEffect(() => {
    if (view === "reading" || view === "quiz") {
      timerRef.current = setInterval(() => setTimer((t) => t + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [view]);

  // Auto-advance to the quiz the moment it's ready, if the reader already asked for it.
  useEffect(() => {
    if (wantsQuiz && quizStatus === "ready") {
      setWantsQuiz(false);
      setView("quiz");
    }
  }, [wantsQuiz, quizStatus]);

  const persistStats = async (next) => {
    setStats(next);
    await storageSet("stats", next);
  };

  // Background call: fetch questions + vocabulary while the reader is already on the page.
  const fetchQuizVocab = useCallback(async (t, art) => {
    setQuizStatus("loading");
    try {
      const data = await generateQuizAndVocab(t, art.content);
      if (currentArticleId.current !== art.id) return; // reader moved on, discard
      setArticle((prev) => (prev && prev.id === art.id ? { ...prev, questions: data.questions, vocabulary: data.vocabulary } : prev));
      setFavorites((prevFavs) => {
        if (!prevFavs.some((f) => f.id === art.id)) return prevFavs;
        const next = prevFavs.map((f) => (f.id === art.id ? { ...f, questions: data.questions, vocabulary: data.vocabulary } : f));
        storageSet("favorites", next);
        return next;
      });
      setQuizStatus("ready");
    } catch (e) {
      if (currentArticleId.current !== art.id) return;
      setQuizStatus("error");
    }
  }, []);

  const loadArticle = useCallback(async (t) => {
    setTopic(t);
    setView("loading");
    setAnswers({});
    setTimer(0);
    setQuizStatus("idle");
    setWantsQuiz(false);
    try {
      const data = await generateArticleCore(t);
      const wc = wordCount(data.content);
      const built = {
        id: `${t.id}-${Date.now()}`,
        title: data.title,
        content: data.content,
        difficulty: data.difficulty,
        wordCount: wc,
        readingTime: Math.max(1, Math.round(wc / 130)),
        questions: null,
        vocabulary: null,
        topicId: t.id,
        topicName: t.name,
      };
      currentArticleId.current = built.id;
      setArticle(built);
      setView("reading");
      if (!countedRef.current.has(built.id)) {
        countedRef.current.add(built.id);
        persistStats({ ...stats, totalWordsRead: stats.totalWordsRead + wc });
      }
      fetchQuizVocab(t, built);
    } catch (e) {
      setView("error");
    }
  }, [stats, fetchQuizVocab]);

  const handleSelectTopic = (t) => loadArticle(t);
  const handleRetryGeneration = () => loadArticle(topic);
  const handleRetryQuiz = () => article && fetchQuizVocab(topic, article);
  const goHome = () => { setView("landing"); setArticle(null); setTopic(null); currentArticleId.current = null; };

  const handleStartQuiz = () => {
    if (quizStatus === "ready") setView("quiz");
    else setWantsQuiz(true);
  };

  const handleSubmitQuiz = async () => {
    const score = article.questions.reduce((acc, q, i) => acc + (answers[i] === q.correct ? 1 : 0), 0);
    const pct = Math.round((score / article.questions.length) * 100);
    const nextQuizCount = stats.quizCount + 1;
    const nextTotalScore = stats.totalScore + pct;
    const next = {
      ...stats,
      articlesRead: stats.articlesRead + 1,
      quizCount: nextQuizCount,
      totalScore: nextTotalScore,
      avgScore: Math.round(nextTotalScore / nextQuizCount),
    };
    await persistStats(next);
    const history = await storageGet("history", []);
    const entry = { id: article.id, title: article.title, topicName: article.topicName, date: new Date().toISOString(), score: `${score}/${article.questions.length}`, wordCount: article.wordCount };
    await storageSet("history", [entry, ...history].slice(0, 100));
    setView("results");
  };

  const isSaved = article ? favorites.some((f) => f.id === article.id) : false;

  const handleSave = async () => {
    if (!article) return;
    if (isSaved) {
      const next = favorites.filter((f) => f.id !== article.id);
      setFavorites(next);
      await storageSet("favorites", next);
    } else {
      const next = [{ ...article }, ...favorites].slice(0, 30);
      setFavorites(next);
      await storageSet("favorites", next);
    }
  };

  const handleOpenFavorite = (fav) => {
    const t = TOPICS.find((tp) => tp.id === fav.topicId) || TOPICS[0];
    currentArticleId.current = fav.id;
    setArticle(fav);
    setTopic(t);
    setAnswers({});
    setTimer(0);
    setWantsQuiz(false);
    setView("reading");
    if (fav.questions && fav.vocabulary) {
      setQuizStatus("ready");
    } else {
      fetchQuizVocab(t, fav);
    }
  };

  const handleRemoveFavorite = async (id) => {
    const next = favorites.filter((f) => f.id !== id);
    setFavorites(next);
    await storageSet("favorites", next);
  };

  const handleCopy = () => {
    if (!article) return;
    navigator.clipboard?.writeText(`${article.title}\n\n${article.content}`).catch(() => {});
  };

  const handleDownload = () => {
    if (!article) return;
    const vocabText = (article.vocabulary || []).map((v) => `${v.word} (${v.pos}) — ${v.level}\n${v.ipa}\nDefinition: ${v.definition}\nSynonym: ${v.synonym}\nExample: ${v.example}`).join("\n\n");
    const full = `${article.title}\n\n${article.content}${vocabText ? `\n\n---\nVOCABULARY\n---\n\n${vocabText}` : ""}`;
    const blob = new Blob([full], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${article.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const showTimer = view === "reading" || view === "quiz";

  return (
    <div className={`rf-root ${theme}`}>
      <GlobalStyles />
      <div className="rf-bg-glow" />
      <div className="relative z-10">
        <TopBar view={view} onHome={goHome} theme={theme} setTheme={setTheme} timer={timer} showTimer={showTimer} />

        {view === "landing" && (
          <Landing
            onSelectTopic={handleSelectTopic}
            stats={stats}
            favorites={favorites}
            onOpenFavorite={handleOpenFavorite}
            onRemoveFavorite={handleRemoveFavorite}
          />
        )}

        {view === "loading" && <LoadingScreen topic={topic} />}
        {view === "error" && <ErrorScreen onRetry={handleRetryGeneration} onBack={goHome} />}

        {view === "reading" && article && (
          <ArticleView
            article={article}
            topic={topic}
            onStartQuiz={handleStartQuiz}
            onCopy={handleCopy}
            onDownload={handleDownload}
            onSave={handleSave}
            isSaved={isSaved}
            timer={timer}
            quizStatus={quizStatus}
            wantsQuiz={wantsQuiz}
            onRetryQuiz={handleRetryQuiz}
          />
        )}

        {view === "quiz" && article && (
          <QuizView article={article} answers={answers} setAnswers={setAnswers} onSubmit={handleSubmitQuiz} />
        )}

        {view === "results" && article && (
          <ResultsView
            article={article}
            answers={answers}
            onRetakeReading={() => setView("vocab")}
            onNextTopic={() => loadArticle(topic)}
          />
        )}

        {view === "vocab" && article && (
          <VocabView article={article} onNextTopic={() => loadArticle(topic)} onChangeTopic={goHome} />
        )}
      </div>
    </div>
  );
}
