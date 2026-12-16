import React, { useEffect, useState } from "react";
import {
  Button,
  Drawer,
  Radio,
  Space,
  Tooltip,
  Empty,
} from "antd";
import {
  FiArrowLeft,
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiCheckCircle,
  FiCopy,
  FiLayers,
  FiClock,
  FiAward,
  FiFileText,
  FiSend,
  FiCheckSquare,
  FiAlignLeft,
} from "react-icons/fi";
import {
  getTestPaperDetails,
  saveTestSection,
  reorderTestSections,
  deleteTestSection,
  saveTestQuestion,
  reorderTestQuestions,
  deleteTestQuestion,
  updateTestPaperStatus,
} from "../ApiService/action";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CommonMessage } from "../Common/CommonMessage";
import CommonInputField from "../Common/CommonInputField";
import CommonSelectField from "../Common/CommonSelectField";
import CommonTextArea from "../Common/CommonTextArea";
import CommonDeleteModal from "../Common/CommonDeleteModal";
import { BuilderSkeleton } from "./OnlineTestSkeletons";
import "./OnlineTest.css";

const DragGripIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 16 16"
    fill="currentColor"
    aria-hidden="true"
  >
    <circle cx="5.5" cy="3.5" r="1.25" />
    <circle cx="10.5" cy="3.5" r="1.25" />
    <circle cx="5.5" cy="8" r="1.25" />
    <circle cx="10.5" cy="8" r="1.25" />
    <circle cx="5.5" cy="12.5" r="1.25" />
    <circle cx="10.5" cy="12.5" r="1.25" />
  </svg>
);

function SortableSectionCard({
  sec,
  idx,
  isActive,
  onSelect,
  onEdit,
  onDelete,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: sec.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    touchAction: "none",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`ot-section-item ${isActive ? "active" : ""} ${
        isDragging ? "ot-sortable-dragging" : ""
      }`}
      onClick={() => onSelect(sec.id)}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 6,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 6,
            flex: 1,
            minWidth: 0,
          }}
        >
          <span
            className="ot-drag-handle"
            style={{ marginTop: 2 }}
            title="Drag to reorder section"
          >
            <DragGripIcon />
          </span>
          <div style={{ fontWeight: 600, fontSize: 13.5, color: "#0f172a" }}>
            {idx + 1}. {sec.title}
          </div>
        </div>
        <Space
          size={2}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <Tooltip title="Edit Section">
            <Button
              type="text"
              size="small"
              icon={<FiEdit2 size={13} />}
              onClick={(e) => onEdit(sec, e)}
            />
          </Tooltip>
          <Tooltip title="Delete Section">
            <Button
              type="text"
              size="small"
              danger
              icon={<FiTrash2 size={13} />}
              onClick={() => onDelete(sec)}
            />
          </Tooltip>
        </Space>
      </div>
      {sec.description && (
        <div
          style={{
            fontSize: 11.5,
            color: "#64748b",
            marginTop: 3,
            paddingLeft: 20,
          }}
        >
          {sec.description}
        </div>
      )}
      <div
        style={{
          display: "flex",
          gap: 8,
          marginTop: 8,
          paddingLeft: 20,
          fontSize: 11.5,
          color: "#475569",
        }}
      >
        <span
          className="ot-kpi-pill"
          style={{ background: "#eef2ff", color: "#4f46e5" }}
        >
          {sec.questions?.length || 0} Qs
        </span>
        <span
          className="ot-kpi-pill"
          style={{ background: "#f1f5f9", color: "#334155" }}
        >
          {sec.total_marks || 0} Marks
        </span>
      </div>
    </div>
  );
}

function SortableQuestionCard({ q, qIdx, onEdit, onDelete }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: q.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    touchAction: "none",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`ot-question-card ${isDragging ? "ot-sortable-dragging" : ""}`}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
          marginBottom: 10,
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
          <span className="ot-drag-handle" title="Drag to reorder question">
            <DragGripIcon />
          </span>
          <span className="ot-badge ot-badge-slate" style={{ fontWeight: 700 }}>
            Q{qIdx + 1}
          </span>
          <span
            className={`ot-badge ${
              q.question_type === "mcq" ? "ot-badge-sky" : "ot-badge-violet"
            }`}
          >
            <span className="ot-badge-dot" />
            {q.question_type === "mcq"
              ? "MCQ (Auto-Scored)"
              : "Written Answer (Manual Review)"}
          </span>
          <span className="ot-badge ot-badge-emerald">
            +{Number(q.marks)} Marks
          </span>
          {Number(q.negative_marks) > 0 && (
            <span className="ot-badge ot-badge-rose">
              -{Number(q.negative_marks)} Negative
            </span>
          )}
        </div>

        <div
          style={{ display: "flex", alignItems: "center", gap: 6 }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Tooltip title="Edit Question">
            <Button
              size="small"
              className="ot-table-icon-btn"
              icon={<FiEdit2 size={13} />}
              onClick={() => onEdit(q)}
            />
          </Tooltip>
          <Tooltip title="Delete Question">
            <Button
              size="small"
              danger
              className="ot-table-icon-btn"
              icon={<FiTrash2 size={13} />}
              onClick={() => onDelete(q, qIdx)}
            />
          </Tooltip>
        </div>
      </div>

      <div
        style={{
          fontSize: 14,
          fontWeight: 500,
          color: "#0f172a",
          marginBottom: 10,
          whiteSpace: "pre-wrap",
        }}
      >
        {q.question_text}
      </div>

      {q.code_snippet && <pre className="ot-code-block">{q.code_snippet}</pre>}

      {q.question_type === "mcq" ? (
        <div style={{ marginTop: 10 }}>
          {(q.options || []).map((opt, optIdx) => {
            const isCorrect = Number(opt.is_correct) === 1;
            return (
              <div
                key={opt.id || optIdx}
                className={`ot-option-preview ${isCorrect ? "correct" : ""}`}
              >
                <span style={{ fontWeight: 600, minWidth: 20 }}>
                  {String.fromCharCode(65 + optIdx)}.
                </span>
                <span style={{ flex: 1 }}>{opt.option_text}</span>
                {isCorrect && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      fontSize: 12,
                      color: "#16a34a",
                      fontWeight: 600,
                    }}
                  >
                    <FiCheckCircle /> Correct Answer
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div
          style={{
            background: "#faf5ff",
            border: "1px dashed #c084fc",
            borderRadius: 10,
            padding: "10px 14px",
            fontSize: 12.5,
            color: "#581c87",
            marginTop: 8,
          }}
        >
          <div>
            <b>Answer Mode:</b> Candidate / User writes descriptive text answer.
            {q.word_limit ? ` (Suggested max ~${q.word_limit} words)` : ""}
          </div>
          {q.answer_guideline && (
            <div style={{ marginTop: 4, color: "#6b21a8" }}>
              <b>Evaluator Key Points:</b> {q.answer_guideline}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const DEFAULT_OPTIONS = [
  { option_text: "", is_correct: 1 },
  { option_text: "", is_correct: 0 },
  { option_text: "", is_correct: 0 },
  { option_text: "", is_correct: 0 },
];

export default function QuestionPaperBuilder({ paperId, onBack, onUpdated }) {
  const [loading, setLoading] = useState(true);
  const [paper, setPaper] = useState(null);
  const [selectedSectionId, setSelectedSectionId] = useState(null);

  // Section Drawer
  const [sectionDrawerOpen, setSectionDrawerOpen] = useState(false);
  const [sectionSaving, setSectionSaving] = useState(false);
  const [sectionTitleError, setSectionTitleError] = useState("");
  const [sectionForm, setSectionForm] = useState({
    id: null,
    title: "",
    description: "",
    section_order: "1",
  });

  // Question Drawer
  const [questionDrawerOpen, setQuestionDrawerOpen] = useState(false);
  const [questionSaving, setQuestionSaving] = useState(false);
  const [questionTextError, setQuestionTextError] = useState("");
  const [questionForm, setQuestionForm] = useState({
    id: null,
    section_id: null,
    question_type: "mcq",
    question_text: "",
    code_snippet: "",
    marks: "1",
    negative_marks: "0",
    answer_guideline: "",
    word_limit: "",
    options: [...DEFAULT_OPTIONS],
  });

  // Common Delete Modal state
  const [deleteModal, setDeleteModal] = useState({
    open: false,
    type: null, // 'section' | 'question'
    id: null,
    title: "",
    itemName: "",
    content: "",
    warningText: "",
    loading: false,
  });

  const loadPaperDetails = async (preserveSectionId = null) => {
    setLoading(true);
    try {
      const res = await getTestPaperDetails(paperId);
      const data = res?.data?.data;
      setPaper(data);
      const sections = data?.sections || [];
      if (sections.length > 0) {
        const targetId =
          preserveSectionId && sections.some((s) => s.id === preserveSectionId)
            ? preserveSectionId
            : selectedSectionId && sections.some((s) => s.id === selectedSectionId)
              ? selectedSectionId
              : sections[0].id;
        setSelectedSectionId(targetId);
      } else {
        setSelectedSectionId(null);
      }
    } catch (err) {
      CommonMessage(
        "error",
        err?.response?.data?.message || "Failed to load question paper details",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paperId) {
      loadPaperDetails();
    }
  }, [paperId]);

  const activeSection =
    paper?.sections?.find((s) => s.id === selectedSectionId) || null;

  const dndSensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleSectionDragEnd = async (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !paper?.sections) return;
    const oldIndex = paper.sections.findIndex((s) => s.id === active.id);
    const newIndex = paper.sections.findIndex((s) => s.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const prevPaper = paper;
    const reordered = arrayMove(paper.sections, oldIndex, newIndex).map(
      (s, idx) => ({ ...s, section_order: idx + 1 }),
    );

    setPaper((prev) => (prev ? { ...prev, sections: reordered } : prev));
    try {
      await reorderTestSections({
        paper_id: paper.id,
        section_ids: reordered.map((s) => s.id),
      });
      CommonMessage("success", "Section order updated");
    } catch (err) {
      setPaper(prevPaper);
      CommonMessage(
        "error",
        err?.response?.data?.message || "Failed to update section order",
      );
    }
  };

  const handleQuestionDragEnd = async (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !activeSection?.questions) return;
    const oldIndex = activeSection.questions.findIndex(
      (q) => q.id === active.id,
    );
    const newIndex = activeSection.questions.findIndex(
      (q) => q.id === over.id,
    );
    if (oldIndex === -1 || newIndex === -1) return;

    const prevPaper = paper;
    const reorderedQuestions = arrayMove(
      activeSection.questions,
      oldIndex,
      newIndex,
    ).map((q, idx) => ({ ...q, question_order: idx + 1 }));

    setPaper((prev) =>
      prev
        ? {
            ...prev,
            sections: prev.sections.map((s) =>
              s.id === activeSection.id
                ? { ...s, questions: reorderedQuestions }
                : s,
            ),
          }
        : prev,
    );
    try {
      await reorderTestQuestions({
        paper_id: paper.id,
        section_id: activeSection.id,
        question_ids: reorderedQuestions.map((q) => q.id),
      });
      CommonMessage("success", "Question order updated");
    } catch (err) {
      setPaper(prevPaper);
      CommonMessage(
        "error",
        err?.response?.data?.message || "Failed to update question order",
      );
    }
  };

  // ---------------- Section Handlers ----------------
  const openAddSection = () => {
    const nextOrder = (paper?.sections?.length || 0) + 1;
    setSectionTitleError("");
    setSectionForm({
      id: null,
      title: `Section ${nextOrder}: `,
      description: "",
      section_order: String(nextOrder),
    });
    setSectionDrawerOpen(true);
  };

  const openEditSection = (sec, e) => {
    e.stopPropagation();
    setSectionTitleError("");
    setSectionForm({
      id: sec.id,
      title: sec.title,
      description: sec.description || "",
      section_order: String(sec.section_order || 1),
    });
    setSectionDrawerOpen(true);
  };

  const handleSaveSection = async () => {
    if (!sectionForm.title.trim()) {
      setSectionTitleError(" is required");
      CommonMessage("warning", "Please enter a section title");
      return;
    }
    setSectionTitleError("");
    setSectionSaving(true);
    try {
      const res = await saveTestSection({
        ...sectionForm,
        section_order: Number(sectionForm.section_order) || 1,
        paper_id: paper.id,
      });
      CommonMessage(
        "success",
        sectionForm.id ? "Section updated" : "Section added",
      );
      setSectionDrawerOpen(false);
      await loadPaperDetails(res?.data?.data?.id || selectedSectionId);
      onUpdated && onUpdated();
    } catch (err) {
      CommonMessage(
        "error",
        err?.response?.data?.message || "Error saving section",
      );
    } finally {
      setSectionSaving(false);
    }
  };

  // ---------------- Question Handlers ----------------
  const openAddQuestion = (type = "mcq") => {
    if (!activeSection) {
      CommonMessage("warning", "Please create a section first");
      return;
    }
    setQuestionTextError("");
    setQuestionForm({
      id: null,
      section_id: activeSection.id,
      question_type: type,
      question_text: "",
      code_snippet: "",
      marks: type === "written" ? "5" : "1",
      negative_marks: "0",
      answer_guideline: "",
      word_limit: "",
      question_order: null,
      options: DEFAULT_OPTIONS.map((o) => ({ ...o })),
    });
    setQuestionDrawerOpen(true);
  };

  const openEditQuestion = (q) => {
    setQuestionTextError("");
    setQuestionForm({
      id: q.id,
      section_id: q.section_id,
      question_type: q.question_type,
      question_text: q.question_text,
      code_snippet: q.code_snippet || "",
      marks: String(q.marks || 1),
      negative_marks: String(q.negative_marks || 0),
      answer_guideline: q.answer_guideline || "",
      word_limit: q.word_limit ? String(q.word_limit) : "",
      question_order: q.question_order ?? null,
      options:
        q.options && q.options.length > 0
          ? q.options.map((o) => ({
              option_text: o.option_text,
              is_correct: Number(o.is_correct) === 1 ? 1 : 0,
            }))
          : DEFAULT_OPTIONS.map((o) => ({ ...o })),
    });
    setQuestionDrawerOpen(true);
  };

  const handleOptionTextChange = (idx, val) => {
    setQuestionForm((prev) => {
      const nextOpts = [...prev.options];
      nextOpts[idx] = { ...nextOpts[idx], option_text: val };
      return { ...prev, options: nextOpts };
    });
  };

  const handleSelectCorrectOption = (idx) => {
    setQuestionForm((prev) => ({
      ...prev,
      options: prev.options.map((o, i) => ({
        ...o,
        is_correct: i === idx ? 1 : 0,
      })),
    }));
  };

  const handleAddOptionRow = () => {
    if (questionForm.options.length >= 6) return;
    setQuestionForm((prev) => ({
      ...prev,
      options: [...prev.options, { option_text: "", is_correct: 0 }],
    }));
  };

  const handleRemoveOptionRow = (idx) => {
    if (questionForm.options.length <= 2) return;
    setQuestionForm((prev) => {
      const filtered = prev.options.filter((_, i) => i !== idx);
      if (!filtered.some((o) => o.is_correct === 1) && filtered.length > 0) {
        filtered[0].is_correct = 1;
      }
      return { ...prev, options: filtered };
    });
  };

  const handleSaveQuestion = async () => {
    if (!questionForm.question_text.trim()) {
      setQuestionTextError(" is required");
      CommonMessage("warning", "Please enter the question text");
      return;
    }
    setQuestionTextError("");

    if (questionForm.question_type === "mcq") {
      const filled = questionForm.options.filter(
        (o) => o.option_text && o.option_text.trim() !== "",
      );
      if (filled.length < 2) {
        CommonMessage("warning", "Please provide at least 2 MCQ options");
        return;
      }
      if (!filled.some((o) => Number(o.is_correct) === 1)) {
        CommonMessage("warning", "Please select the correct answer option");
        return;
      }
    }

    setQuestionSaving(true);
    try {
      await saveTestQuestion({
        ...questionForm,
        paper_id: paper.id,
        marks: Number(questionForm.marks) || 1,
        negative_marks: Number(questionForm.negative_marks) || 0,
        word_limit: questionForm.word_limit
          ? Number(questionForm.word_limit)
          : null,
        question_order:
          questionForm.question_order !== undefined &&
          questionForm.question_order !== null &&
          questionForm.question_order !== ""
            ? Number(questionForm.question_order)
            : undefined,
      });
      CommonMessage(
        "success",
        questionForm.id ? "Question updated" : "Question added to section",
      );
      setQuestionDrawerOpen(false);
      await loadPaperDetails(questionForm.section_id);
      onUpdated && onUpdated();
    } catch (err) {
      CommonMessage(
        "error",
        err?.response?.data?.message || "Failed to save question",
      );
    } finally {
      setQuestionSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleteModal((p) => ({ ...p, loading: true }));
    try {
      if (deleteModal.type === "section") {
        await deleteTestSection(deleteModal.id);
        CommonMessage("success", "Section deleted");
        await loadPaperDetails();
      } else if (deleteModal.type === "question") {
        await deleteTestQuestion(deleteModal.id);
        CommonMessage("success", "Question deleted");
        await loadPaperDetails(selectedSectionId);
      }
      setDeleteModal({
        open: false,
        type: null,
        id: null,
        title: "",
        itemName: "",
        content: "",
        warningText: "",
        loading: false,
      });
      onUpdated && onUpdated();
    } catch (err) {
      CommonMessage(
        "error",
        err?.response?.data?.message || "Error deleting record",
      );
      setDeleteModal((p) => ({ ...p, loading: false }));
    }
  };

  const handleToggleStatus = async (newStatus) => {
    try {
      await updateTestPaperStatus(paper.id, newStatus);
      CommonMessage(
        "success",
        newStatus === "published"
          ? "Question paper is now Published!"
          : `Status updated to ${newStatus}`,
      );
      await loadPaperDetails(selectedSectionId);
      onUpdated && onUpdated();
    } catch (err) {
      CommonMessage(
        "error",
        err?.response?.data?.message || "Unable to update status",
      );
    }
  };

  const copyCandidateLink = () => {
    const link = `${window.location.origin}/online-test/${paper.test_code}`;
    navigator.clipboard.writeText(link);
    CommonMessage("success", "Interview candidate test link copied!");
  };

  if (loading && !paper) {
    return <BuilderSkeleton />;
  }

  if (!paper) return null;

  const sectionOptions = (paper.sections || []).map((s) => ({
    id: String(s.id),
    name: s.title,
  }));

  return (
    <div className="ot-container">
      {/* Executive Builder Header (NewReports Style) */}
      <div className="ot-builder-header">
        <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
          <Tooltip title="Back to All Question Papers">
            <Button
              className="ot-icon-btn"
              style={{ width: 38, height: 38, minWidth: 38, marginTop: 2 }}
              icon={<FiArrowLeft />}
              onClick={onBack}
            />
          </Tooltip>
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
                marginBottom: 4,
              }}
            >
              <span className="ot-test-code-badge">{paper.test_code}</span>
              <span
                className={`ot-badge ${
                  paper.status === "published"
                    ? "ot-badge-emerald"
                    : paper.status === "closed"
                      ? "ot-badge-rose"
                      : "ot-badge-amber"
                }`}
                style={{ textTransform: "capitalize" }}
              >
                <span className="ot-badge-dot" />
                {paper.status}
              </span>
              {paper.category && (
                <span className="ot-badge ot-badge-sky">{paper.category}</span>
              )}
            </div>
            <h2
              style={{
                margin: "2px 0 8px",
                fontSize: 19,
                fontWeight: 700,
                color: "#0f172a",
                letterSpacing: "-0.3px",
              }}
            >
              {paper.title}
            </h2>
            <div className="ot-meta-pills">
              <span className="ot-meta-pill">
                <FiLayers color="#4f46e5" /> {paper.sections?.length || 0}{" "}
                Sections
              </span>
              <span className="ot-meta-pill">
                <FiFileText color="#4f46e5" /> {paper.total_questions || 0}{" "}
                Questions
              </span>
              <span className="ot-meta-pill">
                <FiAward color="#4f46e5" /> {paper.total_marks || 0} Total Marks
              </span>
              <span className="ot-meta-pill">
                <FiClock color="#4f46e5" /> {paper.duration_minutes} Mins
              </span>
              <span className="ot-meta-pill">
                Pass: {paper.pass_percentage}%
              </span>
            </div>
          </div>
        </div>

        <Space wrap>
          <Button
            icon={<FiCopy />}
            className="ot-btn-outline"
            style={{ height: 36 }}
            onClick={copyCandidateLink}
          >
            Copy Test Link
          </Button>
          {paper.status !== "published" ? (
            <Button
              type="primary"
              icon={<FiSend />}
              className="ot-btn-emerald"
              style={{ height: 36, padding: "0 16px" }}
              onClick={() => handleToggleStatus("published")}
            >
              Publish Assessment
            </Button>
          ) : (
            <Button
              className="ot-btn-outline"
              style={{ height: 36 }}
              onClick={() => handleToggleStatus("draft")}
            >
              Move to Draft
            </Button>
          )}
        </Space>
      </div>

      {/* Main Split Builder */}
      <div className="ot-builder-grid">
        {/* Left: Sections Sidebar */}
        <div className="ot-sections-sidebar">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <div>
              <h4 style={{ margin: 0, fontWeight: 700, color: "#0f172a", fontSize: 14 }}>
                Sections ({paper.sections?.length || 0})
              </h4>
              <span style={{ fontSize: 11.5, color: "#64748b" }}>
                Drag to reorder sections
              </span>
            </div>
            <Button
              type="primary"
              size="small"
              icon={<FiPlus />}
              className="ot-btn-primary"
              style={{ height: 28, padding: "0 10px" }}
              onClick={openAddSection}
            >
              Add
            </Button>
          </div>

          {!paper.sections || paper.sections.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No sections yet"
            />
          ) : (
            <DndContext
              sensors={dndSensors}
              collisionDetection={closestCenter}
              onDragEnd={handleSectionDragEnd}
            >
              <SortableContext
                items={paper.sections.map((s) => s.id)}
                strategy={verticalListSortingStrategy}
              >
                {paper.sections.map((sec, idx) => (
                  <SortableSectionCard
                    key={sec.id}
                    sec={sec}
                    idx={idx}
                    isActive={selectedSectionId === sec.id}
                    onSelect={setSelectedSectionId}
                    onEdit={openEditSection}
                    onDelete={(targetSec) =>
                      setDeleteModal({
                        open: true,
                        type: "section",
                        id: targetSec.id,
                        title: "Delete Section",
                        itemName: targetSec.title,
                        content:
                          "Permanently delete this section and all questions inside it?",
                        warningText: "",
                        loading: false,
                      })
                    }
                  />
                ))}
              </SortableContext>
            </DndContext>
          )}
        </div>

        {/* Right: Questions in Selected Section */}
        <div className="ot-main-card">
          {!activeSection ? (
            <Empty description="Select or create a section to start adding questions" />
          ) : (
            <>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  paddingBottom: 14,
                  borderBottom: "1px solid #f1f5f9",
                  marginBottom: 18,
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
                    {activeSection.title}
                  </h3>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 3 }}>
                    {activeSection.description && (
                      <span style={{ fontSize: 12.5, color: "#64748b" }}>
                        {activeSection.description}
                      </span>
                    )}
                    {activeSection.questions?.length > 1 && (
                      <span style={{ fontSize: 11.5, color: "#94a3b8" }}>
                        • Drag cards to reorder questions
                      </span>
                    )}
                  </div>
                </div>

                <Space wrap>
                  <Button
                    type="primary"
                    icon={<FiPlus />}
                    className="ot-btn-primary"
                    style={{ height: 34, padding: "0 14px" }}
                    onClick={() => openAddQuestion("mcq")}
                  >
                    Add MCQ Question
                  </Button>
                  <Button
                    icon={<FiPlus />}
                    className="ot-btn-outline"
                    style={{ height: 34, padding: "0 14px" }}
                    onClick={() => openAddQuestion("written")}
                  >
                    Add Written Question
                  </Button>
                </Space>
              </div>

              {!activeSection.questions || activeSection.questions.length === 0 ? (
                <div style={{ padding: "40px 16px", textAlign: "center" }}>
                  <Empty
                    description={
                      <span style={{ color: "#64748b" }}>
                        No questions in <b>{activeSection.title}</b> yet. Add an MCQ or Written answer question above!
                      </span>
                    }
                  />
                </div>
              ) : (
                <DndContext
                  sensors={dndSensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleQuestionDragEnd}
                >
                  <SortableContext
                    items={activeSection.questions.map((q) => q.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {activeSection.questions.map((q, qIdx) => (
                      <SortableQuestionCard
                        key={q.id}
                        q={q}
                        qIdx={qIdx}
                        onEdit={openEditQuestion}
                        onDelete={(targetQ, targetIdx) =>
                          setDeleteModal({
                            open: true,
                            type: "question",
                            id: targetQ.id,
                            title: "Delete Question",
                            itemName: `Question ${targetIdx + 1}`,
                            content:
                              "Permanently delete this question from the section?",
                            warningText: "",
                            loading: false,
                          })
                        }
                      />
                    ))}
                  </SortableContext>
                </DndContext>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add/Edit Section Drawer */}
      <Drawer
        title={sectionForm.id ? "Edit Section" : "Add New Section"}
        open={sectionDrawerOpen}
        onClose={() => setSectionDrawerOpen(false)}
        width={480}
        className="ot-drawer"
        destroyOnClose
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <Button
              className="ot-btn-outline"
              onClick={() => setSectionDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              loading={sectionSaving}
              className="ot-btn-primary"
              onClick={handleSaveSection}
            >
              {sectionForm.id ? "Update Section" : "Create Section"}
            </Button>
          </div>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 6 }}>
          <CommonInputField
            label="Section Title"
            required
            placeholder="e.g., Section A: Logical Aptitude"
            disableAutoCapitalize={true}
            value={sectionForm.title}
            error={sectionTitleError}
            onChange={(e) => {
              setSectionForm((p) => ({ ...p, title: e.target.value }));
              if (sectionTitleError && e.target.value.trim()) {
                setSectionTitleError("");
              }
            }}
          />
          <CommonTextArea
            label="Section Description / Instructions (Optional)"
            disableAutoCapitalize={true}
            value={sectionForm.description}
            onChange={(e) =>
              setSectionForm((p) => ({ ...p, description: e.target.value }))
            }
          />
          <CommonInputField
            label="Display Order"
            type="number"
            placeholder="1"
            value={sectionForm.section_order}
            onChange={(e) =>
              setSectionForm((p) => ({
                ...p,
                section_order: e.target.value,
              }))
            }
          />
        </div>
      </Drawer>

      {/* Add/Edit Question Drawer */}
      <Drawer
        title={questionForm.id ? "Edit Question" : "Add Question"}
        open={questionDrawerOpen}
        onClose={() => setQuestionDrawerOpen(false)}
        width={700}
        className="ot-drawer"
        destroyOnClose
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <Button
              className="ot-btn-outline"
              onClick={() => setQuestionDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              loading={questionSaving}
              className="ot-btn-primary"
              onClick={handleSaveQuestion}
            >
              {questionForm.id ? "Update Question" : "Save Question"}
            </Button>
          </div>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 6 }}>
          {/* Visual Question Type Selector Cards (No truncation!) */}
          <div>
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 600,
                color: "#334155",
                marginBottom: 8,
              }}
            >
              Select Question Type
            </div>
            <div className="ot-qtype-grid">
              <div
                className={`ot-qtype-card ${
                  questionForm.question_type === "mcq" ? "active" : ""
                }`}
                onClick={() =>
                  setQuestionForm((p) => ({
                    ...p,
                    question_type: "mcq",
                    marks: p.id ? p.marks : "1",
                  }))
                }
              >
                <div className="ot-qtype-icon">
                  <FiCheckSquare />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13.5, color: "#0f172a" }}>
                    MCQ (Multiple Choice)
                  </div>
                  <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 2 }}>
                    Auto-evaluated with options
                  </div>
                </div>
              </div>

              <div
                className={`ot-qtype-card ${
                  questionForm.question_type === "written" ? "active" : ""
                }`}
                onClick={() =>
                  setQuestionForm((p) => ({
                    ...p,
                    question_type: "written",
                    marks: p.id ? p.marks : "5",
                  }))
                }
              >
                <div className="ot-qtype-icon">
                  <FiAlignLeft />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13.5, color: "#0f172a" }}>
                    Written Answer
                  </div>
                  <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 2 }}>
                    Descriptive text, manual review
                  </div>
                </div>
              </div>
            </div>
          </div>

          <CommonSelectField
            label="Section"
            required
            showLabelStatus="Name"
            value={String(questionForm.section_id || "")}
            options={sectionOptions}
            onChange={(e) =>
              setQuestionForm((p) => ({
                ...p,
                section_id: Number(e.target.value),
              }))
            }
          />

          <CommonTextArea
            label="Question Text"
            required
            disableAutoCapitalize={true}
            value={questionForm.question_text}
            error={questionTextError}
            onChange={(e) => {
              setQuestionForm((p) => ({ ...p, question_text: e.target.value }));
              if (questionTextError && e.target.value.trim()) {
                setQuestionTextError("");
              }
            }}
          />

          <CommonTextArea
            label="Code Snippet / Reference Scenario (Optional)"
            disableAutoCapitalize={true}
            textAreaStyle={{ fontFamily: "monospace", fontSize: 12.5 }}
            value={questionForm.code_snippet}
            onChange={(e) =>
              setQuestionForm((p) => ({ ...p, code_snippet: e.target.value }))
            }
          />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <CommonInputField
              label="Marks"
              required
              type="number"
              placeholder="1"
              value={questionForm.marks}
              onChange={(e) =>
                setQuestionForm((p) => ({ ...p, marks: e.target.value }))
              }
            />
            {questionForm.question_type === "mcq" ? (
              <CommonInputField
                label="Negative Marks (0 for none)"
                type="number"
                placeholder="0"
                value={questionForm.negative_marks}
                onChange={(e) =>
                  setQuestionForm((p) => ({
                    ...p,
                    negative_marks: e.target.value,
                  }))
                }
              />
            ) : (
              <CommonInputField
                label="Suggested Word Limit (Optional)"
                type="number"
                placeholder="e.g., 200"
                value={questionForm.word_limit}
                onChange={(e) =>
                  setQuestionForm((p) => ({ ...p, word_limit: e.target.value }))
                }
              />
            )}
          </div>

          {questionForm.question_type === "mcq" ? (
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 12,
                padding: 16,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 600, color: "#0f172a" }}>
                  Answer Options (Select the Correct Option)
                </span>
                {questionForm.options.length < 6 && (
                  <Button
                    size="small"
                    className="ot-btn-outline"
                    icon={<FiPlus />}
                    onClick={handleAddOptionRow}
                  >
                    Add Option
                  </Button>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {questionForm.options.map((opt, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <Radio
                      checked={Number(opt.is_correct) === 1}
                      onChange={() => handleSelectCorrectOption(idx)}
                    />
                    <span style={{ fontWeight: 600, fontSize: 12.5, width: 22 }}>
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <div style={{ flex: 1 }}>
                      <CommonInputField
                        label={`Option ${String.fromCharCode(65 + idx)}`}
                        placeholder={`Enter option ${String.fromCharCode(65 + idx)}`}
                        disableAutoCapitalize={true}
                        value={opt.option_text}
                        onChange={(e) =>
                          handleOptionTextChange(idx, e.target.value)
                        }
                      />
                    </div>
                    {questionForm.options.length > 2 && (
                      <Button
                        size="small"
                        danger
                        type="text"
                        icon={<FiTrash2 />}
                        onClick={() => handleRemoveOptionRow(idx)}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <CommonTextArea
              label="Evaluator Answer Key / Expected Points (Hidden from Candidate)"
              disableAutoCapitalize={true}
              value={questionForm.answer_guideline}
              onChange={(e) =>
                setQuestionForm((p) => ({
                  ...p,
                  answer_guideline: e.target.value,
                }))
              }
            />
          )}
        </div>
      </Drawer>

      {/* CRM Common Delete Confirmation Modal */}
      <CommonDeleteModal
        open={deleteModal.open}
        title={deleteModal.title}
        itemName={deleteModal.itemName}
        content={deleteModal.content}
        warningText={deleteModal.warningText}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        loading={deleteModal.loading}
        onCancel={() =>
          setDeleteModal({
            open: false,
            type: null,
            id: null,
            title: "",
            itemName: "",
            content: "",
            warningText: "",
            loading: false,
          })
        }
        onClick={confirmDelete}
      />
    </div>
  );
}
