import React from "react";
import {
  FiClock,
  FiGlobe,
  FiHelpCircle,
  FiMessageSquare,
  FiMinusCircle,
  FiPhoneCall,
  FiShare2,
  FiSun,
  FiUserCheck,
  FiUsers,
} from "react-icons/fi";
import { FaRegSnowflake, FaWhatsapp } from "react-icons/fa";
import { HiOutlineFire } from "react-icons/hi2";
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
  Walkin: {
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
    color: "#be123c",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <HiOutlineFire size={15} />,
  },
  {
    id: 1,
    name: "Hot (8-30 Days)",
    color: "#c2410c",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <HiOutlineFire size={15} />,
  },
  {
    id: 2,
    name: "Warm (Next month)",
    color: "#a16207",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <FiSun size={15} />,
  },
  {
    id: 3,
    name: "Cold (2-3 months)",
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
    color: "#475569",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <FiMinusCircle size={14} />,
  },
  {
    id: 4,
    name: "Dormant",
    color: "#6b7280",
    bg: "transparent",
    noIconBg: true,
    textColor: "#1e293b",
    icon: <FiClock size={14} />,
  },
];
