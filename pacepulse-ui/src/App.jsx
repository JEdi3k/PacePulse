import { useEffect, useState } from "react";

const API_BASE = "http://localhost:8080/api";
const PASSCODE_STORAGE_KEY = "pacepulse_instructor_passcodes";
const DEFAULT_DEMO_PASSCODE = "1234";
const VOTE_COOLDOWN_SECONDS = 15;
const TAB_STATE_KEY = "pacepulse_tab_session_v1";
const ENDED_SESSIONS_KEY = "pacepulse_ended_sessions_v1";

const loadTabState = () => {
  try {
    return JSON.parse(sessionStorage.getItem(TAB_STATE_KEY) || "{}");
  } catch {
    return {};
  }
};

const loadEndedSessions = () => {
  try {
    return JSON.parse(localStorage.getItem(ENDED_SESSIONS_KEY) || "{}");
  } catch {
    return {};
  }
};

const saveEndedSessions = (map) => {
  localStorage.setItem(ENDED_SESSIONS_KEY, JSON.stringify(map));
};

const ADJECTIVES = ["Blue", "Swift", "Bright", "Calm", "Neon", "Clever", "Sunny", "Silver", "Bold", "Quiet", "Amber", "Cosmic"];
const ANIMALS = ["Bird", "Falcon", "Otter", "Fox", "Owl", "Panda", "Dolphin", "Koala", "Lynx", "Hawk", "Wolf", "Finch"];

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "have", "has", "had", "do", "does", "did", "will", "would", "could",
  "should", "can", "may", "might", "must", "to", "of", "in", "for",
  "on", "with", "at", "by", "from", "as", "into", "about", "like",
  "through", "after", "over", "between", "out", "against", "during",
  "without", "before", "under", "around", "among", "how", "what",
  "when", "where", "why", "who", "which", "this", "that", "these",
  "those", "i", "me", "my", "we", "our", "us", "you", "your", "he",
  "she", "it", "its", "they", "them", "their", "if", "or", "and",
  "but", "so", "not", "no", "yes", "just", "very", "too", "also",
  "more", "one", "again", "please", "explain", "tell", "show", "see",
  "get", "make", "know", "think", "need", "wondering", "question",
  "questions", "ask", "sir", "maam", "ma", "am", "prof", "teacher",
  "possible", "example", "up", "go",
  "po", "ba", "ang", "ng", "sa", "mga", "na", "lang", "naman",
  "si", "ni", "ug", "og", "ka", "ko", "mo", "pa",
  "unsa", "unsay", "ano", "bakit", "paano", "giunsa",
]);

const generateAnonName = () => {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  const num = Math.floor(10 + Math.random() * 90);
  return `${adj}${animal}${num}`;
};

const generateRandomPin = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return `PP-${code}`;
};

const getInitials = (fullName = "") =>
  fullName.split(" ").filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join("") || "IN";

const loadPasscodeMap = () => {
  try {
    return JSON.parse(localStorage.getItem(PASSCODE_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
};

const saveInstructorPasscode = (instructorId, code) => {
  const map = loadPasscodeMap();
  map[String(instructorId)] = code;
  localStorage.setItem(PASSCODE_STORAGE_KEY, JSON.stringify(map));
};

const getInstructorPasscode = (instructorId) => {
  const map = loadPasscodeMap();
  return map[String(instructorId)] || DEFAULT_DEMO_PASSCODE;
};

const extractKeywords = (text = "") => {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return [...new Set(words)];
};

const areQuestionsSimilar = (textA, textB) => {
  const kwA = extractKeywords(textA);
  const kwB = extractKeywords(textB);
  if (kwA.length === 0 || kwB.length === 0) return false;

  const setB = new Set(kwB);
  let shared = 0;
  for (const w of kwA) {
    if (setB.has(w)) {
      shared++;
    } else if (w.length >= 4 && kwB.some((b) => b.length >= 4 && (b.startsWith(w) || w.startsWith(b)))) {
      shared++;
    }
  }

  const minLen = Math.min(kwA.length, kwB.length);
  return shared >= 2 || (minLen <= 2 && shared >= 1);
};

const buildQuestionClusters = (questionList) => {
  const visited = new Set();
  const clusters = [];

  for (let i = 0; i < questionList.length; i++) {
    const base = questionList[i];
    if (visited.has(base.questionId)) continue;
    visited.add(base.questionId);

    const group = [base];
    for (let j = i + 1; j < questionList.length; j++) {
      const candidate = questionList[j];
      if (visited.has(candidate.questionId)) continue;
      if (areQuestionsSimilar(base.questionText, candidate.questionText)) {
        visited.add(candidate.questionId);
        group.push(candidate);
      }
    }

    const totalUpvotes = group.reduce((sum, item) => sum + (item.upvoteCount || 0), 0);
    group.sort((a, b) => (b.upvoteCount || 0) - (a.upvoteCount || 0));
    clusters.push({
      lead: group[0],
      items: group,
      mentionCount: group.length,
      totalUpvotes,
    });
  }

  return clusters.sort(
    (a, b) => b.mentionCount - a.mentionCount || b.totalUpvotes - a.totalUpvotes
  );
};

export default function App() {
  const savedTab = loadTabState();

  const [role, setRole] = useState(savedTab.role || "instructor"); // "instructor" | "student"
  const [activeTab, setActiveTab] = useState(savedTab.activeTab || "pulse");
  const [apiOnline, setApiOnline] = useState(false);
  const [toast, setToast] = useState({ msg: "", isError: false });

  // Live DB Data
  const [instructors, setInstructors] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [students, setStudents] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [signals, setSignals] = useState([]);

  // Instructor Passcode Auth State
  const [loggedInInstructorId, setLoggedInInstructorId] = useState(savedTab.loggedInInstructorId ?? null);
  const [authMode, setAuthMode] = useState("signin"); // "signin" | "register"
  const [loginNameInput, setLoginNameInput] = useState("");
  const [loginPasscodeInput, setLoginPasscodeInput] = useState("");
  const [regName, setRegName] = useState("");
  const [regDept, setRegDept] = useState("");
  const [regPasscode, setRegPasscode] = useState("");
  const [authError, setAuthError] = useState("");

  // Instructor Profile Form
  const [profileName, setProfileName] = useState("");
  const [profileDept, setProfileDept] = useState("");
  const [profilePasscode, setProfilePasscode] = useState("");

  // Instructor Active Session, Alert Ack & Session Form
  const [activeSessionId, setActiveSessionId] = useState(savedTab.activeSessionId || "");
  const [acknowledgedAlertCount, setAcknowledgedAlertCount] = useState(null);
  const [sessionPIN, setSessionPIN] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [alertThreshold, setAlertThreshold] = useState(3);
  const [editingSessionId, setEditingSessionId] = useState(null);

  // End Session & Summary State
  const [endedSessions, setEndedSessions] = useState(() => loadEndedSessions());
  const [summarySessionId, setSummarySessionId] = useState(savedTab.summarySessionId ?? null);

  // Q&A Filter
  const [qaFilter, setQaFilter] = useState("all"); // "all" | "open" | "answered"

  // Student Side: PIN Gate, Cooldown & 1-Upvote Limit
  const [pendingNickname, setPendingNickname] = useState(() => generateAnonName());
  const [pinInput, setPinInput] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joinedSessionId, setJoinedSessionId] = useState(savedTab.joinedSessionId ?? null);
  const [joinedStudentId, setJoinedStudentId] = useState(savedTab.joinedStudentId ?? null);
  const [questionText, setQuestionText] = useState("");
  const [voteCooldown, setVoteCooldown] = useState(0);
  const [lastVoteLabel, setLastVoteLabel] = useState("");
  const [upvotedIds, setUpvotedIds] = useState(Array.isArray(savedTab.upvotedIds) ? savedTab.upvotedIds : []);

  const showToast = (msg, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => setToast({ msg: "", isError: false }), 3500);
  };

  const switchRole = (nextRole) => {
    setRole(nextRole);
    setActiveTab(nextRole === "instructor" ? "pulse" : "student");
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
    } catch {
      setApiOnline(false);
    }
  };

  // Persist current tab's login & active view across browser refreshes
  useEffect(() => {
    sessionStorage.setItem(
      TAB_STATE_KEY,
      JSON.stringify({
        role,
        activeTab,
        loggedInInstructorId,
        activeSessionId,
        summarySessionId,
        joinedSessionId,
        joinedStudentId,
        upvotedIds,
      })
    );
  }, [role, activeTab, loggedInInstructorId, activeSessionId, summarySessionId, joinedSessionId, joinedStudentId, upvotedIds]);

  // Initial fetch + 3-second live auto-sync
  useEffect(() => {
    fetchAll();
    const timer = setInterval(fetchAll, 3000);
    return () => clearInterval(timer);
  }, []);

  // Cross-tab sync when an instructor ends or reopens a session
  useEffect(() => {
    const syncEnded = () => setEndedSessions(loadEndedSessions());
    window.addEventListener("storage", syncEnded);
    return () => window.removeEventListener("storage", syncEnded);
  }, []);

  // Student vote cooldown countdown (1s tick)
  useEffect(() => {
    if (voteCooldown <= 0) return;
    const id = setTimeout(() => setVoteCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [voteCooldown]);

  // Reset alert acknowledgment when switching sessions
  useEffect(() => {
    setAcknowledgedAlertCount(null);
  }, [activeSessionId]);

  // Derived Identities
  const currentInstructor =
    instructors.find((i) => i.instructorId === loggedInInstructorId) || null;
  const joinedSession =
    sessions.find((s) => s.sessionId === joinedSessionId) || null;
  const joinedStudent =
    students.find((st) => st.studentId === joinedStudentId) || null;

  // Populate profile fields after a page refresh on the Profile tab
  useEffect(() => {
    if (currentInstructor && !profileName && !profileDept) {
      setProfileName(currentInstructor.name);
      setProfileDept(currentInstructor.department);
    }
  }, [currentInstructor, profileName, profileDept]);

  // Scoped Instructor Data (ONLY belongs to signed-in instructor)
  const mySessions = currentInstructor
    ? sessions.filter((s) => s.instructor?.instructorId === currentInstructor.instructorId)
    : [];

  const myStudents = currentInstructor
    ? students.filter((st) => st.instructor?.instructorId === currentInstructor.instructorId)
    : [];

  const currentSession =
    mySessions.find((s) => String(s.sessionId) === String(activeSessionId)) ||
    mySessions[0] ||
    null;

  const sessionSignals = currentSession
    ? signals.filter((s) => String(s.session?.sessionId) === String(currentSession.sessionId))
    : [];

  const sessionQuestions = currentSession
    ? questions.filter((q) => String(q.session?.sessionId) === String(currentSession.sessionId))
    : [];

  const studentSessionQuestions = joinedSession
    ? questions.filter((q) => String(q.session?.sessionId) === String(joinedSession.sessionId))
    : [];

  const isJoinedSessionEnded = Boolean(
    joinedSession && endedSessions[String(joinedSession.sessionId)]
  );

  // ================= UNIQUE-STUDENT ANTI-SPAM TELEMETRY =================
  // Keeps ONLY each student's most recent vote (highest signalId) so spamming can't inflate alerts
  const latestSignalByStudent = new Map();
  const sortedSessionSignals = [...sessionSignals].sort((a, b) => (a.signalId || 0) - (b.signalId || 0));
  for (const sig of sortedSessionSignals) {
    const key = sig.student?.studentId ? `student-${sig.student.studentId}` : `anon-${sig.signalId}`;
    latestSignalByStudent.set(key, sig);
  }
  const uniqueLatestSignals = Array.from(latestSignalByStudent.values());

  const justRightCount = uniqueLatestSignals.filter((s) => s.pacingVote === "JUST_RIGHT").length;
  const tooFastCount = uniqueLatestSignals.filter((s) => s.pacingVote === "TOO_FAST").length;
  const confusedCount = uniqueLatestSignals.filter((s) => s.pacingVote === "CONFUSED").length;
  const totalUniqueVoters = uniqueLatestSignals.length;
  const pct = (val) => (totalUniqueVoters === 0 ? 0 : Math.round((val / totalUniqueVoters) * 100));

  const paceAlertVotes = tooFastCount + confusedCount;
  const threshold = currentSession?.alertThreshold ?? 3;
  const alertTriggered =
    paceAlertVotes >= threshold &&
    (acknowledgedAlertCount === null || paceAlertVotes > acknowledgedAlertCount);

  // Reset alert acknowledgment automatically once the class cools back down below threshold
  useEffect(() => {
    if (paceAlertVotes < threshold && acknowledgedAlertCount !== null) {
      setAcknowledgedAlertCount(null);
    }
  }, [paceAlertVotes, threshold, acknowledgedAlertCount]);

  // ================= SIMILAR QUESTION CLUSTERS & LIVE STUDENT MATCHING =================
  const openInstructorQuestions = sessionQuestions.filter((q) => !q.isAnswered);
  const questionClusters = buildQuestionClusters(openInstructorQuestions);
  const recurringClusters = questionClusters.filter((c) => c.mentionCount >= 2);

  const similarOpenMatches =
    joinedSession && questionText.trim().length >= 4
      ? studentSessionQuestions
          .filter((q) => !q.isAnswered && areQuestionsSimilar(questionText, q.questionText))
          .sort((a, b) => (b.upvoteCount || 0) - (a.upvoteCount || 0))
          .slice(0, 2)
      : [];

  // ================= END / REOPEN SESSION HANDLERS =================
  const handleEndSession = (sessionToEnd) => {
    if (!sessionToEnd) return;
    const updated = {
      ...loadEndedSessions(),
      [String(sessionToEnd.sessionId)]: new Date().toLocaleString(),
    };
    saveEndedSessions(updated);
    setEndedSessions(updated);
    setSummarySessionId(sessionToEnd.sessionId);
    setActiveTab("summary");
    showToast(`Session ${sessionToEnd.sessionPIN} ended. Summary ready!`);
  };

  const handleReopenSession = (sessionId) => {
    const updated = { ...loadEndedSessions() };
    delete updated[String(sessionId)];
    saveEndedSessions(updated);
    setEndedSessions(updated);
    showToast("Session reopened — students can join again.");
  };

  // ================= INSTRUCTOR PASSCODE SIGN IN / REGISTER / PROFILE =================
  const enterAsInstructor = (inst) => {
    setLoggedInInstructorId(inst.instructorId);
    setProfileName(inst.name);
    setProfileDept(inst.department);
    setProfilePasscode("");
    setAuthError("");
    const owned = sessions.filter((s) => s.instructor?.instructorId === inst.instructorId);
    setActiveSessionId(owned[0] ? String(owned[0].sessionId) : "");
    setActiveTab(owned.length > 0 ? "pulse" : "sessions");
  };

  const handleInstructorSignIn = (e) => {
    e.preventDefault();
    setAuthError("");
    const query = loginNameInput.trim().toLowerCase();
    const code = loginPasscodeInput.trim();

    if (!query || !code) {
      setAuthError("Please enter both your Instructor Name and 4-digit Passcode.");
      return;
    }

    const exact = instructors.find((i) => i.name.toLowerCase() === query);
    const partialMatches = instructors.filter((i) => i.name.toLowerCase().includes(query));
    const matched = exact || (partialMatches.length === 1 ? partialMatches[0] : null);

    if (!matched) {
      if (partialMatches.length > 1) {
        setAuthError("Multiple instructors matched that name. Please type your full name.");
      } else {
        setAuthError(`No instructor account found for "${loginNameInput.trim()}". Switch to New Instructor to register.`);
      }
      return;
    }

    const expectedPasscode = getInstructorPasscode(matched.instructorId);
    if (code !== expectedPasscode) {
      setAuthError("Incorrect passcode. Please try again.");
      return;
    }

    setLoginNameInput("");
    setLoginPasscodeInput("");
    enterAsInstructor(matched);
  };

  const handleInstructorRegister = async (e) => {
    e.preventDefault();
    setAuthError("");
    if (regPasscode.trim().length < 4) {
      setAuthError("Please set a passcode of at least 4 characters.");
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/instructors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: regName.trim(), department: regDept.trim() }),
      });
      if (!res.ok) throw new Error();
      const created = await res.json();
      saveInstructorPasscode(created.instructorId, regPasscode.trim());
      setRegName("");
      setRegDept("");
      setRegPasscode("");
      await fetchAll();
      setLoggedInInstructorId(created.instructorId);
      setProfileName(created.name);
      setProfileDept(created.department);
      setActiveSessionId("");
      setActiveTab("sessions");
      showToast(`Account created for ${created.name}! Launch your first class below.`);
    } catch {
      setAuthError("Could not register instructor. Make sure Spring Boot is online.");
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!currentInstructor) return;
    try {
      const res = await fetch(`${API_BASE}/instructors/${currentInstructor.instructorId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileName.trim(), department: profileDept.trim() }),
      });
      if (!res.ok) throw new Error();
      if (profilePasscode.trim().length >= 4) {
        saveInstructorPasscode(currentInstructor.instructorId, profilePasscode.trim());
        setProfilePasscode("");
      }
      showToast("Instructor profile updated.");
      fetchAll();
    } catch {
      showToast("Failed to update profile.", true);
    }
  };

  const handleSignOutInstructor = () => {
    setLoggedInInstructorId(null);
    setActiveSessionId("");
    setSummarySessionId(null);
    setEditingSessionId(null);
    setAcknowledgedAlertCount(null);
    setProfileName("");
    setProfileDept("");
    setProfilePasscode("");
    setActiveTab("pulse");
  };

  // ================= LECTURE SESSIONS CRUD (SCOPED TO LOGGED-IN INSTRUCTOR) =================
  const handleSaveSession = async (e) => {
    e.preventDefault();
    if (!currentInstructor) return;
    const url = editingSessionId ? `${API_BASE}/sessions/${editingSessionId}` : `${API_BASE}/sessions`;
    const method = editingSessionId ? "PUT" : "POST";
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionPIN: sessionPIN.trim(),
          courseTitle: courseTitle.trim(),
          alertThreshold: Number(alertThreshold),
          instructor: { instructorId: currentInstructor.instructorId },
        }),
      });
      if (!res.ok) throw new Error();
      const saved = await res.json();
      if (saved?.sessionId) setActiveSessionId(String(saved.sessionId));
      setSessionPIN("");
      setCourseTitle("");
      setAlertThreshold(3);
      setEditingSessionId(null);
      showToast(
        editingSessionId
          ? "Class session updated."
          : `Class launched! Share PIN "${saved.sessionPIN}" with students.`
      );
      await fetchAll();
      if (!editingSessionId) setActiveTab("pulse");
    } catch {
      showToast("Failed to save session.", true);
    }
  };

  const handleDeleteSession = async (id) => {
  try {
    const [sigRes, qRes] = await Promise.all([
      fetch(`${API_BASE}/signals`),
      fetch(`${API_BASE}/questions`),
    ]);
    const allSignals = sigRes.ok ? await sigRes.json() : signals;
    const allQuestions = qRes.ok ? await qRes.json() : questions;

    const linkedSignals = allSignals.filter(
      (s) => Number(s.session?.sessionId) === Number(id)
    );
    const linkedQuestions = allQuestions.filter(
      (q) => Number(q.session?.sessionId) === Number(id)
    );

    await Promise.all([
      ...linkedSignals.map((s) =>
        fetch(`${API_BASE}/signals/${s.signalId}`, { method: "DELETE" })
      ),
      ...linkedQuestions.map((q) =>
        fetch(`${API_BASE}/questions/${q.questionId}`, { method: "DELETE" })
      ),
    ]);

    const res = await fetch(`${API_BASE}/sessions/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error();

    const updatedEnded = { ...loadEndedSessions() };
    delete updatedEnded[String(id)];
    saveEndedSessions(updatedEnded);
    setEndedSessions(updatedEnded);

    showToast(`Session #${id} and its linked records deleted.`);
    fetchAll();
  } catch {
    showToast("Failed to delete session. Make sure Spring Boot is online.", true);
  }
};

  // ================= STUDENT JOIN VIA PIN =================
  const handleJoinByPin = async (e) => {
    e.preventDefault();
    setJoinError("");
    const cleaned = pinInput.trim().toLowerCase();
    if (!cleaned) {
      setJoinError("Please enter the Session PIN shared by your instructor.");
      return;
    }

    const matchedSession = sessions.find(
      (s) => s.sessionPIN && s.sessionPIN.trim().toLowerCase() === cleaned
    );

    if (!matchedSession) {
      setJoinError(`No active class found for PIN "${pinInput.trim()}". Double-check with your instructor.`);
      return;
    }

    if (loadEndedSessions()[String(matchedSession.sessionId)]) {
      setJoinError(`Session "${matchedSession.sessionPIN}" has already been ended by the instructor.`);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anonNickname: pendingNickname,
          isConfused: false,
          instructor: matchedSession.instructor
            ? { instructorId: matchedSession.instructor.instructorId }
            : null,
        }),
      });
      if (!res.ok) throw new Error();
      const savedStudent = await res.json();

      setJoinedSessionId(matchedSession.sessionId);
      setJoinedStudentId(savedStudent.studentId);
      setVoteCooldown(0);
      setLastVoteLabel("");
      setUpvotedIds([]);
      setPinInput("");
      showToast(`Joined ${matchedSession.sessionPIN} anonymously as ${savedStudent.anonNickname}!`);
      fetchAll();
    } catch {
      setJoinError("Could not connect to the session. Make sure Spring Boot is online.");
    }
  };

  const handleLeaveSession = () => {
    setJoinedSessionId(null);
    setJoinedStudentId(null);
    setPendingNickname(generateAnonName());
    setPinInput("");
    setJoinError("");
    setVoteCooldown(0);
    setLastVoteLabel("");
    setUpvotedIds([]);
    setActiveTab("student");
  };

  // ================= STUDENT ROSTER ACTIONS (INSTRUCTOR SIDE) =================
  const handleToggleStudentConfused = async (st) => {
    try {
      const res = await fetch(`${API_BASE}/students/${st.studentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anonNickname: st.anonNickname,
          isConfused: !st.isConfused,
          instructor: st.instructor ? { instructorId: st.instructor.instructorId } : null,
        }),
      });
      if (!res.ok) throw new Error();
      fetchAll();
    } catch {
      showToast("Failed to update student status.", true);
    }
  };

  const handleDeleteStudent = async (id) => {
  try {
    const sigRes = await fetch(`${API_BASE}/signals`);
    const allSignals = sigRes.ok ? await sigRes.json() : signals;
    const linkedSignals = allSignals.filter(
      (s) => Number(s.student?.studentId) === Number(id)
    );

    await Promise.all(
      linkedSignals.map((s) =>
        fetch(`${API_BASE}/signals/${s.signalId}`, { method: "DELETE" })
      )
    );

    const res = await fetch(`${API_BASE}/students/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error();
    showToast(
      linkedSignals.length > 0
        ? `Student #${id} and ${linkedSignals.length} linked signal(s) removed.`
        : `Student #${id} removed from roster.`
    );
    fetchAll();
  } catch {
    showToast("Failed to remove student. Make sure Spring Boot is online.", true);
  }
};

  // ================= QUESTIONS CRUD & CLUSTER RESOLUTION =================
  const handleAskQuestion = async (e) => {
    e.preventDefault();
    if (!questionText.trim() || !joinedSession) return;
    try {
      const res = await fetch(`${API_BASE}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionText: questionText.trim(),
          upvoteCount: 1,
          isAnswered: false,
          session: { sessionId: joinedSession.sessionId },
        }),
      });
      if (!res.ok) throw new Error();
      const created = await res.json();
      if (created?.questionId) {
        setUpvotedIds((prev) => [...prev, created.questionId]);
      }
      setQuestionText("");
      showToast("Anonymous question sent to your instructor!");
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

  const handleStudentUpvote = async (q, clearInput = false) => {
    if (upvotedIds.includes(q.questionId)) {
      showToast("You already upvoted this question.", true);
      return;
    }
    setUpvotedIds((prev) => [...prev, q.questionId]);
    await handleUpdateQuestion(q, { upvoteCount: (q.upvoteCount || 0) + 1 });
    if (clearInput) setQuestionText("");
    showToast("Upvoted existing class question!");
  };

  const handleMarkClusterAnswered = async (cluster) => {
    try {
      await Promise.all(
        cluster.items.map((q) =>
          fetch(`${API_BASE}/questions/${q.questionId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              questionText: q.questionText,
              upvoteCount: q.upvoteCount,
              isAnswered: true,
              session: q.session ? { sessionId: q.session.sessionId } : null,
            }),
          })
        )
      );
      showToast(`Marked all ${cluster.mentionCount} similar questions as answered!`);
      fetchAll();
    } catch {
      showToast("Failed to resolve grouped questions.", true);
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

  // ================= FEEDBACK SIGNALS (WITH 15s COOLDOWN) =================
  const handleSendSignal = async (signalType, pacingVote) => {
    if (!joinedSession || !joinedStudent) return;
    if (voteCooldown > 0) {
      showToast(`Please wait ${voteCooldown}s before changing your pace vote.`, true);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/signals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signalType,
          pacingVote,
          student: { studentId: joinedStudent.studentId },
          session: { sessionId: joinedSession.sessionId },
        }),
      });
      if (!res.ok) throw new Error();

      // Sync student's confused status automatically
      if (pacingVote === "CONFUSED" || pacingVote === "JUST_RIGHT") {
        await fetch(`${API_BASE}/students/${joinedStudent.studentId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            anonNickname: joinedStudent.anonNickname,
            isConfused: pacingVote === "CONFUSED",
            instructor: joinedSession.instructor
              ? { instructorId: joinedSession.instructor.instructorId }
              : null,
          }),
        });
      }

      const labelMap = { JUST_RIGHT: "Just Right", TOO_FAST: "Too Fast", CONFUSED: "Confused" };
      setLastVoteLabel(labelMap[pacingVote]);
      setVoteCooldown(VOTE_COOLDOWN_SECONDS);
      showToast(`Feedback "${labelMap[pacingVote]}" sent! Cooldown active (${VOTE_COOLDOWN_SECONDS}s).`);
      fetchAll();
    } catch {
      showToast("Failed to send feedback signal.", true);
    }
  };

  const handleDeleteSignal = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/signals/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showToast(`Signal #${id} dismissed.`);
      fetchAll();
    } catch {
      showToast("Failed to remove signal.", true);
    }
  };

  const copyPinToClipboard = (pin) => {
    if (!pin) return;
    navigator.clipboard?.writeText(pin);
    showToast(`Copied PIN "${pin}" — share it with your class!`);
  };

  // ================= SORTING & NAVIGATION =================
  const sortQuestions = (list) =>
    [...list].sort(
      (a, b) => Number(a.isAnswered) - Number(b.isAnswered) || (b.upvoteCount || 0) - (a.upvoteCount || 0)
    );

  const filteredInstructorQuestions = sortQuestions(sessionQuestions).filter((q) => {
    if (qaFilter === "open") return !q.isAnswered;
    if (qaFilter === "answered") return q.isAnswered;
    return true;
  });

  const sortedStudentQuestions = sortQuestions(studentSessionQuestions);

  const instructorNav = currentInstructor
    ? [
        { id: "pulse", label: "Live Pace Overview" },
        { id: "sessions", label: `My Sessions (${mySessions.length})` },
        { id: "qa", label: `Anonymous Q&A (${sessionQuestions.length})` },
        { id: "students", label: `Connected Students (${myStudents.length})` },
      ]
    : [{ id: "pulse", label: "Instructor Sign In" }];

  const studentNav =
    joinedSession && !isJoinedSessionEnded
      ? [
          { id: "student", label: "Live Class Controls" },
          { id: "student-qa", label: `Class Q&A Board (${studentSessionQuestions.length})` },
        ]
      : [{ id: "student", label: isJoinedSessionEnded ? "Session Ended" : "Join a Session" }];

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

          {/* Side-by-Side [ Instructor | Student ] Switcher */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "4px",
              padding: "4px",
              background: "#f5f5f4",
              border: "1px solid #e7e5e4",
              borderRadius: "13px",
              marginBottom: "1.35rem",
            }}
          >
            {[
              { id: "instructor", label: "Instructor" },
              { id: "student", label: "Student" },
            ].map((item) => {
              const isSelected = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchRole(item.id)}
                  style={{
                    padding: "0.55rem 0.6rem",
                    borderRadius: "9px",
                    border: "none",
                    fontFamily: "inherit",
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    transition: "all 0.18s ease",
                    background: isSelected ? "linear-gradient(135deg, #fb923c, #ea580c)" : "transparent",
                    color: isSelected ? "#ffffff" : "#57534e",
                    boxShadow: isSelected ? "0 4px 12px -2px rgba(234, 88, 12, 0.35)" : "none",
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="nav-label">
            {role === "instructor" ? "Instructor Workspace" : "Student Companion"}
          </div>
          <nav className="nav-list">
            {(role === "instructor" ? instructorNav : studentNav).map((item) => (
              <button
                key={item.id}
                className={`nav-btn ${activeTab === item.id ? "active" : ""}`}
                onClick={() => setActiveTab(item.id)}
              >
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          {/* Signed-in Instructor Card */}
          {role === "instructor" && currentInstructor && (
            <div
              style={{
                marginTop: "1.25rem",
                padding: "0.85rem",
                borderRadius: "14px",
                background: "#fff7ed",
                border: "1px solid #fed7aa",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                <div className="avatar" style={{ width: "32px", height: "32px", fontSize: "0.75rem", flexShrink: 0 }}>
                  {getInitials(currentInstructor.name)}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: "0.84rem", color: "#1c1917", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {currentInstructor.name}
                  </div>
                  <div style={{ fontSize: "0.71rem", color: "#78716c", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {currentInstructor.department}
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.4rem", marginTop: "0.7rem" }}>
                <button
                  type="button"
                  className="btn btn-edit"
                  style={{ padding: "0.38rem", fontSize: "0.73rem" }}
                  onClick={() => {
                    setProfileName(currentInstructor.name);
                    setProfileDept(currentInstructor.department);
                    setProfilePasscode("");
                    setActiveTab("profile");
                  }}
                >
                  Profile
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: "0.38rem", fontSize: "0.73rem" }}
                  onClick={handleSignOutInstructor}
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          {/* Student Anonymous Identity Card */}
          {role === "student" && joinedStudent && joinedSession && (
            <div
              style={{
                marginTop: "1.25rem",
                padding: "0.85rem",
                borderRadius: "14px",
                background: "#fff7ed",
                border: "1px solid #fed7aa",
              }}
            >
              <div style={{ fontSize: "0.68rem", textTransform: "uppercase", fontWeight: 700, color: "#ea580c", letterSpacing: "0.06em" }}>
                Your Anon Identity
              </div>
              <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "#1c1917", marginTop: "0.2rem" }}>
                {joinedStudent.anonNickname}
              </div>
              <div style={{ fontSize: "0.75rem", color: "#78716c", marginTop: "0.15rem" }}>
                PIN: <strong>{joinedSession.sessionPIN}</strong>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleLeaveSession}
                style={{ width: "100%", marginTop: "0.65rem", padding: "0.42rem", fontSize: "0.76rem" }}
              >
                Leave Session
              </button>
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <div className="status-row">
            <span className={`pulse-dot ${apiOnline ? "" : "offline"}`} />
            <span>{apiOnline ? "Spring Boot Online" : "Backend Offline"}</span>
          </div>
          <div style={{ color: "var(--text-muted)", fontSize: "0.74rem" }}>
            Auto-Sync Live (3s) • MySQL
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-area">
        <header className="topbar">
          <div>
            <h1 className="page-title">
              {role === "instructor" && !currentInstructor && "Instructor Sign In"}
              {role === "instructor" && currentInstructor && activeTab === "pulse" && "Live Lecture Pulse"}
              {role === "instructor" && currentInstructor && activeTab === "sessions" && "My Lecture Sessions"}
              {role === "instructor" && currentInstructor && activeTab === "qa" && "Anonymous Q&A Queue"}
              {role === "instructor" && currentInstructor && activeTab === "students" && "Connected Students"}
              {role === "instructor" && currentInstructor && activeTab === "profile" && "Instructor Profile"}
              {role === "instructor" && currentInstructor && activeTab === "summary" && "Lecture Session Summary"}
              {role === "student" && isJoinedSessionEnded && "Session Ended"}
              {role === "student" && !isJoinedSessionEnded && activeTab === "student" && (joinedSession ? joinedSession.courseTitle : "Join Live Lecture")}
              {role === "student" && !isJoinedSessionEnded && activeTab === "student-qa" && "Class Q&A Board"}
            </h1>
            <p className="page-subtitle">
              {role === "instructor" && !currentInstructor && "Verify your instructor credentials to host today's class and monitor live pacing"}
              {role === "instructor" && currentInstructor && `Signed in as ${currentInstructor.name} • ${currentInstructor.department}`}
              {role === "student" && isJoinedSessionEnded && `${joinedSession.sessionPIN} • ${joinedSession.courseTitle}`}
              {role === "student" && !isJoinedSessionEnded && joinedSession && `Connected to ${joinedSession.instructor?.name || "Instructor"}'s class • 100% Anonymous`}
              {role === "student" && !joinedSession && "Enter your instructor's Session PIN to participate anonymously"}
            </p>
          </div>

          {role === "instructor" && currentInstructor && mySessions.length > 0 && (
            <div className="session-pill">
              <span className={`pulse-dot ${currentSession && endedSessions[String(currentSession.sessionId)] ? "offline" : ""}`} />
              <select
                value={currentSession?.sessionId || ""}
                onChange={(e) => setActiveSessionId(e.target.value)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#c2410c",
                  fontFamily: "inherit",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                {mySessions.map((s) => (
                  <option key={s.sessionId} value={s.sessionId}>
                    {s.sessionPIN} • {s.courseTitle} {endedSessions[String(s.sessionId)] ? "(Ended)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {role === "student" && (
            <div className="session-pill">
              <span className={`pulse-dot ${joinedSession && !isJoinedSessionEnded ? "" : "offline"}`} />
              <span>
                {isJoinedSessionEnded
                  ? `${joinedSession.sessionPIN} • Ended`
                  : joinedSession
                  ? `${joinedSession.sessionPIN} • ${joinedStudent?.anonNickname}`
                  : `Ready as ${pendingNickname}`}
              </span>
            </div>
          )}
        </header>

        {/* ================= INSTRUCTOR PASSCODE AUTH GATE ================= */}
        {role === "instructor" && !currentInstructor && (
          <div style={{ maxWidth: "460px", margin: "1.25rem auto" }}>
            <div className="card" style={{ padding: "1.9rem" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "6px",
                  padding: "4px",
                  background: "#f5f5f4",
                  borderRadius: "12px",
                  marginBottom: "1.4rem",
                }}
              >
                <button
                  type="button"
                  onClick={() => { setAuthMode("signin"); setAuthError(""); }}
                  style={{
                    padding: "0.55rem",
                    borderRadius: "9px",
                    border: "none",
                    fontFamily: "inherit",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                    background: authMode === "signin" ? "#ffffff" : "transparent",
                    color: authMode === "signin" ? "#ea580c" : "#78716c",
                    boxShadow: authMode === "signin" ? "0 2px 6px rgba(0,0,0,0.06)" : "none",
                  }}
                >
                  Instructor Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode("register"); setAuthError(""); }}
                  style={{
                    padding: "0.55rem",
                    borderRadius: "9px",
                    border: "none",
                    fontFamily: "inherit",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                    background: authMode === "register" ? "#ffffff" : "transparent",
                    color: authMode === "register" ? "#ea580c" : "#78716c",
                    boxShadow: authMode === "register" ? "0 2px 6px rgba(0,0,0,0.06)" : "none",
                  }}
                >
                  New Instructor
                </button>
              </div>

              {authMode === "signin" ? (
                <form onSubmit={handleInstructorSignIn}>
                  <div className="field">
                    <label>Instructor Name</label>
                    <input
                      className="input"
                      placeholder="e.g. Ma'am Leah V. Barbaso"
                      value={loginNameInput}
                      onChange={(e) => { setLoginNameInput(e.target.value); setAuthError(""); }}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Instructor Passcode</label>
                    <input
                      className="input"
                      type="password"
                      placeholder="Enter 4-digit passcode"
                      value={loginPasscodeInput}
                      onChange={(e) => { setLoginPasscodeInput(e.target.value); setAuthError(""); }}
                      required
                    />
                  </div>
                  {authError && <div className="toast error" style={{ marginTop: 0, marginBottom: "0.9rem" }}>{authError}</div>}
                  <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>
                    Verify &amp; Enter Workspace
                  </button>
                  <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", textAlign: "center", marginTop: "0.9rem", marginBottom: 0 }}>
                    Each instructor can only access their own sessions and connected students.
                  </p>
                </form>
              ) : (
                <form onSubmit={handleInstructorRegister}>
                  <div className="field">
                    <label>Full Name</label>
                    <input
                      className="input"
                      placeholder="e.g. Prof. Elena Santos"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Department</label>
                    <input
                      className="input"
                      placeholder="e.g. College of Computer Studies"
                      value={regDept}
                      onChange={(e) => setRegDept(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Create Passcode (min. 4 characters)</label>
                    <input
                      className="input"
                      type="password"
                      placeholder="Set your private passcode"
                      value={regPasscode}
                      onChange={(e) => setRegPasscode(e.target.value)}
                      minLength={4}
                      required
                    />
                  </div>
                  {authError && <div className="toast error" style={{ marginTop: 0, marginBottom: "0.9rem" }}>{authError}</div>}
                  <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>
                    Register &amp; Enter Workspace
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* ================= INSTRUCTOR TAB 1: LIVE PACE OVERVIEW ================= */}
        {role === "instructor" && currentInstructor && activeTab === "pulse" && (
          <>
            {!currentSession ? (
              <div className="card" style={{ textAlign: "center", padding: "2.5rem", maxWidth: "520px", margin: "2rem auto" }}>
                <h2 style={{ fontSize: "1.25rem", marginBottom: "0.4rem" }}>No Active Class Session Yet</h2>
                <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginBottom: "1.25rem" }}>
                  Create today&apos;s class and generate a Session PIN so your students can join anonymously.
                </p>
                <button className="btn btn-primary" onClick={() => setActiveTab("sessions")}>
                  + Start Today&apos;s Class
                </button>
              </div>
            ) : (
              <>
                {/* Shareable Active Class PIN Banner */}
                <div
                  className="card"
                  style={{
                    marginBottom: "1.25rem",
                    background: "linear-gradient(135deg, #fff7ed 0%, #ffffff 70%)",
                    borderColor: "#fdba74",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "1rem",
                    padding: "1.15rem 1.5rem",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "0.72rem", textTransform: "uppercase", fontWeight: 800, color: "#ea580c", letterSpacing: "0.08em" }}>
                      {endedSessions[String(currentSession.sessionId)] ? "Ended Class Session" : "Active Class Today"} • {currentInstructor.name}
                    </div>
                    <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#1c1917", marginTop: "0.15rem" }}>
                      {currentSession.courseTitle}
                    </div>
                    <div style={{ fontSize: "0.8rem", color: "#78716c", marginTop: "0.15rem" }}>
                      {endedSessions[String(currentSession.sessionId)]
                        ? `Ended at ${endedSessions[String(currentSession.sessionId)]}. Open the summary or reopen this session.`
                        : "Share this PIN with students to join anonymously in Student mode:"}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
                    <div
                      style={{
                        padding: "0.6rem 1.15rem",
                        borderRadius: "13px",
                        background: "#ffffff",
                        border: "2px dashed #f97316",
                        fontSize: "1.25rem",
                        fontWeight: 800,
                        letterSpacing: "0.08em",
                        color: "#c2410c",
                      }}
                    >
                      {currentSession.sessionPIN}
                    </div>
                    <button className="btn btn-edit" onClick={() => copyPinToClipboard(currentSession.sessionPIN)}>
                      Copy PIN
                    </button>
                    {endedSessions[String(currentSession.sessionId)] ? (
                      <button
                        className="btn btn-primary"
                        onClick={() => { setSummarySessionId(currentSession.sessionId); setActiveTab("summary"); }}
                      >
                        View Summary
                      </button>
                    ) : (
                      <button className="btn btn-danger" onClick={() => handleEndSession(currentSession)}>
                        End Session
                      </button>
                    )}
                  </div>
                </div>

                {/* Anti-Spam Unique-Student Pace Alert Banner */}
                {alertTriggered && (
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "1rem",
                      padding: "1rem 1.25rem",
                      marginBottom: "1.25rem",
                      borderRadius: "16px",
                      background: "#fff1f2",
                      border: "1.5px solid #fda4af",
                      color: "#9f1239",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "0.92rem", fontWeight: 800 }}>
                        Pace Alert Triggered: {paceAlertVotes} unique students signaled Too Fast or Confused (Threshold: {threshold})
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "#be123c", marginTop: "0.15rem" }}>
                        Consider slowing down or walking through an example. Duplicate votes from the same student are automatically filtered.
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ background: "#be123c", color: "#ffffff", border: "none", fontWeight: 700 }}
                      onClick={() => {
                        setAcknowledgedAlertCount(paceAlertVotes);
                        showToast("Alert acknowledged. Will re-trigger if more students get confused.");
                      }}
                    >
                      Mark Addressed
                    </button>
                  </div>
                )}

                <section className="kpi-grid">
                  <div className="card">
                    <div className="kpi-label">Active Session PIN</div>
                    <div className="kpi-value" style={{ fontSize: "1.45rem" }}>{currentSession.sessionPIN}</div>
                    <div className="kpi-trend">Alert threshold: {threshold} unique</div>
                  </div>
                  <div className="card">
                    <div className="kpi-label">Connected Students</div>
                    <div className="kpi-value">{myStudents.length}</div>
                    <div className="kpi-trend">{myStudents.filter((s) => s.isConfused).length} currently confused</div>
                  </div>
                  <div className="card">
                    <div className="kpi-label">Pace Comfort Score</div>
                    <div className="kpi-value">{pct(justRightCount)}%</div>
                    <div className="kpi-trend">{totalUniqueVoters} unique voters ({sessionSignals.length} total)</div>
                  </div>
                  <div className="card">
                    <div className="kpi-label">Open Questions</div>
                    <div className="kpi-value">{openInstructorQuestions.length}</div>
                    <div className="kpi-trend">
                      {recurringClusters.length > 0
                        ? `${recurringClusters.length} recurring topic${recurringClusters.length > 1 ? "s" : ""}`
                        : `${sessionQuestions.filter((q) => q.isAnswered).length} answered`}
                    </div>
                  </div>
                </section>

                <section className="two-col">
                  <div className="card">
                    <div className="card-header">
                      <div>
                        <h2 className="card-title">Classroom Pacing Telemetry</h2>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                          Counts each student&apos;s latest signal only (anti-spam protected)
                        </div>
                      </div>
                      <span className="badge badge-green">Unique Voters: {totalUniqueVoters}</span>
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

                    {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
                  </div>

                  <div className="card">
                    <div className="card-header">
                      <h2 className="card-title">Incoming Signal Log ({sessionSignals.length})</h2>
                      <button className="btn btn-ghost" style={{ padding: "0.35rem 0.7rem", fontSize: "0.75rem" }} onClick={fetchAll}>
                        Sync Now
                      </button>
                    </div>

                    {sessionSignals.length === 0 ? (
                      <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
                        Waiting for students to join <strong>{currentSession.sessionPIN}</strong> and tap a pace signal.
                      </p>
                    ) : (
                      <div style={{ maxHeight: "300px", overflowY: "auto" }}>
                        {sessionSignals.slice().reverse().slice(0, 8).map((sig) => (
                          <div className="qa-item" key={sig.signalId}>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>
                                {sig.pacingVote.replace("_", " ")}{" "}
                                <span className="badge" style={{ marginLeft: "0.4rem" }}>{sig.signalType}</span>
                              </div>
                              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                                {sig.student?.anonNickname || "Anonymous"} • {sig.session?.sessionPIN}
                              </div>
                            </div>
                            <button className="btn btn-danger" onClick={() => handleDeleteSignal(sig.signalId)}>Dismiss</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {/* ================= INSTRUCTOR TAB 2: MY LECTURE SESSIONS ================= */}
        {role === "instructor" && currentInstructor && activeTab === "sessions" && (
          <section className="split-form">
            <form className="card" onSubmit={handleSaveSession}>
              <div className="card-header">
                <h2 className="card-title">{editingSessionId ? `Edit Session #${editingSessionId}` : "Start a New Class"}</h2>
                {editingSessionId && (
                  <button type="button" className="btn btn-ghost" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}
                    onClick={() => { setEditingSessionId(null); setSessionPIN(""); setCourseTitle(""); setAlertThreshold(3); }}>
                    Cancel
                  </button>
                )}
              </div>

              <div className="field">
                <label>Class / Course Title</label>
                <input className="input" placeholder="e.g. CSIT321 — Spring Boot & React" value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} required />
              </div>

              <div className="field">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label>Join PIN for Students</label>
                  <button
                    type="button"
                    onClick={() => setSessionPIN(generateRandomPin())}
                    style={{ background: "none", border: "none", color: "#ea580c", fontSize: "0.75rem", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
                  >
                    Generate PIN
                  </button>
                </div>
                <input className="input" placeholder="e.g. CSIT321-G5 or PP-4829" value={sessionPIN} onChange={(e) => setSessionPIN(e.target.value)} required />
              </div>

              <div className="field">
                <label>Alert Threshold (Unique Too Fast / Confused Students)</label>
                <input className="input" type="number" min="1" value={alertThreshold} onChange={(e) => setAlertThreshold(e.target.value)} required />
              </div>

              <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>
                {editingSessionId ? "Update Session" : "Create Class & Activate PIN"}
              </button>
              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
            </form>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">{currentInstructor.name}&apos;s Classes ({mySessions.length})</h2>
                <span className="badge badge-green">Scoped to You</span>
              </div>

              {mySessions.length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
                  You haven&apos;t created any lecture sessions yet. Use the form on the left to launch today&apos;s class.
                </p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>PIN</th><th>Course Title</th><th>Status</th><th>Threshold</th><th style={{ textAlign: "right" }}>Actions</th></tr>
                    </thead>
                    <tbody>
                      {mySessions.map((s) => {
                        const isEnded = Boolean(endedSessions[String(s.sessionId)]);
                        return (
                          <tr key={s.sessionId}>
                            <td><strong>{s.sessionPIN}</strong></td>
                            <td>{s.courseTitle}</td>
                            <td>
                              <span className={`badge ${isEnded ? "badge-amber" : "badge-green"}`}>
                                {isEnded ? "Ended" : "Live"}
                              </span>
                            </td>
                            <td><span className="badge">{s.alertThreshold} students</span></td>
                            <td style={{ textAlign: "right" }}>
                              <div style={{ display: "inline-flex", gap: "0.4rem" }}>
                                {isEnded ? (
                                  <button
                                    className="btn btn-ghost"
                                    style={{ padding: "0.42rem 0.7rem", fontSize: "0.76rem" }}
                                    onClick={() => {
                                      setActiveSessionId(String(s.sessionId));
                                      setSummarySessionId(s.sessionId);
                                      setActiveTab("summary");
                                    }}
                                  >
                                    Summary
                                  </button>
                                ) : (
                                  <button
                                    className="btn btn-ghost"
                                    style={{ padding: "0.42rem 0.7rem", fontSize: "0.76rem" }}
                                    onClick={() => { setActiveSessionId(String(s.sessionId)); setActiveTab("pulse"); }}
                                  >
                                    Monitor
                                  </button>
                                )}
                                <button className="btn btn-edit" onClick={() => {
                                  setEditingSessionId(s.sessionId);
                                  setSessionPIN(s.sessionPIN);
                                  setCourseTitle(s.courseTitle);
                                  setAlertThreshold(s.alertThreshold);
                                }}>Edit</button>
                                <button className="btn btn-danger" onClick={() => handleDeleteSession(s.sessionId)}>Delete</button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ================= INSTRUCTOR TAB 3: ANONYMOUS Q&A + TOP MENTIONED SPOTLIGHT ================= */}
        {role === "instructor" && currentInstructor && activeTab === "qa" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            {/* Top Mentioned / Recurring Questions Spotlight */}
            <div
              className="card"
              style={{
                background: recurringClusters.length > 0 ? "linear-gradient(135deg, #fff7ed 0%, #ffffff 75%)" : "#ffffff",
                borderColor: recurringClusters.length > 0 ? "#fdba74" : "var(--border)",
              }}
            >
              <div className="card-header" style={{ marginBottom: recurringClusters.length > 0 ? "0.9rem" : "0.25rem" }}>
                <div>
                  <h2 className="card-title">Top Mentioned Questions (Auto-Grouped)</h2>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                    Automatically highlights when multiple anonymous students ask about the same topic.
                  </div>
                </div>
                <span className={`badge ${recurringClusters.length > 0 ? "badge-amber" : ""}`}>
                  {recurringClusters.length > 0
                    ? `${recurringClusters.length} Recurring Topic${recurringClusters.length > 1 ? "s" : ""}`
                    : "Listening for Similar Topics"}
                </span>
              </div>

              {recurringClusters.length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: "0.86rem", margin: "0.25rem 0 0" }}>
                  No duplicate topics detected yet. When two or more students ask similar questions, they will automatically cluster here for quick review.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                  {recurringClusters.map((cluster, idx) => (
                    <div
                      key={cluster.lead.questionId}
                      style={{
                        padding: "1rem 1.15rem",
                        borderRadius: "14px",
                        background: "#ffffff",
                        border: "1.5px solid #fed7aa",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap", marginBottom: "0.45rem" }}>
                            <span className="badge" style={{ background: "#ea580c", color: "#ffffff", borderColor: "#ea580c", fontWeight: 700 }}>
                              #{idx + 1} Top Mentioned
                            </span>
                            <span className="badge badge-amber">
                              Asked by {cluster.mentionCount} students
                            </span>
                            <span className="badge">
                              ▲ {cluster.totalUpvotes} combined upvotes
                            </span>
                          </div>
                          <div style={{ fontSize: "1rem", fontWeight: 700, color: "#1c1917", lineHeight: 1.45 }}>
                            &ldquo;{cluster.lead.questionText}&rdquo;
                          </div>
                          <div style={{ marginTop: "0.6rem", paddingLeft: "0.85rem", borderLeft: "2px solid #fdba74" }}>
                            <div style={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", color: "#9a3412", marginBottom: "0.25rem" }}>
                              Similar student phrasings:
                            </div>
                            {cluster.items.slice(1).map((sim) => (
                              <div key={sim.questionId} style={{ fontSize: "0.82rem", color: "#57534e", marginBottom: "0.2rem" }}>
                                • {sim.questionText} <span style={{ color: "#a8a29e" }}>(▲ {sim.upvoteCount})</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: "0.55rem 0.9rem", fontSize: "0.8rem", flexShrink: 0 }}
                          onClick={() => handleMarkClusterAnswered(cluster)}
                        >
                          Mark All Answered
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Full Anonymous Question Queue */}
            <div className="card">
              <div className="card-header" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
                <div>
                  <h2 className="card-title">
                    Live Student Questions — {currentSession?.sessionPIN || "No Session"} ({filteredInstructorQuestions.length})
                  </h2>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                    All anonymous questions for this session, ranked by upvotes.
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.4rem" }}>
                  {[
                    { id: "all", label: `All (${sessionQuestions.length})` },
                    { id: "open", label: `Open (${openInstructorQuestions.length})` },
                    { id: "answered", label: `Answered (${sessionQuestions.filter((q) => q.isAnswered).length})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={qaFilter === f.id ? "btn btn-edit" : "btn btn-ghost"}
                      style={{ padding: "0.4rem 0.75rem", fontSize: "0.78rem" }}
                      onClick={() => setQaFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`} style={{ marginBottom: "1rem", marginTop: 0 }}>{toast.msg}</div>}

              {filteredInstructorQuestions.length === 0 ? (
                <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", padding: "1rem 0" }}>
                  No questions in this view yet. Ask a question from <strong>Student</strong> mode and it will pop in here automatically!
                </p>
              ) : (
                filteredInstructorQuestions.map((q) => (
                  <div className="qa-item" key={q.questionId}>
                    <div>
                      <div style={{ fontSize: "0.96rem", lineHeight: 1.5, marginBottom: "0.45rem", fontWeight: 500 }}>
                        {q.questionText}
                      </div>
                      <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", fontSize: "0.76rem", color: "var(--text-muted)" }}>
                        <span>PIN: {q.session?.sessionPIN}</span>
                        <span className={`badge ${q.isAnswered ? "badge-green" : "badge-amber"}`}>
                          {q.isAnswered ? "Answered" : "Open"}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
                      <span className="badge" style={{ fontSize: "0.82rem", padding: "0.35rem 0.65rem" }}>
                        ▲ {q.upvoteCount}
                      </span>
                      <button className="btn btn-edit" onClick={() => handleUpdateQuestion(q, { isAnswered: !q.isAnswered })}>
                        {q.isAnswered ? "Reopen" : "Mark Answered"}
                      </button>
                      <button className="btn btn-danger" onClick={() => handleDeleteQuestion(q.questionId)}>Delete</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= INSTRUCTOR TAB 4: CONNECTED STUDENTS ================= */}
        {role === "instructor" && currentInstructor && activeTab === "students" && (
          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Connected Anonymous Students ({myStudents.length})</h2>
                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                  Students automatically appear here with random nicknames when they join via your Session PIN.
                </div>
              </div>
              <span className="badge badge-green">No Real Names Stored</span>
            </div>

            {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`} style={{ marginBottom: "1rem", marginTop: 0 }}>{toast.msg}</div>}

            {myStudents.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", padding: "1rem 0" }}>
                No students have joined your sessions yet. Switch to <strong>Student</strong> mode and enter your Session PIN!
              </p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>ID</th><th>Anon Nickname</th><th>Comprehension Status</th><th style={{ textAlign: "right" }}>Actions</th></tr>
                  </thead>
                  <tbody>
                    {myStudents.map((st) => (
                      <tr key={st.studentId}>
                        <td style={{ color: "var(--text-muted)" }}>#{st.studentId}</td>
                        <td style={{ fontWeight: 700 }}>{st.anonNickname}</td>
                        <td>
                          <span className={`badge ${st.isConfused ? "badge-amber" : "badge-green"}`}>
                            {st.isConfused ? "Confused" : "Following"}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "0.45rem" }}>
                            {st.isConfused && (
                              <button className="btn btn-edit" onClick={() => handleToggleStudentConfused(st)}>
                                Mark Cleared
                              </button>
                            )}
                            <button className="btn btn-danger" onClick={() => handleDeleteStudent(st.studentId)}>
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ================= INSTRUCTOR PROFILE SETTINGS ================= */}
        {role === "instructor" && currentInstructor && activeTab === "profile" && (
          <div style={{ maxWidth: "480px" }}>
            <form className="card" onSubmit={handleUpdateProfile}>
              <div className="card-header">
                <h2 className="card-title">Edit Instructor Profile</h2>
                <span className="badge">ID #{currentInstructor.instructorId}</span>
              </div>
              <div className="field">
                <label>Full Name</label>
                <input className="input" value={profileName} onChange={(e) => setProfileName(e.target.value)} required />
              </div>
              <div className="field">
                <label>Department</label>
                <input className="input" value={profileDept} onChange={(e) => setProfileDept(e.target.value)} required />
              </div>
              <div className="field">
                <label>New Passcode (optional — leave blank to keep current)</label>
                <input
                  className="input"
                  type="password"
                  placeholder="Enter new 4+ char passcode"
                  value={profilePasscode}
                  onChange={(e) => setProfilePasscode(e.target.value)}
                />
              </div>
              <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>
                Save Changes
              </button>
              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
            </form>
          </div>
        )}

        {/* ================= INSTRUCTOR SESSION SUMMARY ================= */}
        {role === "instructor" && currentInstructor && activeTab === "summary" && (() => {
          const summarySession =
            mySessions.find((s) => String(s.sessionId) === String(summarySessionId)) || currentSession;
          if (!summarySession) return null;

          const sSignals = signals.filter((s) => String(s.session?.sessionId) === String(summarySession.sessionId));
          const latestMap = new Map();
          [...sSignals].sort((a, b) => (a.signalId || 0) - (b.signalId || 0)).forEach((sig) => {
            const key = sig.student?.studentId ? `student-${sig.student.studentId}` : `anon-${sig.signalId}`;
            latestMap.set(key, sig);
          });
          const uniqueVotes = Array.from(latestMap.values());
          const sJustRight = uniqueVotes.filter((s) => s.pacingVote === "JUST_RIGHT").length;
          const sTooFast = uniqueVotes.filter((s) => s.pacingVote === "TOO_FAST").length;
          const sConfused = uniqueVotes.filter((s) => s.pacingVote === "CONFUSED").length;
          const sTotal = uniqueVotes.length;
          const sComfort = sTotal === 0 ? 0 : Math.round((sJustRight / sTotal) * 100);

          const sQuestions = questions.filter((q) => String(q.session?.sessionId) === String(summarySession.sessionId));
          const sAnswered = sQuestions.filter((q) => q.isAnswered);
          const sUnanswered = sQuestions.filter((q) => !q.isAnswered);
          const sTopClusters = buildQuestionClusters(sQuestions).filter((c) => c.mentionCount >= 2);
          const endedAt = endedSessions[String(summarySession.sessionId)];

          const verdict =
            sTotal === 0
              ? { label: "No Pace Votes Logged", color: "#57534e", bg: "#f5f5f4" }
              : sComfort >= 70
              ? { label: "Smooth Lecture Pace", color: "#047857", bg: "#ecfdf5" }
              : sComfort >= 45
              ? { label: "Moderate Pacing Friction", color: "#b45309", bg: "#fffbeb" }
              : { label: "Needs Topic Review", color: "#be123c", bg: "#fff1f2" };

          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", maxWidth: "900px" }}>
              <div className="card" style={{ background: "linear-gradient(135deg, #fff7ed 0%, #ffffff 70%)", borderColor: "#fdba74" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
                  <div>
                    <span className="badge" style={{ background: verdict.bg, color: verdict.color, fontWeight: 800 }}>
                      {verdict.label}
                    </span>
                    <h2 style={{ fontSize: "1.45rem", fontWeight: 800, margin: "0.5rem 0 0.2rem" }}>
                      {summarySession.courseTitle}
                    </h2>
                    <div style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
                      PIN: <strong>{summarySession.sessionPIN}</strong> • Instructor: <strong>{currentInstructor.name}</strong>
                      {endedAt ? ` • Ended: ${endedAt}` : ""}
                    </div>
                  </div>
                  <button type="button" className="btn btn-edit" onClick={() => window.print()}>
                    Print / Save PDF
                  </button>
                </div>
              </div>

              <section className="kpi-grid">
                <div className="card">
                  <div className="kpi-label">Pace Comfort Score</div>
                  <div className="kpi-value">{sComfort}%</div>
                  <div className="kpi-trend">{sTotal} unique voters</div>
                </div>
                <div className="card">
                  <div className="kpi-label">Just Right / Too Fast / Confused</div>
                  <div className="kpi-value" style={{ fontSize: "1.35rem" }}>{sJustRight} / {sTooFast} / {sConfused}</div>
                  <div className="kpi-trend">{sSignals.length} total signals logged</div>
                </div>
                <div className="card">
                  <div className="kpi-label">Questions Answered</div>
                  <div className="kpi-value">{sAnswered.length} / {sQuestions.length}</div>
                  <div className="kpi-trend">{sUnanswered.length} remaining open</div>
                </div>
                <div className="card">
                  <div className="kpi-label">Recurring Topics</div>
                  <div className="kpi-value">{sTopClusters.length}</div>
                  <div className="kpi-trend">Auto-grouped questions</div>
                </div>
              </section>

              {sTopClusters.length > 0 && (
                <div className="card">
                  <h3 className="card-title" style={{ marginBottom: "0.75rem" }}>Most Mentioned Class Topics</h3>
                  {sTopClusters.map((c, idx) => (
                    <div key={c.lead.questionId} className="qa-item">
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                          #{idx + 1} &ldquo;{c.lead.questionText}&rdquo;
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                          Asked {c.mentionCount} times • ▲ {c.totalUpvotes} combined upvotes
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="card">
                <h3 className="card-title" style={{ marginBottom: "0.75rem" }}>
                  Unanswered Questions for Next Meeting ({sUnanswered.length})
                </h3>
                {sUnanswered.length === 0 ? (
                  <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", margin: 0 }}>
                    All student questions from this session were answered.
                  </p>
                ) : (
                  sUnanswered.map((q) => (
                    <div key={q.questionId} className="qa-item">
                      <span>{q.questionText}</span>
                      <span className="badge">▲ {q.upvoteCount}</span>
                    </div>
                  ))
                )}
              </div>

              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`} style={{ marginTop: 0 }}>{toast.msg}</div>}

              <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    handleReopenSession(summarySession.sessionId);
                    setActiveSessionId(String(summarySession.sessionId));
                    setActiveTab("pulse");
                  }}
                >
                  Reopen Session
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setActiveTab("sessions")}>
                  Back to My Sessions
                </button>
                <button type="button" className="btn btn-danger" onClick={handleSignOutInstructor}>
                  Sign Out to Login
                </button>
              </div>
            </div>
          );
        })()}

        {/* ================= STUDENT: SESSION ENDED SCREEN ================= */}
        {role === "student" && isJoinedSessionEnded && (
          <div style={{ maxWidth: "480px", margin: "2rem auto" }}>
            <div className="card" style={{ textAlign: "center", padding: "2rem" }}>
              <span className="badge badge-amber" style={{ marginBottom: "0.75rem" }}>Session Ended</span>
              <h2 style={{ fontSize: "1.35rem", fontWeight: 800, marginBottom: "0.4rem" }}>
                {joinedSession.courseTitle} has ended
              </h2>
              <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginBottom: "1.4rem" }}>
                Thanks for sharing anonymous feedback! Your instructor is now reviewing the session summary.
              </p>
              <button className="btn btn-primary" style={{ width: "100%" }} onClick={handleLeaveSession}>
                Join Another Session
              </button>
            </div>
          </div>
        )}

        {/* ================= STUDENT TAB 1: PIN JOIN GATE OR LIVE CONTROLS ================= */}
        {role === "student" && !isJoinedSessionEnded && activeTab === "student" && !joinedSession && (
          <div style={{ maxWidth: "480px", margin: "1.5rem auto" }}>
            <form className="card" onSubmit={handleJoinByPin} style={{ textAlign: "center", padding: "2rem" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.55rem",
                  padding: "0.45rem 0.9rem",
                  borderRadius: "999px",
                  background: "#fff7ed",
                  border: "1px solid #fed7aa",
                  marginBottom: "1.25rem",
                }}
              >
                <span style={{ fontSize: "0.78rem", color: "#78716c", fontWeight: 600 }}>Your Anon Name:</span>
                <strong style={{ fontSize: "0.88rem", color: "#c2410c" }}>{pendingNickname}</strong>
                <button
                  type="button"
                  onClick={() => setPendingNickname(generateAnonName())}
                  style={{
                    background: "#ffffff",
                    border: "1px solid #fdba74",
                    borderRadius: "999px",
                    padding: "0.15rem 0.55rem",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    color: "#ea580c",
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  Reroll
                </button>
              </div>

              <h2 style={{ fontSize: "1.4rem", fontWeight: 800, marginBottom: "0.35rem" }}>
                Enter Lecture Session PIN
              </h2>
              <p style={{ color: "var(--text-muted)", fontSize: "0.86rem", marginBottom: "1.4rem" }}>
                No account required. You will join anonymously as <strong>{pendingNickname}</strong>.
              </p>

              <div className="field" style={{ textAlign: "left" }}>
                <input
                  className="input"
                  placeholder="Enter PIN (e.g. CSIT321-G5)"
                  value={pinInput}
                  onChange={(e) => { setPinInput(e.target.value); setJoinError(""); }}
                  style={{
                    textAlign: "center",
                    fontSize: "1.1rem",
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    padding: "0.95rem",
                  }}
                  required
                />
              </div>

              {joinError && <div className="toast error" style={{ marginBottom: "0.9rem", marginTop: 0 }}>{joinError}</div>}

              <button className="btn btn-primary" type="submit" style={{ width: "100%", padding: "0.9rem", fontSize: "0.95rem" }}>
                Join Lecture Session
              </button>
            </form>
          </div>
        )}

        {role === "student" && !isJoinedSessionEnded && activeTab === "student" && joinedSession && joinedStudent && (
          <div style={{ maxWidth: "580px", margin: "0 auto" }}>
            <div className="card" style={{ marginBottom: "1.25rem", textAlign: "center" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", paddingBottom: "0.85rem", borderBottom: "1px solid var(--border)" }}>
                <div style={{ textAlign: "left" }}>
                  <div style={{ fontSize: "0.72rem", textTransform: "uppercase", color: "#ea580c", fontWeight: 800 }}>
                    Session PIN: {joinedSession.sessionPIN}
                  </div>
                  <div style={{ fontSize: "0.95rem", fontWeight: 700 }}>{joinedSession.courseTitle}</div>
                </div>
                <span className="badge badge-green">As {joinedStudent.anonNickname}</span>
              </div>

              <h2 style={{ fontSize: "1.3rem", marginBottom: "0.3rem" }}>How is the lecture pace?</h2>
              <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
                {voteCooldown > 0
                  ? `Latest vote: ${lastVoteLabel} • Anti-spam cooldown active (${voteCooldown}s)`
                  : "Tap a signal below — your instructor sees live telemetry without knowing who clicked."}
              </p>

              <div className="signal-grid" style={{ opacity: voteCooldown > 0 ? 0.55 : 1, transition: "opacity 0.2s" }}>
                <button
                  className="signal-btn"
                  disabled={voteCooldown > 0}
                  style={{ cursor: voteCooldown > 0 ? "not-allowed" : "pointer" }}
                  onClick={() => handleSendSignal("PACE", "JUST_RIGHT")}
                >
                  <span className="signal-emoji">👌</span>
                  <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Just Right</div>
                  <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>Following along</div>
                </button>
                <button
                  className="signal-btn"
                  disabled={voteCooldown > 0}
                  style={{ cursor: voteCooldown > 0 ? "not-allowed" : "pointer" }}
                  onClick={() => handleSendSignal("PACE", "TOO_FAST")}
                >
                  <span className="signal-emoji">⚡</span>
                  <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Too Fast</div>
                  <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>Slow down please</div>
                </button>
                <button
                  className="signal-btn"
                  disabled={voteCooldown > 0}
                  style={{ cursor: voteCooldown > 0 ? "not-allowed" : "pointer" }}
                  onClick={() => handleSendSignal("CONFUSION", "CONFUSED")}
                >
                  <span className="signal-emoji">❓</span>
                  <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>Confused</div>
                  <div style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>Need an example</div>
                </button>
              </div>

              {voteCooldown > 0 && (
                <div
                  style={{
                    marginTop: "0.85rem",
                    padding: "0.5rem 0.85rem",
                    borderRadius: "10px",
                    background: "#fff7ed",
                    border: "1px solid #fed7aa",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    color: "#c2410c",
                  }}
                >
                  Vote recorded — next pace update available in {voteCooldown}s
                </div>
              )}

              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`}>{toast.msg}</div>}
            </div>

            <form className="card" onSubmit={handleAskQuestion}>
              <h3 className="card-title" style={{ marginBottom: "0.75rem" }}>Ask the Instructor Anonymously</h3>
              <div className="field">
                <textarea
                  className="input"
                  rows="3"
                  placeholder="Type your question about the lecture..."
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  required
                />
              </div>

              {/* Live Similar Question Detector */}
              {similarOpenMatches.length > 0 && (
                <div
                  style={{
                    marginBottom: "1rem",
                    padding: "0.85rem 1rem",
                    borderRadius: "12px",
                    background: "#fff7ed",
                    border: "1px solid #fdba74",
                  }}
                >
                  <div style={{ fontSize: "0.76rem", fontWeight: 800, color: "#c2410c", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
                    Similar Question Already Asked — Upvote It Instead?
                  </div>
                  {similarOpenMatches.map((match) => {
                    const alreadyUpvoted = upvotedIds.includes(match.questionId);
                    return (
                      <div
                        key={match.questionId}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "0.75rem",
                          padding: "0.55rem 0.7rem",
                          background: "#ffffff",
                          borderRadius: "9px",
                          border: "1px solid #fed7aa",
                          marginBottom: "0.45rem",
                        }}
                      >
                        <div style={{ fontSize: "0.83rem", color: "#1c1917", lineHeight: 1.35 }}>
                          &ldquo;{match.questionText}&rdquo;
                        </div>
                        <button
                          type="button"
                          className="btn btn-edit"
                          disabled={alreadyUpvoted}
                          style={{
                            padding: "0.35rem 0.65rem",
                            fontSize: "0.75rem",
                            flexShrink: 0,
                            opacity: alreadyUpvoted ? 0.6 : 1,
                          }}
                          onClick={() => handleStudentUpvote(match, true)}
                        >
                          {alreadyUpvoted ? `▲ ${match.upvoteCount} Upvoted` : `▲ ${match.upvoteCount} Upvote`}
                        </button>
                      </div>
                    );
                  })}
                  <div style={{ fontSize: "0.74rem", color: "#78716c" }}>
                    Or click below to post anyway — similar questions will automatically group under Top Mentioned for your instructor.
                  </div>
                </div>
              )}

              <button className="btn btn-primary" type="submit" style={{ width: "100%" }}>
                Send Anonymous Question
              </button>
            </form>
          </div>
        )}

        {/* ================= STUDENT TAB 2: CLASS Q&A BOARD ================= */}
        {role === "student" && !isJoinedSessionEnded && activeTab === "student-qa" && joinedSession && (
          <div style={{ maxWidth: "740px", margin: "0 auto" }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">
                  Class Q&amp;A Board — {joinedSession.sessionPIN} ({sortedStudentQuestions.length})
                </h2>
                <span className="badge badge-amber">1 upvote per question</span>
              </div>

              {toast.msg && <div className={`toast ${toast.isError ? "error" : ""}`} style={{ marginBottom: "1rem", marginTop: 0 }}>{toast.msg}</div>}

              {sortedStudentQuestions.length === 0 ? (
                <p style={{ color: "var(--text-muted)" }}>
                  No questions yet for this session. Head to <strong>Live Class Controls</strong> to ask one!
                </p>
              ) : (
                sortedStudentQuestions.map((q) => {
                  const alreadyUpvoted = upvotedIds.includes(q.questionId);
                  return (
                    <div className="qa-item" key={q.questionId}>
                      <div>
                        <div style={{ fontSize: "0.95rem", lineHeight: 1.5, marginBottom: "0.45rem" }}>{q.questionText}</div>
                        <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", fontSize: "0.76rem", color: "var(--text-muted)" }}>
                          <span className={`badge ${q.isAnswered ? "badge-green" : "badge-amber"}`}>
                            {q.isAnswered ? "Answered" : "Open"}
                          </span>
                        </div>
                      </div>
                      <button
                        className={alreadyUpvoted ? "btn btn-edit" : "btn btn-ghost"}
                        disabled={alreadyUpvoted}
                        style={{
                          padding: "0.45rem 0.85rem",
                          fontSize: "0.84rem",
                          flexShrink: 0,
                          cursor: alreadyUpvoted ? "default" : "pointer",
                        }}
                        onClick={() => handleStudentUpvote(q)}
                      >
                        ▲ {q.upvoteCount} {alreadyUpvoted ? "• Upvoted" : ""}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}