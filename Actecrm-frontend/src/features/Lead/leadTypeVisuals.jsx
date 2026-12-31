import React, { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import {
  FiBookOpen,
  FiBriefcase,
  FiClock,
  FiGlobe,
  FiHelpCircle,
  FiLayers,
  FiMessageSquare,
  FiMinusCircle,
  FiMonitor,
  FiPhoneCall,
  FiShare2,
  FiSun,
  FiTrash2,
  FiUserCheck,
  FiUsers,
  FiZap,
} from "react-icons/fi";
import { FaRegSnowflake, FaWhatsapp } from "react-icons/fa";
import { HiOutlineBuildingOffice2, HiOutlineFire } from "react-icons/hi2";
import { MdOutlinePhoneInTalk } from "react-icons/md";

const GoogleAdsIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
    <path
      d="M4.2 19.6a2.6 2.6 0 0 1-1-3.5l6.4-11.1a2.6 2.6 0 0 1 4.5 2.6L7.7 18.7a2.6 2.6 0 0 1-3.5.9Z"
      fill="#FBBC04"
    />
    <path
      d="M19.8 19.6a2.6 2.6 0 0 1-3.5-.9L9.9 7.6a2.6 2.6 0 0 1 4.5-2.6l6.4 11.1a2.6 2.6 0 0 1-1 3.5Z"
      fill="#4285F4"
    />
    <circle cx="5.5" cy="17.4" r="2.6" fill="#34A853" />
  </svg>
);

const LEAD_TYPE_VISUALS = {
  Call: {
    icon: <FiPhoneCall size={15} />,
    color: "#2563eb",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  IVR: {
    icon: <MdOutlinePhoneInTalk size={16} />,
    color: "#7c3aed",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  Direct: {
    icon: <FiUserCheck size={15} />,
    color: "#059669",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  Website: {
    icon: <FiGlobe size={15} />,
    color: "#0284c7",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  "Google Ads": {
    icon: <GoogleAdsIcon />,
    color: "#4285f4",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  "Social Media": {
    icon: <FiShare2 size={15} />,
    color: "#db2777",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  Whatsapp: {
    icon: <FaWhatsapp size={16} />,
    color: "#25D366",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  "Live Chat": {
    icon: <FiMessageSquare size={15} />,
    color: "#0d9488",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  Reference: {
    icon: <FiUsers size={15} />,
    color: "#d97706",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
};

const DEFAULT_LEAD_TYPE_VISUAL = {
  icon: <FiGlobe size={15} />,
  color: "#475569",
  bg: "transparent",
  noIconBg: true,
  textColor: "#1e293b",
};

export const enrichLeadTypesWithIcons = (leadTypes = []) =>
  (Array.isArray(leadTypes) ? leadTypes : []).map((item) => {
    const visual = LEAD_TYPE_VISUALS[item.name] || DEFAULT_LEAD_TYPE_VISUAL;
    return {
      ...item,
      icon: visual.icon,
      color: visual.color,
      bg: visual.bg,
      noIconBg: visual.noIconBg,
      textColor: visual.textColor,
    };
  });

export const LEAD_TEMP_OPTIONS = [
  {
    id: 5,
    name: "Super Hot (0-7 Days)",
    filterLabel: "Super Hot • 0–7 Days",
    color: "#be123c",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <HiOutlineFire size={15} />,
  },
  {
    id: 1,
    name: "Hot (8-30 Days)",
    filterLabel: "Hot • 8–30 Days",
    color: "#c2410c",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <HiOutlineFire size={15} />,
  },
  {
    id: 2,
    name: "Warm (Next month)",
    filterLabel: "Warm • Next Month",
    color: "#a16207",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <FiSun size={15} />,
  },
  {
    id: 3,
    name: "Cold (2-3 months)",
    filterLabel: "Cold • 2–3 Months",
    color: "#1d4ed8",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <FaRegSnowflake size={14} />,
  },
  {
    id: 7,
    name: "Only Enquiry",
    color: "#0284c7",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <FiHelpCircle size={15} />,
  },
  {
    id: 6,
    name: "Not Interested (Closed)",
    filterLabel: "Not Interested • Closed",
    color: "#475569",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <FiMinusCircle size={14} />,
  },
  {
    id: 4,
    name: "Junk",
    color: "#dc2626",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <FiTrash2 size={14} />,
  },
];

export const TRAINING_MODE_OPTIONS = [
  {
    id: 1,
    name: "Online",
    icon: <FiMonitor size={15} />,
    color: "#2563eb",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: 2,
    name: "Classroom",
    icon: <HiOutlineBuildingOffice2 size={15} />,
    color: "#059669",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
];

export const BATCH_TYPE_OPTIONS = [
  {
    id: 1,
    name: "Week Day",
    icon: <FiBriefcase size={15} />,
    color: "#2563eb",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: 2,
    name: "Week End",
    icon: <FiSun size={15} />,
    color: "#d97706",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: 3,
    name: "Flexible",
    icon: <FiClock size={15} />,
    color: "#7c3aed",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
];

export const BATCH_MODE_OPTIONS = [
  {
    id: 1,
    name: "Normal",
    icon: <FiLayers size={15} />,
    color: "#0284c7",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
  {
    id: 2,
    name: "Fastrack",
    icon: <FiZap size={15} />,
    color: "#dc2626",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
  },
];

export const getLeadTypeVisual = (name) =>
  LEAD_TYPE_VISUALS[name] || DEFAULT_LEAD_TYPE_VISUAL;

export const getLeadTempVisual = (idOrName) =>
  LEAD_TEMP_OPTIONS.find(
    (opt) =>
      String(opt.id) === String(idOrName) ||
      opt.name.toLowerCase().startsWith(String(idOrName || "").toLowerCase()),
  ) || null;

export const getOptionVisualByIdOrName = (optionsList = [], idOrName) =>
  optionsList.find(
    (opt) =>
      String(opt.id) === String(idOrName) ||
      opt.name.toLowerCase() === String(idOrName || "").toLowerCase(),
  ) || null;

export const getLeadScoreBand = (scoreValue) => {
  const score = Number(scoreValue ?? 0);
  if (score >= 61) {
    return {
      label: "Priority",
      color: "#15803d",
      bg: "#dcfce7",
      border: "#86efac",
      barColor: "#16a34a",
    };
  }
  // if (score >= 50) {
  //   return {
  //     label: "Warm / Nurture",
  //     color: "#1d4ed8",
  //     bg: "#dbeafe",
  //     border: "#93c5fd",
  //     barColor: "#3b82f6",
  //   };
  // }
  if (score >= 31) {
    return {
      label: "Early Stage",
      color: "#b45309",
      bg: "#fef3c7",
      border: "#fcd34d",
      barColor: "#f59e0b",
    };
  }
  return {
    label: "Cold / Dead",
    color: "#b91c1c",
    bg: "#fee2e2",
    border: "#fca5a5",
    barColor: "#ef4444",
  };
};

export const calculateLeadScore = ({
  communicationStatus,
  contactMode,
  counsel,
  counselType,
  leadTemperature,
}) => {
  const isDeadLead = contactMode == 6 || leadTemperature == 4;

  // 1. Communication Category (Max 25)
  let commPts = 0;
  let commStatus = "Pending";
  if (communicationStatus == 1) {
    commPts = 15;
    let modeName = "";
    if (contactMode == 1) {
      commPts += 8;
      modeName = "Phone Call";
    } else if (contactMode == 2) {
      commPts += 5;
      modeName = "WhatsApp";
    } else if (contactMode == 7) {
      commPts += 10;
      modeName = "Direct";
    }
    commStatus = modeName ? `Communicated • ${modeName}` : "Communicated";
  } else if (communicationStatus == 2) {
    commPts = 0;
    commStatus = contactMode == 6 ? "Data Incorrect" : "Not Communicated";
  }

  // 2. Counselling Category (Max 25)
  let counselPts = 0;
  let counselStatus = "Not Given";
  if (counsel === "Given") {
    counselPts = 20;
    counselStatus = "Given";
  } else if (counsel === "Demo Scheduled") {
    counselPts = 25;
    counselStatus = "Demo Scheduled";
  }

  // 3. Counselling Type Category (Max 20)
  let counselTypePts = 0;
  let counselTypeStatus = "Not Selected";
  if (counsel === "Given" || counsel === "Demo Scheduled") {
    if (counselType === "Excellent") {
      counselTypePts = 20;
      counselTypeStatus = "Excellent";
    } else if (counselType === "Good") {
      counselTypePts = 15;
      counselTypeStatus = "Good";
    } else if (counselType === "Poor") {
      counselTypePts = 0;
      counselTypeStatus = "Poor";
    }
  }

  // 4. Lead Temperature Category (Max 30)
  let tempPts = 0;
  let tempStatus = "Not Selected";
  if (leadTemperature == 5) {
    tempPts = 30;
    tempStatus = "Super Hot";
  } else if (leadTemperature == 1) {
    tempPts = 20;
    tempStatus = "Hot";
  } else if (leadTemperature == 2) {
    tempPts = 10;
    tempStatus = "Warm";
  } else if (leadTemperature == 3) {
    tempPts = 5;
    tempStatus = "Cold";
  } else if (leadTemperature == 7) {
    tempPts = 5;
    tempStatus = "Only Enquiry";
  } else if (leadTemperature == 6 || leadTemperature == 4) {
    tempPts = 0;
    tempStatus = leadTemperature == 6 ? "Not Interested" : "Dormant";
  }

  const rawTotal = commPts + counselPts + counselTypePts + tempPts;
  const totalScore = isDeadLead ? 0 : Math.min(100, rawTotal);

  let band = {
    label: "Cold / Dead",
    color: "#b91c1c",
    bg: "#fee2e2",
    barColor: "#ef4444",
  };
  if (totalScore >= 80) {
    band = {
      label: "Priority",
      color: "#15803d",
      bg: "#dcfce7",
      barColor: "#16a34a",
    };
  } else if (totalScore >= 50) {
    band = {
      label: "Warm / Nurture",
      color: "#1d4ed8",
      bg: "#dbeafe",
      barColor: "#3b82f6",
    };
  } else if (totalScore >= 20) {
    band = {
      label: "Early Stage",
      color: "#b45309",
      bg: "#fef3c7",
      barColor: "#f59e0b",
    };
  }

  return {
    isDeadLead,
    totalScore,
    band,
    items: [
      {
        key: "comm",
        label: "Communication",
        detail: commStatus,
        earned: isDeadLead ? 0 : commPts,
        max: 25,
      },
      {
        key: "counsel",
        label: "Counselling",
        detail: counselStatus,
        earned: isDeadLead ? 0 : counselPts,
        max: 25,
      },
      {
        key: "counselType",
        label: "Counselling Type",
        detail: counselTypeStatus,
        earned: isDeadLead ? 0 : counselTypePts,
        max: 20,
      },
      {
        key: "temp",
        label: "Lead Temperature",
        detail: tempStatus,
        earned: isDeadLead ? 0 : tempPts,
        max: 30,
      },
    ],
  };
};

export const useFloatingLeadScore = () => {
  const [floatingScores, setFloatingScores] = useState([]);

  const triggerFloatingScore = useCallback(
    (event, categoryKey, nextScoreInput) => {
      if (!event?.currentTarget || !categoryKey || !nextScoreInput) return;

      let points = 0;
      if (categoryKey === "mode") {
        const withMode =
          calculateLeadScore(nextScoreInput).items.find(
            (item) => item.key === "comm",
          )?.earned ?? 0;
        const baseComm =
          calculateLeadScore({
            ...nextScoreInput,
            contactMode: null,
          }).items.find((item) => item.key === "comm")?.earned ?? 0;
        points = withMode - baseComm;
      } else {
        points =
          calculateLeadScore(nextScoreInput).items.find(
            (item) => item.key === categoryKey,
          )?.earned ?? 0;
      }

      const rect = event.currentTarget.getBoundingClientRect();
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setFloatingScores((prev) => [
        ...prev,
        {
          id,
          points,
          x: rect.left + rect.width / 2,
          y: rect.top - 4,
        },
      ]);
      setTimeout(() => {
        setFloatingScores((prev) => prev.filter((entry) => entry.id !== id));
      }, 1400);
    },
    [],
  );

  return { floatingScores, triggerFloatingScore };
};

export const FloatingScoreOverlay = ({ items = [] }) => {
  if (!items.length || typeof document === "undefined") return null;
  return createPortal(
    <div className="lead_score_float_layer" aria-hidden="true">
      {items.map((item) => {
        const isPositive = item.points > 0;
        return (
          <span
            key={item.id}
            className={`lead_score_float_item ${
              isPositive
                ? "lead_score_float_item--positive"
                : "lead_score_float_item--negative"
            }`}
            style={{
              left: `${item.x}px`,
              top: `${item.y}px`,
            }}
          >
            <span className="lead_score_float_text">
              {isPositive ? `+${item.points}` : item.points}
            </span>
          </span>
        );
      })}
    </div>,
    document.body,
  );
};

export const SUGGESTED_REMARKS = [
  "Shared course details & syllabus on WhatsApp",
  "Requested callback later today",
  "Interested in weekend batch, will confirm",
  "Asked for fee structure & EMI options",
  "Demo class scheduled, awaiting confirmation",
];

export const SuggestedRemarksBar = ({
  value = "",
  visible = false,
  onSelect,
  disabled = false,
}) => {
  const isEmpty = String(value || "").trim() === "";
  const isOpen = Boolean(visible && isEmpty && !disabled);

  return (
    <div
      className={`lead_suggested_remarks_wrap ${isOpen ? "is-open" : ""}`}
      aria-hidden={!isOpen}
    >
      <div className="lead_suggested_remarks_header">
        <span className="lead_suggested_remarks_title">
          <span className="lead_suggested_remarks_icon">
            <FiMessageSquare size={11} color="#4f46e5" />
          </span>
          <span>Quick Suggestions</span>
        </span>
        <span className="lead_suggested_remarks_hint">Click to fill</span>
      </div>
      <div className="lead_suggested_remarks_chips">
        {SUGGESTED_REMARKS.map((item, idx) => (
          <button
            key={item}
            type="button"
            tabIndex={isOpen ? 0 : -1}
            style={{ "--chip-idx": idx }}
            onMouseDown={(e) => e.preventDefault()}
            className="lead_suggested_remark_chip"
            onClick={() => onSelect?.(item)}
          >
            <span className="lead_suggested_remark_plus">+</span>
            <span>{item}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
