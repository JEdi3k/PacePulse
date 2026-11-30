import { useEffect, useState } from "react";

const API_BASE = "http://localhost:8080/api";

export default function App() {
  const [activeTab, setActiveTab] = useState("pulse");
  const [apiOnline, setApiOnline] = useState(false);
  const [toast, setToast] = useState({ msg: "", isError: false });

  // Live DB Data
  const [instructors, setInstructors] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [students, setStudents] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [signals, setSignals] = useState([]);

  // Instructor Form
  const [instName, setInstName] = useState("");
  const [instDept, setInstDept] = useState("");
  const [editingInstId, setEditingInstId] = useState(null);
  const [instSearch, setInstSearch] = useState("");

  // Session Form
  const [sessionPIN, setSessionPIN] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [alertThreshold, setAlertThreshold] = useState(5);
  const [sessionInstId, setSessionInstId] = useState("");
  const [editingSessionId, setEditingSessionId] = useState(null);

  // Student Form
  const [anonNickname, setAnonNickname] = useState("");
  const [studentInstId, setStudentInstId] = useState("");
  const [isConfused, setIsConfused] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState(null);

  // Question Form
  const [questionText, setQuestionText] = useState("");
  const [questionSessionId, setQuestionSessionId] = useState("");

  // Student Companion / Signal Selectors
  const [activeSessionId, setActiveSessionId] = useState("");
  const [activeStudentId, setActiveStudentId] = useState("");

  const showToast = (msg, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => setToast({ msg: "", isError: false }), 3500);
  };

  const fetchAll = async () => {
    try {
      const [instRes, sessRes, studRes, qRes, sigRes] = await Promise.all([
        fetch(`${API_BASE}/instructors`),
        fetch(`${API_BASE}/sessions`),
        fetch(`${API_BASE}/students`),
        fetch(`${API_BASE}/questions`),
        fetch(`${API_BASE}/signals`),
      ]);

      if (!instRes.ok) throw new Error("Backend error");

      const [instData, sessData, studData, qData, sigData] = await Promise.all([
        instRes.json(),
        sessRes.json(),
        studRes.json(),
        qRes.json(),
        sigRes.json(),
      ]);

      setInstructors(Array.isArray(instData) ? instData : []);
      setSessions(Array.isArray(sessData) ? sessData : []);
      setStudents(Array.isArray(studData) ? studData : []);
      setQuestions(Array.isArray(qData) ? qData : []);
      setSignals(Array.isArray(sigData) ? sigData : []);
      setApiOnline(true);

      // Auto-select first available IDs for dropdowns
      if (instData.length > 0) {
        setSessionInstId((prev) => prev || String(instData[0].instructorId));
        setStudentInstId((prev) => prev || String(instData[0].instructorId));
      }
      if (sessData.length > 0) {
        setQuestionSessionId((prev) => prev || String(sessData[0].sessionId));
        setActiveSessionId((prev) => prev || String(sessData[0].sessionId));
      }
      if (studData.length > 0) {
        setActiveStudentId((prev) => prev || String(studData[0].studentId));
      }
    } catch {
      setApiOnline(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // ================= INSTRUCTORS CRUD =================
  const handleSaveInstructor = async (e) => {
    e.preventDefault();
    const url = editingInstId ? `${API_BASE}/instructors/${editingInstId}` : `${API_BASE}/instructors`;
    const method = editingInstId ? "PUT" : "POST";
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: instName, department: instDept }),
      });
      if (!res.ok) throw new Error();
      setInstName("");
      setInstDept("");
      setEditingInstId(null);
      showToast(editingInstId ? "Instructor updated." : "Instructor added to MySQL.");
      fetchAll();
    } catch {
      showToast("Failed to save instructor.", true);
    }
  };

  const handleDeleteInstructor = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/instructors/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showToast(`Instructor #${id} deleted.`);
      fetchAll();
    } catch {
      showToast("Cannot delete: linked to existing sessions or students.", true);
    }
  };

  // ================= LECTURE SESSIONS CRUD =================
  const handleSaveSession = async (e) => {
    e.preventDefault();
    const url = editingSessionId ? `${API_BASE}/sessions/${editingSessionId}` : `${API_BASE}/sessions`;
    const method = editingSessionId ? "PUT" : "POST";
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionPIN,
          courseTitle,
          alertThreshold: Number(alertThreshold),
          instructor: sessionInstId ? { instructorId: Number(sessionInstId) } : null,
        }),
      });
      if (!res.ok) throw new Error();
      setSessionPIN("");
      setCourseTitle("");
      setAlertThreshold(5);
      setEditingSessionId(null);
      showToast(editingSessionId ? "Session updated." : "Lecture session created.");
      fetchAll();
    } catch {
      showToast("Failed to save session.", true);
    }
  };

  const handleDeleteSession = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/sessions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showToast(`Session #${id} deleted.`);
      fetchAll();
    } catch {
      showToast("Cannot delete: linked to questions or feedback signals.", true);
    }
  };

  // ================= STUDENTS CRUD =================
  const handleSaveStudent = async (e) => {
    e.preventDefault();
    const url = editingStudentId ? `${API_BASE}/students/${editingStudentId}` : `${API_BASE}/students`;
    const method = editingStudentId ? "PUT" : "POST";
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anonNickname,
          isConfused,
          instructor: studentInstId ? { instructorId: Number(studentInstId) } : null,
        }),
      });
      if (!res.ok) throw new Error();
      setAnonNickname("");
      setIsConfused(false);
      setEditingStudentId(null);
      showToast(editingStudentId ? "Student updated." : "Anonymous student joined.");
      fetchAll();
    } catch {
      showToast("Failed to save student.", true);
    }
  };

  const handleDeleteStudent = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/students/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showToast(`Student #${id} removed.`);
      fetchAll();
    } catch {
      showToast("Cannot delete: student has submitted feedback signals.", true);
    }
  };

  // ================= QUESTIONS CRUD =================
  const handleAskQuestion = async (e, targetSessionId = questionSessionId) => {
    e.preventDefault();
    if (!questionText.trim()) return;
    try {
      const res = await fetch(`${API_BASE}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionText: questionText.trim(),
          upvoteCount: 1,
          isAnswered: false,
          session: targetSessionId ? { sessionId: Number(targetSessionId) } : null,
        }),
      });
      if (!res.ok) throw new Error();
      setQuestionText("");
      showToast("Anonymous question posted to MySQL.");
      fetchAll();
    } catch {
      showToast("Failed to post question.", true);
    }
  };

  const handleUpdateQuestion = async (q, updates) => {
    try {
      const res = await fetch(`${API_BASE}/questions/${q.questionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionText: q.questionText,
          upvoteCount: updates.upvoteCount ?? q.upvoteCount,
          isAnswered: updates.isAnswered ?? q.isAnswered,
          session: q.session ? { sessionId: q.session.sessionId } : null,
        }),
      });
      if (!res.ok) throw new Error();
      fetchAll();
    } catch {
      showToast("Failed to update question.", true);
    }
  };

  const handleDeleteQuestion = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/questions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showToast(`Question #${id} deleted.`);
      fetchAll();
    } catch {
      showToast("Failed to delete question.", true);
    }
  };

  // ================= FEEDBACK SIGNALS CRUD =================
  const handleSendSignal = async (signalType, pacingVote) => {
    try {
      const res = await fetch(`${API_BASE}/signals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signalType,
          pacingVote,
          student: activeStudentId ? { studentId: Number(activeStudentId) } : null,
          session: activeSessionId ? { sessionId: Number(activeSessionId) } : null,
        }),
      });
      if (!res.ok) throw new Error();
      showToast(`Signal "${pacingVote}" saved to MySQL!`);
      fetchAll();
    } catch {
      showToast("Failed to send signal. Make sure a student & session exist.", true);
    }
  };

  const handleDeleteSignal = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/signals/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showToast(`Signal #${id} deleted.`);
      fetchAll();
    } catch {
      showToast("Failed to delete signal.", true);
    }
  };

  // ================= TELEMETRY CALCULATIONS =================
  const justRightCount = signals.filter((s) => s.pacingVote === "JUST_RIGHT").length;
  const tooFastCount = signals.filter((s) => s.pacingVote === "TOO_FAST").length;
  const confusedCount = signals.filter((s) => s.pacingVote === "CONFUSED").length;
  const totalSignals = signals.length;
  const pct = (val) => (totalSignals === 0 ? 0 : Math.round((val / totalSignals) * 100));

  const currentSession = sessions.find((s) => String(s.sessionId) === String(activeSessionId)) || sessions[0];
  const filteredInstructors = instructors.filter((i) =>
    `${i.name} ${i.department}`.toLowerCase().includes(instSearch.toLowerCase())
  );

  const getInitials = (fullName = "") =>
    fullName.split(" ").filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join("") || "IN";

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar">
        <div>
          <div className="brand">
            <div className="brand-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </div>
            <div>
              <div className="brand-title">PacePulse</div>
              <div className="brand-sub">Live Classroom Companion</div>
            </div>
          </div>

          <div className="nav-label">Instructor Workspace</div>
          <nav className="nav-list">
            {[
              { id: "pulse", label: "Live Pace Overview" },
              { id: "instructors", label: `Instructors (${instructors.length})` },
              { id: "sessions", label: `Lecture Sessions (${sessions.length})` },
              { id: "students", label: `Students (${students.length})` },
              { id: "qa", label: `Anonymous Q&A (${questions.length})` },
            ].map((item) => (
              <button
                key={item.id}
                className={`nav-btn ${activeTab === item.id ? "active" : ""}`}
                onClick={() => setActiveTab(item.id)}
              >
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="nav-label" style={{ marginTop: "1.5rem" }}>Student Companion</div>
          <nav className="nav-list">
            <button
              className={`nav-btn ${activeTab === "student" ? "active" : ""}`}
              onClick={() => setActiveTab("student")}
            >
              <span>Student Live View</span>
            </button>
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="status-row">
            <span className={`pulse-dot ${apiOnline ? "" : "offline"}`} />
            <span>{apiOnline ? "Spring Boot Online" : "Backend Offline"}</span>
          </div>
          <div style={{ color: "var(--text-muted)", fontSize: "0.74rem" }}>
            http://localhost:8080/api
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-area">
        <header className="topbar">
          <div>
            <h1 className="page-title">
              {activeTab === "pulse" && "Live Lecture Pulse"}
              {activeTab === "instructors" && "Instructor Directory"}
              {activeTab === "sessions" && "Lecture Sessions"}
              {activeTab === "students" && "Anonymous Students"}
              {activeTab === "qa" && "Anonymous Q&A Queue"}
              {activeTab === "student" && "Student Companion Mode"}
            </h1>
            <p className="page-subtitle">
              Real-time anonymous classroom pacing &amp; question tracking • Team Unbothered
            </p>
          </div>

          <div className="session-pill">
            <span className="pulse-dot" />
            <span>
              {currentSession ? `${currentSession.sessionPIN} • ${currentSession.courseTitle}` : "No Active Session"}
            </span>
          </div>
        </header>

        {/* TAB 1: LIVE PULSE OVERVIEW */}
        {activeTab === "pulse" && (
          <>
            <section className="kpi-grid">
              <div className="card">
                <div className="kpi-label">Registered Instructors</div>
                <div className="kpi-value">{instructors.length}</div>
                <div className="kpi-trend">tbl_instructor</div>
              </div>
              <div className="card">
                <div className="kpi-label">Active Students</div>
                <div className="kpi-value">{students.length}</div>
                <div className="kpi-trend">{students.filter((s) => s.isConfused).length} marked confused</div>
              </div>
              <div className="card">
                <div className="kpi-label">Pace Comfort Score</div>
                <div className="kpi-value">{pct(justRightCount)}%</div>
                <div className="kpi-trend">{totalSignals} live signals logged</div>
              </div>
              <div className="card">
                <div className="kpi-label">Open Questions</div>
                <div className="kpi-value">{questions.filter((q) => !q.isAnswered).length}</div>
                <div className="kpi-trend">{questions.filter((q) => q.isAnswered).length} answered</div>
              </div>
            </section>

            <section className="two-col">
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Classroom Pacing Telemetry</h2>
                  <span className="badge badge-green">Live MySQL Data</span>
                </div>

                <div className="pace-row">
                  <div className="pace-meta">
                    <span>Just Right</span>
                    <strong>{justRightCount} ({pct(justRightCount)}%)</strong>
                  </div>
                  <div className="pace-track">
                    <div className="pace-fill" style={{ width: `${pct(justRightCount)}%`, background: "linear-gradient(90deg, #10b981, #34d399)" }} />
                  </div>
                </div>

                <div className="pace-row">
                  <div className="pace-meta">
                    <span>Too Fast — Slow Down</span>
                    <strong>{tooFastCount} ({pct(tooFastCount)}%)</strong>
                  </div>
                  <div className="pace-track">
                    <div className="pace-fill" style={{ width: `${pct(tooFastCount)}%`, background: "linear-gradient(90deg, #f59e0b, #fbbf24)" }} />
                  </div>
                </div>

                <div className="pace-row">
                  <div className="pace-meta">
                    <span>Confused — Need Example</span>
                    <strong>{confusedCount} ({pct(confusedCount)}%)</strong>
                  </div>
                  <div className="pace-track">
                    <div className="pace-fill" style={{ width: `${pct(confusedCount)}%`, background: "linear-gradient(90deg, #f43f5e, #fb7185)" }} />
                  </div>
                </div>

                <div className="signal-grid">
                  <button className="signal-btn" onClick={() => handleSendSignal("PACE", "JUST_RIGHT")}>
                    <span className="signal-emoji">👌</span>
                    <div style={{ fontWeight: 600, fontSize: "0.84rem" }}>Just Right</div>
                  </button>
                  <button className="signal-btn" onClick={() => handleSendSignal("PACE", "TOO_FAST")}>
                    <span className="signal-emoji">⚡</span>
                    <div style={{ fontWeight: 600, fontSize: "0.84rem" }}>Too Fast</div>
                  </button>
                  <button className="signal-btn" onClick={() => handleSendSignal("CONFUSION", "CONFUSED")}>
                    <span className="signal-emoji">❓</span>
                    <div style={{ fontWeight: 600, fontSize: "0.84rem" }}>Confused</div>
                  </button>
                </div>
                {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
              </div>

              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">Recent Feedback Signals ({signals.length})</h2>
                  <span className="badge">/api/signals</span>
                </div>

                {signals.length === 0 ? (
                  <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
                    No signals yet. Tap a pace button on the left to log one to MySQL.
                  </p>
                ) : (
                  <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                    {signals.slice().reverse().slice(0, 6).map((sig) => (
                      <div className="qa-item" key={sig.signalId}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>
                            {sig.pacingVote} <span className="badge" style={{ marginLeft: "0.4rem" }}>{sig.signalType}</span>
                          </div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                            {sig.student?.anonNickname || "Anonymous"} • {sig.session?.sessionPIN || "General"}
                          </div>
                        </div>
                        <button className="btn btn-danger" onClick={() => handleDeleteSignal(sig.signalId)}>Delete</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {/* TAB 2: INSTRUCTORS */}
        {activeTab === "instructors" && (
          <section className="split-form">
            <form className="card" onSubmit={handleSaveInstructor}>
              <div className="card-header">
                <h2 className="card-title">{editingInstId ? `Edit Instructor #${editingInstId}` : "Add Instructor"}</h2>
                {editingInstId && (
                  <button type="button" className="btn btn-ghost" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}
                    onClick={() => { setEditingInstId(null); setInstName(""); setInstDept(""); }}>
                    Cancel
                  </button>
                )}
              </div>
              <div className="field">
                <label>Full Name</label>
                <input className="input" placeholder="e.g. Prof. Elena Santos" value={instName} onChange={(e) => setInstName(e.target.value)} required />
              </div>
              <div className="field">
                <label>Department</label>
                <input className="input" placeholder="e.g. College of Computer Studies" value={instDept} onChange={(e) => setInstDept(e.target.value)} required />
              </div>
              <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>
                {editingInstId ? "Update Instructor" : "Save Instructor"}
              </button>
              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
            </form>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Registered Instructors ({filteredInstructors.length})</h2>
                <input className="input" style={{ width: "220px", padding: "0.48rem 0.75rem" }} placeholder="Search..." value={instSearch} onChange={(e) => setInstSearch(e.target.value)} />
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>ID</th><th>Instructor</th><th>Department</th><th style={{ textAlign: "right" }}>Actions</th></tr>
                  </thead>
                  <tbody>
                    {filteredInstructors.map((inst) => (
                      <tr key={inst.instructorId}>
                        <td style={{ color: "var(--text-muted)", fontWeight: 600 }}>#{inst.instructorId}</td>
                        <td>
                          <div className="avatar-cell">
                            <div className="avatar">{getInitials(inst.name)}</div>
                            <span style={{ fontWeight: 600 }}>{inst.name}</span>
                          </div>
                        </td>
                        <td><span className="badge">{inst.department}</span></td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "0.45rem" }}>
                            <button className="btn btn-edit" onClick={() => { setEditingInstId(inst.instructorId); setInstName(inst.name); setInstDept(inst.department); }}>Edit</button>
                            <button className="btn btn-danger" onClick={() => handleDeleteInstructor(inst.instructorId)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: LECTURE SESSIONS */}
        {activeTab === "sessions" && (
          <section className="split-form">
            <form className="card" onSubmit={handleSaveSession}>
              <div className="card-header">
                <h2 className="card-title">{editingSessionId ? `Edit Session #${editingSessionId}` : "Create Lecture Session"}</h2>
                {editingSessionId && (
                  <button type="button" className="btn btn-ghost" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}
                    onClick={() => { setEditingSessionId(null); setSessionPIN(""); setCourseTitle(""); setAlertThreshold(5); }}>
                    Cancel
                  </button>
                )}
              </div>
              <div className="field">
                <label>Session PIN</label>
                <input className="input" placeholder="e.g. CSIT321-G5" value={sessionPIN} onChange={(e) => setSessionPIN(e.target.value)} required />
              </div>
              <div className="field">
                <label>Course Title</label>
                <input className="input" placeholder="e.g. AppDev Spring Boot & React" value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} required />
              </div>
              <div className="field">
                <label>Alert Threshold (Confused Votes)</label>
                <input className="input" type="number" min="1" value={alertThreshold} onChange={(e) => setAlertThreshold(e.target.value)} required />
              </div>
              <div className="field">
                <label>Assigned Instructor</label>
                <select className="input" value={sessionInstId} onChange={(e) => setSessionInstId(e.target.value)} required>
                  <option value="">-- Select Instructor --</option>
                  {instructors.map((i) => (
                    <option key={i.instructorId} value={i.instructorId}>{i.name} ({i.department})</option>
                  ))}
                </select>
              </div>
              <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>
                {editingSessionId ? "Update Session" : "Launch Session"}
              </button>
              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
            </form>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Lecture Sessions ({sessions.length})</h2>
                <span className="badge badge-green">/api/sessions</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>PIN</th><th>Course Title</th><th>Instructor</th><th>Threshold</th><th style={{ textAlign: "right" }}>Actions</th></tr>
                  </thead>
                  <tbody>
                    {sessions.map((s) => (
                      <tr key={s.sessionId}>
                        <td><strong>{s.sessionPIN}</strong></td>
                        <td>{s.courseTitle}</td>
                        <td>{s.instructor?.name || "Unassigned"}</td>
                        <td><span className="badge badge-amber">{s.alertThreshold} alerts</span></td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "0.45rem" }}>
                            <button className="btn btn-edit" onClick={() => {
                              setEditingSessionId(s.sessionId);
                              setSessionPIN(s.sessionPIN);
                              setCourseTitle(s.courseTitle);
                              setAlertThreshold(s.alertThreshold);
                              setSessionInstId(s.instructor ? String(s.instructor.instructorId) : "");
                            }}>Edit</button>
                            <button className="btn btn-danger" onClick={() => handleDeleteSession(s.sessionId)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: STUDENTS */}
        {activeTab === "students" && (
          <section className="split-form">
            <form className="card" onSubmit={handleSaveStudent}>
              <div className="card-header">
                <h2 className="card-title">{editingStudentId ? `Edit Student #${editingStudentId}` : "Add Anonymous Student"}</h2>
                {editingStudentId && (
                  <button type="button" className="btn btn-ghost" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}
                    onClick={() => { setEditingStudentId(null); setAnonNickname(""); setIsConfused(false); }}>
                    Cancel
                  </button>
                )}
              </div>
              <div className="field">
                <label>Anonymous Nickname</label>
                <input className="input" placeholder="e.g. BlueFalcon42" value={anonNickname} onChange={(e) => setAnonNickname(e.target.value)} required />
              </div>
              <div className="field">
                <label>Instructor</label>
                <select className="input" value={studentInstId} onChange={(e) => setStudentInstId(e.target.value)} required>
                  <option value="">-- Select Instructor --</option>
                  {instructors.map((i) => (
                    <option key={i.instructorId} value={i.instructorId}>{i.name}</option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ flexDirection: "row", alignItems: "center", gap: "0.6rem" }}>
                <input id="confusedCheck" type="checkbox" checked={isConfused} onChange={(e) => setIsConfused(e.target.checked)} />
                <label htmlFor="confusedCheck" style={{ margin: 0 }}>Currently Confused</label>
              </div>
              <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>
                {editingStudentId ? "Update Student" : "Join Class"}
              </button>
              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
            </form>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Connected Students ({students.length})</h2>
                <span className="badge">/api/students</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>ID</th><th>Nickname</th><th>Instructor</th><th>Status</th><th style={{ textAlign: "right" }}>Actions</th></tr>
                  </thead>
                  <tbody>
                    {students.map((st) => (
                      <tr key={st.studentId}>
                        <td style={{ color: "var(--text-muted)" }}>#{st.studentId}</td>
                        <td style={{ fontWeight: 600 }}>{st.anonNickname}</td>
                        <td>{st.instructor?.name || "—"}</td>
                        <td>
                          <span className={`badge ${st.isConfused ? "badge-amber" : "badge-green"}`}>
                            {st.isConfused ? "Confused" : "Following"}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "0.45rem" }}>
                            <button className="btn btn-edit" onClick={() => {
                              setEditingStudentId(st.studentId);
                              setAnonNickname(st.anonNickname);
                              setIsConfused(Boolean(st.isConfused));
                              setStudentInstId(st.instructor ? String(st.instructor.instructorId) : "");
                            }}>Edit</button>
                            <button className="btn btn-danger" onClick={() => handleDeleteStudent(st.studentId)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: ANONYMOUS Q&A */}
        {activeTab === "qa" && (
          <section className="two-col">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Live Question Queue ({questions.length})</h2>
                <span className="badge badge-amber">{questions.filter((q) => !q.isAnswered).length} Unanswered</span>
              </div>

              {questions.length === 0 ? (
                <p style={{ color: "var(--text-muted)" }}>No questions yet. Post one on the right!</p>
              ) : (
                questions.map((q) => (
                  <div className="qa-item" key={q.questionId}>
                    <div>
                      <div style={{ fontSize: "0.94rem", lineHeight: 1.5, marginBottom: "0.45rem" }}>{q.questionText}</div>
                      <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", fontSize: "0.76rem", color: "var(--text-muted)" }}>
                        <span>Session: {q.session?.sessionPIN || "General"}</span>
                        <span className={`badge ${q.isAnswered ? "badge-green" : "badge-amber"}`}>
                          {q.isAnswered ? "Answered" : "Open"}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", alignItems: "flex-end" }}>
                      <button className="btn btn-ghost" style={{ padding: "0.35rem 0.65rem", fontSize: "0.8rem" }}
                        onClick={() => handleUpdateQuestion(q, { upvoteCount: (q.upvoteCount || 0) + 1 })}>
                        ▲ {q.upvoteCount}
                      </button>
                      <div style={{ display: "flex", gap: "0.35rem" }}>
                        <button className="btn btn-edit" onClick={() => handleUpdateQuestion(q, { isAnswered: !q.isAnswered })}>
                          {q.isAnswered ? "Reopen" : "Answered"}
                        </button>
                        <button className="btn btn-danger" onClick={() => handleDeleteQuestion(q.questionId)}>Delete</button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form className="card" onSubmit={(e) => handleAskQuestion(e)} style={{ alignSelf: "start" }}>
              <h2 className="card-title" style={{ marginBottom: "0.4rem" }}>Submit Anonymous Question</h2>
              <p style={{ color: "var(--text-muted)", fontSize: "0.84rem", marginBottom: "1rem" }}>
                Saves directly to <code>tbl_question</code> via <code>POST /api/questions</code>.
              </p>
              <div className="field">
                <label>Lecture Session</label>
                <select className="input" value={questionSessionId} onChange={(e) => setQuestionSessionId(e.target.value)} required>
                  <option value="">-- Select Session --</option>
                  {sessions.map((s) => (
                    <option key={s.sessionId} value={s.sessionId}>{s.sessionPIN} — {s.courseTitle}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Your Question</label>
                <textarea className="input" rows="4" placeholder="Ask anything about the current topic..." value={questionText} onChange={(e) => setQuestionText(e.target.value)} required />
              </div>
              <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>Post Anonymously</button>
              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
            </form>
          </section>
        )}

        {/* TAB 6: STUDENT COMPANION VIEW */}
        {activeTab === "student" && (
          <div style={{ maxWidth: "560px", margin: "0 auto" }}>
            <div className="card" style={{ marginBottom: "1.25rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "1rem" }}>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Active Session</label>
                  <select className="input" value={activeSessionId} onChange={(e) => setActiveSessionId(e.target.value)}>
                    {sessions.map((s) => (
                      <option key={s.sessionId} value={s.sessionId}>{s.sessionPIN} ({s.courseTitle})</option>
                    ))}
                  </select>
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Posting As (Anon)</label>
                  <select className="input" value={activeStudentId} onChange={(e) => setActiveStudentId(e.target.value)}>
                    {students.map((st) => (
                      <option key={st.studentId} value={st.studentId}>{st.anonNickname}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ textAlign: "center", paddingTop: "0.5rem" }}>
                <h2 style={{ fontSize: "1.3rem", marginBottom: "0.3rem" }}>How is the lecture pace?</h2>
                <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
                  Tap a signal to send a live <code>POST /api/signals</code> vote.
                </p>

                <div className="signal-grid">
                  <button className="signal-btn" onClick={() => handleSendSignal("PACE", "JUST_RIGHT")}>
                    <span className="signal-emoji">👌</span>
                    <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Just Right</div>
                    <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>Following along</div>
                  </button>
                  <button className="signal-btn" onClick={() => handleSendSignal("PACE", "TOO_FAST")}>
                    <span className="signal-emoji">⚡</span>
                    <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Too Fast</div>
                    <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>Slow down please</div>
                  </button>
                  <button className="signal-btn" onClick={() => handleSendSignal("CONFUSION", "CONFUSED")}>
                    <span className="signal-emoji">❓</span>
                    <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Confused</div>
                    <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>Need an example</div>
                  </button>
                </div>
                {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
              </div>
            </div>

            <form className="card" onSubmit={(e) => handleAskQuestion(e, activeSessionId)}>
              <h3 className="card-title" style={{ marginBottom: "0.75rem" }}>Ask the Instructor Anonymously</h3>
              <div className="field">
                <textarea className="input" rows="3" placeholder="Type your question here..." value={questionText} onChange={(e) => setQuestionText(e.target.value)} required />
              </div>
              <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>Send Question</button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}