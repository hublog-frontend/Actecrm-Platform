import React, { useEffect, useState } from "react";
import { Drawer, Button, Alert, Space } from "antd";
import {
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiUser,
  FiAlertTriangle,
  FiSave,
} from "react-icons/fi";
import {
  getTestAttemptDetails,
  evaluateTestAttempt,
} from "../ApiService/action";
import { CommonMessage } from "../Common/CommonMessage";
import CommonInputField from "../Common/CommonInputField";
import CommonTextArea from "../Common/CommonTextArea";
import { EvaluationDrawerSkeleton } from "./OnlineTestSkeletons";
import "./OnlineTest.css";

export default function AttemptEvaluationDrawer({
  attemptId,
  open,
  onClose,
  onEvaluated,
  readOnly = false,
}) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState(null);
  const [writtenScores, setWrittenScores] = useState({});
  const [overallRemarks, setOverallRemarks] = useState("");

  useEffect(() => {
    if (open && attemptId) {
      loadAttemptDetails();
    }
  }, [open, attemptId]);

  const loadAttemptDetails = async () => {
    setLoading(true);
    try {
      const res = await getTestAttemptDetails(attemptId);
      const payload = res?.data?.data;
      setData(payload);
      setOverallRemarks(payload?.attempt?.evaluator_remarks || "");

      const initialWritten = {};
      (payload?.sections || []).forEach((sec) => {
        (sec.questions || []).forEach((q) => {
          if (q.question_type === "written") {
            initialWritten[q.id] = {
              marks_awarded: String(Number(q.marks_awarded || 0)),
              evaluator_comment: q.evaluator_comment || "",
            };
          }
        });
      });
      setWrittenScores(initialWritten);
    } catch (err) {
      CommonMessage(
        "error",
        err?.response?.data?.message || "Failed to load answer sheet",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEvaluation = async () => {
    if (!data?.attempt) return;
    setSaving(true);
    try {
      const loginDetails = JSON.parse(
        localStorage.getItem("loginUserDetails") || "{}",
      );
      const evaluations = Object.entries(writtenScores).map(([qId, val]) => ({
        question_id: Number(qId),
        marks_awarded: Number(val.marks_awarded || 0),
        evaluator_comment: val.evaluator_comment || "",
      }));

      await evaluateTestAttempt(attemptId, {
        evaluations,
        evaluator_remarks: overallRemarks,
        evaluated_by: loginDetails?.user_id || null,
        evaluated_by_name: loginDetails?.user_name || "Reviewer",
      });

      CommonMessage("success", "Evaluation saved & score recalculated!");
      await loadAttemptDetails();
      onEvaluated && onEvaluated();
    } catch (err) {
      CommonMessage(
        "error",
        err?.response?.data?.message || "Failed to save evaluation",
      );
    } finally {
      setSaving(false);
    }
  };

  const attempt = data?.attempt;
  const sections = data?.sections || [];
  const hasWritten = sections.some((s) =>
    (s.questions || []).some((q) => q.question_type === "written"),
  );

  const allQuestions = sections.flatMap((s) => s.questions || []);
  const totalQuestions =
    allQuestions.length || Number(attempt?.total_questions || 0);
  const answeredCount =
    allQuestions.length > 0
      ? allQuestions.filter((q) =>
          q.question_type === "mcq"
            ? Boolean(q.selected_option_id)
            : Boolean(String(q.written_answer || "").trim()),
        ).length
      : Number(attempt?.answered_count || 0);
  const unansweredCount = Math.max(0, totalQuestions - answeredCount);

  const getResolvedDurationSeconds = () => {
    const recorded = Number(attempt?.time_taken_seconds || 0);
    if (recorded > 0) return recorded;
    if (attempt?.started_at && attempt?.submitted_at) {
      const diff = Math.floor(
        (new Date(attempt.submitted_at).getTime() -
          new Date(attempt.started_at).getTime()) /
          1000,
      );
      if (Number.isFinite(diff) && diff > 0) return diff;
    }
    return 0;
  };

  const formatTime = (secs = 0) => {
    const safeSecs = Math.max(0, Number(secs || 0));
    const hrs = Math.floor(safeSecs / 3600);
    const mins = Math.floor((safeSecs % 3600) / 60);
    const rem = safeSecs % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${rem}s`;
    return `${mins}m ${rem}s`;
  };

  return (
    <Drawer
      title={
        attempt
          ? `Answer Sheet: ${
              attempt.participant_type === "crm_user" &&
              attempt.crm_view_user_id
                ? `${attempt.crm_view_user_id} - ${attempt.crm_user_name || attempt.participant_name}`
                : attempt.participant_name
            } (${attempt.attempt_code})`
          : "Answer Sheet & Evaluation"
      }
      open={open}
      onClose={onClose}
      width={860}
      destroyOnClose
      className="ot-drawer"
      extra={
        !readOnly &&
        hasWritten && (
          <Button
            type="primary"
            icon={<FiSave />}
            loading={saving}
            onClick={handleSaveEvaluation}
            className="ot-btn-primary"
          >
            Save Evaluation
          </Button>
        )
      }
    >
      {loading || !attempt ? (
        <EvaluationDrawerSkeleton />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Participant & Score Header */}
          <div
            style={{
              background: "linear-gradient(135deg, #f7f8ff 0%, #eef1ff 100%)",
              border: "1px solid #dfe4fb",
              borderRadius: 14,
              padding: 18,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
                marginBottom: 12,
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <FiUser color="#5b69ca" />
                  <span
                    style={{ fontSize: 16, fontWeight: 700, color: "#0d1c40" }}
                  >
                    {attempt.participant_type === "crm_user" &&
                    attempt.crm_view_user_id
                      ? `${attempt.crm_view_user_id} - ${attempt.crm_user_name || attempt.participant_name}`
                      : attempt.participant_name}
                  </span>
                  <span
                    className={`ot-badge ${
                      attempt.participant_type === "crm_user"
                        ? "ot-badge-teal"
                        : "ot-badge-violet"
                    }`}
                  >
                    <span className="ot-badge-dot" />
                    {attempt.participant_type === "crm_user"
                      ? "CRM User"
                      : "Interview Candidate"}
                  </span>
                  {attempt.branch_name && (
                    <span className="ot-badge ot-badge-slate">
                      {attempt.branch_name}
                    </span>
                  )}
                  {attempt.applied_position && (
                    <span className="ot-badge ot-badge-sky">
                      {attempt.applied_position}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12.5, color: "#4b5563", marginTop: 4 }}>
                  {attempt.participant_phone &&
                    `${attempt.participant_phone} • `}
                  Paper: <b>{attempt.paper_title}</b>
                </div>
              </div>

              <div style={{ textAlign: "right" }}>
                {attempt.result_status === "pass" ? (
                  <span
                    className="ot-badge ot-badge-emerald"
                    style={{ fontSize: 12.5, padding: "4px 12px" }}
                  >
                    <span className="ot-badge-dot" />
                    PASSED ({attempt.percentage}%)
                  </span>
                ) : attempt.result_status === "fail" ? (
                  <span
                    className="ot-badge ot-badge-rose"
                    style={{ fontSize: 12.5, padding: "4px 12px" }}
                  >
                    <span className="ot-badge-dot" />
                    FAILED ({attempt.percentage}%)
                  </span>
                ) : (
                  <span
                    className="ot-badge ot-badge-amber"
                    style={{ fontSize: 12.5, padding: "4px 12px" }}
                  >
                    <span className="ot-badge-dot" />
                    PENDING WRITTEN EVALUATION
                  </span>
                )}
              </div>
            </div>

            <div className="ot-meta-pills">
              <span className="ot-meta-pill">
                Total Score:{" "}
                <b>
                  {attempt.obtained_marks} / {attempt.total_marks}
                </b>
              </span>
              <span className="ot-meta-pill">
                MCQ Score: <b>{attempt.mcq_score}</b>
              </span>
              <span className="ot-meta-pill">
                Written Score: <b>{attempt.written_score}</b>
              </span>
              <span className="ot-meta-pill">
                <FiCheckCircle color="#16a34a" /> Answered:{" "}
                <b>
                  {answeredCount} / {totalQuestions}
                </b>
              </span>
              <span className="ot-meta-pill">
                <FiXCircle
                  color={unansweredCount > 0 ? "#d97706" : "#6b7280"}
                />{" "}
                Unanswered: <b>{unansweredCount}</b>
              </span>
              <span className="ot-meta-pill">
                <FiClock color="#4f46e5" /> Duration:{" "}
                <b>{formatTime(getResolvedDurationSeconds())}</b>
                {attempt.duration_minutes
                  ? ` / ${attempt.duration_minutes}m`
                  : ""}
              </span>
              <span className="ot-meta-pill">
                <FiAlertTriangle
                  color={attempt.tab_switch_count > 0 ? "#dc2626" : "#6b7280"}
                />{" "}
                Tab Switches: <b>{attempt.tab_switch_count}</b>
              </span>
            </div>
          </div>

          {attempt.status === "auto_submitted" &&
            Number(attempt.tab_switch_count) >= 3 && (
              <Alert
                type="error"
                showIcon
                message={`This assessment was auto-submitted after ${attempt.tab_switch_count} tab switches.`}
              />
            )}

          {!readOnly &&
            hasWritten &&
            attempt.evaluation_status === "pending_review" && (
              <Alert
                type="warning"
                showIcon
                message="This submission contains written answers awaiting manual evaluation. Enter marks below and click 'Save Evaluation'."
              />
            )}

          {/* Section-by-Section Answers */}
          {sections.map((sec, sIdx) => (
            <div key={sec.id} className="ot-main-card" style={{ padding: 18 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingBottom: 10,
                  borderBottom: "1px solid #eef0f6",
                  marginBottom: 14,
                }}
              >
                <h4 style={{ margin: 0, fontWeight: 700, color: "#0d1c40" }}>
                  {sIdx + 1}. {sec.title}
                </h4>
                <span className="ot-badge ot-badge-indigo">
                  Section Score: {sec.section_obtained_marks} /{" "}
                  {sec.section_max_marks}
                </span>
              </div>

              {(sec.questions || []).map((q, qIdx) => (
                <div
                  key={q.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: 12,
                    padding: 16,
                    marginBottom: 12,
                    background: "#fcfcfd",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <Space>
                      <span
                        className="ot-badge ot-badge-slate"
                        style={{ fontWeight: 700 }}
                      >
                        Q{qIdx + 1}
                      </span>
                      <span
                        className={`ot-badge ${
                          q.question_type === "mcq"
                            ? "ot-badge-sky"
                            : "ot-badge-violet"
                        }`}
                      >
                        {q.question_type === "mcq" ? "MCQ" : "Written Answer"}
                      </span>
                    </Space>

                    {q.question_type === "mcq" ? (
                      <Space>
                        {q.is_correct === 1 ? (
                          <span className="ot-badge ot-badge-emerald">
                            <FiCheckCircle /> Correct (+{q.marks_awarded})
                          </span>
                        ) : q.selected_option_id ? (
                          <span className="ot-badge ot-badge-rose">
                            <FiXCircle /> Wrong ({q.marks_awarded})
                          </span>
                        ) : (
                          <span className="ot-badge ot-badge-slate">
                            Unanswered (0)
                          </span>
                        )}
                      </Space>
                    ) : (
                      <span className="ot-badge ot-badge-violet">
                        Max Marks: {q.marks}
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      fontWeight: 500,
                      color: "#111827",
                      marginBottom: 10,
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {q.question_text}
                  </div>

                  {q.code_snippet && (
                    <pre className="ot-code-block">{q.code_snippet}</pre>
                  )}

                  {q.question_type === "mcq" ? (
                    <div>
                      {(q.options || []).map((opt, oIdx) => {
                        const isSelected =
                          Number(q.selected_option_id) === Number(opt.id);
                        const isCorrect = Number(opt.is_correct) === 1;
                        let bg = "#ffffff";
                        let border = "#e5e7eb";
                        if (isCorrect) {
                          bg = "#f0fdf4";
                          border = "#22c55e";
                        } else if (isSelected && !isCorrect) {
                          bg = "#fef2f2";
                          border = "#ef4444";
                        }

                        return (
                          <div
                            key={opt.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              padding: "8px 12px",
                              borderRadius: 8,
                              border: `1px solid ${border}`,
                              background: bg,
                              marginBottom: 6,
                              fontSize: 13,
                            }}
                          >
                            <span>
                              <b>{String.fromCharCode(65 + oIdx)}.</b>{" "}
                              {opt.option_text}
                            </span>
                            <Space size={6}>
                              {isSelected && (
                                <span className="ot-badge ot-badge-sky">
                                  Selected
                                </span>
                              )}
                              {isCorrect && (
                                <span className="ot-badge ot-badge-emerald">
                                  Correct Key
                                </span>
                              )}
                            </Space>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                      }}
                    >
                      <div
                        style={{
                          background: "#ffffff",
                          border: "1px solid #d1d5db",
                          borderRadius: 10,
                          padding: 12,
                          fontSize: 13.5,
                          whiteSpace: "pre-wrap",
                          color: q.written_answer ? "#111827" : "#9ca3af",
                        }}
                      >
                        {q.written_answer ||
                          "No answer written by participant."}
                      </div>

                      {q.answer_guideline && !readOnly && (
                        <div
                          style={{
                            background: "#f5f3ff",
                            border: "1px dashed #c4b5fd",
                            borderRadius: 8,
                            padding: "8px 12px",
                            fontSize: 12,
                            color: "#5b21b6",
                          }}
                        >
                          <b>Expected Answer Key:</b> {q.answer_guideline}
                        </div>
                      )}

                      {readOnly ? (
                        <div
                          style={{
                            background: "#f8fafc",
                            borderRadius: 10,
                            padding: "10px 14px",
                            fontSize: 12.5,
                            color: "#334155",
                            display: "flex",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: 8,
                          }}
                        >
                          <span>
                            <b>Marks Awarded:</b>{" "}
                            {q.is_evaluated
                              ? `${q.marks_awarded} / ${q.marks}`
                              : "Pending Evaluation"}
                          </span>
                          {q.evaluator_comment && (
                            <span>
                              <b>Feedback:</b> {q.evaluator_comment}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "180px 1fr",
                            gap: 12,
                            alignItems: "center",
                            background: "#f8fafc",
                            padding: 12,
                            borderRadius: 10,
                          }}
                        >
                          <CommonInputField
                            label={`Award Marks (0 - ${q.marks})`}
                            type="number"
                            value={writtenScores[q.id]?.marks_awarded ?? "0"}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const num = Math.min(
                                Number(q.marks),
                                Math.max(0, Number(raw || 0)),
                              );
                              setWrittenScores((prev) => ({
                                ...prev,
                                [q.id]: {
                                  ...(prev[q.id] || {}),
                                  marks_awarded: raw === "" ? "" : String(num),
                                },
                              }));
                            }}
                          />
                          <CommonInputField
                            label="Evaluator Feedback (Optional)"
                            placeholder="Comments on candidate's written answer..."
                            disableAutoCapitalize={true}
                            value={writtenScores[q.id]?.evaluator_comment || ""}
                            onChange={(e) =>
                              setWrittenScores((prev) => ({
                                ...prev,
                                [q.id]: {
                                  ...(prev[q.id] || {}),
                                  evaluator_comment: e.target.value,
                                },
                              }))
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}

          {/* Overall Evaluator Remarks */}
          {!readOnly && hasWritten && (
            <div className="ot-main-card" style={{ padding: 18 }}>
              <CommonTextArea
                label="Overall Interviewer / Evaluator Remarks"
                disableAutoCapitalize={true}
                value={overallRemarks}
                onChange={(e) => setOverallRemarks(e.target.value)}
              />
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  marginTop: 14,
                }}
              >
                <Button
                  type="primary"
                  size="large"
                  icon={<FiSave />}
                  loading={saving}
                  onClick={handleSaveEvaluation}
                  className="ot-btn-primary"
                >
                  Save Evaluation & Finalize Score
                </Button>
              </div>
            </div>
          )}

          {readOnly && attempt.evaluator_remarks && (
            <div className="ot-main-card" style={{ padding: 18 }}>
              <div
                style={{
                  fontWeight: 600,
                  color: "#0f172a",
                  marginBottom: 6,
                  fontSize: 13,
                }}
              >
                Evaluator Remarks
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: "#475569",
                  whiteSpace: "pre-wrap",
                }}
              >
                {attempt.evaluator_remarks}
              </div>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
}
