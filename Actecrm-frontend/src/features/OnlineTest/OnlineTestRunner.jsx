import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button, Drawer, Modal, Alert, Progress, Result, Space } from "antd";
import {
  FiClock,
  FiAlertTriangle,
  FiCheckCircle,
  FiBookmark,
  FiArrowLeft,
  FiArrowRight,
  FiSend,
  FiLayers,
  FiFileText,
  FiAward,
  FiLock,
  FiUser,
  FiPhone,
  FiBriefcase,
  FiShield,
} from "react-icons/fi";
import {
  getPublicAllBranches,
  getPublicPaperByCode,
  startOnlineTestAttempt,
  saveOnlineTestAnswer,
  trackOnlineTestTabSwitch,
  submitOnlineTestAttempt,
} from "../ApiService/action";
import { CommonMessage } from "../Common/CommonMessage";
import CommonInputField from "../Common/CommonInputField";
import CommonSelectField from "../Common/CommonSelectField";
import CommonTextArea from "../Common/CommonTextArea";
import { TestRunnerSkeleton } from "./OnlineTestSkeletons";
import "./OnlineTest.css";

const formatTimer = (totalSecs) => {
  const secs = Math.max(0, Math.floor(totalSecs));
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const remSecs = secs % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(remSecs)}`
    : `${pad(mins)}:${pad(remSecs)}`;
};

export default function OnlineTestRunner({
  testCode,
  participantType = "candidate", // 'crm_user' | 'candidate'
  crmUser = null,
  embedded = false,
  onExit,
  onSubmitted,
}) {
  const [stage, setStage] = useState("briefing"); // 'briefing' | 'exam' | 'completed'
  const [loadingPaper, setLoadingPaper] = useState(true);
  const [paperInfo, setPaperInfo] = useState(null);
  const [loadError, setLoadError] = useState("");

  // Registration / Start form
  const [branchesList, setBranchesList] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [candidateForm, setCandidateForm] = useState({
    participant_name: crmUser?.user_name || "",
    participant_phone: crmUser?.phone || "",
    branch_id: "",
    applied_position: "",
    experience_years: "",
    access_code: "",
  });
  const [formErrors, setFormErrors] = useState({});
  const [starting, setStarting] = useState(false);

  // Active exam state
  const [attempt, setAttempt] = useState(null);
  const [sections, setSections] = useState([]);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [answersMap, setAnswersMap] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [tabWarningModalOpen, setTabWarningModalOpen] = useState(false);
  const [autoSubmitReason, setAutoSubmitReason] = useState(null); // 'timer' | 'tab_switch' | null
  const [submitting, setSubmitting] = useState(false);
  const [submitDrawerOpen, setSubmitDrawerOpen] = useState(false);
  const [resultData, setResultData] = useState(null);

  const answersRef = useRef({});
  const attemptRef = useRef(null);
  const startTimeRef = useRef(null);
  const examEndTimeMsRef = useRef(null);
  const remainingSecondsRef = useRef(0);
  const autoSubmittedRef = useRef(false);
  const submittingRef = useRef(false);
  const tabSwitchCountRef = useRef(0);
  const writtenSaveTimerRef = useRef(null);

  useEffect(() => {
    answersRef.current = answersMap;
  }, [answersMap]);

  useEffect(() => {
    remainingSecondsRef.current = remainingSeconds;
  }, [remainingSeconds]);

  useEffect(() => {
    attemptRef.current = attempt;
  }, [attempt]);

  useEffect(() => {
    return () => {
      if (writtenSaveTimerRef.current) {
        clearTimeout(writtenSaveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const fetchPaper = async () => {
      setLoadingPaper(true);
      setLoadError("");
      try {
        const res = await getPublicPaperByCode(testCode);
        setPaperInfo(res?.data?.data || null);
      } catch (err) {
        setLoadError(
          err?.response?.data?.message ||
            "Assessment not found or no longer available.",
        );
      } finally {
        setLoadingPaper(false);
      }
    };
    if (testCode) {
      fetchPaper();
    }
  }, [testCode]);

  useEffect(() => {
    if (participantType !== "candidate") return;
    let mounted = true;
    const fetchBranches = async () => {
      setBranchesLoading(true);
      try {
        const res = await getPublicAllBranches();
        if (mounted) {
          const rawBranches = res?.data?.result || [];
          const formattedBranches = rawBranches
            .filter(
              (b) =>
                String(b?.name || "")
                  .trim()
                  .toLowerCase() !== "hebbal",
            )
            .map((b) =>
              String(b?.name || "")
                .trim()
                .toLowerCase() === "virtual"
                ? { ...b, name: "Hub" }
                : b,
            );
          setBranchesList(formattedBranches);
        }
      } catch {
        if (mounted) {
          setBranchesList([]);
        }
      } finally {
        if (mounted) {
          setBranchesLoading(false);
        }
      }
    };
    fetchBranches();
    return () => {
      mounted = false;
    };
  }, [participantType]);

  // Countdown timer during exam (wall-clock anchored so background tab throttling never drifts)
  useEffect(() => {
    if (stage !== "exam") return;
    const syncRemaining = () => {
      if (!examEndTimeMsRef.current) return;
      const nextRemaining = Math.max(
        0,
        Math.ceil((examEndTimeMsRef.current - Date.now()) / 1000),
      );
      remainingSecondsRef.current = nextRemaining;
      setRemainingSeconds(nextRemaining);
      if (nextRemaining <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        setAutoSubmitReason("timer");
        handleFinalSubmit(true, "timer");
      }
    };

    syncRemaining();
    const interval = setInterval(syncRemaining, 1000);
    return () => clearInterval(interval);
  }, [stage]);

  // Warn before accidental browser reload/close during active exam
  useEffect(() => {
    if (stage !== "exam") return;
    const handleBeforeUnload = (e) => {
      if (!autoSubmittedRef.current && !submittingRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [stage]);

  // Tab switch / window blur detection during active exam (3rd switch auto-submits)
  useEffect(() => {
    if (stage !== "exam" || !attempt?.id) return;

    const handleVisibilityChange = () => {
      if (
        document.hidden &&
        attemptRef.current?.id &&
        !autoSubmittedRef.current
      ) {
        const nextCount = tabSwitchCountRef.current + 1;
        tabSwitchCountRef.current = nextCount;
        setTabSwitchCount(nextCount);
        trackOnlineTestTabSwitch(attemptRef.current.id).catch(() => {});

        if (nextCount >= 3) {
          autoSubmittedRef.current = true;
          setTabWarningModalOpen(false);
          setAutoSubmitReason("tab_switch");
          handleFinalSubmit(true, "tab_switch", nextCount);
        } else {
          setTabWarningModalOpen(true);
        }
      } else if (!document.hidden && examEndTimeMsRef.current) {
        const nextRemaining = Math.max(
          0,
          Math.ceil((examEndTimeMsRef.current - Date.now()) / 1000),
        );
        remainingSecondsRef.current = nextRemaining;
        setRemainingSeconds(nextRemaining);
        if (nextRemaining <= 0 && !autoSubmittedRef.current) {
          autoSubmittedRef.current = true;
          setTabWarningModalOpen(false);
          setAutoSubmitReason("timer");
          handleFinalSubmit(true, "timer");
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [stage, attempt?.id]);

  // Flat question list for easy stats & navigation
  const flatQuestions = useMemo(() => {
    const list = [];
    sections.forEach((sec, sIdx) => {
      (sec.questions || []).forEach((q, qIdx) => {
        list.push({ ...q, sIdx, qIdx, sectionTitle: sec.title });
      });
    });
    return list;
  }, [sections]);

  const currentSection = sections[activeSectionIdx] || null;
  const currentQuestion =
    currentSection?.questions?.[activeQuestionIdx] || null;

  const isQuestionAnswered = (q) => {
    const ans = answersMap[q.id];
    if (!ans) return false;
    if (q.question_type === "mcq") return Boolean(ans.selected_option_id);
    return Boolean(ans.written_answer && ans.written_answer.trim() !== "");
  };

  const answeredTotal = useMemo(() => {
    return flatQuestions.filter((q) => isQuestionAnswered(q)).length;
  }, [flatQuestions, answersMap]);

  const reviewTotal = useMemo(() => {
    return flatQuestions.filter((q) => answersMap[q.id]?.is_marked_for_review)
      .length;
  }, [flatQuestions, answersMap]);

  const handleStartTest = async () => {
    const errs = {};
    if (participantType === "candidate") {
      if (!candidateForm.participant_name.trim()) {
        errs.participant_name = " is required";
      }
      const cleanedPhoneDigits = candidateForm.participant_phone
        .trim()
        .replace(/\D/g, "");
      if (!candidateForm.participant_phone.trim()) {
        errs.participant_phone = " is required";
      } else if (
        cleanedPhoneDigits.length < 10 ||
        cleanedPhoneDigits.length > 15
      ) {
        errs.participant_phone = " must be valid";
      }
      if (!candidateForm.branch_id) {
        errs.branch_id = " is required";
      }
    }

    if (
      paperInfo?.requires_access_code === 1 &&
      !candidateForm.access_code.trim()
    ) {
      errs.access_code = " is required";
    }

    setFormErrors(errs);
    if (Object.keys(errs).length > 0) {
      CommonMessage("warning", "Please fill in the required fields");
      return;
    }

    const selectedBranch = branchesList.find(
      (b) => String(b.id) === String(candidateForm.branch_id),
    );

    setStarting(true);
    try {
      const payload = {
        test_code: testCode,
        participant_type: participantType,
        crm_user_id: participantType === "crm_user" ? crmUser?.user_id : null,
        participant_name:
          participantType === "crm_user"
            ? crmUser?.user_name || "CRM User"
            : candidateForm.participant_name.trim(),
        participant_phone:
          participantType === "crm_user"
            ? crmUser?.phone || null
            : candidateForm.participant_phone.trim(),
        branch_id:
          participantType === "candidate" && candidateForm.branch_id
            ? Number(candidateForm.branch_id)
            : null,
        branch_name:
          participantType === "candidate" ? selectedBranch?.name || null : null,
        applied_position:
          participantType === "candidate"
            ? candidateForm.applied_position.trim()
            : null,
        experience_years:
          participantType === "candidate"
            ? candidateForm.experience_years.trim()
            : null,
        access_code: candidateForm.access_code.trim() || null,
      };

      const res = await startOnlineTestAttempt(payload);
      const data = res?.data?.data;

      const initialAnswers = {};
      (data.saved_answers || []).forEach((sa) => {
        initialAnswers[sa.question_id] = {
          selected_option_id: sa.selected_option_id || null,
          written_answer: sa.written_answer || "",
          is_marked_for_review: Number(sa.is_marked_for_review) === 1,
        };
      });

      const initialTabCount = Number(data.attempt?.tab_switch_count || 0);
      const initialRemainingSecs = Number(data.remaining_seconds || 0);
      tabSwitchCountRef.current = initialTabCount;
      answersRef.current = initialAnswers;
      remainingSecondsRef.current = initialRemainingSecs;
      examEndTimeMsRef.current = Date.now() + initialRemainingSecs * 1000;
      setAttempt(data.attempt);
      setSections(data.sections || []);
      setAnswersMap(initialAnswers);
      setRemainingSeconds(initialRemainingSecs);
      setTabSwitchCount(initialTabCount);
      setTabWarningModalOpen(false);
      setAutoSubmitReason(null);
      setActiveSectionIdx(0);
      setActiveQuestionIdx(0);
      startTimeRef.current = Date.now();
      autoSubmittedRef.current = false;
      submittingRef.current = false;
      setStage("exam");

      if (data.resumed) {
        CommonMessage("success", "Resumed your ongoing test session!");
      }
    } catch (err) {
      CommonMessage(
        "error",
        err?.response?.data?.message || "Unable to start test",
      );
    } finally {
      setStarting(false);
    }
  };

  const persistAnswer = async (questionId, updatedEntry) => {
    if (!attemptRef.current?.id) return;
    try {
      await saveOnlineTestAnswer({
        attempt_id: attemptRef.current.id,
        question_id: questionId,
        selected_option_id: updatedEntry.selected_option_id || null,
        written_answer: updatedEntry.written_answer || null,
        is_marked_for_review: updatedEntry.is_marked_for_review ? 1 : 0,
      });
    } catch {
      // Silent retry on final submit
    }
  };

  const handleSelectMcqOption = (questionId, optionId) => {
    const prev = answersRef.current[questionId] || {};
    const updated = {
      ...prev,
      selected_option_id: optionId,
    };
    const nextMap = { ...answersRef.current, [questionId]: updated };
    answersRef.current = nextMap;
    setAnswersMap(nextMap);
    persistAnswer(questionId, updated);
  };

  const handleClearResponse = (question) => {
    const prev = answersRef.current[question.id] || {};
    const updated = {
      ...prev,
      selected_option_id: null,
      written_answer: "",
    };
    const nextMap = { ...answersRef.current, [question.id]: updated };
    answersRef.current = nextMap;
    setAnswersMap(nextMap);
    persistAnswer(question.id, updated);
  };

  const handleWrittenChange = (questionId, text) => {
    const prev = answersRef.current[questionId] || {};
    const updated = {
      ...prev,
      written_answer: text,
    };
    const nextMap = { ...answersRef.current, [questionId]: updated };
    answersRef.current = nextMap;
    setAnswersMap(nextMap);

    if (writtenSaveTimerRef.current) {
      clearTimeout(writtenSaveTimerRef.current);
    }
    writtenSaveTimerRef.current = setTimeout(() => {
      persistAnswer(questionId, answersRef.current[questionId] || updated);
    }, 1200);
  };

  const handleToggleMarkReview = (questionId) => {
    const prev = answersRef.current[questionId] || {};
    const updated = {
      ...prev,
      is_marked_for_review: !prev.is_marked_for_review,
    };
    const nextMap = { ...answersRef.current, [questionId]: updated };
    answersRef.current = nextMap;
    setAnswersMap(nextMap);
    persistAnswer(questionId, updated);
  };

  const goToNextQuestion = () => {
    if (writtenSaveTimerRef.current) {
      clearTimeout(writtenSaveTimerRef.current);
    }
    if (currentQuestion) {
      persistAnswer(
        currentQuestion.id,
        answersRef.current[currentQuestion.id] || {},
      );
    }
    if (!currentSection) return;
    if (activeQuestionIdx < currentSection.questions.length - 1) {
      setActiveQuestionIdx(activeQuestionIdx + 1);
    } else if (activeSectionIdx < sections.length - 1) {
      setActiveSectionIdx(activeSectionIdx + 1);
      setActiveQuestionIdx(0);
    }
  };

  const goToPrevQuestion = () => {
    if (writtenSaveTimerRef.current) {
      clearTimeout(writtenSaveTimerRef.current);
    }
    if (currentQuestion) {
      persistAnswer(
        currentQuestion.id,
        answersRef.current[currentQuestion.id] || {},
      );
    }
    if (activeQuestionIdx > 0) {
      setActiveQuestionIdx(activeQuestionIdx - 1);
    } else if (activeSectionIdx > 0) {
      const prevSec = sections[activeSectionIdx - 1];
      setActiveSectionIdx(activeSectionIdx - 1);
      setActiveQuestionIdx((prevSec?.questions?.length || 1) - 1);
    }
  };

  const handleFinalSubmit = async (
    isAuto = false,
    reason = null,
    explicitTabCount = null,
  ) => {
    if (!attemptRef.current?.id || submittingRef.current) return;
    submittingRef.current = true;
    if (writtenSaveTimerRef.current) {
      clearTimeout(writtenSaveTimerRef.current);
    }
    setSubmitting(true);
    setSubmitDrawerOpen(false);
    setTabWarningModalOpen(false);
    try {
      const allAnswersPayload = Object.entries(answersRef.current).map(
        ([qId, val]) => ({
          question_id: Number(qId),
          selected_option_id: val.selected_option_id || null,
          written_answer: val.written_answer || null,
          is_marked_for_review: val.is_marked_for_review ? 1 : 0,
        }),
      );

      const elapsedSeconds = paperInfo?.duration_minutes
        ? Math.max(
            1,
            Number(paperInfo.duration_minutes) * 60 -
              remainingSecondsRef.current,
          )
        : Math.max(
            1,
            Math.floor(
              (Date.now() - (startTimeRef.current || Date.now())) / 1000,
            ),
          );

      const finalTabSwitches =
        typeof explicitTabCount === "number"
          ? explicitTabCount
          : tabSwitchCountRef.current;

      const res = await submitOnlineTestAttempt({
        attempt_id: attemptRef.current.id,
        answers: allAnswersPayload,
        auto_submitted: isAuto,
        time_taken_seconds: elapsedSeconds,
        tab_switch_count: finalTabSwitches,
      });

      const resolvedReason = reason || (isAuto ? "timer" : null);
      autoSubmittedRef.current = true;
      setAutoSubmitReason(resolvedReason);
      setResultData(res?.data?.data);
      setStage("completed");
      CommonMessage(
        resolvedReason === "tab_switch" ? "error" : "success",
        resolvedReason === "tab_switch"
          ? "Assessment auto-submitted due to switching tabs 3 times."
          : isAuto
            ? "Time expired! Your assessment was auto-submitted."
            : "Assessment submitted successfully!",
      );
      onSubmitted && onSubmitted(res?.data?.data);
    } catch (err) {
      if (isAuto) {
        autoSubmittedRef.current = false;
      }
      CommonMessage(
        "error",
        err?.response?.data?.message || "Failed to submit assessment",
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loadingPaper) {
    return <TestRunnerSkeleton embedded={embedded} />;
  }

  if (loadError || !paperInfo) {
    return (
      <div style={{ maxWidth: 600, margin: "40px auto" }}>
        <Result
          status="warning"
          title="Assessment Unavailable"
          subTitle={loadError || "Invalid assessment link."}
          extra={
            onExit && (
              <Button type="primary" onClick={onExit}>
                Go Back
              </Button>
            )
          }
        />
      </div>
    );
  }

  // ---------------- STAGE 1: BRIEFING & REGISTRATION ----------------
  if (stage === "briefing") {
    const isClosed = paperInfo.status !== "published";
    const isAudienceRestricted =
      paperInfo.audience_type !== "both" &&
      paperInfo.audience_type !== participantType;
    const cannotStart = isClosed || isAudienceRestricted;
    return (
      <div className={embedded ? "" : "ot-public-wrapper"}>
        <div className="ot-briefing-card">
          <div
            style={{
              background:
                "linear-gradient(135deg, #0d1c40 0%, #2a397a 55%, #5b69ca 100%)",
              padding: "28px 30px",
              color: "#ffffff",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <span
                className="ot-badge"
                style={{
                  background: "rgba(255,255,255,0.16)",
                  color: "#ffffff",
                  border: "1px solid rgba(255,255,255,0.28)",
                  fontFamily: "Consolas, Monaco, monospace",
                }}
              >
                {paperInfo.test_code}
              </span>
              {onExit && (
                <Button
                  size="small"
                  className="ot-hero-icon-btn"
                  style={{ width: "auto", padding: "0 12px", gap: 5 }}
                  icon={<FiArrowLeft />}
                  onClick={onExit}
                >
                  Back
                </Button>
              )}
            </div>
            <h1
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: "#fff",
                margin: "0 0 6px 0",
              }}
            >
              {paperInfo.title}
            </h1>
            {paperInfo.description && (
              <p
                style={{
                  fontSize: 13.5,
                  color: "rgba(255,255,255,0.85)",
                  margin: 0,
                }}
              >
                {paperInfo.description}
              </p>
            )}
          </div>

          <div style={{ padding: "24px 30px" }}>
            {isClosed && (
              <Alert
                type="error"
                showIcon
                message="This assessment is currently not active."
                style={{ marginBottom: 18 }}
              />
            )}
            {!isClosed && isAudienceRestricted && (
              <Alert
                type="error"
                showIcon
                message={
                  participantType === "candidate"
                    ? "This assessment is restricted to internal CRM users."
                    : "This assessment is restricted to external interview candidates."
                }
                style={{ marginBottom: 18 }}
              />
            )}

            {/* Quick Facts */}
            <div className="ot-meta-pills" style={{ marginBottom: 20 }}>
              <span className="ot-meta-pill">
                <FiClock color="#5b69ca" /> Duration:{" "}
                {paperInfo.duration_minutes} Mins
              </span>
              <span className="ot-meta-pill">
                <FiLayers color="#5b69ca" /> {paperInfo.sections?.length || 0}{" "}
                Sections
              </span>
              <span className="ot-meta-pill">
                <FiFileText color="#5b69ca" /> {paperInfo.question_count}{" "}
                Questions ({paperInfo.mcq_count} MCQ, {paperInfo.written_count}{" "}
                Written)
              </span>
              <span className="ot-meta-pill">
                <FiAward color="#5b69ca" /> Total Marks: {paperInfo.total_marks}
              </span>
              <span className="ot-meta-pill">
                Pass Criteria: {paperInfo.pass_percentage}%
              </span>
            </div>

            {/* Section Breakdown */}
            <h4
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "#0d1c40",
                marginBottom: 10,
              }}
            >
              Section-wise Structure
            </h4>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 10,
                marginBottom: 20,
              }}
            >
              {(paperInfo.sections || []).map((sec, i) => (
                <div
                  key={sec.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: 10,
                    padding: "10px 14px",
                    background: "#fafbfe",
                  }}
                >
                  <div
                    style={{ fontWeight: 600, fontSize: 13, color: "#0d1c40" }}
                  >
                    {i + 1}. {sec.title}
                  </div>
                  <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
                    {sec.question_count} Questions • {sec.section_marks} Marks
                  </div>
                </div>
              ))}
            </div>

            {/* Instructions */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 12,
                padding: "14px 18px",
                marginBottom: 22,
                fontSize: 12.5,
                color: "#334155",
              }}
            >
              <div
                style={{ fontWeight: 600, marginBottom: 6, color: "#0d1c40" }}
              >
                Important Guidelines:
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
                <li>
                  The countdown timer starts immediately once you click{" "}
                  <b>Start Assessment</b> and will auto-submit when time ends.
                </li>
                <li>
                  You can freely switch between sections and jump to any
                  question using the Question Palette.
                </li>
                <li>
                  MCQ questions are auto-graded; Written answers will be
                  reviewed by the evaluation team.
                </li>
                <li>
                  Do not switch tabs or minimize the window — switching tabs 3
                  times will automatically submit your assessment.
                </li>
                {paperInfo.instructions && <li>{paperInfo.instructions}</li>}
              </ul>
            </div>

            {/* Candidate Registration or CRM User Confirmation */}
            {participantType === "candidate" ? (
              <div
                style={{
                  border: "1px solid #dfe4fb",
                  background: "#f7f8ff",
                  borderRadius: 14,
                  padding: 20,
                  marginBottom: 22,
                }}
              >
                <h4
                  style={{
                    margin: "0 0 14px 0",
                    fontSize: 14.5,
                    fontWeight: 600,
                    color: "#0d1c40",
                  }}
                >
                  Candidate Details (Required to Begin)
                </h4>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                    gap: 24,
                  }}
                >
                  <CommonInputField
                    label="Full Name"
                    required
                    placeholder="Enter your full name"
                    startAdornment={
                      <FiUser color="#6b7280" style={{ marginRight: 6 }} />
                    }
                    value={candidateForm.participant_name}
                    error={formErrors.participant_name}
                    onChange={(e) => {
                      setCandidateForm((p) => ({
                        ...p,
                        participant_name: e.target.value,
                      }));
                      if (formErrors.participant_name) {
                        setFormErrors((fe) => ({
                          ...fe,
                          participant_name: "",
                        }));
                      }
                    }}
                    errorFontSize={"9px"}
                  />
                  <CommonInputField
                    label="Mobile Number"
                    required
                    disableAutoCapitalize={true}
                    placeholder="Enter mobile number"
                    startAdornment={
                      <FiPhone color="#6b7280" style={{ marginRight: 6 }} />
                    }
                    value={candidateForm.participant_phone}
                    error={formErrors.participant_phone}
                    onChange={(e) => {
                      setCandidateForm((p) => ({
                        ...p,
                        participant_phone: e.target.value,
                      }));
                      if (formErrors.participant_phone) {
                        setFormErrors((fe) => ({
                          ...fe,
                          participant_phone: "",
                        }));
                      }
                    }}
                    errorFontSize={"9px"}
                  />
                  <CommonSelectField
                    label="Branch"
                    required
                    placeholder="Select Branch"
                    showLabelStatus="Name"
                    loading={branchesLoading}
                    options={branchesList}
                    value={candidateForm.branch_id}
                    error={formErrors.branch_id}
                    onChange={(e) => {
                      setCandidateForm((p) => ({
                        ...p,
                        branch_id: e.target.value,
                      }));
                      if (formErrors.branch_id) {
                        setFormErrors((fe) => ({
                          ...fe,
                          branch_id: "",
                        }));
                      }
                    }}
                    errorFontSize={"9px"}
                  />
                  <CommonInputField
                    label="Applied Role / Position"
                    placeholder="e.g., Sale Executive"
                    startAdornment={
                      <FiBriefcase color="#6b7280" style={{ marginRight: 6 }} />
                    }
                    value={candidateForm.applied_position}
                    onChange={(e) =>
                      setCandidateForm((p) => ({
                        ...p,
                        applied_position: e.target.value,
                      }))
                    }
                    errorFontSize={"9px"}
                  />
                  <CommonInputField
                    label="Experience"
                    placeholder="e.g., Fresher / 2 Years"
                    value={candidateForm.experience_years}
                    onChange={(e) =>
                      setCandidateForm((p) => ({
                        ...p,
                        experience_years: e.target.value,
                      }))
                    }
                    errorFontSize={"9px"}
                  />
                  {paperInfo.requires_access_code === 1 && (
                    <CommonInputField
                      label="Assessment Access Code"
                      required
                      type="password"
                      disableAutoCapitalize={true}
                      placeholder="Enter PIN"
                      startAdornment={
                        <FiLock color="#6b7280" style={{ marginRight: 6 }} />
                      }
                      value={candidateForm.access_code}
                      error={formErrors.access_code}
                      onChange={(e) => {
                        setCandidateForm((p) => ({
                          ...p,
                          access_code: e.target.value,
                        }));
                        if (formErrors.access_code) {
                          setFormErrors((fe) => ({ ...fe, access_code: "" }));
                        }
                      }}
                      errorFontSize={"9px"}
                    />
                  )}
                </div>
              </div>
            ) : (
              <div
                style={{
                  border: "1px solid #dfe4fb",
                  background: "#f7f8ff",
                  borderRadius: 14,
                  padding: "14px 18px",
                  marginBottom: 20,
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>
                    Logged-in CRM Participant
                  </div>
                  <div
                    style={{ fontSize: 15, fontWeight: 600, color: "#0d1c40" }}
                  >
                    {crmUser?.user_name} (
                    {crmUser?.view_user_id || crmUser?.user_id})
                  </div>
                </div>
                {paperInfo.requires_access_code === 1 && (
                  <div style={{ width: 250 }}>
                    <CommonInputField
                      label="Assessment Access Code"
                      required
                      type="password"
                      disableAutoCapitalize={true}
                      placeholder="Enter Access Code"
                      startAdornment={
                        <FiLock color="#6b7280" style={{ marginRight: 6 }} />
                      }
                      value={candidateForm.access_code}
                      error={formErrors.access_code}
                      errorFontSize={"9px"}
                      onChange={(e) => {
                        setCandidateForm((p) => ({
                          ...p,
                          access_code: e.target.value,
                        }));
                        if (formErrors.access_code) {
                          setFormErrors((fe) => ({ ...fe, access_code: "" }));
                        }
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            <div
              style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}
            >
              {onExit && (
                <Button
                  size="large"
                  className="ot-btn-outline"
                  onClick={onExit}
                >
                  Cancel
                </Button>
              )}
              <Button
                type="primary"
                size="large"
                loading={starting}
                disabled={cannotStart}
                onClick={handleStartTest}
                className="ot-btn-primary"
                style={{ padding: "0 28px", height: 42 }}
              >
                Start Assessment Now
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- STAGE 3: COMPLETED SCREEN ----------------
  if (stage === "completed" && resultData) {
    const showImmediate = Number(resultData.show_result_immediately) === 1;
    const isPendingWritten = resultData.evaluation_status === "pending_review";
    const isAutoTabSubmit =
      autoSubmitReason === "tab_switch" ||
      (resultData.status === "auto_submitted" &&
        Number(resultData.tab_switch_count) >= 3);
    const isAutoTimerSubmit =
      !isAutoTabSubmit &&
      (autoSubmitReason === "timer" || resultData.status === "auto_submitted");

    return (
      <div className={embedded ? "" : "ot-public-wrapper"}>
        <div className="ot-completed-card">
          <div
            className="ot-completed-accent"
            style={
              isAutoTabSubmit
                ? {
                    background:
                      "linear-gradient(90deg, #f59e0b 0%, #e11d48 100%)",
                  }
                : undefined
            }
          />
          <div style={{ padding: "32px 28px 30px" }}>
            <div
              className="ot-completed-icon-wrap"
              style={
                isAutoTabSubmit
                  ? {
                      background:
                        "linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)",
                      borderColor: "#fff5f6",
                      color: "#e11d48",
                      boxShadow: "0 6px 16px rgba(225, 29, 72, 0.16)",
                    }
                  : undefined
              }
            >
              {isAutoTabSubmit ? <FiAlertTriangle /> : <FiCheckCircle />}
            </div>

            <h2
              style={{
                fontSize: 21,
                fontWeight: 700,
                color: "#0f172a",
                margin: "0 0 8px",
                letterSpacing: "-0.3px",
              }}
            >
              {isAutoTabSubmit
                ? "Assessment Auto-Submitted"
                : isAutoTimerSubmit
                  ? "Time Expired — Assessment Auto-Submitted"
                  : "Assessment Submitted Successfully!"}
            </h2>

            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
                justifyContent: "center",
                marginBottom: 18,
              }}
            >
              <span className="ot-test-code-badge">
                {resultData.attempt_code}
              </span>
              <span style={{ color: "#64748b", fontSize: 13, fontWeight: 500 }}>
                {resultData.paper_title}
              </span>
            </div>

            {isAutoTabSubmit && (
              <div className="ot-autosubmit-alert-card">
                <FiAlertTriangle
                  size={19}
                  color="#e11d48"
                  style={{ flexShrink: 0, marginTop: 2 }}
                />
                <div>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: "#9f1239",
                    }}
                  >
                    Submitted Automatically Due to Switching Tabs Multiple Times
                  </div>
                  <div
                    style={{
                      fontSize: 12.5,
                      color: "#be123c",
                      marginTop: 3,
                      lineHeight: 1.5,
                    }}
                  >
                    Tab switching limit reached (
                    <b>{resultData.tab_switch_count || 3} / 3</b> switches
                    detected). Your answered responses up to that point have
                    been recorded and locked.
                  </div>
                </div>
              </div>
            )}

            {/* Compact Stat Pills */}
            <div className="ot-completed-stats-row">
              <div className="ot-completed-stat-pill">
                <div
                  className="ot-completed-stat-icon"
                  style={{ background: "#ecfdf5", color: "#059669" }}
                >
                  <FiCheckCircle />
                </div>
                <div>
                  <div
                    style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}
                  >
                    Answered
                  </div>
                  <div
                    style={{ fontSize: 16, fontWeight: 700, color: "#0f172a" }}
                  >
                    {resultData.answered_count} / {resultData.total_questions}
                  </div>
                </div>
              </div>

              <div className="ot-completed-stat-pill">
                <div
                  className="ot-completed-stat-icon"
                  style={{ background: "#eef2ff", color: "#4f46e5" }}
                >
                  <FiClock />
                </div>
                <div>
                  <div
                    style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}
                  >
                    Time Taken
                  </div>
                  <div
                    style={{ fontSize: 16, fontWeight: 700, color: "#0f172a" }}
                  >
                    {formatTimer(resultData.time_taken_seconds || 0)}
                  </div>
                </div>
              </div>

              {showImmediate && (
                <>
                  <div className="ot-completed-stat-pill">
                    <div
                      className="ot-completed-stat-icon"
                      style={{ background: "#f5f3ff", color: "#6d28d9" }}
                    >
                      <FiAward />
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "#64748b",
                          fontWeight: 500,
                        }}
                      >
                        {isPendingWritten ? "MCQ Score" : "Final Score"}
                      </div>
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: "#4f46e5",
                        }}
                      >
                        {resultData.obtained_marks} / {resultData.total_marks}
                      </div>
                    </div>
                  </div>

                  <div className="ot-completed-stat-pill">
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "#64748b",
                          fontWeight: 500,
                          marginBottom: 4,
                        }}
                      >
                        Result Status
                      </div>
                      {isPendingWritten ? (
                        <span className="ot-badge ot-badge-amber">
                          <span className="ot-badge-dot" />
                          Pending Review
                        </span>
                      ) : resultData.result_status === "pass" ? (
                        <span className="ot-badge ot-badge-emerald">
                          <span className="ot-badge-dot" />
                          PASSED ({resultData.percentage}%)
                        </span>
                      ) : (
                        <span className="ot-badge ot-badge-rose">
                          <span className="ot-badge-dot" />
                          FAILED ({resultData.percentage}%)
                        </span>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Redesigned Submission Confirmation Notice */}
            {!showImmediate && (
              <div className="ot-completed-notice-card">
                <div className="ot-completed-notice-icon">
                  <FiShield />
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 13.5,
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      Responses Securely Recorded
                    </span>
                    <span className="ot-badge ot-badge-indigo">
                      <span className="ot-badge-dot" />
                      Under Review
                    </span>
                  </div>
                  <p
                    style={{
                      fontSize: 12.5,
                      color: "#475569",
                      lineHeight: 1.55,
                      marginTop: 5,
                    }}
                  >
                    Your answers have been saved. Results and feedback will be
                    shared by the HR / Training team once evaluation is
                    complete.
                  </p>
                </div>
              </div>
            )}

            {onExit ? (
              <Button
                type="primary"
                size="large"
                className="ot-btn-primary"
                style={{ height: 40, padding: "0 24px" }}
                onClick={onExit}
              >
                Return to Assessments
              </Button>
            ) : (
              <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 4 }}>
                You may now safely close this browser tab.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- STAGE 2: ACTIVE EXAM RUNNER ----------------
  const timerClass =
    remainingSeconds <= 60
      ? "danger"
      : remainingSeconds <= 300
        ? "warning"
        : "";

  const currentAnswer = currentQuestion
    ? answersMap[currentQuestion.id] || {}
    : {};

  const wordCount = currentAnswer.written_answer
    ? currentAnswer.written_answer.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const isFirstQuestion = activeSectionIdx === 0 && activeQuestionIdx === 0;
  const isLastQuestion =
    activeSectionIdx === sections.length - 1 &&
    activeQuestionIdx === (currentSection?.questions?.length || 1) - 1;

  return (
    <div className={embedded ? "ot-runner-embedded" : "ot-runner-shell"}>
      {/* Sticky Exam Topbar */}
      <div className="ot-runner-topbar">
        <div>
          <div style={{ fontSize: 15.5, fontWeight: 600 }}>
            {paperInfo.title}
          </div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.75)" }}>
            Participant: {attempt?.participant_name} • {answeredTotal}/
            {flatQuestions.length} Answered
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          {tabSwitchCount > 0 && (
            <span
              className="ot-badge"
              style={{
                background: "rgba(245, 158, 11, 0.18)",
                border: "1px solid rgba(251, 191, 36, 0.55)",
                color: "#fde68a",
                fontSize: 12,
                padding: "5px 11px",
              }}
            >
              <FiAlertTriangle />
              Tab Switches: {tabSwitchCount} / 3
            </span>
          )}

          <div className={`ot-timer-badge ${timerClass}`}>
            <FiClock />
            <span>{formatTimer(remainingSeconds)}</span>
          </div>

          <Button
            type="primary"
            icon={<FiSend />}
            loading={submitting}
            onClick={() => setSubmitDrawerOpen(true)}
            className="ot-btn-emerald"
            style={{ height: 36, padding: "0 16px" }}
          >
            Finish & Submit
          </Button>
        </div>
      </div>

      {/* Section Tabs Bar */}
      <div className="ot-section-tabs-bar">
        {sections.map((sec, sIdx) => {
          const secAnswered = (sec.questions || []).filter((q) =>
            isQuestionAnswered(q),
          ).length;
          return (
            <button
              key={sec.id}
              type="button"
              className={`ot-section-tab-btn ${
                activeSectionIdx === sIdx ? "active" : ""
              }`}
              onClick={() => {
                if (writtenSaveTimerRef.current) {
                  clearTimeout(writtenSaveTimerRef.current);
                }
                if (currentQuestion) {
                  persistAnswer(
                    currentQuestion.id,
                    answersRef.current[currentQuestion.id] || {},
                  );
                }
                setActiveSectionIdx(sIdx);
                setActiveQuestionIdx(0);
              }}
            >
              <span>{sec.title}</span>
              <span
                style={{
                  fontSize: 11,
                  padding: "1px 7px",
                  borderRadius: 12,
                  background:
                    activeSectionIdx === sIdx
                      ? "rgba(255,255,255,0.22)"
                      : "#e5e7eb",
                }}
              >
                {secAnswered}/{sec.questions?.length || 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Exam Workspace */}
      <div className="ot-runner-body">
        {/* Left: Current Question */}
        {currentQuestion && (
          <div className="ot-exam-question-box">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                paddingBottom: 12,
                borderBottom: "1px solid #f1f5f9",
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <span className="ot-badge ot-badge-indigo">
                  <span className="ot-badge-dot" />
                  {currentSection.title}
                </span>
                <span
                  style={{ fontWeight: 700, color: "#0f172a", fontSize: 13.5 }}
                >
                  Question {activeQuestionIdx + 1} of{" "}
                  {currentSection.questions.length}
                </span>
                <span
                  className={`ot-badge ${
                    currentQuestion.question_type === "mcq"
                      ? "ot-badge-sky"
                      : "ot-badge-violet"
                  }`}
                >
                  {currentQuestion.question_type === "mcq"
                    ? "Multiple Choice"
                    : "Written Answer"}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="ot-badge ot-badge-emerald">
                  +{Number(currentQuestion.marks)} Marks
                </span>
                {Number(currentQuestion.negative_marks) > 0 && (
                  <span className="ot-badge ot-badge-rose">
                    -{Number(currentQuestion.negative_marks)} Negative
                  </span>
                )}
                <Button
                  size="small"
                  type={
                    currentAnswer.is_marked_for_review ? "primary" : "default"
                  }
                  className={
                    currentAnswer.is_marked_for_review
                      ? "ot-btn-violet"
                      : "ot-btn-outline"
                  }
                  style={{ height: 30, padding: "0 12px" }}
                  icon={<FiBookmark />}
                  onClick={() => handleToggleMarkReview(currentQuestion.id)}
                >
                  {currentAnswer.is_marked_for_review
                    ? "Marked"
                    : "Mark Review"}
                </Button>
              </div>
            </div>

            {/* Question Prompt */}
            <div
              style={{
                fontSize: 16,
                fontWeight: 500,
                color: "#111827",
                lineHeight: 1.65,
                marginBottom: 16,
                whiteSpace: "pre-wrap",
              }}
            >
              {currentQuestion.question_text}
            </div>

            {currentQuestion.code_snippet && (
              <pre className="ot-code-block">
                {currentQuestion.code_snippet}
              </pre>
            )}

            {/* Answer Input Area */}
            {currentQuestion.question_type === "mcq" ? (
              <div style={{ marginTop: 18 }}>
                {(currentQuestion.options || []).map((opt, idx) => {
                  const isSelected =
                    Number(currentAnswer.selected_option_id) === Number(opt.id);
                  return (
                    <div
                      key={opt.id}
                      className={`ot-exam-option-card ${
                        isSelected ? "selected" : ""
                      }`}
                      onClick={() =>
                        handleSelectMcqOption(currentQuestion.id, opt.id)
                      }
                    >
                      <span className="ot-option-letter">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span
                        style={{
                          fontSize: 14,
                          color: "#1f2937",
                          paddingTop: 2,
                        }}
                      >
                        {opt.option_text}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                style={{ marginTop: 16 }}
                onBlur={() =>
                  persistAnswer(
                    currentQuestion.id,
                    answersMap[currentQuestion.id] || {},
                  )
                }
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 12,
                    color: "#6b7280",
                    marginBottom: 6,
                  }}
                >
                  <span>Write your detailed answer below:</span>
                  <span>
                    Words: <b>{wordCount}</b>
                    {currentQuestion.word_limit
                      ? ` / ~${currentQuestion.word_limit} suggested`
                      : ""}
                  </span>
                </div>
                <CommonTextArea
                  disableAutoCapitalize={true}
                  value={currentAnswer.written_answer || ""}
                  onChange={(e) =>
                    handleWrittenChange(currentQuestion.id, e.target.value)
                  }
                  textAreaStyle={{
                    borderRadius: 12,
                    fontSize: 14,
                    padding: 14,
                    minHeight: 190,
                    lineHeight: 1.6,
                  }}
                />
              </div>
            )}

            {/* Bottom Controls */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginTop: 24,
                paddingTop: 16,
                borderTop: "1px solid #f1f5f9",
              }}
            >
              <Space>
                <Button
                  icon={<FiArrowLeft />}
                  disabled={isFirstQuestion}
                  className="ot-btn-outline"
                  onClick={goToPrevQuestion}
                >
                  Previous
                </Button>
                <Button
                  className="ot-btn-outline"
                  onClick={() => handleClearResponse(currentQuestion)}
                >
                  Clear Response
                </Button>
              </Space>

              <Space>
                {!isLastQuestion ? (
                  <Button
                    type="primary"
                    className="ot-btn-primary"
                    style={{ height: 36, padding: "0 16px" }}
                    onClick={goToNextQuestion}
                  >
                    Save & Next <FiArrowRight style={{ marginLeft: 4 }} />
                  </Button>
                ) : (
                  <Button
                    type="primary"
                    className="ot-btn-emerald"
                    style={{ height: 36, padding: "0 16px" }}
                    icon={<FiSend />}
                    onClick={() => setSubmitDrawerOpen(true)}
                  >
                    Review & Submit
                  </Button>
                )}
              </Space>
            </div>
          </div>
        )}

        {/* Right: Question Palette Sidebar */}
        <div className="ot-palette-card">
          <div
            style={{
              fontWeight: 600,
              fontSize: 14,
              color: "#0d1c40",
              marginBottom: 8,
            }}
          >
            Question Navigator
          </div>
          <Progress
            percent={
              flatQuestions.length > 0
                ? Math.round((answeredTotal / flatQuestions.length) * 100)
                : 0
            }
            size="small"
            strokeColor="#5b69ca"
            style={{ marginBottom: 12 }}
          />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 6,
              fontSize: 11.5,
              color: "#4b5563",
              marginBottom: 14,
            }}
          >
            <span>
              <span style={{ color: "#16a34a", fontWeight: 700 }}>●</span>{" "}
              Answered ({answeredTotal})
            </span>
            <span>
              <span style={{ color: "#9ca3af", fontWeight: 700 }}>○</span>{" "}
              Unanswered ({flatQuestions.length - answeredTotal})
            </span>
            <span>
              <span style={{ color: "#7c3aed", fontWeight: 700 }}>●</span>{" "}
              Review ({reviewTotal})
            </span>
          </div>

          <div className="ot-palette-scroll">
            {sections.map((sec, sIdx) => (
              <div key={sec.id} style={{ marginBottom: 14 }}>
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: "#6b7280",
                    marginBottom: 6,
                  }}
                >
                  {sec.title}
                </div>
                <div className="ot-palette-grid">
                  {(sec.questions || []).map((q, qIdx) => {
                    const answered = isQuestionAnswered(q);
                    const marked = answersMap[q.id]?.is_marked_for_review;
                    const isCurrent =
                      sIdx === activeSectionIdx && qIdx === activeQuestionIdx;

                    const statusClass = marked
                      ? "review"
                      : answered
                        ? "answered"
                        : "";

                    return (
                      <button
                        key={q.id}
                        type="button"
                        className={`ot-palette-btn ${statusClass} ${
                          isCurrent ? "current" : ""
                        }`}
                        onClick={() => {
                          if (currentQuestion) {
                            persistAnswer(
                              currentQuestion.id,
                              answersMap[currentQuestion.id] || {},
                            );
                          }
                          setActiveSectionIdx(sIdx);
                          setActiveQuestionIdx(qIdx);
                        }}
                      >
                        {qIdx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Confirm Submit Drawer */}
      <Drawer
        title="Confirm Assessment Submission"
        open={submitDrawerOpen}
        onClose={() => setSubmitDrawerOpen(false)}
        width={460}
        className="ot-drawer"
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <Button
              className="ot-btn-outline"
              onClick={() => setSubmitDrawerOpen(false)}
            >
              Back to Test
            </Button>
            <Button
              type="primary"
              icon={<FiSend />}
              loading={submitting}
              onClick={() => handleFinalSubmit(false)}
              className="ot-btn-emerald"
            >
              Yes, Submit Assessment
            </Button>
          </div>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {/* Hero Summary Banner */}
          <div className="ot-submit-hero">
            <div className="ot-submit-hero-icon">
              <FiSend />
            </div>
            <div style={{ flex: 1 }}>
              <div
                style={{ fontWeight: 700, fontSize: 14.5, color: "#0f172a" }}
              >
                Ready to Submit Your Assessment?
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "#64748b",
                  marginTop: 3,
                  lineHeight: 1.5,
                }}
              >
                Once submitted, your answers will be locked and cannot be
                edited.
              </div>
              <div
                style={{
                  marginTop: 8,
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <span className="ot-badge ot-badge-indigo">
                  <FiClock /> Time Left: {formatTimer(remainingSeconds)}
                </span>
                <span className="ot-badge ot-badge-emerald">
                  {flatQuestions.length > 0
                    ? Math.round((answeredTotal / flatQuestions.length) * 100)
                    : 0}
                  % Completed
                </span>
              </div>
            </div>
          </div>

          {/* 2x2 Visual Stat Cards */}
          <div className="ot-submit-stat-grid">
            <div className="ot-submit-stat-card">
              <div>
                <div
                  style={{ fontSize: 11.5, color: "#64748b", fontWeight: 500 }}
                >
                  Total Questions
                </div>
                <div
                  style={{ fontSize: 20, fontWeight: 700, color: "#0f172a" }}
                >
                  {flatQuestions.length}
                </div>
              </div>
              <div
                className="ot-submit-stat-icon"
                style={{ background: "#eef2ff", color: "#4f46e5" }}
              >
                <FiFileText />
              </div>
            </div>

            <div className="ot-submit-stat-card">
              <div>
                <div
                  style={{ fontSize: 11.5, color: "#64748b", fontWeight: 500 }}
                >
                  Answered
                </div>
                <div
                  style={{ fontSize: 20, fontWeight: 700, color: "#059669" }}
                >
                  {answeredTotal}
                </div>
              </div>
              <div
                className="ot-submit-stat-icon"
                style={{ background: "#ecfdf5", color: "#059669" }}
              >
                <FiCheckCircle />
              </div>
            </div>

            <div className="ot-submit-stat-card">
              <div>
                <div
                  style={{ fontSize: 11.5, color: "#64748b", fontWeight: 500 }}
                >
                  Unanswered
                </div>
                <div
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    color:
                      flatQuestions.length - answeredTotal > 0
                        ? "#e11d48"
                        : "#64748b",
                  }}
                >
                  {flatQuestions.length - answeredTotal}
                </div>
              </div>
              <div
                className="ot-submit-stat-icon"
                style={{
                  background:
                    flatQuestions.length - answeredTotal > 0
                      ? "#fff1f2"
                      : "#f1f5f9",
                  color:
                    flatQuestions.length - answeredTotal > 0
                      ? "#e11d48"
                      : "#64748b",
                }}
              >
                <FiAlertTriangle />
              </div>
            </div>

            <div className="ot-submit-stat-card">
              <div>
                <div
                  style={{ fontSize: 11.5, color: "#64748b", fontWeight: 500 }}
                >
                  Marked for Review
                </div>
                <div
                  style={{ fontSize: 20, fontWeight: 700, color: "#7c3aed" }}
                >
                  {reviewTotal}
                </div>
              </div>
              <div
                className="ot-submit-stat-icon"
                style={{ background: "#f5f3ff", color: "#7c3aed" }}
              >
                <FiBookmark />
              </div>
            </div>
          </div>

          {/* Unanswered / Review Warning */}
          {(flatQuestions.length - answeredTotal > 0 || reviewTotal > 0) && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 14, borderRadius: 10 }}
              message={
                <span style={{ fontSize: 12.5 }}>
                  You still have{" "}
                  {flatQuestions.length - answeredTotal > 0 && (
                    <b>
                      {flatQuestions.length - answeredTotal} unanswered
                      question(s)
                    </b>
                  )}
                  {flatQuestions.length - answeredTotal > 0 &&
                    reviewTotal > 0 &&
                    " and "}
                  {reviewTotal > 0 && <b>{reviewTotal} marked for review</b>}.
                  Click <b>Back to Test</b> if you want to review them.
                </span>
              }
            />
          )}

          {/* Section-wise Breakdown */}
          <div>
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 600,
                color: "#334155",
                marginBottom: 8,
              }}
            >
              Section-wise Summary
            </div>
            <div className="ot-submit-section-list">
              {sections.map((sec) => {
                const totalSec = sec.questions?.length || 0;
                const ansSec = (sec.questions || []).filter((q) =>
                  isQuestionAnswered(q),
                ).length;
                const allDone = ansSec === totalSec && totalSec > 0;
                return (
                  <div key={sec.id} className="ot-submit-section-row">
                    <span style={{ fontWeight: 600, color: "#0f172a" }}>
                      {sec.title}
                    </span>
                    <span
                      className={`ot-badge ${
                        allDone ? "ot-badge-emerald" : "ot-badge-amber"
                      }`}
                    >
                      <span className="ot-badge-dot" />
                      {ansSec} / {totalSec} Answered
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Drawer>

      {/* Tab Switch Warning Modal */}
      <Modal
        open={tabWarningModalOpen}
        onCancel={() => setTabWarningModalOpen(false)}
        footer={null}
        closable={false}
        centered
        width={385}
        className="ot-tab-warning-modal"
      >
        <div className="ot-tab-warning-accent" />
        <div className="ot-tab-warning-body">
          <div className="ot-tab-warning-icon">
            <FiAlertTriangle size={22} />
          </div>

          <h3
            style={{
              margin: "0 0 4px",
              fontSize: 16,
              fontWeight: 700,
              color: "#0f172a",
              letterSpacing: "-0.2px",
            }}
          >
            Tab Switch Detected
          </h3>

          <p
            style={{
              margin: 0,
              fontSize: 12.5,
              color: "#64748b",
              lineHeight: 1.5,
            }}
          >
            Leaving or switching the assessment tab is strictly prohibited.
          </p>

          <div className="ot-strike-tracker">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 11.5,
                fontWeight: 600,
              }}
            >
              <span style={{ color: "#334155" }}>
                Warning {tabSwitchCount} of 3
              </span>
              <span style={{ color: "#d97706" }}>
                {3 - tabSwitchCount}{" "}
                {3 - tabSwitchCount === 1 ? "warning left" : "warnings left"}
              </span>
            </div>
            <div className="ot-strike-bars">
              {[1, 2, 3].map((step) => (
                <div
                  key={step}
                  className={`ot-strike-bar ${
                    step <= tabSwitchCount ? "used" : ""
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="ot-tab-warning-note">
            <FiAlertTriangle
              size={14}
              color="#d97706"
              style={{ flexShrink: 0 }}
            />
            <span>
              On the <b>3rd switch</b>, your test will auto-submit.
            </span>
          </div>
        </div>

        <div className="ot-tab-warning-footer">
          <Button
            type="primary"
            block
            className="ot-btn-primary"
            style={{ height: 36 }}
            onClick={() => setTabWarningModalOpen(false)}
          >
            I Understand, Resume Test
          </Button>
        </div>
      </Modal>
    </div>
  );
}
