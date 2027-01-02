import React, { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Button, Col, Row, Spin } from "antd";
import { InputAdornment } from "@mui/material";
import {
  FiAward,
  FiBookOpen,
  FiBriefcase,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiCompass,
  FiFileText,
  FiGlobe,
  FiHelpCircle,
  FiLayers,
  FiMail,
  FiMapPin,
  FiMonitor,
  FiPhoneCall,
  FiRefreshCw,
  FiSearch,
  FiShare2,
  FiTarget,
  FiTrendingDown,
  FiUser,
  FiUsers,
  FiZap,
} from "react-icons/fi";
import {
  HiOutlineAcademicCap,
  HiOutlineBuildingOffice2,
} from "react-icons/hi2";
import directFormBanner from "../../assets/direct-form-banner.jpg";
import { FlagImage } from "react-international-phone";
import CommonInputField from "../Common/CommonInputField";
import CommonSelectField from "../Common/CommonSelectField";
import { CommonMessage } from "../Common/CommonMessage";
import {
  emailValidator,
  mobileValidator,
  nameValidator,
  selectValidator,
} from "../Common/Validation";
import { getAllBranches, insertDirectLead } from "../ApiService/action";
import {
  BATCH_MODE_OPTIONS,
  BATCH_TYPE_OPTIONS,
  getOptionVisualByIdOrName,
  TRAINING_MODE_OPTIONS,
} from "./leadTypeVisuals";

const DIRECT_COURSE_OPTIONS = [
  {
    id: "Data Analytics",
    name: "Data Analytics",
  },
  {
    id: "Data Science",
    name: "Data Science",
  },
  { id: "Cloud Computing", name: "Cloud Computing" },
  {
    id: "Full Stack Development – Java",
    name: "Full Stack Development – Java",
  },
  {
    id: "Full Stack Development – Python",
    name: "Full Stack Development – Python",
  },
  { id: "Generative AI (Gen AI)", name: "Generative AI (Gen AI)" },
  {
    id: "Software Testing – Playwright & Selenium",
    name: "Software Testing – Playwright & Selenium",
  },
  { id: "UI/UX Design", name: "UI/UX Design" },
  { id: "SAP – MM & FICO", name: "SAP – MM & FICO" },
  { id: "Cybersecurity", name: "Cybersecurity" },
  { id: "__OTHER__", name: "Others" },
];
import "./styles.css";

const HOW_DID_YOU_KNOW_OPTIONS = [
  {
    id: "Social Media",
    name: "Social Media",
    icon: <FiShare2 size={15} />,
    color: "#db2777",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: "Google / Website",
    name: "Google / Website",
    icon: <FiGlobe size={15} />,
    color: "#2563eb",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: "Direct",
    name: "Direct",
    icon: <FiMapPin size={15} />,
    color: "#059669",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: "Reference",
    name: "Reference",
    icon: <FiUsers size={15} />,
    color: "#7c3aed",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
];

const ENQUIRY_TYPE_OPTIONS = [
  {
    id: "Immediate",
    name: "Immediate",
    icon: <FiZap size={15} />,
    color: "#dc2626",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: "Within 15 Days",
    name: "Within 15 Days",
    icon: <FiClock size={15} />,
    color: "#d97706",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: "Next Month",
    name: "Next Month",
    icon: <FiCalendar size={15} />,
    color: "#2563eb",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: "Only Enquiry",
    name: "Only Enquiry",
    icon: <FiHelpCircle size={15} />,
    color: "#0284c7",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
];

const PURPOSE_OPTIONS = [
  {
    id: "Internship",
    name: "Internship",
    icon: <FiBookOpen size={15} />,
    color: "#0284c7",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: "Placement",
    name: "Placement",
    icon: <FiBriefcase size={15} />,
    color: "#059669",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: "Career Upskill",
    name: "Career Upskill",
    icon: <FiTarget size={15} />,
    color: "#7c3aed",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
];

const enrichOptionsWithVisuals = (items = [], visualOptions = []) =>
  (Array.isArray(items) ? items : []).map((item) => {
    const visual = getOptionVisualByIdOrName(visualOptions, item.name);
    if (!visual) return item;
    return {
      ...item,
      icon: visual.icon,
      color: visual.color,
      bg: visual.bg,
      noIconBg: visual.noIconBg,
      textColor: visual.textColor,
    };
  });

const getSelectedPrefixIcon = (optionsList, value, fallbackIcon) => {
  const matched = value ? getOptionVisualByIdOrName(optionsList, value) : null;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        marginRight: "4px",
        color: matched?.color || "#64748b",
      }}
    >
      {matched?.icon || fallbackIcon}
    </span>
  );
};

export default function DirectLeadForm() {
  const { branch_id: routeBranchId } = useParams();
  const [searchParams] = useSearchParams();
  const initialBranchParam =
    routeBranchId || searchParams.get("branch_id") || "";

  const [branchOptions, setBranchOptions] = useState([]);
  const batchTimingOptions = BATCH_TYPE_OPTIONS;
  const batchTypeOptions = BATCH_MODE_OPTIONS;
  const [optionsLoading, setOptionsLoading] = useState(true);

  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [branchId, setBranchId] = useState(
    initialBranchParam ? Number(initialBranchParam) : null,
  );
  const [preferredBranchId, setPreferredBranchId] = useState(null);
  const [preferredBranchError, setPreferredBranchError] = useState("");
  const [selectedCourseOption, setSelectedCourseOption] = useState(null);
  const [course, setCourse] = useState("");
  const [courseError, setCourseError] = useState("");
  const [withAi, setWithAi] = useState(false);
  const [courseFocused, setCourseFocused] = useState(false);
  const [modeOfClass, setModeOfClass] = useState(null);
  const [modeOfClassError, setModeOfClassError] = useState("");
  const [howDoYouKnow, setHowDoYouKnow] = useState(null);
  const [howDoYouKnowError, setHowDoYouKnowError] = useState("");
  const [batchTiming, setBatchTiming] = useState(null);
  const [batchTimingError, setBatchTimingError] = useState("");
  const [batchType, setBatchType] = useState(null);
  const [batchTypeError, setBatchTypeError] = useState("");
  const [enquiryType, setEnquiryType] = useState(null);
  const [enquiryTypeError, setEnquiryTypeError] = useState("");
  const [purpose, setPurpose] = useState(null);
  const [purposeError, setPurposeError] = useState("");

  const [validationTrigger, setValidationTrigger] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    loadDropdownOptions();
  }, []);

  const loadDropdownOptions = async () => {
    setOptionsLoading(true);
    try {
      const branchRes = await getAllBranches();
      const branches = branchRes?.data?.result || branchRes?.data?.data || [];
      setBranchOptions(branches);
      if (initialBranchParam) {
        const matched = branches.find(
          (b) => String(b.id) === String(initialBranchParam),
        );
        if (matched) {
          setBranchId(matched.id);
        }
      }
    } catch (err) {
      console.error("Failed to load form options:", err);
    } finally {
      setOptionsLoading(false);
    }
  };

  const selectedBranch = useMemo(
    () => branchOptions.find((b) => String(b.id) === String(branchId)) || null,
    [branchOptions, branchId],
  );

  const handleClearForm = () => {
    setName("");
    setNameError("");
    setEmail("");
    setEmailError("");
    setPhone("");
    setPhoneError("");
    setBranchId(
      initialBranchParam
        ? branchOptions.find((b) => String(b.id) === String(initialBranchParam))
            ?.id || null
        : null,
    );
    setPreferredBranchId(null);
    setPreferredBranchError("");
    setSelectedCourseOption(null);
    setCourse("");
    setCourseError("");
    setWithAi(false);
    setModeOfClass(null);
    setModeOfClassError("");
    setHowDoYouKnow(null);
    setHowDoYouKnowError("");
    setBatchTiming(null);
    setBatchTimingError("");
    setBatchType(null);
    setBatchTypeError("");
    setEnquiryType(null);
    setEnquiryTypeError("");
    setPurpose(null);
    setPurposeError("");
    setValidationTrigger(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationTrigger(true);

    const isClassroom = Number(modeOfClass) === 2;
    const nErr = nameValidator(name);
    const eErr = emailValidator(email);
    const pErr = mobileValidator(phone, "in");
    const pbErr = isClassroom ? selectValidator(preferredBranchId) : "";
    const cErr =
      selectedCourseOption === "__OTHER__"
        ? nameValidator(course)
        : selectValidator(selectedCourseOption);
    const mErr = selectValidator(modeOfClass);
    const hErr = selectValidator(howDoYouKnow);
    const btErr = selectValidator(batchTiming);
    const btyErr = selectValidator(batchType);
    const enqErr = selectValidator(enquiryType);

    setNameError(nErr);
    setEmailError(eErr);
    setPhoneError(pErr);
    setPreferredBranchError(pbErr);
    setCourseError(cErr);
    setModeOfClassError(mErr);
    setHowDoYouKnowError(hErr);
    setBatchTimingError(btErr);
    setBatchTypeError(btyErr);
    setEnquiryTypeError(enqErr);

    if (
      nErr ||
      eErr ||
      pErr ||
      pbErr ||
      cErr ||
      mErr ||
      hErr ||
      btErr ||
      btyErr ||
      enqErr
    ) {
      CommonMessage("error", "Please fill all required fields correctly.");
      return;
    }

    if (!selectedBranch?.id) {
      CommonMessage("error", "Invalid branch link. Please use a valid URL.");
      return;
    }

    setSubmitting(true);
    try {
      await insertDirectLead({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        course,
        with_ai: withAi ? 1 : 0,
        mode_of_class: modeOfClass,
        branch_id: selectedBranch.id,
        preferred_branch_id: isClassroom ? preferredBranchId : null,
        region_id: selectedBranch?.region_id || null,
        how_do_you_know_acte: howDoYouKnow,
        batch_type: batchType,
        batch_timing: batchTiming,
        enquiry_type: enquiryType,
        purpose_of_doing_course: purpose || null,
      });
      CommonMessage("success", "Enquiry submitted successfully!");
      setSubmitted(true);
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Unable to submit enquiry. Please try again.";
      CommonMessage("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!initialBranchParam || (!optionsLoading && !selectedBranch)) {
    return (
      <div className="direct_form_page">
        <div className="direct_form_container">
          <div className="direct_form_success_card">
            <h2>Invalid Form Link</h2>
            <p>
              A valid branch ID is required in the URL to open this enquiry
              form.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="direct_form_page">
      <div className="direct_form_container">
        <div className="direct_form_banner_card">
          <img
            src={directFormBanner}
            alt="ACTE Technologies"
            className="direct_form_banner_img"
          />
        </div>

        <div className="direct_form_header_card">
          <div className="direct_form_header_top_bar" />
          <div className="direct_form_header_body">
            <div className="direct_form_title_row">
              <h1 className="direct_form_title">
                {selectedBranch?.name
                  ? `ACTE - ${selectedBranch.name.toUpperCase()}`
                  : "ACTE TECHNOLOGIES"}
              </h1>
              {selectedBranch?.name && (
                <span className="direct_form_branch_pill">
                  <FiMapPin size={12} />
                  <span>{selectedBranch.name}</span>
                </span>
              )}
            </div>
            <p className="direct_form_welcome_line">
              <HiOutlineAcademicCap size={16} color="#4f46e5" />
              <span>
                Welcome to ACTE (Advanced Career and Technical Education)
              </span>
            </p>
            <p className="direct_form_subtitle">
              Your gateway to bridging the skill gap and mastering
              industry-relevant IT expertise. We specialize in software training
              &amp; job placement.
            </p>

            <div className="direct_form_info_block">
              <div className="direct_form_info_heading">
                <FiSearch size={14} color="#2563eb" />
                <span>Who Can Join ACTE?</span>
              </div>
              <ul className="direct_form_info_list">
                <li>
                  <FiMonitor size={14} color="#2563eb" />
                  <span>Freshers entering IT</span>
                </li>
                <li>
                  <FiRefreshCw size={14} color="#059669" />
                  <span>Non-IT to IT career switchers</span>
                </li>
                <li>
                  <FiClock size={14} color="#d97706" />
                  <span>Career gap returnees</span>
                </li>
                <li>
                  <FiTrendingDown size={14} color="#7c3aed" />
                  <span>Candidates with less than 60%</span>
                </li>
              </ul>
            </div>

            <div className="direct_form_eligibility_line">
              <FiTarget size={15} color="#dc2626" />
              <span>
                Eligibility: Any Degree – Just bring the passion to learn IT!
              </span>
            </div>

            <div className="direct_form_info_block">
              <div className="direct_form_info_heading">
                <FiCheckCircle size={14} color="#059669" />
                <span>ACTE – 5 Exclusive Add-on Benefits</span>
              </div>
              <ul className="direct_form_info_list">
                <li>
                  <FiZap size={14} color="#7c3aed" />
                  <span>
                    FREE AI Classes &amp; FREE Aptitude Training – Worth ₹40,000
                  </span>
                </li>
                <li>
                  <FiUsers size={14} color="#2563eb" />
                  <span>Learn from IT Expert Trainers</span>
                </li>
                <li>
                  <FiMonitor size={14} color="#0284c7" />
                  <span>
                    FREE LMS Access – Recorded Videos &amp; Placement Portal
                  </span>
                </li>
                <li>
                  <FiAward size={14} color="#d97706" />
                  <span>3 Certificates After Course Completion</span>
                </li>
                <li>
                  <FiBriefcase size={14} color="#059669" />
                  <span>Dedicated HR Placement Support</span>
                </li>
              </ul>
            </div>

            <div className="direct_form_contact_stack">
              <div>
                <FiGlobe size={14} color="#0284c7" />
                <span>www.acte.in</span>
              </div>
              <div>
                <FiPhoneCall size={14} color="#059669" />
                <span>+91-7669 100 251</span>
              </div>
            </div>

            <div className="direct_form_launch_line">
              <FiZap size={15} color="#4f46e5" />
              <span>Join ACTE Technologies – Launch your IT career today!</span>
            </div>

            <div className="direct_form_required_note">
              * Indicates required field
            </div>
          </div>
        </div>

        {submitted ? (
          <div className="direct_form_success_card">
            <div className="direct_form_success_icon">
              <FiCheckCircle size={36} />
            </div>
            <h2>Thank You for Registering!</h2>
            <p>
              Your enquiry has been recorded
              {selectedBranch?.name ? ` for ${selectedBranch.name}` : ""}. Our
              counselling team will reach out to you shortly.
            </p>
            <Button
              type="primary"
              className="direct_form_submit_btn"
              onClick={() => {
                handleClearForm();
                setSubmitted(false);
              }}
              style={{ marginTop: "12px" }}
            >
              Submit Another Response
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="direct_form_body_card">
            {optionsLoading ? (
              <div style={{ textAlign: "center", padding: "36px 0" }}>
                <Spin size="medium" />
              </div>
            ) : (
              <Row gutter={[16, 18]}>
                <Col xs={24} sm={12}>
                  <CommonInputField
                    label="Full Name"
                    required
                    startAdornment={
                      <InputAdornment
                        position="start"
                        sx={{ mr: "8px", color: "#64748b" }}
                      >
                        <FiUser size={15} />
                      </InputAdornment>
                    }
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (validationTrigger) {
                        setNameError(nameValidator(e.target.value));
                      }
                    }}
                    error={nameError}
                  />
                </Col>

                <Col xs={24} sm={12}>
                  <CommonInputField
                    label="Mobile Number"
                    required
                    maxLength={10}
                    startAdornment={
                      <InputAdornment
                        position="start"
                        sx={{
                          ml: "-5px",
                          mr: "8px",
                          pr: "8px",
                          borderRight: "1px solid #e2e8f0",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <FlagImage
                          iso2="in"
                          size={18}
                          style={{ display: "flex", borderRadius: "2px" }}
                        />
                        <span
                          style={{
                            fontSize: "12.5px",
                            fontWeight: 500,
                            color: "#334155",
                            lineHeight: 1,
                          }}
                        >
                          +91
                        </span>
                      </InputAdornment>
                    }
                    value={phone}
                    onChange={(e) => {
                      const val = e.target.value
                        .replace(/[^0-9]/g, "")
                        .replace(/^0+/, "");
                      setPhone(val);
                      if (validationTrigger) {
                        setPhoneError(mobileValidator(val, "in"));
                      }
                    }}
                    error={phoneError}
                  />
                </Col>

                <Col xs={24} sm={12}>
                  <CommonInputField
                    label="Email ID"
                    type="email"
                    required
                    disableAutoCapitalize
                    startAdornment={
                      <InputAdornment
                        position="start"
                        sx={{ mr: "8px", color: "#64748b" }}
                      >
                        <FiMail size={15} />
                      </InputAdornment>
                    }
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (validationTrigger) {
                        setEmailError(emailValidator(e.target.value));
                      }
                    }}
                    error={emailError}
                  />
                </Col>

                <Col xs={24} sm={12}>
                  {(() => {
                    const withAiToggle = (
                      <div
                        style={{
                          position: "relative",
                          display: "inline-flex",
                        }}
                      >
                        {courseFocused && !withAi && (
                          <div
                            style={{
                              position: "absolute",
                              bottom: "calc(100% + 9px)",
                              right: "0",
                              backgroundColor: "#1e293b",
                              color: "#ffffff",
                              fontSize: "11px",
                              fontWeight: 500,
                              padding: "5px 9px",
                              borderRadius: "6px",
                              whiteSpace: "nowrap",
                              boxShadow: "0 4px 12px rgba(15, 23, 42, 0.18)",
                              pointerEvents: "none",
                              zIndex: 20,
                            }}
                          >
                            Click to include AI
                            <span
                              style={{
                                position: "absolute",
                                top: "100%",
                                right: "18px",
                                width: 0,
                                height: 0,
                                borderLeft: "5px solid transparent",
                                borderRight: "5px solid transparent",
                                borderTop: "5px solid #1e293b",
                              }}
                            />
                          </div>
                        )}
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setWithAi((prev) => !prev)}
                          aria-pressed={withAi}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            height: "24px",
                            padding: "0 9px",
                            borderRadius: "999px",
                            fontSize: "11px",
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                            cursor: "pointer",
                            border: withAi
                              ? "1px solid #6366f1"
                              : "1px solid #cbd5e1",
                            background: withAi
                              ? "linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%)"
                              : "#f8fafc",
                            color: withAi ? "#4338ca" : "#475569",
                            boxShadow: withAi
                              ? "0 1px 3px rgba(99, 102, 241, 0.18)"
                              : "none",
                            transition: "all 0.18s ease",
                          }}
                        >
                          {withAi ? (
                            <FiCheckCircle size={12} color="#4f46e5" />
                          ) : (
                            <FiZap size={12} color="#64748b" />
                          )}
                          <span>With AI</span>
                        </button>
                      </div>
                    );

                    return selectedCourseOption === "__OTHER__" ? (
                      <>
                        <CommonInputField
                          label="Course (Others)"
                          required
                          placeholder="Type your course name"
                          startAdornment={
                            <InputAdornment
                              position="start"
                              sx={{ mr: "8px", color: "#64748b" }}
                            >
                              <FiBookOpen size={15} />
                            </InputAdornment>
                          }
                          endAdornment={
                            <InputAdornment
                              position="end"
                              sx={{ ml: "6px", mr: "-4px" }}
                            >
                              {withAiToggle}
                            </InputAdornment>
                          }
                          value={course}
                          onFocus={() => setCourseFocused(true)}
                          onBlur={() => setCourseFocused(false)}
                          onChange={(e) => {
                            setCourse(e.target.value);
                            if (validationTrigger) {
                              setCourseError(nameValidator(e.target.value));
                            }
                          }}
                          error={courseError}
                        />
                        <div style={{ marginTop: "5px" }}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCourseOption(null);
                              setCourse("");
                              setCourseError("");
                            }}
                            style={{
                              background: "transparent",
                              border: "none",
                              padding: 0,
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#4f46e5",
                              cursor: "pointer",
                            }}
                          >
                            ← Choose from course list
                          </button>
                        </div>
                      </>
                    ) : (
                      <div style={{ position: "relative" }}>
                        <CommonSelectField
                          label="Course"
                          required
                          disableClearable
                          startAdornment={
                            <InputAdornment
                              position="start"
                              sx={{ mr: "8px", color: "#64748b" }}
                            >
                              <FiBookOpen size={15} />
                            </InputAdornment>
                          }
                          options={DIRECT_COURSE_OPTIONS}
                          value={selectedCourseOption}
                          onFocus={() => setCourseFocused(true)}
                          onBlur={() => setCourseFocused(false)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSelectedCourseOption(val);
                            if (val === "__OTHER__") {
                              setCourse("");
                              setCourseError("");
                            } else {
                              setCourse(val || "");
                              if (validationTrigger) {
                                setCourseError(selectValidator(val));
                              }
                            }
                          }}
                          error={courseError}
                        />
                        <div
                          style={{
                            position: "absolute",
                            top: "18px",
                            transform: "translateY(-50%)",
                            right: "34px",
                            zIndex: 5,
                            display: "inline-flex",
                            alignItems: "center",
                          }}
                        >
                          {withAiToggle}
                        </div>
                      </div>
                    );
                  })()}
                </Col>

                <Col xs={24} sm={12}>
                  <CommonSelectField
                    label="Mode of Class"
                    required
                    startAdornment={getSelectedPrefixIcon(
                      TRAINING_MODE_OPTIONS,
                      modeOfClass,
                      <FiMonitor size={15} color="#64748b" />,
                    )}
                    options={TRAINING_MODE_OPTIONS}
                    value={modeOfClass}
                    onChange={(e) => {
                      const nextMode = e.target.value;
                      setModeOfClass(nextMode);
                      if (Number(nextMode) !== 2) {
                        setPreferredBranchId(null);
                        setPreferredBranchError("");
                      }
                      if (validationTrigger) {
                        setModeOfClassError(selectValidator(nextMode));
                      }
                    }}
                    error={modeOfClassError}
                  />
                </Col>

                {Number(modeOfClass) === 2 && (
                  <Col xs={24} sm={12}>
                    <CommonSelectField
                      label="Preferred Branch"
                      required
                      startAdornment={
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            marginRight: "4px",
                            color: "#64748b",
                          }}
                        >
                          <HiOutlineBuildingOffice2 size={15} />
                        </span>
                      }
                      options={branchOptions}
                      value={preferredBranchId}
                      onChange={(e) => {
                        setPreferredBranchId(e.target.value);
                        if (validationTrigger) {
                          setPreferredBranchError(
                            selectValidator(e.target.value),
                          );
                        }
                      }}
                      error={preferredBranchError}
                    />
                  </Col>
                )}

                <Col xs={24} sm={12}>
                  <CommonSelectField
                    label="How Did You Know About ACTE?"
                    required
                    startAdornment={getSelectedPrefixIcon(
                      HOW_DID_YOU_KNOW_OPTIONS,
                      howDoYouKnow,
                      <FiCompass size={15} color="#64748b" />,
                    )}
                    options={HOW_DID_YOU_KNOW_OPTIONS}
                    value={howDoYouKnow}
                    onChange={(e) => {
                      setHowDoYouKnow(e.target.value);
                      if (validationTrigger) {
                        setHowDoYouKnowError(selectValidator(e.target.value));
                      }
                    }}
                    error={howDoYouKnowError}
                  />
                </Col>

                <Col xs={24} sm={12}>
                  <CommonSelectField
                    label="Batch Type"
                    required
                    startAdornment={getSelectedPrefixIcon(
                      batchTimingOptions,
                      batchTiming,
                      <FiClock size={15} color="#64748b" />,
                    )}
                    options={batchTimingOptions}
                    value={batchTiming}
                    onChange={(e) => {
                      setBatchTiming(e.target.value);
                      if (validationTrigger) {
                        setBatchTimingError(selectValidator(e.target.value));
                      }
                    }}
                    error={batchTimingError}
                  />
                </Col>

                <Col xs={24} sm={12}>
                  <CommonSelectField
                    label="Batch Mode"
                    required
                    startAdornment={getSelectedPrefixIcon(
                      batchTypeOptions,
                      batchType,
                      <FiLayers size={15} color="#64748b" />,
                    )}
                    options={batchTypeOptions}
                    value={batchType}
                    onChange={(e) => {
                      setBatchType(e.target.value);
                      if (validationTrigger) {
                        setBatchTypeError(selectValidator(e.target.value));
                      }
                    }}
                    error={batchTypeError}
                  />
                </Col>

                <Col xs={24} sm={12}>
                  <CommonSelectField
                    label="Enquiry Type"
                    required
                    startAdornment={getSelectedPrefixIcon(
                      ENQUIRY_TYPE_OPTIONS,
                      enquiryType,
                      <FiHelpCircle size={15} color="#64748b" />,
                    )}
                    options={ENQUIRY_TYPE_OPTIONS}
                    value={enquiryType}
                    onChange={(e) => {
                      setEnquiryType(e.target.value);
                      if (validationTrigger) {
                        setEnquiryTypeError(selectValidator(e.target.value));
                      }
                    }}
                    error={enquiryTypeError}
                  />
                </Col>

                <Col xs={24} sm={Number(modeOfClass) === 2 ? 24 : 12}>
                  <CommonSelectField
                    label="Purpose of Doing Course"
                    startAdornment={getSelectedPrefixIcon(
                      PURPOSE_OPTIONS,
                      purpose,
                      <FiTarget size={15} color="#64748b" />,
                    )}
                    options={PURPOSE_OPTIONS}
                    value={purpose}
                    onChange={(e) => {
                      setPurpose(e.target.value);
                      setPurposeError("");
                    }}
                    error={purposeError}
                  />
                </Col>
              </Row>
            )}

            <div className="direct_form_actions">
              <Button
                type="button"
                className="direct_form_clear_btn"
                onClick={handleClearForm}
                disabled={submitting}
              >
                Clear Form
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={submitting}
                className="direct_form_submit_btn"
              >
                Submit Enquiry
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
