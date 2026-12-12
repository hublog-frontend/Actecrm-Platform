import React, { useState, useEffect, useRef, useMemo } from "react";
import "./styles.css";
import {
  Button,
  Col,
  Divider,
  Row,
  Tooltip,
  Skeleton,
  Dropdown,
  message,
} from "antd";
import { RedoOutlined } from "@ant-design/icons";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import {
  getBranches,
  getPreSalesReportsCounts,
  getUsersByTheirRole,
} from "../ApiService/action";
import { exportReportPagesToPdf } from "./pdfExportHelper";
import * as XLSX from "xlsx";
import {
  FiUsers,
  FiActivity,
  FiUserCheck,
  FiClock,
  FiLayers,
  FiCompass,
  FiArrowRight,
  FiArrowLeft,
  FiTrendingUp,
  FiDownload,
  FiPhoneCall,
  FiPhoneForwarded,
  FiPhoneMissed,
  FiCheckCircle,
  FiFileText,
  FiTable,
  FiBarChart2,
} from "react-icons/fi";
import PreSalesDetailsReport from "./PreSalesDetailsReport";
import { TbReportAnalytics, TbTargetArrow } from "react-icons/tb";
import { HiOutlineSparkles, HiOutlineAcademicCap } from "react-icons/hi2";
import {
  getThisMonthDateRange,
  getFormattedDateString,
} from "../Common/Validation";
import { CommonMessage } from "../Common/CommonMessage";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import moment from "moment";
import { useSelector } from "react-redux";
import CommonSelectField from "../Common/CommonSelectField";

const USER_PROGRESS_BAR_COLOR = "rgb(2, 132, 199)";

const REGION_PALETTE = [
  "#0284c7",
  "#4f46e5",
  "#ea580c",
  "#10b981",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#f59e0b",
];

const INITIAL_REGIONAL_BUCKET = {
  total: 0,
  user_leads_counts: [],
};

const INITIAL_FOLLOWUP_BUCKET = {
  total_followups: 0,
  follow_up_handled: 0,
  follow_up_unhandled: 0,
  user_leads_counts: [],
};

const formatCount = (val) =>
  Math.round(Number(val) || 0).toLocaleString("en-IN");

const stripDivNum = (title) =>
  String(title || "")
    .replace(/^\s*\d+\.\s*/, "")
    .trim();

const normalizeFilterId = (val) => {
  if (val === null || val === undefined) return "";
  const trimmed = String(val).trim();
  return trimmed && trimmed.toLowerCase() !== "all" ? trimmed : "";
};

const isRegHub = (reg) => {
  if (!reg) return false;
  const regId = String(reg.region_id ?? reg.id ?? "");
  const regName = String(reg.region || reg.region_name || "")
    .toLowerCase()
    .trim();
  return regId === "3" || regName === "hub";
};

const getRegionBranchLabel = (name, id) => {
  const code = String(id || name || "").toUpperCase();
  if (code.includes("HUB")) return "Hub";
  if (code.includes("CHN")) return "Chennai";
  if (code.includes("BNG")) return "Bangalore";
  return "Branch";
};

const splitUserLabel = (rawName, rawId) => {
  const text = String(rawName || "").trim();
  const sepIdx = text.indexOf(" - ");
  if (sepIdx > 0) {
    return {
      code: text.slice(0, sepIdx).trim(),
      name: text.slice(sepIdx + 3).trim(),
    };
  }
  return {
    code: rawId && String(rawId) !== text ? String(rawId) : "-",
    name: text || "-",
  };
};

const formatUserEntry = (u, { isFollowup = false } = {}) => {
  const userCode = String(u.view_user_id || u.user_id || "").trim();
  const rawUserName = String(u.user_name || "").trim();
  const displayName =
    userCode && rawUserName
      ? `${userCode} - ${rawUserName}`
      : rawUserName || userCode || "Unassigned";

  const count = isFollowup
    ? Number(u.total_followups) || 0
    : Number(u.leads_count ?? u.customer_count ?? u.count) || 0;

  return {
    id: u.user_id || u.view_user_id || displayName,
    viewUserId: userCode,
    name: displayName,
    count,
    handled: isFollowup ? Number(u.follow_up_handled) || 0 : 0,
    unhandled: isFollowup ? Number(u.follow_up_unhandled) || 0 : 0,
  };
};

/**
 * Normalizes backend region_name / null-region rows and filters empty placeholder
 * null entries while keeping any real unassigned records if count > 0.
 */
const sanitizeApiRegions = (regionsList = [], { isFollowup = false } = {}) => {
  if (!Array.isArray(regionsList)) return [];
  return regionsList
    .map((reg) => {
      if (!reg) return null;
      const isNullReg =
        reg.region_id == null && !reg.region_name && !reg.region;
      const regTotal = isFollowup
        ? Number(reg.total_followups) || 0
        : Number(reg.total ?? reg.total_count) || 0;

      const cleanBranches = (reg.branches || [])
        .map((br) => {
          if (!br) return null;
          const isNullBr = br.branch_id == null && !br.branch_name && !br.name;
          const brTotal = isFollowup
            ? Number(br.total_followups) || 0
            : Number(br.leads_count ?? br.total_count) || 0;

          const cleanUsers = (br.users || []).filter((u) => {
            if (!u) return false;
            const hasIdentity = Boolean(
              u.user_id || u.view_user_id || u.user_name,
            );
            const uCnt = isFollowup
              ? Number(u.total_followups) || 0
              : Number(u.leads_count ?? u.customer_count ?? u.count) || 0;
            return hasIdentity || uCnt > 0;
          });

          if (isNullBr && brTotal === 0 && cleanUsers.length === 0) return null;
          return {
            ...br,
            branch_name: br.branch_name || br.name || "Unassigned",
            users: cleanUsers,
          };
        })
        .filter(Boolean);

      if (isNullReg && regTotal === 0 && cleanBranches.length === 0) {
        return null;
      }

      return {
        ...reg,
        region_name: reg.region_name || reg.region || "Unassigned",
        branches: cleanBranches,
      };
    })
    .filter(Boolean);
};

/**
 * Shared 4-Tier Restricted / 3-State Admin Regional Card Builder
 * Matches AdmissionReport.jsx card rules across Leads, Joinings & Follow-ups.
 */
const buildPreSalesRegionalCardsData = ({
  rawGlobalRegions = [],
  rawFilteredRegions = [],
  globalTotalCount = 0,
  filteredTotalCount = 0,
  selectedRegionId,
  selectedBranchId,
  selectedUserId = [],
  hasAllRegionsPermission = false,
  counselorUsers = [],
  downlineUsers = [],
  viewUserId = "",
  isFollowup = false,
  overallColor = "#4f46e5",
}) => {
  const sanitizedGlobal = sanitizeApiRegions(rawGlobalRegions, { isFollowup });
  const sanitizedFiltered = sanitizeApiRegions(rawFilteredRegions, {
    isFollowup,
  });
  const apiRegions =
    sanitizedGlobal.length > 0 ? sanitizedGlobal : sanitizedFiltered;

  const activeRegionId =
    selectedRegionId !== null &&
    selectedRegionId !== undefined &&
    selectedRegionId !== "" &&
    selectedRegionId !== "null"
      ? selectedRegionId
      : null;

  const activeBranchId =
    selectedBranchId !== null &&
    selectedBranchId !== undefined &&
    selectedBranchId !== "" &&
    selectedBranchId !== "null"
      ? selectedBranchId
      : null;

  const getRegTotalVal = (reg) =>
    isFollowup
      ? Number(reg.total_followups) || 0
      : Number(reg.total ?? reg.total_count) || 0;

  const getBranchTotalVal = (br) =>
    isFollowup
      ? Number(br.total_followups) || 0
      : Number(br.leads_count ?? br.total_count) || 0;

  // Overall Card across all regions
  const allUsersMap = {};
  let calculatedTotal = 0;
  let overallHandled = 0;
  let overallUnhandled = 0;

  apiRegions.forEach((reg) => {
    let calculatedRegTotal = 0;
    (reg.branches || []).forEach((br) => {
      (br.users || []).forEach((u) => {
        const entry = formatUserEntry(u, { isFollowup });
        const key = entry.viewUserId || entry.id || entry.name;
        calculatedRegTotal += entry.count;

        if (!allUsersMap[key]) {
          allUsersMap[key] = { ...entry, id: key };
        } else {
          allUsersMap[key].count += entry.count;
          allUsersMap[key].handled += entry.handled;
          allUsersMap[key].unhandled += entry.unhandled;
        }
      });
    });
    calculatedTotal += getRegTotalVal(reg) || calculatedRegTotal || 0;
    if (isFollowup) {
      overallHandled += Number(reg.follow_up_handled) || 0;
      overallUnhandled += Number(reg.follow_up_unhandled) || 0;
    }
  });

  const overallTotal =
    sanitizedGlobal.length > 0
      ? Number(globalTotalCount) || calculatedTotal || 0
      : Number(filteredTotalCount) || calculatedTotal || 0;

  const overallUsers = Object.values(allUsersMap).sort(
    (a, b) => b.count - a.count,
  );

  const overallCard = {
    id: "overall",
    title: "1. OVERALL",
    totalCount: overallTotal,
    handledCount: overallHandled,
    unhandledCount: overallUnhandled,
    rateLabel: "TOTAL",
    color: overallColor,
    users: overallUsers,
  };

  const buildRegionCard = (
    reg,
    cardIndex,
    paletteIdx = 0,
    customRateLabel = null,
  ) => {
    const regUsersMap = {};
    let calculatedRegTotal = 0;
    let calcHandled = 0;
    let calcUnhandled = 0;

    (reg.branches || []).forEach((br) => {
      (br.users || []).forEach((u) => {
        const entry = formatUserEntry(u, { isFollowup });
        const key = entry.viewUserId || entry.id || entry.name;
        calculatedRegTotal += entry.count;
        calcHandled += entry.handled;
        calcUnhandled += entry.unhandled;

        if (!regUsersMap[key]) {
          regUsersMap[key] = { ...entry, id: key };
        } else {
          regUsersMap[key].count += entry.count;
          regUsersMap[key].handled += entry.handled;
          regUsersMap[key].unhandled += entry.unhandled;
        }
      });
    });

    const regUsers = Object.values(regUsersMap).sort(
      (a, b) => b.count - a.count,
    );
    const regName = reg.region || reg.region_name || "Region";
    const regCount = getRegTotalVal(reg) || calculatedRegTotal || 0;
    const pct =
      overallTotal > 0 ? ((regCount / overallTotal) * 100).toFixed(1) : "0.0";

    return {
      id: `region-${reg.region_id ?? cardIndex}`,
      regionId: reg.region_id ?? reg.id,
      regionName: regName,
      title: `${cardIndex}. ${String(regName).toUpperCase()}`,
      totalCount: regCount,
      handledCount: isFollowup
        ? Number(reg.follow_up_handled ?? calcHandled) || 0
        : 0,
      unhandledCount: isFollowup
        ? Number(reg.follow_up_unhandled ?? calcUnhandled) || 0
        : 0,
      rateLabel:
        customRateLabel !== null ? customRateLabel : `${pct}% In ${regName}`,
      color: REGION_PALETTE[paletteIdx % REGION_PALETTE.length],
      users: regUsers,
    };
  };

  const buildBranchCard = (
    br,
    cardIndex,
    paletteIdx = 0,
    baseTotal = overallTotal,
    regName = "",
    options = {},
  ) => {
    const brUsers = (br.users || [])
      .map((u) => formatUserEntry(u, { isFollowup }))
      .sort((a, b) => b.count - a.count);

    const calculatedBrTotal = brUsers.reduce((sum, u) => sum + u.count, 0);
    const calcHandled = brUsers.reduce((sum, u) => sum + u.handled, 0);
    const calcUnhandled = brUsers.reduce((sum, u) => sum + u.unhandled, 0);
    const brName = br.branch_name || br.name || "Branch";
    const brCount = getBranchTotalVal(br) || calculatedBrTotal || 0;
    const targetBase = baseTotal > 0 ? baseTotal : overallTotal;
    const pct =
      targetBase > 0 ? ((brCount / targetBase) * 100).toFixed(1) : "0.0";
    const branchNameUpper = String(brName).toUpperCase();
    const cardTitle = options.customTitle
      ? `${cardIndex}. ${options.customTitle}`
      : `${cardIndex}. ${branchNameUpper}`;
    const rateLabel =
      options.useOfRegionLabel && regName
        ? `${pct}% of ${regName}`
        : `${pct}% In ${brName}`;

    return {
      id: `branch-${br.branch_id ?? cardIndex}`,
      branchId: br.branch_id ?? br.id,
      branchName: brName,
      title: cardTitle,
      totalCount: brCount,
      handledCount: isFollowup
        ? Number(br.follow_up_handled ?? calcHandled) || 0
        : 0,
      unhandledCount: isFollowup
        ? Number(br.follow_up_unhandled ?? calcUnhandled) || 0
        : 0,
      rateLabel,
      color: REGION_PALETTE[paletteIdx % REGION_PALETTE.length],
      users: brUsers,
    };
  };

  const matchRegionFromList = (list, targetId) =>
    targetId
      ? list.find(
          (r) =>
            String(r.region_id) === String(targetId) ||
            String(r.id) === String(targetId) ||
            String(r.region || r.region_name || "")
              .toLowerCase()
              .trim() === String(targetId).toLowerCase().trim(),
        )
      : null;

  // Restricted Users (!hasAllRegionsPermission): 4-Tier Role Layout
  if (!hasAllRegionsPermission) {
    const allUsersRegions = sanitizedGlobal;
    const downlinerRegions = sanitizedFiltered;
    const effectiveRegionPool =
      allUsersRegions.length > 0 ? allUsersRegions : downlinerRegions;

    const matchReg = (list) =>
      matchRegionFromList(list, activeRegionId) || list[0];

    const regionForAllUsers = matchReg(effectiveRegionPool);
    const regionForDownliners = matchReg(downlinerRegions);
    const isSingleUserScope =
      selectedUserId.length === 0 &&
      (counselorUsers?.length > 0
        ? counselorUsers.length
        : downlineUsers?.length || 0) <= 1;

    const cards = [];
    let regCardTotal = overallTotal;
    let regCardUsersCount = 0;

    if (regionForAllUsers) {
      const regCard = buildRegionCard(regionForAllUsers, 1, 0, "REGION TOTAL");
      const regDisplayUpper = String(
        regionForAllUsers.region || regionForAllUsers.region_name || "",
      ).toUpperCase();
      if (isSingleUserScope) {
        regCard.title = `1. ${regDisplayUpper} PEER RANKING`;
      }
      regCardTotal = regCard.totalCount;
      regCardUsersCount = regCard.users?.length || 0;
      cards.push(regCard);
    }

    const activeUsersPool =
      selectedUserId.length > 0
        ? (counselorUsers || []).filter((u) =>
            selectedUserId.some(
              (id) =>
                String(id) === String(u.user_id) ||
                String(id) === String(u.view_user_id),
            ),
          )
        : counselorUsers?.length > 0
          ? counselorUsers
          : downlineUsers;

    const allowedKeys = [];
    (selectedUserId.length > 0 ? selectedUserId : []).forEach((id) =>
      allowedKeys.push(String(id).trim().toUpperCase()),
    );
    (activeUsersPool || []).forEach((u) => {
      if (u?.user_id) allowedKeys.push(String(u.user_id).trim().toUpperCase());
      if (u?.view_user_id)
        allowedKeys.push(String(u.view_user_id).trim().toUpperCase());
      if (u?.id) allowedKeys.push(String(u.id).trim().toUpperCase());
    });
    if (allowedKeys.length === 0 && viewUserId) {
      allowedKeys.push(String(viewUserId).trim().toUpperCase());
    }
    const allowedSet = new Set(allowedKeys.filter(Boolean));

    let rawDownlinerBranches = [];
    if (isSingleUserScope && regionForAllUsers?.branches) {
      rawDownlinerBranches = (regionForAllUsers.branches || []).filter((br) =>
        (br.users || []).some(
          (u) =>
            allowedSet.has(
              String(u.user_id || "")
                .trim()
                .toUpperCase(),
            ) ||
            allowedSet.has(
              String(u.view_user_id || "")
                .trim()
                .toUpperCase(),
            ),
        ),
      );
    } else if (regionForDownliners?.branches?.length > 0) {
      rawDownlinerBranches = regionForDownliners.branches;
    } else if (regionForAllUsers?.branches) {
      rawDownlinerBranches = (regionForAllUsers.branches || [])
        .map((br) => {
          const matchedUsers = (br.users || []).filter(
            (u) =>
              allowedSet.has(
                String(u.user_id || "")
                  .trim()
                  .toUpperCase(),
              ) ||
              allowedSet.has(
                String(u.view_user_id || "")
                  .trim()
                  .toUpperCase(),
              ),
          );
          if (matchedUsers.length === 0) return null;
          if (isFollowup) {
            const brTotal = matchedUsers.reduce(
              (sum, u) => sum + (Number(u.total_followups) || 0),
              0,
            );
            const brHandled = matchedUsers.reduce(
              (sum, u) => sum + (Number(u.follow_up_handled) || 0),
              0,
            );
            const brUnhandled = matchedUsers.reduce(
              (sum, u) => sum + (Number(u.follow_up_unhandled) || 0),
              0,
            );
            return {
              ...br,
              total_followups: brTotal,
              follow_up_handled: brHandled,
              follow_up_unhandled: brUnhandled,
              users: matchedUsers,
            };
          }
          const brTotal = matchedUsers.reduce(
            (sum, u) =>
              sum + (Number(u.leads_count ?? u.customer_count ?? u.count) || 0),
            0,
          );
          return {
            ...br,
            leads_count: brTotal,
            total_count: brTotal,
            users: matchedUsers,
          };
        })
        .filter(Boolean);
    }

    const matchingBranches = activeBranchId
      ? rawDownlinerBranches.filter(
          (b) =>
            String(b.branch_id ?? b.id) === String(activeBranchId) ||
            String(b.branch_name || b.name || "")
              .toLowerCase()
              .trim() === String(activeBranchId).toLowerCase().trim(),
        )
      : rawDownlinerBranches;

    const regDisplayName =
      regionForAllUsers?.region ||
      regionForAllUsers?.region_name ||
      regionForDownliners?.region ||
      regionForDownliners?.region_name ||
      "";

    const isSingleBranchHub =
      isRegHub(regionForAllUsers || regionForDownliners) &&
      matchingBranches.length <= 1;

    if (!(isSingleUserScope && isSingleBranchHub)) {
      const isTeamLeadSingleBranch =
        !isSingleUserScope && matchingBranches.length === 1;

      matchingBranches.forEach((br, bIdx) => {
        if (
          isSingleBranchHub &&
          (br.users?.length || 0) >= regCardUsersCount &&
          regCardUsersCount > 0
        ) {
          return;
        }

        const brNameUpper = String(
          br.branch_name || br.name || "",
        ).toUpperCase();
        const showFilteredSuffix = selectedUserId.length > 0;
        const showMyTeamSuffix =
          !showFilteredSuffix &&
          isTeamLeadSingleBranch &&
          ((br.users?.length || 0) < regCardUsersCount || isSingleBranchHub);

        cards.push(
          buildBranchCard(
            br,
            cards.length + 1,
            bIdx + 1,
            regCardTotal > 0 ? regCardTotal : overallTotal,
            regDisplayName,
            {
              customTitle: showFilteredSuffix
                ? `${brNameUpper} (FILTERED)`
                : showMyTeamSuffix
                  ? `${brNameUpper} (MY TEAM)`
                  : null,
              useOfRegionLabel: true,
            },
          ),
        );
      });
    }

    return cards;
  }

  // State 3: Branch selected (All-Regions Admin)
  if (activeBranchId) {
    let selectedReg = activeRegionId
      ? matchRegionFromList(apiRegions, activeRegionId)
      : null;
    if (!selectedReg) {
      selectedReg = apiRegions.find((r) =>
        (r.branches || []).some(
          (b) =>
            String(b.branch_id ?? b.id) === String(activeBranchId) ||
            String(b.branch_name || b.name || "")
              .toLowerCase()
              .trim() === String(activeBranchId).toLowerCase().trim(),
        ),
      );
    }
    if (!selectedReg) selectedReg = apiRegions[0];
    if (!selectedReg) return [overallCard];

    if (isRegHub(selectedReg)) {
      return [overallCard, buildRegionCard(selectedReg, 2, 0)];
    }

    const regionCard = buildRegionCard(selectedReg, 1, 0);
    const selectedBranch =
      (selectedReg.branches || []).find(
        (b) =>
          String(b.branch_id ?? b.id) === String(activeBranchId) ||
          String(b.branch_name || b.name || "")
            .toLowerCase()
            .trim() === String(activeBranchId).toLowerCase().trim(),
      ) || (selectedReg.branches || [])[0];

    if (selectedBranch) {
      return [regionCard, buildBranchCard(selectedBranch, 2, 1)];
    }
    return [regionCard];
  }

  // State 2: Region selected -> Overall + Selected Region + Branches
  if (activeRegionId) {
    const selectedReg =
      matchRegionFromList(apiRegions, activeRegionId) || apiRegions[0];
    if (!selectedReg) return [overallCard];

    const regionCard = buildRegionCard(selectedReg, 2, 0);
    if (isRegHub(selectedReg)) {
      return [overallCard, regionCard];
    }

    const validBranches = (selectedReg.branches || []).filter(
      (br) =>
        String(br.branch_name || br.name || "")
          .toLowerCase()
          .trim() !== "virtual",
    );

    const branchCards = validBranches.map((br, bIdx) =>
      buildBranchCard(br, bIdx + 3, bIdx + 1),
    );

    return [overallCard, regionCard, ...branchCards];
  }

  // State 1: All Regions -> Overall + HUB + Chennai + Bangalore
  const PREFERRED_REGION_ORDER = ["hub", "chennai", "bangalore"];
  const sortedRegions = [...apiRegions].sort((a, b) => {
    const nameA = String(a.region || a.region_name || "")
      .toLowerCase()
      .trim();
    const nameB = String(b.region || b.region_name || "")
      .toLowerCase()
      .trim();
    const idxA = PREFERRED_REGION_ORDER.indexOf(nameA);
    const idxB = PREFERRED_REGION_ORDER.indexOf(nameB);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return nameA.localeCompare(nameB);
  });

  const regionCards = sortedRegions.map((reg, idx) =>
    buildRegionCard(reg, idx + 2, idx),
  );

  return [overallCard, ...regionCards];
};

/**
 * Shared Dynamic Section Title / Badge Builder matching AdmissionReport.jsx
 */
const resolveRegionalHeaderMeta = ({
  metricTitle,
  hasAllRegionsPermission,
  selectedRegionId,
  selectedBranchId,
  selectedUserId,
  counselorUsers,
  downlineUsers,
}) => {
  const isSelectedRegHub =
    selectedRegionId == 3 || String(selectedRegionId).toLowerCase() === "hub";
  const isSingleUserScope =
    !hasAllRegionsPermission &&
    selectedUserId.length === 0 &&
    (counselorUsers?.length > 0
      ? counselorUsers.length
      : downlineUsers?.length || 0) <= 1;

  const sectionTitle = !hasAllRegionsPermission
    ? isSingleUserScope
      ? `${metricTitle} Summary & Peer Standing`
      : isSelectedRegHub
        ? `${metricTitle} Summary & Regional Distribution`
        : `Branch-Wise ${metricTitle} Summary`
    : selectedBranchId && !isSelectedRegHub
      ? `${metricTitle} Summary`
      : selectedRegionId
        ? isSelectedRegHub
          ? `${metricTitle} Summary & Regional Distribution`
          : `Branch-Wise ${metricTitle} Summary`
        : `${metricTitle} Summary & Regional Distribution`;

  const badgeText = !hasAllRegionsPermission
    ? isSingleUserScope
      ? isSelectedRegHub
        ? "Region Peer Ranking"
        : "Region & Branch Peers"
      : "Region & Branch Divisions"
    : selectedBranchId && !isSelectedRegHub
      ? "Region & Branch Divisions"
      : selectedRegionId
        ? isSelectedRegHub
          ? "Overall & Regional Divisions"
          : "Overall & Branch Divisions"
        : "Overall & Regional Divisions";

  return { sectionTitle, badgeText, isSelectedRegHub };
};

/**
 * Reusable Regional / Branch & User Distribution Card Grid
 * Matches AdmissionReport.jsx visual design pixel-for-pixel.
 */
function PreSalesRegionalSection({
  title,
  icon,
  badgeText,
  badgeStyle,
  cards = [],
  emptyText = "No user records found",
  progressBarColor = USER_PROGRESS_BAR_COLOR,
  highlightUserId = "",
  metricNoun = "Leads",
  isFollowup = false,
  marginTop = 28,
}) {
  return (
    <>
      <div className="presales_section_header" style={{ marginTop }}>
        <h2 className="presales_section_title">
          {icon} {title}
        </h2>
        <span className="presales_section_title_badge" style={badgeStyle}>
          {badgeText}
        </span>
      </div>

      <div className="presales_funnel_container">
        <Row gutter={[16, 16]}>
          {cards.map((card) => {
            const maxCount = card.users?.[0]?.count || 1;
            const cardColor = card.color || "#4f46e5";

            return (
              <Col xs={24} sm={12} lg={6} key={card.id}>
                <div
                  className="presales_funnel_step"
                  style={{
                    height: 310,
                    minHeight: 310,
                    padding: "14px 12px",
                    display: "flex",
                    flexDirection: "column",
                    cursor: "default",
                  }}
                >
                  <div
                    className="presales_funnel_step_header"
                    style={{ flexShrink: 0 }}
                  >
                    <p
                      className="presales_funnel_step_label"
                      title={card.title}
                    >
                      {card.title}
                    </p>
                    <div className="presales_funnel_count_row">
                      <span className="presales_funnel_step_count">
                        {formatCount(card.totalCount)}
                      </span>
                      {card.id.startsWith("overall") ||
                      card.rateLabel === "REGION TOTAL" ? (
                        <span
                          style={{
                            fontSize: "10px",
                            fontWeight: 600,
                            color: "#64748b",
                            textTransform: "uppercase",
                            letterSpacing: "0.3px",
                          }}
                        >
                          {card.rateLabel === "REGION TOTAL"
                            ? "REGION TOTAL"
                            : "TOTAL"}
                        </span>
                      ) : (
                        <span
                          className="presales_funnel_step_rate"
                          style={{
                            color: cardColor,
                            fontWeight: 700,
                            fontSize: "10.5px",
                          }}
                        >
                          {card.rateLabel}
                        </span>
                      )}
                    </div>

                    {isFollowup && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          marginTop: 5,
                          fontSize: "10px",
                          fontWeight: 600,
                        }}
                      >
                        <span
                          style={{
                            color: "#059669",
                            background: "#ecfdf5",
                            border: "1px solid #a7f3d0",
                            padding: "1px 6px",
                            borderRadius: 999,
                          }}
                        >
                          Handled: {formatCount(card.handledCount)}
                        </span>
                        <span
                          style={{
                            color: "#e11d48",
                            background: "#fff1f2",
                            border: "1px solid #fecdd3",
                            padding: "1px 6px",
                            borderRadius: 999,
                          }}
                        >
                          Pending: {formatCount(card.unhandledCount)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div
                    className="presales_funnel_subitems admission_subitems_scroll"
                    style={{
                      flex: 1,
                      minHeight: 0,
                      overflowY: "auto",
                      paddingRight: 4,
                      marginTop: 8,
                      borderTop: "1px solid #eef2f6",
                    }}
                  >
                    {card.users.length === 0 ? (
                      <div
                        style={{
                          textAlign: "center",
                          padding: "24px 8px",
                          fontSize: "11px",
                          color: "#94a3b8",
                        }}
                      >
                        {emptyText}
                      </div>
                    ) : (
                      card.users.map((user, idx) => {
                        const percentOfMax = Math.min(
                          100,
                          Math.round((user.count / maxCount) * 100),
                        );
                        const isHighlightedUser = Boolean(
                          highlightUserId &&
                          (String(user.viewUserId || "").toUpperCase() ===
                            highlightUserId ||
                            String(user.id || "").toUpperCase() ===
                              highlightUserId ||
                            String(user.name || "")
                              .toUpperCase()
                              .startsWith(`${highlightUserId} -`)),
                        );

                        const tooltipTitle = isFollowup
                          ? `${user.name}: ${formatCount(user.count)} Follow-ups (Handled: ${formatCount(user.handled)}, Pending: ${formatCount(user.unhandled)})`
                          : `${user.name}: ${formatCount(user.count)} ${metricNoun}`;

                        return (
                          <div
                            key={user.id || idx}
                            className="presales_funnel_subitem"
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 4,
                              padding: "5px 8px",
                              ...(isHighlightedUser
                                ? {
                                    background: "#ecfdf5",
                                    border: "1px solid #a7f3d0",
                                    borderRadius: 6,
                                    marginBottom: 2,
                                  }
                                : {}),
                            }}
                            title={tooltipTitle}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                width: "100%",
                                gap: 6,
                              }}
                            >
                              <span className="presales_funnel_subitem_name">
                                <span
                                  className="presales_subitem_sno"
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    color: isHighlightedUser
                                      ? "#059669"
                                      : "#64748b",
                                    minWidth: 10,
                                    flexShrink: 0,
                                    lineHeight: "14px",
                                  }}
                                >
                                  {idx + 1}.
                                </span>
                                <span
                                  className="presales_subitem_text"
                                  style={
                                    isHighlightedUser
                                      ? { fontWeight: 700, color: "#065f46" }
                                      : undefined
                                  }
                                >
                                  {user.name}
                                </span>
                                {isHighlightedUser && (
                                  <span
                                    style={{
                                      marginLeft: 5,
                                      padding: "1px 5px",
                                      fontSize: "9.5px",
                                      fontWeight: 700,
                                      borderRadius: 999,
                                      background: "#d1fae5",
                                      color: "#065f46",
                                      flexShrink: 0,
                                    }}
                                  >
                                    You
                                  </span>
                                )}
                              </span>

                              {isFollowup ? (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    flexShrink: 0,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: "9.5px",
                                      fontWeight: 600,
                                      color: "#059669",
                                    }}
                                  >
                                    H:{user.handled}
                                  </span>
                                  <span
                                    style={{
                                      fontSize: "9.5px",
                                      fontWeight: 600,
                                      color:
                                        user.unhandled > 0
                                          ? "#e11d48"
                                          : "#94a3b8",
                                    }}
                                  >
                                    P:{user.unhandled}
                                  </span>
                                  <span className="presales_funnel_subitem_count">
                                    {formatCount(user.count)}
                                  </span>
                                </span>
                              ) : (
                                <span className="presales_funnel_subitem_count">
                                  {formatCount(user.count)}
                                </span>
                              )}
                            </div>

                            <div
                              style={{
                                height: 3,
                                background: "#f1f5f9",
                                borderRadius: 999,
                                overflow: "hidden",
                                width: "100%",
                              }}
                            >
                              <div
                                style={{
                                  height: "100%",
                                  width: `${percentOfMax}%`,
                                  background: progressBarColor,
                                  borderRadius: 999,
                                  transition: "width 0.3s ease",
                                }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
      </div>
    </>
  );
}

/**
 * Dedicated Off-Screen Print Component for Executive Pre-Sales PDF Report
 * Matches AdmissionPdfExportTemplate design: 800x1130 A4 pages & structured tables.
 */
function PreSalesPdfExportTemplate({
  reportData,
  leadsRegionalCards = [],
  joiningsRegionalCards = [],
  followupRegionalCards = [],
  selectedDates,
  selectedRegionId,
  selectedBranchId,
  regionOptions = [],
  filterBranchOptions = [],
  rates = {},
}) {
  const dateStartStr = selectedDates?.[0]
    ? moment(selectedDates[0]).format("DD MMM YYYY")
    : "";
  const dateEndStr = selectedDates?.[1]
    ? moment(selectedDates[1]).format("DD MMM YYYY")
    : "";
  const dateRangeDisplay =
    dateStartStr && dateEndStr
      ? `${dateStartStr} - ${dateEndStr}`
      : "Current Period";

  const isSelectedRegHub =
    selectedRegionId == 3 || String(selectedRegionId).toLowerCase() === "hub";
  const isBranchMode = Boolean(selectedRegionId && !isSelectedRegHub);

  const activeRegionVal = normalizeFilterId(selectedRegionId);
  const activeBranchVal = normalizeFilterId(selectedBranchId);
  const matchedRegionObj = activeRegionVal
    ? (regionOptions || []).find(
        (r) =>
          String(r?.id ?? r?.region_id ?? r?.value ?? "").trim() ===
            activeRegionVal ||
          String(r?.name ?? r?.region_name ?? r?.label ?? r?.region ?? "")
            .toLowerCase()
            .trim() === activeRegionVal.toLowerCase(),
      )
    : null;
  const pdfRegionLabel = activeRegionVal
    ? matchedRegionObj?.name ||
      matchedRegionObj?.region_name ||
      matchedRegionObj?.label ||
      matchedRegionObj?.region ||
      (selectedRegionId == 3 ? "Hub" : `Region ${selectedRegionId}`)
    : "All";

  const matchedBranchObj = activeBranchVal
    ? (filterBranchOptions || []).find(
        (b) =>
          String(b?.id ?? b?.branch_id ?? b?.value ?? "").trim() ===
            activeBranchVal ||
          String(b?.name ?? b?.branch_name ?? b?.label ?? "")
            .toLowerCase()
            .trim() === activeBranchVal.toLowerCase(),
      )
    : null;
  const pdfBranchLabel = activeBranchVal
    ? matchedBranchObj?.name ||
      matchedBranchObj?.branch_name ||
      matchedBranchObj?.label ||
      `Branch ${selectedBranchId}`
    : "All";

  const selectedRegionName = activeRegionVal ? pdfRegionLabel : "";
  const selectedBranchName = activeBranchVal ? pdfBranchLabel : "";

  const formatDivisionHeading = (rawTitle, cardId = "") => {
    const clean = stripDivNum(rawTitle);
    const isBranchCard = String(cardId || "").startsWith("branch-");
    if (isBranchCard && selectedRegionName) {
      return `${selectedRegionName.toUpperCase()} — ${clean}`;
    }
    return clean;
  };

  const PAGE_STYLE = {
    width: 800,
    height: 1130,
    padding: "32px 36px",
    background: "#ffffff",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    fontFamily:
      "'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    color: "#0f172a",
  };

  const renderPageHeader = (
    title,
    subtitle = null,
    accentColor = "#4f46e5",
  ) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        borderBottom: `2px solid ${accentColor}`,
        paddingBottom: 7,
        marginBottom: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
        <img
          src="/crm.png"
          alt="ACTE CRM"
          style={{
            width: 28,
            height: 28,
            objectFit: "contain",
            flexShrink: 0,
          }}
        />
        <div>
          <div
            style={{
              fontSize: 8.5,
              fontWeight: 800,
              color: "#1e3a8a",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              marginBottom: 1,
            }}
          >
            ACTE CRM Report
          </div>
          <h2
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 800,
              color: accentColor === "#0f172a" ? "#0f172a" : "#1e1b4b",
            }}
          >
            {title}
          </h2>
          {subtitle && (
            <div style={{ fontSize: 9.5, color: "#64748b", marginTop: 1 }}>
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <div
        style={{
          textAlign: "right",
          fontSize: 9.5,
          color: "#475569",
          lineHeight: 1.4,
        }}
      >
        <div style={{ fontWeight: 700, color: "#4f46e5" }}>
          {dateRangeDisplay}
        </div>
        <div style={{ fontSize: 10, color: "#64748b", marginTop: "2px" }}>
          Region: {pdfRegionLabel} &bull; Branch: {pdfBranchLabel}
        </div>
      </div>
    </div>
  );

  const renderPageFooter = (pageNum, totalPages) => (
    <div
      style={{
        borderTop: "1px solid #e2e8f0",
        paddingTop: 6,
        fontSize: 9,
        color: "#94a3b8",
        display: "flex",
        justifyContent: "space-between",
      }}
    >
      <span>ACTE CRM Pre-Sales Summary Report</span>
      <span>
        Page {pageNum} of {totalPages}
      </span>
    </div>
  );

  // Build Consolidated Master User Ledger combining Leads, Joinings & Follow-ups
  const userBranchMap = {};
  leadsRegionalCards
    .filter((c) => String(c.id || "").startsWith("branch-"))
    .forEach((c) => {
      const bName = stripDivNum(c.title);
      (c.users || []).forEach((u) => {
        const key = u.viewUserId || u.id || u.name;
        if (key && !userBranchMap[key]) userBranchMap[key] = bName;
      });
    });
  const hasBranchBreakdown = Object.keys(userBranchMap).length > 0;

  const masterUsersMap = {};
  const collectMetricIntoMaster = (cardsList, field) => {
    const brCards = cardsList.filter((c) =>
      String(c.id || "").startsWith("branch-"),
    );
    const regCards = cardsList.filter((c) =>
      String(c.id || "").startsWith("region-"),
    );
    const divCards =
      brCards.length > 0
        ? brCards
        : regCards.length > 0
          ? regCards
          : cardsList.filter((c) => String(c.id || "").startsWith("overall"));

    divCards.forEach((srcCard) => {
      (srcCard?.users || []).forEach((u) => {
        const key = u.viewUserId || u.id || u.name;
        if (!masterUsersMap[key]) {
          const parsed = splitUserLabel(u.name, u.viewUserId || u.id);
          masterUsersMap[key] = {
            id: key,
            view_user_id: parsed.code,
            user_name: parsed.name,
            divisionName:
              userBranchMap[key] || getRegionBranchLabel(u.name, parsed.code),
            leads: 0,
            joinings: 0,
            followups: 0,
            handled: 0,
            unhandled: 0,
          };
        }
        if (field === "followups") {
          masterUsersMap[key].followups += Number(u.count) || 0;
          masterUsersMap[key].handled += Number(u.handled) || 0;
          masterUsersMap[key].unhandled += Number(u.unhandled) || 0;
        } else {
          masterUsersMap[key][field] += Number(u.count) || 0;
        }
      });
    });
  };

  collectMetricIntoMaster(leadsRegionalCards, "leads");
  collectMetricIntoMaster(joiningsRegionalCards, "joinings");
  collectMetricIntoMaster(followupRegionalCards, "followups");

  const masterUsersList = Object.values(masterUsersMap).sort(
    (a, b) =>
      b.leads - a.leads || b.joinings - a.joinings || b.followups - a.followups,
  );

  const pagesList = [];

  // ---------------------------------------------------------------------------
  // PAGE 1: Executive Overview
  // ---------------------------------------------------------------------------
  const funnelOverviewRows = [
    {
      label: "Total Leads (All)",
      count: reportData.totalLeads,
      avg: `${reportData.avgTotalLeads ?? 0} / day`,
      share: "100.0% Inbound",
      color: "#4f46e5",
    },
    {
      label: "Picked from Live Leads",
      count: reportData.liveLeads,
      avg: `${reportData.avgLiveLeads ?? 0} / day`,
      share:
        reportData.totalLeads > 0
          ? `${((reportData.liveLeads / reportData.totalLeads) * 100).toFixed(1)}% of Total`
          : "0.0% of Total",
      color: "#059669",
    },
    {
      label: "Picked from Assigned Leads",
      count: reportData.assignedLeads,
      avg: `${reportData.avgAssignLeads ?? 0} / day`,
      share: `Awaiting: ${formatCount(reportData.awaitingLeads)} | Consigned: ${formatCount(reportData.consignedLeads)}`,
      color: "#0284c7",
    },
    {
      label: "Picked from Open Leads",
      count: reportData.openLeads,
      avg: `${reportData.avgOpenLeads ?? 0} / day`,
      share:
        reportData.totalLeads > 0
          ? `${((reportData.openLeads / reportData.totalLeads) * 100).toFixed(1)}% of Total`
          : "0.0% of Total",
      color: "#d97706",
    },
    {
      label: "Total Follow-ups",
      count: reportData.totalFollowups,
      avg: `${rates.followupHandledRate}% Handled`,
      share: `Handled: ${formatCount(reportData.handledFollowups)} | Pending: ${formatCount(reportData.unhandledFollowups)}`,
      color: "#7c3aed",
    },
    {
      label: "Joining Count (Enrollments)",
      count: reportData.joiningCount,
      avg: `${rates.conversionRate}% Net Conv.`,
      share: `${rates.joiningFromInterestedRate}% Win Rate`,
      color: "#059669",
    },
  ];

  pagesList.push(
    <div key="pdf-overview" className="accounts_pdf_page" style={PAGE_STYLE}>
      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "2px solid #4f46e5",
            paddingBottom: 9,
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <img
              src="/crm.png"
              alt="ACTE CRM"
              style={{
                width: 36,
                height: 36,
                objectFit: "contain",
                flexShrink: 0,
              }}
            />
            <div>
              <div
                style={{
                  fontSize: 9,
                  fontWeight: 800,
                  color: "#1e3a8a",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: 1,
                }}
              >
                ACTE CRM Report
              </div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 17,
                  fontWeight: 800,
                  color: "#1e1b4b",
                }}
              >
                PRE-SALES SUMMARY REPORT
              </h2>
              <div style={{ fontSize: 10.5, color: "#64748b", marginTop: 1 }}>
                Executive Lead Inflow, Qualification Funnel &amp; Follow-up
                Summary
              </div>
            </div>
          </div>
          <div
            style={{
              textAlign: "right",
              fontSize: 10.5,
              color: "#475569",
              lineHeight: 1.4,
            }}
          >
            <div style={{ fontWeight: 700, color: "#4f46e5" }}>
              {dateRangeDisplay}
            </div>
            <div style={{ fontSize: 10, color: "#64748b", marginTop: "2px" }}>
              Region: {pdfRegionLabel} &bull; Branch: {pdfBranchLabel}
            </div>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 6,
            marginBottom: 13,
          }}
        >
          {[
            {
              label: "TOTAL LEADS",
              val: formatCount(reportData.totalLeads),
              color: "#4f46e5",
              bg: "#f5f3ff",
            },
            {
              label: "TOTAL JOININGS",
              val: formatCount(reportData.joiningCount),
              color: "#059669",
              bg: "#ecfdf5",
            },
            {
              label: "NET CONVERSION",
              val: `${rates.conversionRate}%`,
              color: "#0284c7",
              bg: "#f0f9ff",
            },
            {
              label: "FOLLOW-UP HANDLED",
              val: `${rates.followupHandledRate}%`,
              color: "#7c3aed",
              bg: "#faf5ff",
            },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                background: k.bg,
                padding: "7px 9px",
                borderRadius: 6,
                border: "1px solid #e2e8f0",
              }}
            >
              <div
                style={{
                  fontSize: 8,
                  fontWeight: 700,
                  color: "#475569",
                  whiteSpace: "nowrap",
                }}
              >
                {k.label}
              </div>
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 800,
                  color: k.color,
                  marginTop: 2,
                  whiteSpace: "nowrap",
                }}
              >
                {k.val}
              </div>
            </div>
          ))}
        </div>

        {/* Table 1: Lead Inflow & Funnel Summary */}
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          Pre-Sales Performance Overview
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9,
            tableLayout: "fixed",
            marginBottom: 16,
          }}
        >
          <thead>
            <tr style={{ background: "#1e1b4b", color: "#ffffff" }}>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "36%" }}
              >
                Metric Category
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
              >
                Count
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "20%",
                }}
              >
                Daily Avg / Rate
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "28%" }}
              >
                Breakdown / Benchmark
              </th>
            </tr>
          </thead>
          <tbody>
            {funnelOverviewRows.map((row, idx) => (
              <tr
                key={row.label}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "6px 6px", fontWeight: 700 }}>
                  {row.label}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "right",
                    color: row.color,
                    fontWeight: 700,
                  }}
                >
                  {formatCount(row.count)}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "center",
                    color: "#475569",
                  }}
                >
                  {row.avg}
                </td>
                <td style={{ padding: "6px 6px", color: "#475569" }}>
                  {row.share}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Table 2: Consolidated Division Summary (Leads, Joinings & Follow-ups) */}
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          {isBranchMode
            ? `Branch Totals Summary — ${selectedRegionName}${selectedBranchName ? ` (${selectedBranchName})` : ""}`
            : "Region Totals Summary (Leads, Joinings & Follow-ups)"}
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9,
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr style={{ background: "#4338ca", color: "#ffffff" }}>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "24%" }}
              >
                {isBranchMode ? "Region / Branch" : "Region Name"}
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "14%" }}
              >
                Leads
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "14%" }}
              >
                Joinings
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
              >
                Follow-ups
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
              >
                Handled F/U
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
              >
                Pending F/U
              </th>
            </tr>
          </thead>
          <tbody>
            {leadsRegionalCards.map((card, idx) => {
              const isOverall =
                String(card.id || "").startsWith("overall") ||
                (Boolean(selectedBranchId) &&
                  String(card.id || "").startsWith("region-"));
              const joinMatch = joiningsRegionalCards.find(
                (jc) => jc.id === card.id,
              );
              const fupMatch = followupRegionalCards.find(
                (fc) => fc.id === card.id,
              );
              return (
                <tr
                  key={card.id || idx}
                  style={{
                    background: isOverall
                      ? "#f5f3ff"
                      : idx % 2 === 0
                        ? "#ffffff"
                        : "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                    fontWeight: isOverall ? 700 : 400,
                  }}
                >
                  <td
                    style={{
                      padding: "5px 6px",
                      fontWeight: 700,
                      color: isOverall ? "#4338ca" : "#0f172a",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {stripDivNum(card.title)}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "right",
                      color: "#4f46e5",
                      fontWeight: 700,
                    }}
                  >
                    {formatCount(card.totalCount)}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "right",
                      color: "#059669",
                      fontWeight: 700,
                    }}
                  >
                    {formatCount(joinMatch?.totalCount)}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "right",
                      color: "#0284c7",
                      fontWeight: 700,
                    }}
                  >
                    {formatCount(fupMatch?.totalCount)}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "right",
                      color: "#059669",
                    }}
                  >
                    {formatCount(fupMatch?.handledCount)}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "right",
                      color: "#e11d48",
                    }}
                  >
                    {formatCount(fupMatch?.unhandledCount)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>,
  );

  // Shared helper for dynamically paginated Region/Branch + User PDF pages
  const appendRegionalDistributionPdfPages = ({
    secNumber,
    secTitle,
    cardsData,
    metricLabel,
    accentColor = "#4f46e5",
    isFollowup = false,
  }) => {
    const brCards = cardsData.filter((c) =>
      String(c.id || "").startsWith("branch-"),
    );
    const regCards = cardsData.filter((c) =>
      String(c.id || "").startsWith("region-"),
    );
    const divCards =
      brCards.length > 0
        ? brCards
        : regCards.length > 0
          ? regCards
          : cardsData.filter((c) => String(c.id || "").startsWith("overall"));

    const summaryTableHeight = 62 + cardsData.length * 24;
    const MAX_PAGE_CONTENT_H = 920;
    const ROW_H = 22.5;
    const TABLE_OVERHEAD = 76;

    const sectionPages = [{ showSummary: true, blocks: [] }];
    let currentPage = sectionPages[0];
    let usedH = summaryTableHeight;

    const pushNewPage = () => {
      const next = { showSummary: false, blocks: [] };
      sectionPages.push(next);
      currentPage = next;
      usedH = 0;
    };

    divCards.forEach((divCard, divIdx) => {
      const cleanDivName = stripDivNum(divCard.title);
      const tableHeading = formatDivisionHeading(divCard.title, divCard.id);
      const divTotal = Math.round(Number(divCard.totalCount || 0));
      const divHandled = Math.round(Number(divCard.handledCount || 0));
      const divUnhandled = Math.round(Number(divCard.unhandledCount || 0));
      const divUsers = divCard.users || [];

      if (divUsers.length === 0) {
        const emptyH = 112;
        if (usedH > 0 && usedH + emptyH > MAX_PAGE_CONTENT_H) pushNewPage();
        currentPage.blocks.push({
          key: `ps-sec${secNumber}-${divCard.id || divIdx}-empty`,
          heading: tableHeading,
          cleanDivName,
          divTotal,
          divHandled,
          divUnhandled,
          rows: [],
          totalRowsCount: 0,
          startRank: 1,
          showGrandTotal: true,
        });
        usedH += emptyH;
        return;
      }

      const fullTableH = TABLE_OVERHEAD + divUsers.length * ROW_H;
      if (usedH > 0 && usedH + fullTableH > MAX_PAGE_CONTENT_H) {
        if (fullTableH <= MAX_PAGE_CONTENT_H) pushNewPage();
      }

      let cursor = 0;
      let chunkIdx = 0;
      while (cursor < divUsers.length) {
        const remainingH = MAX_PAGE_CONTENT_H - usedH;
        const maxRowsHere = Math.floor((remainingH - TABLE_OVERHEAD) / ROW_H);
        if (maxRowsHere < 6 && usedH > 0) {
          pushNewPage();
          continue;
        }
        const safeCap = Math.max(6, maxRowsHere);
        const slice = divUsers.slice(cursor, cursor + safeCap);
        const isLastSlice = cursor + slice.length >= divUsers.length;
        const hasMultipleParts = chunkIdx > 0 || !isLastSlice;

        currentPage.blocks.push({
          key: `ps-sec${secNumber}-${divCard.id || divIdx}-c${chunkIdx}`,
          heading: hasMultipleParts
            ? `${tableHeading} (Part ${chunkIdx + 1})`
            : tableHeading,
          cleanDivName,
          divTotal,
          divHandled,
          divUnhandled,
          rows: slice,
          totalRowsCount: divUsers.length,
          startRank: cursor + 1,
          showGrandTotal: isLastSlice,
        });

        usedH +=
          (isLastSlice ? TABLE_OVERHEAD : TABLE_OVERHEAD - 26) +
          slice.length * ROW_H;
        cursor += slice.length;
        chunkIdx += 1;

        if (!isLastSlice) pushNewPage();
      }
    });

    sectionPages.forEach((secPage, secPageIdx) => {
      const pageSuffix =
        sectionPages.length > 1
          ? ` (${secPageIdx + 1}/${sectionPages.length})`
          : "";
      pagesList.push(
        <div
          key={`pdf-sec${secNumber}-p${secPageIdx}`}
          className="accounts_pdf_page"
          style={PAGE_STYLE}
        >
          <div>
            {renderPageHeader(
              `${secNumber}. ${secTitle.toUpperCase()}${pageSuffix}`,
              secPageIdx === 0
                ? `${brCards.length > 0 ? "Branch" : "Region"} Totals & User-Level ${metricLabel} Breakdown`
                : `${secTitle} — Continued`,
              accentColor,
            )}

            {secPage.showSummary && (
              <>
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "#1e1b4b",
                    marginBottom: 6,
                  }}
                >
                  {brCards.length > 0
                    ? `Branch Summary — ${selectedRegionName || "Region"}`
                    : "Regional Distribution Summary"}
                </div>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 9.5,
                    tableLayout: "fixed",
                    marginBottom: 16,
                  }}
                >
                  <thead>
                    <tr style={{ background: accentColor, color: "#ffffff" }}>
                      <th
                        style={{
                          padding: "6px 6px",
                          textAlign: "left",
                          width: isFollowup ? "26%" : "28%",
                        }}
                      >
                        {brCards.length > 0 ? "Region / Branch" : "Region Name"}
                      </th>
                      <th
                        style={{
                          padding: "6px 6px",
                          textAlign: "right",
                          width: "14%",
                        }}
                      >
                        Total {metricLabel}
                      </th>
                      {isFollowup && (
                        <>
                          <th
                            style={{
                              padding: "6px 6px",
                              textAlign: "right",
                              width: "12%",
                            }}
                          >
                            Handled
                          </th>
                          <th
                            style={{
                              padding: "6px 6px",
                              textAlign: "right",
                              width: "12%",
                            }}
                          >
                            Pending
                          </th>
                        </>
                      )}
                      <th
                        style={{
                          padding: "6px 6px",
                          textAlign: "center",
                          width: "18%",
                        }}
                      >
                        Share / Rate
                      </th>
                      <th
                        style={{
                          padding: "6px 6px",
                          textAlign: "left",
                          width: isFollowup ? "18%" : "22%",
                        }}
                      >
                        Top Performer
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {cardsData.map((card, rIdx) => {
                      const isOverall =
                        String(card.id || "").startsWith("overall") ||
                        (Boolean(selectedBranchId) &&
                          String(card.id || "").startsWith("region-"));
                      const topUser = card.users?.[0] || null;
                      return (
                        <tr
                          key={card.id || rIdx}
                          style={{
                            background: isOverall
                              ? "#f5f3ff"
                              : rIdx % 2 === 0
                                ? "#ffffff"
                                : "#f8fafc",
                            borderBottom: "1px solid #e2e8f0",
                          }}
                        >
                          <td
                            style={{
                              padding: "5px 6px",
                              fontWeight: 700,
                              color: isOverall ? "#4338ca" : "#0f172a",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {stripDivNum(card.title)}
                          </td>
                          <td
                            style={{
                              padding: "5px 6px",
                              textAlign: "right",
                              color: accentColor,
                              fontWeight: 700,
                            }}
                          >
                            {formatCount(card.totalCount)}
                          </td>
                          {isFollowup && (
                            <>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#059669",
                                  fontWeight: 600,
                                }}
                              >
                                {formatCount(card.handledCount)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#e11d48",
                                  fontWeight: 600,
                                }}
                              >
                                {formatCount(card.unhandledCount)}
                              </td>
                            </>
                          )}
                          <td
                            style={{
                              padding: "5px 6px",
                              textAlign: "center",
                              color: "#475569",
                            }}
                          >
                            {card.rateLabel || "-"}
                          </td>
                          <td
                            style={{
                              padding: "5px 6px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {topUser
                              ? `${topUser.name} (${formatCount(topUser.count)})`
                              : "-"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}

            {secPage.blocks.map((block, bIdx) => (
              <div
                key={block.key}
                style={{ marginTop: bIdx > 0 ? 14 : 0, marginBottom: 4 }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 10,
                    fontWeight: 700,
                    color: "#0f172a",
                    marginBottom: 5,
                  }}
                >
                  <span>
                    {block.heading} — {metricLabel} ({block.totalRowsCount}{" "}
                    Users)
                  </span>
                  <span style={{ color: accentColor, fontWeight: 800 }}>
                    Total: {formatCount(block.divTotal)}
                  </span>
                </div>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 9,
                    tableLayout: "fixed",
                  }}
                >
                  <thead>
                    <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "center",
                          width: "7%",
                        }}
                      >
                        Rank
                      </th>
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "left",
                          width: "13%",
                        }}
                      >
                        ID
                      </th>
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "left",
                          width: isFollowup ? "26%" : "36%",
                        }}
                      >
                        User Name
                      </th>
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "left",
                          width: "18%",
                        }}
                      >
                        {brCards.length > 0 ? "Branch" : "Region"}
                      </th>
                      {isFollowup ? (
                        <>
                          <th
                            style={{
                              padding: "5.5px 5px",
                              textAlign: "right",
                              width: "12%",
                            }}
                          >
                            Handled
                          </th>
                          <th
                            style={{
                              padding: "5.5px 5px",
                              textAlign: "right",
                              width: "12%",
                            }}
                          >
                            Pending
                          </th>
                        </>
                      ) : (
                        <th
                          style={{
                            padding: "5.5px 5px",
                            textAlign: "center",
                            width: "12%",
                          }}
                        >
                          Share
                        </th>
                      )}
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "right",
                          width: isFollowup ? "12%" : "14%",
                        }}
                      >
                        {isFollowup ? "Total" : metricLabel}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isFollowup ? 7 : 6}
                          style={{
                            padding: "12px 8px",
                            textAlign: "center",
                            color: "#94a3b8",
                          }}
                        >
                          No user records available for {block.cleanDivName}
                        </td>
                      </tr>
                    ) : (
                      block.rows.map((u, idx) => {
                        const parsed = splitUserLabel(
                          u.name,
                          u.viewUserId || u.id,
                        );
                        const cnt = Math.round(Number(u.count || 0));
                        const sharePct =
                          block.divTotal > 0
                            ? `${((cnt / block.divTotal) * 100).toFixed(1)}%`
                            : "0.0%";
                        return (
                          <tr
                            key={`${block.key}-${u.id || idx}`}
                            style={{
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            <td
                              style={{
                                padding: "4.5px 5px",
                                textAlign: "center",
                                color: "#64748b",
                                fontWeight: 600,
                              }}
                            >
                              {block.startRank + idx}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5px",
                                fontWeight: 700,
                                color: "#4f46e5",
                              }}
                            >
                              {parsed.code}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5px",
                                fontWeight: 600,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {parsed.name}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5px",
                                color: "#475569",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {block.cleanDivName}
                            </td>
                            {isFollowup ? (
                              <>
                                <td
                                  style={{
                                    padding: "4.5px 5px",
                                    textAlign: "right",
                                    color: "#059669",
                                    fontWeight: 600,
                                  }}
                                >
                                  {formatCount(u.handled)}
                                </td>
                                <td
                                  style={{
                                    padding: "4.5px 5px",
                                    textAlign: "right",
                                    color: "#e11d48",
                                    fontWeight: 600,
                                  }}
                                >
                                  {formatCount(u.unhandled)}
                                </td>
                              </>
                            ) : (
                              <td
                                style={{
                                  padding: "4.5px 5px",
                                  textAlign: "center",
                                  color: "#475569",
                                }}
                              >
                                {sharePct}
                              </td>
                            )}
                            <td
                              style={{
                                padding: "4.5px 5px",
                                textAlign: "right",
                                color: accentColor,
                                fontWeight: 700,
                              }}
                            >
                              {formatCount(cnt)}
                            </td>
                          </tr>
                        );
                      })
                    )}

                    {block.showGrandTotal && (
                      <tr
                        style={{
                          background: "#f5f3ff",
                          borderTop: `2px solid ${accentColor}`,
                          fontWeight: 800,
                        }}
                      >
                        <td
                          colSpan={4}
                          style={{
                            padding: "5.5px 5px",
                            color: "#1e1b4b",
                          }}
                        >
                          {block.cleanDivName} GRAND TOTAL (
                          {block.totalRowsCount} Users)
                        </td>
                        {isFollowup ? (
                          <>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(block.divHandled)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "right",
                                color: "#e11d48",
                              }}
                            >
                              {formatCount(block.divUnhandled)}
                            </td>
                          </>
                        ) : (
                          <td
                            style={{
                              padding: "5.5px 5px",
                              textAlign: "center",
                              color: "#1e1b4b",
                            }}
                          >
                            100.0%
                          </td>
                        )}
                        <td
                          style={{
                            padding: "5.5px 5px",
                            textAlign: "right",
                            color: accentColor,
                          }}
                        >
                          {formatCount(block.divTotal)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>,
      );
    });
  };

  // SECTION 1: Leads Summary & Regional Distribution
  appendRegionalDistributionPdfPages({
    secNumber: 1,
    secTitle: isBranchMode
      ? `Branch-Wise Leads Summary — ${selectedRegionName}`
      : "Leads Summary & Regional Distribution",
    cardsData: leadsRegionalCards,
    metricLabel: "Leads",
    accentColor: "#4f46e5",
  });

  // SECTION 2: Lead Qualification & Conversion Lifecycle
  const funnelRows = [
    {
      stage: "1. Valid Leads",
      count: reportData.validLeads,
      rate: `${rates.validRate}% of Total`,
      subs: reportData.validSubcategories || [],
    },
    {
      stage: "2. Eligible Leads",
      count: reportData.eligibleLeads,
      rate: `${rates.eligibleRate}% of Valid`,
      subs: reportData.eligibleSubcategories || [],
    },
    {
      stage: "3. Interested Leads",
      count: reportData.interestedLeads,
      rate: `${rates.interestedRate}% of Eligible`,
      subs: reportData.interestedSubcategories || [],
    },
    {
      stage: "4. Nxt Follow-up Leads",
      count: reportData.nextFollowupLeads,
      rate: "Active Nurturing",
      subs: reportData.nxtFollowupSubcategories || [],
    },
    {
      stage: "5. Joining Count",
      count: reportData.joiningCount,
      rate: `${rates.joiningFromInterestedRate}% Win Rate`,
      subs: [],
    },
  ];

  pagesList.push(
    <div key="pdf-funnel" className="accounts_pdf_page" style={PAGE_STYLE}>
      <div>
        {renderPageHeader(
          "2. LEAD QUALIFICATION & CONVERSION LIFECYCLE",
          "Funnel Conversion Rates, Stage Subcategories & Follow-up Status",
          "#059669",
        )}

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9.5,
            tableLayout: "fixed",
            marginBottom: 20,
          }}
        >
          <thead>
            <tr style={{ background: "#059669", color: "#ffffff" }}>
              <th
                style={{ padding: "6px 8px", textAlign: "left", width: "32%" }}
              >
                Qualification Stage
              </th>
              <th
                style={{ padding: "6px 8px", textAlign: "right", width: "16%" }}
              >
                Count
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "22%",
                }}
              >
                Conversion Rate
              </th>
              <th
                style={{ padding: "6px 8px", textAlign: "left", width: "30%" }}
              >
                Subcategory Breakdown
              </th>
            </tr>
          </thead>
          <tbody>
            {funnelRows.map((row, idx) => (
              <tr
                key={row.stage}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "6px 8px", fontWeight: 700 }}>
                  {row.stage}
                </td>
                <td
                  style={{
                    padding: "6px 8px",
                    textAlign: "right",
                    color: "#059669",
                    fontWeight: 700,
                  }}
                >
                  {formatCount(row.count)}
                </td>
                <td
                  style={{
                    padding: "6px 8px",
                    textAlign: "center",
                    color: "#475569",
                  }}
                >
                  {row.rate}
                </td>
                <td
                  style={{
                    padding: "6px 8px",
                    fontSize: 8.5,
                    color: "#334155",
                  }}
                >
                  {row.subs.length > 0
                    ? row.subs
                        .map((s) => `${s.name}: ${formatCount(s.count)}`)
                        .join(" • ")
                    : "Final Converted Admissions"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          Follow-up Activity &amp; Execution Summary
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9.5,
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr style={{ background: "#0284c7", color: "#ffffff" }}>
              <th
                style={{ padding: "6px 8px", textAlign: "left", width: "44%" }}
              >
                Follow-up Status
              </th>
              <th
                style={{ padding: "6px 8px", textAlign: "right", width: "28%" }}
              >
                Count
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "28%",
                }}
              >
                Share (%)
              </th>
            </tr>
          </thead>
          <tbody>
            {[
              {
                label: "Total Follow-ups Scheduled",
                count: reportData.totalFollowups,
                pct: "100.0%",
                color: "#0284c7",
              },
              {
                label: "Handled Follow-ups",
                count: reportData.handledFollowups,
                pct: `${rates.followupHandledRate}%`,
                color: "#059669",
              },
              {
                label: "Un-Handled Follow-ups (Pending)",
                count: reportData.unhandledFollowups,
                pct: `${rates.followupUnhandledRate}%`,
                color: "#e11d48",
              },
            ].map((item, idx) => (
              <tr
                key={item.label}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "6px 8px", fontWeight: 700 }}>
                  {item.label}
                </td>
                <td
                  style={{
                    padding: "6px 8px",
                    textAlign: "right",
                    color: item.color,
                    fontWeight: 700,
                  }}
                >
                  {formatCount(item.count)}
                </td>
                <td
                  style={{
                    padding: "6px 8px",
                    textAlign: "center",
                    color: "#475569",
                  }}
                >
                  {item.pct}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>,
  );

  // SECTION 3: Joinings Summary & Regional Distribution
  appendRegionalDistributionPdfPages({
    secNumber: 3,
    secTitle: isBranchMode
      ? `Branch-Wise Joinings Summary — ${selectedRegionName}`
      : "Joinings Summary & Regional Distribution",
    cardsData: joiningsRegionalCards,
    metricLabel: "Joinings",
    accentColor: "#059669",
  });

  // SECTION 4: Follow-ups User-Wise & Regional Distribution
  appendRegionalDistributionPdfPages({
    secNumber: 4,
    secTitle: isBranchMode
      ? `Branch-Wise Follow-ups Summary — ${selectedRegionName}`
      : "Follow-ups User-Wise & Regional Distribution",
    cardsData: followupRegionalCards,
    metricLabel: "Follow-ups",
    accentColor: "#0284c7",
    isFollowup: true,
  });

  // SECTION 5: Lead Sources, Sub-Sources & Enquiry Form Domain Origins (Matches AdmissionReport)
  const leadSources = reportData.leadSources || [];
  const leadSubSources = reportData.leadSubSources || [];
  const sourcesSum = leadSources.reduce(
    (sum, s) => sum + (Number(s.count) || 0),
    0,
  );
  const subSourcesSum = leadSubSources.reduce(
    (sum, s) => sum + (Number(s.count) || 0),
    0,
  );

  pagesList.push(
    <div key="pdf-sources" className="accounts_pdf_page" style={PAGE_STYLE}>
      <div>
        {renderPageHeader(
          "5. LEAD SOURCES, SUB-SOURCES & DOMAIN ORIGINS",
          "Acquisition Channel Attribution & Enquiry Form Domain Breakdown",
          "#4f46e5",
        )}

        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          Lead Sources Distribution ({leadSources.length} Channels)
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9.5,
            tableLayout: "fixed",
            marginBottom: 20,
          }}
        >
          <thead>
            <tr style={{ background: "#4338ca", color: "#ffffff" }}>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "10%",
                }}
              >
                Rank
              </th>
              <th
                style={{ padding: "6px 8px", textAlign: "left", width: "50%" }}
              >
                Lead Source Channel
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "20%",
                }}
              >
                Share %
              </th>
              <th
                style={{ padding: "6px 8px", textAlign: "right", width: "20%" }}
              >
                Leads
              </th>
            </tr>
          </thead>
          <tbody>
            {leadSources.map((s, idx) => {
              const cnt = Number(s.count) || 0;
              const share =
                sourcesSum > 0
                  ? `${((cnt / sourcesSum) * 100).toFixed(1)}%`
                  : "0.0%";
              return (
                <tr
                  key={s.name || idx}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <td
                    style={{
                      padding: "6px 8px",
                      textAlign: "center",
                      color: "#64748b",
                      fontWeight: 600,
                    }}
                  >
                    {idx + 1}
                  </td>
                  <td style={{ padding: "6px 8px", fontWeight: 700 }}>
                    {s.name}
                  </td>
                  <td
                    style={{
                      padding: "6px 8px",
                      textAlign: "center",
                      color: "#475569",
                    }}
                  >
                    {share}
                  </td>
                  <td
                    style={{
                      padding: "6px 8px",
                      textAlign: "right",
                      color: "#4f46e5",
                      fontWeight: 700,
                    }}
                  >
                    {formatCount(cnt)}
                  </td>
                </tr>
              );
            })}
            <tr
              style={{
                background: "#f5f3ff",
                borderTop: "2px solid #4f46e5",
                fontWeight: 800,
              }}
            >
              <td colSpan={2} style={{ padding: "6px 8px", color: "#1e1b4b" }}>
                TOTAL SOURCES
              </td>
              <td
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  color: "#1e1b4b",
                }}
              >
                100.0%
              </td>
              <td
                style={{
                  padding: "6px 8px",
                  textAlign: "right",
                  color: "#4f46e5",
                }}
              >
                {formatCount(sourcesSum)}
              </td>
            </tr>
          </tbody>
        </table>

        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          Lead Sub-Sources &amp; Enquiry Form Domain Origins (
          {leadSubSources.length} Sub-Sources)
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9.5,
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr style={{ background: "#0f172a", color: "#ffffff" }}>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "10%",
                }}
              >
                Rank
              </th>
              <th
                style={{ padding: "6px 8px", textAlign: "left", width: "35%" }}
              >
                Sub-Source
              </th>
              <th
                style={{ padding: "6px 8px", textAlign: "left", width: "23%" }}
              >
                Parent Channel
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "16%",
                }}
              >
                Share %
              </th>
              <th
                style={{ padding: "6px 8px", textAlign: "right", width: "16%" }}
              >
                Leads
              </th>
            </tr>
          </thead>
          <tbody>
            {leadSubSources.map((sub, idx) => {
              const cnt = Number(sub.count) || 0;
              const share =
                subSourcesSum > 0
                  ? `${((cnt / subSourcesSum) * 100).toFixed(1)}%`
                  : "0.0%";
              const domainList = Array.isArray(sub.domainOrigins)
                ? sub.domainOrigins
                : [];
              return (
                <React.Fragment key={`${sub.parent}-${sub.name}-${idx}`}>
                  <tr
                    style={{
                      background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <td
                      style={{
                        padding: "6px 8px",
                        textAlign: "center",
                        color: "#64748b",
                        fontWeight: 600,
                      }}
                    >
                      {idx + 1}
                    </td>
                    <td style={{ padding: "6px 8px", fontWeight: 700 }}>
                      {sub.name}
                    </td>
                    <td style={{ padding: "6px 8px", color: "#475569" }}>
                      {sub.parent}
                    </td>
                    <td
                      style={{
                        padding: "6px 8px",
                        textAlign: "center",
                        color: "#475569",
                      }}
                    >
                      {share}
                    </td>
                    <td
                      style={{
                        padding: "6px 8px",
                        textAlign: "right",
                        color: "#059669",
                        fontWeight: 700,
                      }}
                    >
                      {formatCount(cnt)}
                    </td>
                  </tr>
                  {domainList.map((dom) => (
                    <tr
                      key={`${sub.name}-dom-${dom.name}`}
                      style={{
                        background: "#f8fafc",
                        borderBottom: "1px solid #e2e8f0",
                        fontSize: 8.5,
                      }}
                    >
                      <td
                        style={{
                          padding: "4px 8px",
                          textAlign: "center",
                          color: "#94a3b8",
                        }}
                      >
                        ↳
                      </td>
                      <td
                        style={{
                          padding: "4px 8px 4px 18px",
                          color: "#334155",
                          fontWeight: 600,
                        }}
                      >
                        {dom.name}
                      </td>
                      <td style={{ padding: "4px 8px", color: "#64748b" }}>
                        Enquiry Form Origin
                      </td>
                      <td
                        style={{
                          padding: "4px 8px",
                          textAlign: "center",
                          color: "#64748b",
                        }}
                      >
                        {dom.share}%
                      </td>
                      <td
                        style={{
                          padding: "4px 8px",
                          textAlign: "right",
                          color: dom.count > 0 ? "#16a34a" : "#64748b",
                          fontWeight: 600,
                        }}
                      >
                        {formatCount(dom.count)}
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              );
            })}
            <tr
              style={{
                background: "#f5f3ff",
                borderTop: "2px solid #4f46e5",
                fontWeight: 800,
              }}
            >
              <td colSpan={3} style={{ padding: "6px 8px", color: "#1e1b4b" }}>
                TOTAL SUB-SOURCES
              </td>
              <td
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  color: "#1e1b4b",
                }}
              >
                100.0%
              </td>
              <td
                style={{
                  padding: "6px 8px",
                  textAlign: "right",
                  color: "#059669",
                }}
              >
                {formatCount(subSourcesSum)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>,
  );

  // SECTION 6: Consolidated User Performance Ledger
  const MASTER_USERS_PER_PAGE = 38;
  const masterPageChunks = [];
  for (let i = 0; i < masterUsersList.length; i += MASTER_USERS_PER_PAGE) {
    masterPageChunks.push(masterUsersList.slice(i, i + MASTER_USERS_PER_PAGE));
  }
  if (masterPageChunks.length === 0) masterPageChunks.push([]);

  const grandMasterTotals = masterUsersList.reduce(
    (acc, u) => ({
      leads: acc.leads + u.leads,
      joinings: acc.joinings + u.joinings,
      followups: acc.followups + u.followups,
      handled: acc.handled + u.handled,
      unhandled: acc.unhandled + u.unhandled,
    }),
    { leads: 0, joinings: 0, followups: 0, handled: 0, unhandled: 0 },
  );

  masterPageChunks.forEach((chunk, chunkIdx) => {
    const isLastMasterChunk = chunkIdx === masterPageChunks.length - 1;
    pagesList.push(
      <div
        key={`pdf-master-${chunkIdx}`}
        className="accounts_pdf_page"
        style={PAGE_STYLE}
      >
        <div>
          {renderPageHeader(
            `USER PERFORMANCE LEDGER ${
              masterPageChunks.length > 1
                ? `(${chunkIdx + 1}/${masterPageChunks.length})`
                : ""
            }${
              selectedRegionName
                ? ` — ${selectedRegionName.toUpperCase()}${selectedBranchName && !isSelectedRegHub ? ` | ${selectedBranchName.toUpperCase()}` : ""}`
                : ""
            }`,
            `Consolidated Leads, Joinings & Follow-ups (${masterUsersList.length} Users)`,
            "#0f172a",
          )}

          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 9,
              tableLayout: "fixed",
            }}
          >
            <thead>
              <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                <th
                  style={{
                    padding: "6px 4px",
                    textAlign: "center",
                    width: "6%",
                  }}
                >
                  Rank
                </th>
                <th
                  style={{
                    padding: "6px 4px",
                    textAlign: "left",
                    width: "12%",
                  }}
                >
                  ID
                </th>
                <th
                  style={{
                    padding: "6px 4px",
                    textAlign: "left",
                    width: "24%",
                  }}
                >
                  Name
                </th>
                <th
                  style={{
                    padding: "6px 4px",
                    textAlign: "left",
                    width: "14%",
                  }}
                >
                  {hasBranchBreakdown ? "Branch" : "Region"}
                </th>
                <th
                  style={{
                    padding: "6px 4px",
                    textAlign: "right",
                    width: "9%",
                  }}
                >
                  Leads
                </th>
                <th
                  style={{
                    padding: "6px 4px",
                    textAlign: "right",
                    width: "9%",
                  }}
                >
                  Joinings
                </th>
                <th
                  style={{
                    padding: "6px 4px",
                    textAlign: "right",
                    width: "9%",
                  }}
                >
                  Total F/U
                </th>
                <th
                  style={{
                    padding: "6px 4px",
                    textAlign: "right",
                    width: "9%",
                  }}
                >
                  Handled
                </th>
                <th
                  style={{
                    padding: "6px 4px",
                    textAlign: "right",
                    width: "8%",
                  }}
                >
                  Pending
                </th>
              </tr>
            </thead>
            <tbody>
              {chunk.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    style={{
                      padding: "16px 8px",
                      textAlign: "center",
                      color: "#94a3b8",
                    }}
                  >
                    No user records found
                  </td>
                </tr>
              ) : (
                chunk.map((u, idx) => (
                  <tr
                    key={u.id || idx}
                    style={{
                      background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <td
                      style={{
                        padding: "4px 4px",
                        textAlign: "center",
                        color: "#64748b",
                        fontWeight: 600,
                      }}
                    >
                      {chunkIdx * MASTER_USERS_PER_PAGE + idx + 1}
                    </td>
                    <td
                      style={{
                        padding: "4px 4px",
                        fontWeight: 700,
                        color: "#4f46e5",
                      }}
                    >
                      {u.view_user_id}
                    </td>
                    <td
                      style={{
                        padding: "4px 4px",
                        fontWeight: 600,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {u.user_name}
                    </td>
                    <td
                      style={{
                        padding: "4px 4px",
                        color: "#475569",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {u.divisionName}
                    </td>
                    <td
                      style={{
                        padding: "4px 4px",
                        textAlign: "right",
                        color: "#4f46e5",
                        fontWeight: 700,
                      }}
                    >
                      {formatCount(u.leads)}
                    </td>
                    <td
                      style={{
                        padding: "4px 4px",
                        textAlign: "right",
                        color: "#059669",
                        fontWeight: 700,
                      }}
                    >
                      {formatCount(u.joinings)}
                    </td>
                    <td
                      style={{
                        padding: "4px 4px",
                        textAlign: "right",
                        color: "#0284c7",
                        fontWeight: 700,
                      }}
                    >
                      {formatCount(u.followups)}
                    </td>
                    <td
                      style={{
                        padding: "4px 4px",
                        textAlign: "right",
                        color: "#059669",
                      }}
                    >
                      {formatCount(u.handled)}
                    </td>
                    <td
                      style={{
                        padding: "4px 4px",
                        textAlign: "right",
                        color: "#e11d48",
                      }}
                    >
                      {formatCount(u.unhandled)}
                    </td>
                  </tr>
                ))
              )}

              {isLastMasterChunk && (
                <tr
                  style={{
                    background: "#f5f3ff",
                    borderTop: "2px solid #4f46e5",
                    fontWeight: 800,
                  }}
                >
                  <td
                    colSpan={4}
                    style={{ padding: "6px 4px", color: "#1e1b4b" }}
                  >
                    GRAND TOTAL ({masterUsersList.length} Users)
                  </td>
                  <td
                    style={{
                      padding: "6px 4px",
                      textAlign: "right",
                      color: "#4f46e5",
                    }}
                  >
                    {formatCount(grandMasterTotals.leads)}
                  </td>
                  <td
                    style={{
                      padding: "6px 4px",
                      textAlign: "right",
                      color: "#059669",
                    }}
                  >
                    {formatCount(grandMasterTotals.joinings)}
                  </td>
                  <td
                    style={{
                      padding: "6px 4px",
                      textAlign: "right",
                      color: "#0284c7",
                    }}
                  >
                    {formatCount(grandMasterTotals.followups)}
                  </td>
                  <td
                    style={{
                      padding: "6px 4px",
                      textAlign: "right",
                      color: "#059669",
                    }}
                  >
                    {formatCount(grandMasterTotals.handled)}
                  </td>
                  <td
                    style={{
                      padding: "6px 4px",
                      textAlign: "right",
                      color: "#e11d48",
                    }}
                  >
                    {formatCount(grandMasterTotals.unhandled)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>,
    );
  });

  const totalPages = pagesList.length;

  return (
    <div style={{ width: 800, background: "#ffffff" }}>
      {pagesList.map((pageEl, pageIdx) =>
        React.cloneElement(
          pageEl,
          { key: pageEl.key || `ps-pdf-page-${pageIdx}` },
          pageEl.props.children,
          renderPageFooter(pageIdx + 1, totalPages),
        ),
      )}
    </div>
  );
}

/**
 * Dedicated Skeleton Loader for Pre-Sales Reports
 */
function PreSalesReportsSkeleton() {
  return (
    <div className="presales_skeleton_wrapper">
      {/* 1. Lead Inflow & Allocation Skeleton */}
      <div className="presales_section_header" style={{ marginTop: 20 }}>
        <h2 className="presales_section_title">
          <FiCompass style={{ color: "#5b69ca" }} size={19} /> Lead Inflow &amp;
          Allocation
        </h2>
        <span className="presales_section_title_badge">Top of Funnel</span>
      </div>

      <Row gutter={[16, 16]}>
        {[1, 2, 3, 4].map((i) => (
          <Col xs={24} sm={12} md={12} lg={6} key={i}>
            <div className="presales_stat_card">
              <div className="presales_card_top">
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 80, height: 14 }}
                  />
                  <Skeleton.Input
                    active
                    style={{ width: 110, height: 30, marginTop: 4 }}
                  />
                </div>
                <Skeleton.Avatar
                  active
                  size={40}
                  shape="square"
                  style={{ borderRadius: 10 }}
                />
              </div>
              <div className="presales_card_bottom">
                <Skeleton.Button
                  active
                  size="small"
                  style={{ width: 95, height: 22, borderRadius: 12 }}
                />
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 55, height: 12 }}
                />
              </div>
            </div>
          </Col>
        ))}
      </Row>

      {/* Regional Distribution Skeleton */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <TbTargetArrow style={{ color: "#4f46e5" }} size={19} /> Leads Summary
          &amp; Regional Distribution
        </h2>
        <span className="presales_section_title_badge">
          Overall &amp; Regional Divisions
        </span>
      </div>

      <div className="presales_funnel_container">
        <Row gutter={[16, 16]}>
          {[1, 2, 3, 4].map((i) => (
            <Col xs={24} sm={12} lg={6} key={i}>
              <div
                className="presales_funnel_step"
                style={{
                  height: 310,
                  padding: "14px 12px",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  className="presales_funnel_step_header"
                  style={{ flexShrink: 0 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: "70%", height: 13 }}
                  />
                  <div
                    className="presales_funnel_count_row"
                    style={{ marginTop: 6 }}
                  >
                    <Skeleton.Input active style={{ width: 45, height: 22 }} />
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: 70, height: 12 }}
                    />
                  </div>
                </div>
                <div
                  className="presales_funnel_subitems"
                  style={{
                    flex: 1,
                    minHeight: 0,
                    overflow: "hidden",
                    marginTop: 8,
                    borderTop: "1px solid #eef2f6",
                  }}
                >
                  {[1, 2, 3, 4, 5].map((u) => (
                    <div
                      className="presales_funnel_subitem"
                      key={u}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                        padding: "5px 8px",
                      }}
                    >
                      <Skeleton.Input
                        active
                        size="small"
                        style={{ width: "100%", height: 14 }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </Col>
          ))}
        </Row>
      </div>

      {/* Qualification Pipeline Skeleton */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <TbTargetArrow style={{ color: "#059669" }} size={19} /> Lead
          Qualification &amp; Conversion Lifecycle
        </h2>
        <Skeleton.Button
          active
          size="small"
          style={{ width: 140, height: 22, borderRadius: 12 }}
        />
      </div>

      <div className="presales_funnel_container">
        <div className="presales_funnel_steps">
          {[
            { title: "1. VALID LEADS", count: 3 },
            { title: "2. ELIGIBLE LEADS", count: 3 },
            { title: "3. INTERESTED LEADS", count: 4 },
            { title: "4. FOLLOW-UP LEADS", count: 5 },
          ].map((col, idx) => (
            <React.Fragment key={idx}>
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <p className="presales_funnel_step_label">{col.title}</p>
                  <div
                    className="presales_funnel_count_row"
                    style={{ marginTop: 8 }}
                  >
                    <Skeleton.Input active style={{ width: 45, height: 22 }} />
                  </div>
                </div>
                <div className="presales_funnel_subitems">
                  {Array.from({ length: col.count }).map((_, subIdx) => (
                    <div className="presales_funnel_subitem" key={subIdx}>
                      <Skeleton.Input
                        active
                        size="small"
                        style={{ width: "100%", height: 12 }}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <FiArrowRight className="presales_funnel_arrow" />
            </React.Fragment>
          ))}
          <div className="presales_funnel_step hero_step">
            <div className="presales_funnel_step_header">
              <p
                className="presales_funnel_step_label"
                style={{ color: "#047857" }}
              >
                ★ JOINING COUNT
              </p>
              <Skeleton.Input active style={{ width: 50, height: 22 }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PreSalesReports({
  onBack,
  summaryStartAndEndDate,
  saleRoleId,
  roleIds,
}) {
  const mounted = useRef(false);
  const childUsers = useSelector((state) => state.childusers) || [];
  const rawDownlineUsers = useSelector((state) => state.downlineusers);
  const downlineUsers = useMemo(
    () => (Array.isArray(rawDownlineUsers) ? rawDownlineUsers : []),
    [rawDownlineUsers],
  );
  const regionOptions = useSelector((state) => state.globalregionslist) || [];
  const permissions = useSelector((state) => state.userpermissions) || [];
  const hasAllRegionsPermission = permissions.includes(
    "View Reports Across All Regions",
  );
  const canFilterRegion = permissions.includes("Region-Wise Filtering");
  const canFilterBranch = permissions.includes("Branch-Wise Filtering");
  const canFilterUser = downlineUsers.length >= 2;

  const prevSelectedUserIdRef = useRef("[]");
  const selectedUserIdRef = useRef([]);
  const saleDownlinersRef = useRef([]);
  const reportContentRef = useRef(null);
  const pdfExportRef = useRef(null);

  const getRoleBasedRegionConfig = () => {
    try {
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = getLoginUserDetails
        ? JSON.parse(getLoginUserDetails)
        : null;
      const userId = convertAsJson?.user_id
        ? String(convertAsJson.user_id).toUpperCase()
        : "";

      if (userId.startsWith("HUB")) {
        return { regionId: 3, disabled: true, viewUserId: userId };
      } else if (userId.startsWith("CHN")) {
        return { regionId: 1, disabled: true, viewUserId: userId };
      } else if (userId.startsWith("BNG")) {
        return { regionId: 2, disabled: true, viewUserId: userId };
      }
      return { regionId: null, disabled: false, viewUserId: userId };
    } catch (e) {
      console.error("Error reading loginUserDetails:", e);
    }
    return { regionId: null, disabled: false, viewUserId: "" };
  };

  const roleRegionConfig = getRoleBasedRegionConfig();
  const effectiveSaleRoleId = saleRoleId || roleIds?.sale_role_id;

  const [selectedDates, setSelectedDates] = useState([]);
  const [saleDownliners, setSaleDownliners] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState(
    roleRegionConfig.regionId,
  );
  const [isRegionDisabled, setIsRegionDisabled] = useState(
    roleRegionConfig.disabled,
  );
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);

  const [activeTab, setActiveTab] = useState("summary"); // "summary" | "detailed"
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const [globalRegionsData, setGlobalRegionsData] = useState({
    allNew: INITIAL_REGIONAL_BUCKET,
    joiningsNew: INITIAL_REGIONAL_BUCKET,
    followupLeadsNew: INITIAL_FOLLOWUP_BUCKET,
    cacheKey: "",
  });
  const globalRegionsCacheRef = useRef({
    allNew: INITIAL_REGIONAL_BUCKET,
    joiningsNew: INITIAL_REGIONAL_BUCKET,
    followupLeadsNew: INITIAL_FOLLOWUP_BUCKET,
    cacheKey: "",
  });

  useEffect(() => {
    selectedUserIdRef.current = selectedUserId;
  }, [selectedUserId]);

  const [reportData, setReportData] = useState({
    totalLeads: 0,
    liveLeads: 0,
    assignedLeads: 0,
    awaitingLeads: 0,
    consignedLeads: 0,
    openLeads: 0,
    avgTotalLeads: 0,
    avgLiveLeads: 0,
    avgAssignLeads: 0,
    avgOpenLeads: 0,
    validLeads: 0,
    validSubcategories: [
      { name: "Validated", count: 0, color: "#16a34a" },
      { name: "Need Screening", count: 0, color: "#d97706" },
      { name: "Junk", count: 0, color: "#dc2626" },
    ],
    eligibleLeads: 0,
    eligibleSubcategories: [
      { name: "Communicated", count: 0, color: "#4f46e5" },
      { name: "Not Communicated", count: 0, color: "#ea580c" },
      { name: "No Response", count: 0, color: "#64748b" },
    ],
    interestedLeads: 0,
    interestedSubcategories: [
      { name: "Super Hot", count: 0, color: "#dc2626" },
      { name: "Hot", count: 0, color: "#ea580c" },
      { name: "Warm", count: 0, color: "#eab308" },
      { name: "Cold", count: 0, color: "#3b82f6" },
    ],
    nextFollowupLeads: 0,
    nxtFollowupSubcategories: [
      { name: "Sales Ready", count: 0, color: "#16a34a" },
      { name: "Highly Interested", count: 0, color: "#059669" },
      { name: "Interested", count: 0, color: "#0284c7" },
      { name: "Exploring", count: 0, color: "#8b5cf6" },
      { name: "Not Responding", count: 0, color: "#64748b" },
    ],
    joiningCount: 0,
    totalFollowups: 0,
    handledFollowups: 0,
    unhandledFollowups: 0,
    leadSourcesCount: 0,
    leadSubSourcesCount: 0,
    leadSources: [],
    leadSubSources: [],
    domainOrigins: [],
    totalDomainOriginsCount: 0,
    all_new: INITIAL_REGIONAL_BUCKET,
    joinings_new: INITIAL_REGIONAL_BUCKET,
    followup_leads_new: INITIAL_FOLLOWUP_BUCKET,
    apiPercentages: null,
  });

  // Initial Date Setup & Role-Based Region Selection
  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = getLoginUserDetails
      ? JSON.parse(getLoginUserDetails)
      : null;

    if (summaryStartAndEndDate && summaryStartAndEndDate.length === 2) {
      setSelectedDates(summaryStartAndEndDate);
    } else {
      const dates = getThisMonthDateRange();
      setSelectedDates(dates);
    }

    const userId = convertAsJson?.user_id
      ? String(convertAsJson.user_id).toUpperCase()
      : "";

    if (userId.startsWith("HUB")) {
      setSelectedRegionId(3);
      setIsRegionDisabled(true);
      getBranchesData(3);
    } else if (userId.startsWith("CHN")) {
      setSelectedRegionId(1);
      setIsRegionDisabled(true);
      getBranchesData(1);
    } else if (userId.startsWith("BNG")) {
      setSelectedRegionId(2);
      setIsRegionDisabled(true);
      getBranchesData(2);
    } else {
      setSelectedRegionId(null);
      setIsRegionDisabled(false);
    }
  }, [summaryStartAndEndDate]);

  // Initial Load when users & role are ready
  useEffect(() => {
    if (
      (childUsers.length > 0 ||
        downlineUsers.length > 0 ||
        hasAllRegionsPermission) &&
      !mounted.current
    ) {
      mounted.current = true;
      const roleConfig = getRoleBasedRegionConfig();
      const initialDates =
        summaryStartAndEndDate && summaryStartAndEndDate.length === 2
          ? summaryStartAndEndDate
          : getThisMonthDateRange();
      setSelectedDates(initialDates);
      fetchSalesUsersData({
        startDate: initialDates[0],
        endDate: initialDates[1],
        regionId: roleConfig.regionId,
        branchId: null,
      });
    }
  }, [childUsers, downlineUsers, effectiveSaleRoleId, hasAllRegionsPermission]);

  const fetchSalesUsersData = async (overrides = {}) => {
    getSaleUsersData(
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      overrides.user_ids,
    );
  };

  const getSaleUsersData = async (
    startDate,
    endDate,
    regionId,
    branchId,
    overrideUserIds,
  ) => {
    setIsLoading(true);
    const payload = {
      ...(effectiveSaleRoleId ? { roles: [effectiveSaleRoleId] } : {}),
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      page: 1,
      limit: 1000,
    };
    try {
      const response = await getUsersByTheirRole(payload);
      const sale_users = response?.data?.data || [];

      const downlines = downlineUsers.filter((downline) =>
        sale_users.some((user) => user.user_id === downline.user_id),
      );
      const activeSalesUsers = hasAllRegionsPermission
        ? downlines.length > 0
          ? downlines
          : sale_users
        : downlines.length > 0
          ? downlines
          : downlineUsers;

      saleDownlinersRef.current = activeSalesUsers;
      setSaleDownliners(activeSalesUsers);

      const resolvedUserIds =
        overrideUserIds !== undefined
          ? overrideUserIds.length >= 1
            ? overrideUserIds
            : hasAllRegionsPermission
              ? []
              : activeSalesUsers.map((su) => su.user_id)
          : hasAllRegionsPermission
            ? []
            : activeSalesUsers.map((su) => su.user_id);

      fetchPreSalesData({
        startDate,
        endDate,
        regionId,
        branchId,
        user_ids: resolvedUserIds,
      });
    } catch (error) {
      console.log("get sale users error", error);
      const fallbackUsers = hasAllRegionsPermission ? [] : downlineUsers;
      saleDownlinersRef.current = fallbackUsers;
      setSaleDownliners(fallbackUsers);
      const fallbackUserIds =
        overrideUserIds && overrideUserIds.length >= 1
          ? overrideUserIds
          : hasAllRegionsPermission
            ? []
            : fallbackUsers.map((su) => su.user_id);
      fetchPreSalesData({
        startDate,
        endDate,
        regionId,
        branchId,
        user_ids: fallbackUserIds,
      });
    }
  };

  const handleSwitchTab = (nextTab, updatedFilters = null) => {
    if (nextTab === "summary" && updatedFilters) {
      const nextDates =
        Array.isArray(updatedFilters.selectedDates) &&
        updatedFilters.selectedDates.length === 2
          ? updatedFilters.selectedDates
          : selectedDates;
      const nextReg =
        updatedFilters.selectedRegionId !== undefined
          ? updatedFilters.selectedRegionId
          : selectedRegionId;
      const nextBranch =
        updatedFilters.selectedBranchId !== undefined
          ? updatedFilters.selectedBranchId
          : selectedBranchId;
      const nextUsers = Array.isArray(updatedFilters.selectedUserId)
        ? updatedFilters.selectedUserId
        : [];

      setSelectedDates(nextDates);
      setSelectedRegionId(nextReg);
      setSelectedBranchId(nextBranch);
      selectedUserIdRef.current = nextUsers;
      prevSelectedUserIdRef.current = JSON.stringify(nextUsers);
      setSelectedUserId(nextUsers);

      if (nextReg) {
        getBranchesData(nextReg);
      } else {
        setFilterBranchOptions([]);
      }

      fetchSalesUsersData({
        startDate: nextDates?.[0],
        endDate: nextDates?.[1],
        regionId: nextReg,
        branchId: nextBranch,
        user_ids: nextUsers,
      });
    }
    setActiveTab(nextTab);
  };

  const fetchPreSalesData = (overrides = {}) => {
    const activeDropdownList =
      saleDownlinersRef.current.length > 0
        ? saleDownlinersRef.current
        : saleDownliners.length > 0
          ? saleDownliners
          : downlineUsers;
    const defaultUserIds = hasAllRegionsPermission
      ? []
      : activeDropdownList.map((su) => su.user_id);
    const activeSelected = selectedUserIdRef.current || selectedUserId || [];
    const resolvedUserIds =
      overrides.user_ids !== undefined
        ? overrides.user_ids.length >= 1
          ? overrides.user_ids
          : defaultUserIds
        : activeSelected.length >= 1
          ? activeSelected
          : defaultUserIds;

    getPreSalesReportsData(
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      resolvedUserIds,
    );
  };

  // Fetch report counts with dual-query caching (matches AdmissionReport.jsx)
  const getPreSalesReportsData = async (
    startDate,
    endDate,
    regionId,
    branchId,
    user_ids,
  ) => {
    setIsLoading(true);
    const startFmt = startDate
      ? moment(startDate).format("YYYY-MM-DD")
      : selectedDates?.[0]
        ? moment(selectedDates[0]).format("YYYY-MM-DD")
        : undefined;
    const endFmt = endDate
      ? moment(endDate).format("YYYY-MM-DD")
      : selectedDates?.[1]
        ? moment(selectedDates[1]).format("YYYY-MM-DD")
        : undefined;

    const payload = {
      start_date: startFmt,
      end_date: endFmt,
      ...(regionId && { region: regionId }),
      ...(branchId && { branch: branchId }),
      ...(user_ids && user_ids.length >= 1 ? { user_ids } : { user_ids: [] }),
    };

    const explicitUsers = selectedUserIdRef.current || [];
    const baseCacheKey = `${startFmt || ""}|${endFmt || ""}|${
      hasAllRegionsPermission
        ? `admin|${JSON.stringify(explicitUsers)}`
        : `restricted|${regionId || ""}`
    }`;
    const needsGlobalRegionsFetch = hasAllRegionsPermission
      ? Boolean(regionId || branchId) &&
        globalRegionsCacheRef.current.cacheKey !== baseCacheKey
      : globalRegionsCacheRef.current.cacheKey !== baseCacheKey;

    try {
      const filteredPromise = getPreSalesReportsCounts(payload);
      const globalPromise = needsGlobalRegionsFetch
        ? getPreSalesReportsCounts({
            start_date: startFmt,
            end_date: endFmt,
            ...(!hasAllRegionsPermission && regionId && { region: regionId }),
            user_ids:
              hasAllRegionsPermission && explicitUsers.length >= 1
                ? explicitUsers
                : [],
          }).catch(() => null)
        : Promise.resolve(null);

      const [response, globalRes] = await Promise.all([
        filteredPromise,
        globalPromise,
      ]);
      const apiData = response?.data?.data || response?.data || {};

      if (apiData) {
        const bc = apiData.bucket_counts || {};
        const sc = apiData.source_counts || {};
        const ssc = apiData.sub_source_counts || {};
        const domainOriginsObj = apiData.domain_origins || {};
        const vla = apiData.valid_lead_actions || {};
        const ela = apiData.eligible_lead_actions || {};
        const ila = apiData.interested_lead_actions || {};
        const nfa = apiData.followup_actions || {};
        const tfups = apiData.followup_leads || {};
        const alc = apiData.assign_leads_counts || {};
        const avg = apiData.average || {};
        const pct = apiData.percentage || {};

        const totalLeads = parseInt(bc.all ?? 0, 10);
        const openLeads = parseInt(bc.open_leads ?? 0, 10);
        const assignedLeads = parseInt(
          alc.assign_leads != null
            ? alc.assign_leads
            : Math.max(0, totalLeads - openLeads),
          10,
        );
        const awaitingLeads = parseInt(alc.awaiting_leads ?? 0, 10);
        const consignedLeads = parseInt(alc.consigned_leads ?? 0, 10);

        const rawSources = [
          { name: "Call", count: parseInt(sc.call ?? 0, 10), color: "#4f46e5" },
          {
            name: "Direct",
            count: parseInt(sc.direct ?? 0, 10),
            color: "#ec4899",
          },
          {
            name: "Website",
            count: parseInt(sc.website ?? 0, 10),
            color: "#10b981",
          },
          { name: "SMO", count: parseInt(sc.smo ?? 0, 10), color: "#8b5cf6" },
          {
            name: "Live Chat",
            count: parseInt(sc.live_chat ?? 0, 10),
            color: "#06b6d4",
          },
          {
            name: "Reference",
            count: parseInt(sc.reference ?? 0, 10),
            color: "#f59e0b",
          },
        ];
        const totalSrcCount = rawSources.reduce(
          (acc, curr) => acc + curr.count,
          0,
        );
        const mappedSources = rawSources
          .map((item) => ({
            ...item,
            share:
              totalSrcCount > 0
                ? Number(((item.count / totalSrcCount) * 100).toFixed(1))
                : 0,
          }))
          .sort((a, b) => b.count - a.count);

        const defaultDomainKeys = [
          "acte.in",
          "learnovita.com",
          "acte.co.in",
          "acte.courses",
          "Google Ads",
          "careerfast.in",
        ];
        const allDomainKeys = Array.from(
          new Set([...defaultDomainKeys, ...Object.keys(domainOriginsObj)]),
        );
        const totalDomainOriginsCount = allDomainKeys.reduce(
          (sum, key) => sum + (Number(domainOriginsObj[key]) || 0),
          0,
        );
        const domainOrigins = allDomainKeys
          .map((name) => {
            const count = Number(domainOriginsObj[name]) || 0;
            return {
              name,
              count,
              share:
                totalDomainOriginsCount > 0
                  ? ((count / totalDomainOriginsCount) * 100).toFixed(1)
                  : "0.0",
            };
          })
          .sort((a, b) => b.count - a.count);

        const rawSubSources = [
          { name: "IVR", parent: "Call", count: parseInt(ssc.ivr ?? 0, 10) },
          {
            name: "Branch",
            parent: "Call",
            count: parseInt(ssc.branch ?? 0, 10),
          },
          {
            name: "Enquiry Form",
            parent: "Website",
            count: parseInt(ssc.enquiry_form ?? 0, 10),
            domainOrigins,
          },
          {
            name: "WhatsApp",
            parent: "Website",
            count: parseInt(ssc.whatsapp_website ?? 0, 10),
          },
          {
            name: "Google Ads",
            parent: "Website",
            count: parseInt(ssc.google_ads ?? 0, 10),
          },
          {
            name: "Instant Form",
            parent: "SMO",
            count: parseInt(ssc.instant_form ?? 0, 10),
          },
          { name: "Call", parent: "SMO", count: parseInt(ssc.call ?? 0, 10) },
          {
            name: "WhatsApp",
            parent: "SMO",
            count: parseInt(ssc.whatsapp_smo ?? 0, 10),
          },
        ];
        if (parseInt(ssc.reference ?? 0, 10) > 0) {
          rawSubSources.push({
            name: "Reference",
            parent: "Reference",
            count: parseInt(ssc.reference ?? 0, 10),
          });
        }
        const mappedSubSources = rawSubSources.sort(
          (a, b) => b.count - a.count,
        );

        const interestedSubs = [
          {
            name: "Super Hot",
            count: parseInt(ila.super_hot ?? 0, 10),
            color: "#dc2626",
          },
          { name: "Hot", count: parseInt(ila.hot ?? 0, 10), color: "#ea580c" },
          {
            name: "Warm",
            count: parseInt(ila.warm ?? 0, 10),
            color: "#eab308",
          },
          {
            name: "Cold",
            count: parseInt(ila.cold ?? 0, 10),
            color: "#3b82f6",
          },
          {
            name: "Dormant",
            count: parseInt(ila.dormant ?? 0, 10),
            color: "#6b7280",
          },
          {
            name: "Not Interested",
            count: parseInt(ila.not_interested ?? 0, 10),
            color: "#991b1b",
          },
        ];

        const followupSubs = [
          {
            name: "Sales Ready",
            count: parseInt(nfa.sales_ready_leads ?? 0, 10),
            color: "#DC2626",
          },
          {
            name: "Highly Interested",
            count: parseInt(nfa.highly_interested_leads ?? 0, 10),
            color: "#F97416",
          },
          {
            name: "Interested",
            count: parseInt(nfa.interested_leads ?? 0, 10),
            color: "#EAB208",
          },
          {
            name: "Exploring",
            count: parseInt(nfa.exploring_leads ?? 0, 10),
            color: "#3B83F6",
          },
          {
            name: "Not Responding",
            count: parseInt(nfa.not_responding_leads ?? 0, 10),
            color: "#64748b",
          },
        ];
        if (parseInt(nfa.not_interested_leads ?? 0, 10) > 0) {
          followupSubs.push({
            name: "Not Interested",
            count: parseInt(nfa.not_interested_leads, 10),
            color: "#94a3b8",
          });
        }

        const allNewData = apiData.all_new || INITIAL_REGIONAL_BUCKET;
        const joiningsNewData = apiData.joinings_new || INITIAL_REGIONAL_BUCKET;
        const followupNewData =
          apiData.followup_leads_new || INITIAL_FOLLOWUP_BUCKET;

        const followupTotalResolved = parseInt(
          tfups.total_followups ?? followupNewData.total_followups ?? 0,
          10,
        );
        const followupHandledResolved = parseInt(
          tfups.follow_up_handled ?? followupNewData.follow_up_handled ?? 0,
          10,
        );
        const followupUnhandledResolved = parseInt(
          tfups.follow_up_unhandled ?? followupNewData.follow_up_unhandled ?? 0,
          10,
        );

        setReportData({
          totalLeads,
          liveLeads: parseInt(bc.website_leads ?? 0, 10),
          assignedLeads,
          awaitingLeads,
          consignedLeads,
          openLeads,
          avgTotalLeads: avg.all != null ? avg.all : "-",
          avgLiveLeads:
            avg.website_leads != null
              ? avg.website_leads
              : parseInt(bc.website_leads ?? 0, 10)
                ? (parseInt(bc.website_leads ?? 0, 10) / 7).toFixed(1)
                : 0,
          avgAssignLeads: avg.assign_leads != null ? avg.assign_leads : "-",
          avgOpenLeads: avg.open_leads != null ? avg.open_leads : "-",
          validLeads: parseInt(bc.valid_leads ?? 0, 10),
          validSubcategories: [
            {
              name: "Validated",
              count: parseInt(vla.validated ?? 0, 10),
              color: "#16a34a",
            },
            {
              name: "Need Screening",
              count: parseInt(vla.need_screening ?? 0, 10),
              color: "#d97706",
            },
            {
              name: "Junk",
              count: parseInt(vla.junk ?? 0, 10),
              color: "#dc2626",
            },
          ],
          eligibleLeads: parseInt(bc.eligible_leads ?? 0, 10),
          eligibleSubcategories: [
            {
              name: "Communicated",
              count: parseInt(ela.communicated ?? 0, 10),
              color: "#4f46e5",
            },
            {
              name: "Not Communicated",
              count: parseInt(ela.not_communicated ?? 0, 10),
              color: "#ea580c",
            },
            {
              name: "No Response",
              count: parseInt(ela.no_response ?? 0, 10),
              color: "#64748b",
            },
          ],
          interestedLeads: parseInt(bc.interested_leads ?? 0, 10),
          interestedSubcategories: interestedSubs,
          nextFollowupLeads: parseInt(bc.followup_leads ?? 0, 10),
          nxtFollowupSubcategories: followupSubs,
          joiningCount: parseInt(bc.joinings ?? joiningsNewData.total ?? 0, 10),
          totalFollowups: followupTotalResolved,
          handledFollowups: followupHandledResolved,
          unhandledFollowups: followupUnhandledResolved,
          leadSourcesCount:
            mappedSources.filter((s) => s.count > 0).length ||
            mappedSources.length,
          leadSubSourcesCount:
            mappedSubSources.filter((s) => s.count > 0).length ||
            mappedSubSources.length,
          leadSources: mappedSources,
          leadSubSources: mappedSubSources,
          domainOrigins,
          totalDomainOriginsCount,
          all_new: allNewData,
          joinings_new: joiningsNewData,
          followup_leads_new: followupNewData,
          apiPercentages: pct,
        });

        if (hasAllRegionsPermission && !regionId && !branchId) {
          const nextGlobal = {
            allNew: allNewData,
            joiningsNew: joiningsNewData,
            followupLeadsNew: followupNewData,
            cacheKey: baseCacheKey,
          };
          globalRegionsCacheRef.current = nextGlobal;
          setGlobalRegionsData(nextGlobal);
        } else if (globalRes) {
          const gApiData = globalRes?.data?.data || globalRes?.data || {};
          const nextGlobal = {
            allNew: gApiData.all_new || INITIAL_REGIONAL_BUCKET,
            joiningsNew: gApiData.joinings_new || INITIAL_REGIONAL_BUCKET,
            followupLeadsNew:
              gApiData.followup_leads_new || INITIAL_FOLLOWUP_BUCKET,
            cacheKey: baseCacheKey,
          };
          globalRegionsCacheRef.current = nextGlobal;
          setGlobalRegionsData(nextGlobal);
        }
      }
    } catch (error) {
      console.log("get presale reports error", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to get reports data";
      CommonMessage("error", errorMessage);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleSelectUser = (e) => {
    const value = e.target.value;
    selectedUserIdRef.current = value;
    setSelectedUserId(value);
    if (
      Array.isArray(value) &&
      value.length === 0 &&
      prevSelectedUserIdRef.current !== "[]"
    ) {
      prevSelectedUserIdRef.current = "[]";
      fetchPreSalesData();
    }
  };

  const handleSelectUserBlur = () => {
    const value =
      selectedUserIdRef.current !== undefined
        ? selectedUserIdRef.current
        : selectedUserId;

    const stringifiedValue = JSON.stringify(value || []);
    if (prevSelectedUserIdRef.current === stringifiedValue) return;
    prevSelectedUserIdRef.current = stringifiedValue;

    if (Array.isArray(value) && value.length <= 0) {
      fetchPreSalesData();
    } else {
      fetchPreSalesData({ user_ids: value });
    }
  };

  const getBranchesData = async (regionid) => {
    try {
      const response = await getBranches({ region_id: regionid });
      const branch_data = response?.data?.result || [];

      if (branch_data.length >= 1) {
        if (regionid == 1 || regionid == 2) {
          const reordered = [
            ...branch_data.filter((item) => item.name !== "Online"),
            ...branch_data.filter((item) => item.name === "Online"),
          ];
          setFilterBranchOptions(reordered);
        } else {
          setFilterBranchOptions(branch_data);
          setSelectedBranchId(branch_data[0]?.id);
        }
      } else {
        setFilterBranchOptions([]);
      }
    } catch (error) {
      setFilterBranchOptions([]);
      console.log("response status error", error);
    }
  };

  const handleRegionFilterChange = (nextRegionId) => {
    const resolvedRegionId = nextRegionId || null;
    setSelectedRegionId(resolvedRegionId);
    setSelectedBranchId(null);
    prevSelectedUserIdRef.current = "[]";
    selectedUserIdRef.current = [];
    setSelectedUserId([]);

    if (resolvedRegionId) {
      getBranchesData(resolvedRegionId);
    } else {
      setFilterBranchOptions([]);
    }

    fetchSalesUsersData({
      regionId: resolvedRegionId,
      branchId: null,
      user_ids: [],
    });
  };

  const handleBranchFilterChange = (nextBranchId) => {
    const resolvedBranchId = nextBranchId || null;
    setSelectedBranchId(resolvedBranchId);
    prevSelectedUserIdRef.current = "[]";
    selectedUserIdRef.current = [];
    setSelectedUserId([]);

    fetchSalesUsersData({
      regionId: selectedRegionId,
      branchId: resolvedBranchId,
      user_ids: [],
    });
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    const PreviousAndCurrentDate = getThisMonthDateRange();
    setSelectedDates(PreviousAndCurrentDate);

    const roleConfig = getRoleBasedRegionConfig();
    setSelectedRegionId(roleConfig.regionId);
    setSelectedBranchId(null);
    prevSelectedUserIdRef.current = "[]";
    selectedUserIdRef.current = [];
    setSelectedUserId([]);

    if (roleConfig.regionId) {
      getBranchesData(roleConfig.regionId);
    } else {
      setFilterBranchOptions([]);
    }

    fetchSalesUsersData({
      startDate: PreviousAndCurrentDate[0],
      endDate: PreviousAndCurrentDate[1],
      regionId: roleConfig.regionId,
      branchId: null,
      user_ids: [],
    });
  };

  // Build Regional Distribution cards for Leads (`all_new`), Joinings (`joinings_new`), and Follow-ups (`followup_leads_new`)
  const leadsRegionalCards = useMemo(
    () =>
      buildPreSalesRegionalCardsData({
        rawGlobalRegions: globalRegionsData.allNew?.user_leads_counts,
        rawFilteredRegions: reportData.all_new?.user_leads_counts,
        globalTotalCount: globalRegionsData.allNew?.total,
        filteredTotalCount: reportData.all_new?.total ?? reportData.totalLeads,
        selectedRegionId,
        selectedBranchId,
        selectedUserId,
        hasAllRegionsPermission,
        counselorUsers: saleDownliners,
        downlineUsers,
        viewUserId: roleRegionConfig.viewUserId,
        isFollowup: false,
        overallColor: "#4f46e5",
      }),
    [
      globalRegionsData.allNew,
      reportData.all_new,
      reportData.totalLeads,
      selectedRegionId,
      selectedBranchId,
      selectedUserId,
      hasAllRegionsPermission,
      saleDownliners,
      downlineUsers,
      roleRegionConfig.viewUserId,
    ],
  );

  const joiningsRegionalCards = useMemo(
    () =>
      buildPreSalesRegionalCardsData({
        rawGlobalRegions: globalRegionsData.joiningsNew?.user_leads_counts,
        rawFilteredRegions: reportData.joinings_new?.user_leads_counts,
        globalTotalCount: globalRegionsData.joiningsNew?.total,
        filteredTotalCount:
          reportData.joinings_new?.total ?? reportData.joiningCount,
        selectedRegionId,
        selectedBranchId,
        selectedUserId,
        hasAllRegionsPermission,
        counselorUsers: saleDownliners,
        downlineUsers,
        viewUserId: roleRegionConfig.viewUserId,
        isFollowup: false,
        overallColor: "#059669",
      }),
    [
      globalRegionsData.joiningsNew,
      reportData.joinings_new,
      reportData.joiningCount,
      selectedRegionId,
      selectedBranchId,
      selectedUserId,
      hasAllRegionsPermission,
      saleDownliners,
      downlineUsers,
      roleRegionConfig.viewUserId,
    ],
  );

  const followupRegionalCards = useMemo(
    () =>
      buildPreSalesRegionalCardsData({
        rawGlobalRegions: globalRegionsData.followupLeadsNew?.user_leads_counts,
        rawFilteredRegions: reportData.followup_leads_new?.user_leads_counts,
        globalTotalCount: globalRegionsData.followupLeadsNew?.total_followups,
        filteredTotalCount:
          reportData.followup_leads_new?.total_followups ??
          reportData.totalFollowups,
        selectedRegionId,
        selectedBranchId,
        selectedUserId,
        hasAllRegionsPermission,
        counselorUsers: saleDownliners,
        downlineUsers,
        viewUserId: roleRegionConfig.viewUserId,
        isFollowup: true,
        overallColor: "#0284c7",
      }),
    [
      globalRegionsData.followupLeadsNew,
      reportData.followup_leads_new,
      reportData.totalFollowups,
      selectedRegionId,
      selectedBranchId,
      selectedUserId,
      hasAllRegionsPermission,
      saleDownliners,
      downlineUsers,
      roleRegionConfig.viewUserId,
    ],
  );

  // Funnel rates & Follow-up percentages
  const conversionRate =
    reportData.apiPercentages?.joinings != null
      ? Number(reportData.apiPercentages.joinings).toFixed(1)
      : reportData.totalLeads
        ? ((reportData.joiningCount / reportData.totalLeads) * 100).toFixed(1)
        : "0.0";

  const validRate =
    reportData.apiPercentages?.valid_leads != null
      ? Number(reportData.apiPercentages.valid_leads).toFixed(1)
      : reportData.totalLeads
        ? ((reportData.validLeads / reportData.totalLeads) * 100).toFixed(1)
        : "0.0";

  const eligibleRate = reportData.validLeads
    ? ((reportData.eligibleLeads / reportData.validLeads) * 100).toFixed(1)
    : "0.0";

  const interestedRate = reportData.eligibleLeads
    ? ((reportData.interestedLeads / reportData.eligibleLeads) * 100).toFixed(1)
    : "0.0";

  const joiningFromInterestedRate = reportData.interestedLeads
    ? ((reportData.joiningCount / reportData.interestedLeads) * 100).toFixed(1)
    : "0.0";

  const totalFollowups = Number(reportData.totalFollowups ?? 0);
  const handledFollowups = Number(reportData.handledFollowups ?? 0);
  const unhandledFollowups = Number(reportData.unhandledFollowups ?? 0);

  const followupHandledRate =
    totalFollowups > 0
      ? ((handledFollowups / totalFollowups) * 100).toFixed(1)
      : "0.0";
  const followupUnhandledRate =
    totalFollowups > 0
      ? ((unhandledFollowups / totalFollowups) * 100).toFixed(1)
      : "0.0";

  const avgTotalLeads = reportData.avgTotalLeads ?? 0;
  const avgLiveLeads = reportData.avgLiveLeads ?? 0;
  const avgAssignLeads = reportData.avgAssignLeads ?? 0;
  const avgOpenLeads = reportData.avgOpenLeads ?? 0;

  // ==========================================================================
  // CSV / Excel Export (Matches AdmissionReport.jsx XLSX pattern)
  // ==========================================================================
  const handleDownloadCSV = () => {
    if (isLoading) {
      CommonMessage("warning", "Please wait for report data to finish loading");
      return;
    }

    try {
      const rows = [];
      rows.push(["ACTE CRM — Pre-Sales Analytics & Conversion Report"]);
      rows.push([
        "Period:",
        selectedDates?.[0]
          ? `${moment(selectedDates[0]).format("DD/MM/YYYY")} to ${moment(selectedDates[1]).format("DD/MM/YYYY")}`
          : "All Time",
      ]);
      rows.push(["Generated At:", moment().format("YYYY-MM-DD HH:mm:ss")]);
      rows.push([]);

      // 1. Lead Inflow & Allocation
      rows.push(["1. LEAD INFLOW & ALLOCATION"]);
      rows.push([
        "Metric",
        "Total Count",
        "Daily Average",
        "Notes / Breakdown",
      ]);
      rows.push([
        "Total Leads",
        reportData.totalLeads ?? 0,
        avgTotalLeads,
        "100% Inbound Volume",
      ]);
      rows.push([
        "Picked from Live Leads",
        reportData.liveLeads ?? 0,
        avgLiveLeads,
        "Real-time Inflow",
      ]);
      rows.push([
        "Picked from Assigned Leads",
        reportData.assignedLeads ?? 0,
        avgAssignLeads,
        `Awaiting: ${reportData.awaitingLeads ?? 0} | Consigned: ${reportData.consignedLeads ?? 0}`,
      ]);
      rows.push([
        "  - Consigned Leads",
        reportData.consignedLeads ?? 0,
        "-",
        "Consigned to Sale Executive",
      ]);
      rows.push([
        "  - Awaiting Leads",
        reportData.awaitingLeads ?? 0,
        "-",
        "Awaiting Sale Executive Action",
      ]);
      rows.push([
        "Picked from Open Leads",
        reportData.openLeads ?? 0,
        avgOpenLeads,
        "Pending Assignment",
      ]);
      rows.push([]);

      // 2. Regional & User-Wise Leads Summary (`all_new`)
      rows.push(["2. REGIONAL & USER-WISE LEADS SUMMARY"]);
      rows.push([
        "Card Title",
        "Total Leads",
        "Counsellor / User",
        "User Leads",
      ]);
      leadsRegionalCards.forEach((card) => {
        (card.users || []).forEach((u) => {
          rows.push([card.title, card.totalCount, u.name, u.count]);
        });
      });
      rows.push([]);

      // 3. Lead Qualification & Conversion Lifecycle
      rows.push(["3. LEAD QUALIFICATION & CONVERSION LIFECYCLE"]);
      rows.push(["Stage", "Volume Count", "Conversion Rate"]);
      rows.push([
        "1. Valid Leads",
        reportData.validLeads ?? 0,
        `${validRate}% of Total`,
      ]);
      rows.push([
        "2. Eligible Leads",
        reportData.eligibleLeads ?? 0,
        `${eligibleRate}% of Valid`,
      ]);
      rows.push([
        "3. Interested Leads",
        reportData.interestedLeads ?? 0,
        `${interestedRate}% of Eligible`,
      ]);
      rows.push([
        "4. Nxt Follow-up Leads",
        reportData.nextFollowupLeads ?? 0,
        "Active Nurturing",
      ]);
      rows.push([
        "5. Joining Count",
        reportData.joiningCount ?? 0,
        `${joiningFromInterestedRate}% Win Rate`,
      ]);
      rows.push([]);

      // 4. Subcategory Breakdown by Stage
      rows.push(["4. SUBCATEGORY BREAKDOWN BY STAGE"]);
      rows.push(["Main Stage", "Subcategory", "Volume Count"]);
      (reportData.validSubcategories || []).forEach((sub) => {
        rows.push(["Valid Leads", sub.name, sub.count]);
      });
      (reportData.eligibleSubcategories || []).forEach((sub) => {
        rows.push(["Eligible Leads", sub.name, sub.count]);
      });
      (reportData.interestedSubcategories || []).forEach((sub) => {
        rows.push(["Interested Leads", sub.name, sub.count]);
      });
      (reportData.nxtFollowupSubcategories || []).forEach((sub) => {
        rows.push(["Nxt Follow-up Leads", sub.name, sub.count]);
      });
      rows.push([]);

      // 5. Regional & User-Wise Joinings Summary (`joinings_new`)
      rows.push(["5. REGIONAL & USER-WISE JOININGS SUMMARY"]);
      rows.push([
        "Card Title",
        "Total Joinings",
        "Counsellor / User",
        "User Joinings",
      ]);
      joiningsRegionalCards.forEach((card) => {
        (card.users || []).forEach((u) => {
          rows.push([card.title, card.totalCount, u.name, u.count]);
        });
      });
      rows.push([]);

      // 6. Follow-up Activity Status & User-Wise Breakdown (`followup_leads_new`)
      rows.push(["6. FOLLOW-UP ACTIVITY & STATUS"]);
      rows.push(["Follow-up Category", "Volume Count", "Rate %"]);
      rows.push(["Total Follow-ups", totalFollowups, "100%"]);
      rows.push([
        "Handled Follow-ups",
        handledFollowups,
        `${followupHandledRate}%`,
      ]);
      rows.push([
        "Un-Handled Follow-ups",
        unhandledFollowups,
        `${followupUnhandledRate}%`,
      ]);
      rows.push([]);

      rows.push(["6B. USER-WISE & REGIONAL FOLLOW-UP BREAKDOWN"]);
      rows.push([
        "Card Title",
        "Card Total Follow-ups",
        "Counsellor / User",
        "User Total Follow-ups",
        "Handled",
        "Pending (Unhandled)",
        "Handled Rate (%)",
      ]);
      followupRegionalCards.forEach((card) => {
        (card.users || []).forEach((u) => {
          const hRate =
            u.count > 0
              ? `${((u.handled / u.count) * 100).toFixed(1)}%`
              : "0.0%";
          rows.push([
            card.title,
            card.totalCount,
            u.name,
            u.count,
            u.handled,
            u.unhandled,
            hRate,
          ]);
        });
      });
      rows.push([]);

      // 7. Acquisition Channel Attribution (Sources)
      rows.push(["7. ACQUISITION CHANNEL ATTRIBUTION (SOURCES)"]);
      rows.push(["Source Channel", "Leads Count", "Share (%)"]);
      (reportData.leadSources || []).forEach((src) => {
        rows.push([src.name, src.count, `${src.share}%`]);
      });
      rows.push([]);

      // 8. Acquisition Sub-Sources
      rows.push(["8. ACQUISITION SUB-SOURCES ATTRIBUTION"]);
      rows.push(["Sub-Source Name", "Parent Channel", "Leads Count"]);
      (reportData.leadSubSources || []).forEach((sub) => {
        rows.push([sub.name, sub.parent, sub.count]);
      });
      rows.push([]);

      // 9. Enquiry Form Domain Origins Breakdown
      rows.push(["9. ENQUIRY FORM — DOMAIN ORIGINS BREAKDOWN"]);
      rows.push([
        "Domain Origin",
        "Sub-Source",
        "Parent Channel",
        "Leads Count",
        "Share (%)",
      ]);
      (reportData.domainOrigins || []).forEach((dom) => {
        rows.push([
          dom.name,
          "Enquiry Form",
          "Website",
          dom.count,
          `${dom.share}%`,
        ]);
      });

      const worksheet = XLSX.utils.aoa_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Pre-Sales Report");
      XLSX.writeFile(
        workbook,
        `PreSales_Report_${getFormattedDateString(selectedDates[0], selectedDates[1])}.csv`,
      );

      CommonMessage("success", "CSV downloaded successfully!");
    } catch (error) {
      console.error("CSV Export Error:", error);
      CommonMessage("error", "Failed to export CSV report");
    }
  };

  // ==========================================================================
  // High-Resolution Paginated A4 PDF Export (Matches AdmissionReport.jsx)
  // ==========================================================================
  const handleDownloadPDF = async () => {
    if (isLoading) {
      CommonMessage("warning", "Please wait for report data to finish loading");
      return;
    }

    const toastKey = "presales-summary-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Pre-Sales Summary PDF...",
        key: toastKey,
        duration: 0,
      });

      await new Promise((resolve) => setTimeout(resolve, 80));

      if (document.fonts) {
        await document.fonts.ready;
      }

      if (!pdfExportRef.current) {
        throw new Error("Export container not ready");
      }

      const filename = `PreSales_Report_${getFormattedDateString(selectedDates[0], selectedDates[1])}.pdf`;
      const exported = await exportReportPagesToPdf({
        rootEl: pdfExportRef.current,
        filename,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Pre-Sales Summary PDF (${curr}/${total})...`,
              key: toastKey,
              duration: 0,
            });
          }
        },
      });
      if (!exported) {
        throw new Error("No PDF pages generated");
      }

      message.destroy(toastKey);
      CommonMessage("success", "Pre-Sales PDF report downloaded successfully!");
    } catch (error) {
      message.destroy(toastKey);
      console.error("PDF Export Error:", error);
      CommonMessage("error", "Failed to generate PDF report");
    } finally {
      setIsExporting(false);
    }
  };

  const downloadMenuItems = [
    {
      key: "pdf",
      label: (
        <div className="presales_export_menu_item">
          <div className="presales_export_icon_box presales_export_icon_pdf">
            <FiFileText />
          </div>
          <div className="presales_export_text_box">
            <span className="presales_export_title">Download as PDF</span>
            <span className="presales_export_desc">
              Formatted executive report
            </span>
          </div>
        </div>
      ),
      onClick: handleDownloadPDF,
    },
    { type: "divider" },
    {
      key: "csv",
      label: (
        <div className="presales_export_menu_item">
          <div className="presales_export_icon_box presales_export_icon_csv">
            <FiTable />
          </div>
          <div className="presales_export_text_box">
            <span className="presales_export_title">Download as CSV</span>
            <span className="presales_export_desc">
              Spreadsheet data export
            </span>
          </div>
        </div>
      ),
      onClick: handleDownloadCSV,
    },
  ];

  const leadsSectionMeta = resolveRegionalHeaderMeta({
    metricTitle: "Leads",
    hasAllRegionsPermission,
    selectedRegionId,
    selectedBranchId,
    selectedUserId,
    counselorUsers: saleDownliners,
    downlineUsers,
  });

  const joiningsSectionMeta = resolveRegionalHeaderMeta({
    metricTitle: "Joinings",
    hasAllRegionsPermission,
    selectedRegionId,
    selectedBranchId,
    selectedUserId,
    counselorUsers: saleDownliners,
    downlineUsers,
  });

  const followupsSectionMeta = resolveRegionalHeaderMeta({
    metricTitle: "Follow-ups",
    hasAllRegionsPermission,
    selectedRegionId,
    selectedBranchId,
    selectedUserId,
    counselorUsers: saleDownliners,
    downlineUsers,
  });

  const highlightUserId = !hasAllRegionsPermission
    ? roleRegionConfig.viewUserId
    : "";

  if (activeTab === "detailed") {
    return (
      <PreSalesDetailsReport
        onBack={onBack}
        onSwitchTab={handleSwitchTab}
        summaryStartAndEndDate={selectedDates}
        saleRoleId={saleRoleId}
        roleIds={roleIds}
        initialRegionId={selectedRegionId}
        initialBranchId={selectedBranchId}
        initialSelectedUsers={selectedUserId}
      />
    );
  }

  return (
    <div className="presales_report_wrapper">
      {/* ====================================================================
          1. Header & Controls
          ==================================================================== */}
      <div className="presales_header_card" style={{ marginBottom: 14 }}>
        <div className="presales_header_left">
          {onBack && (
            <Tooltip placement="top" title="Back to Summary">
              <Button onClick={onBack} className="wcd-back-btn">
                <FiArrowLeft size={16} />
              </Button>
            </Tooltip>
          )}
          <div className="presales_header_icon_box">
            <TbReportAnalytics />
          </div>
          <div>
            <h1 className="presales_header_title">Pre-Sales Report</h1>
            <p className="presales_header_subtitle">
              Comprehensive analytics on lead inflow, qualification stages,
              follow-up execution, and enrollment conversions
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <Dropdown
            menu={{ items: downloadMenuItems }}
            trigger={["click"]}
            placement="bottomRight"
            disabled={isLoading || isExporting}
          >
            <Tooltip
              title={
                isExporting
                  ? "Generating Export..."
                  : "Export Report (PDF / CSV)"
              }
            >
              <button
                className={`presales_icon_button ${isExporting ? "is_exporting" : ""}`}
                aria-label="Export Data"
                disabled={isLoading || isExporting}
              >
                {isExporting ? (
                  <RedoOutlined spin style={{ color: "#6366f1" }} />
                ) : (
                  <FiDownload />
                )}
              </button>
            </Tooltip>
          </Dropdown>

          <Tooltip placement="top" title="Refresh">
            <Button
              className="newreports_refresh_button"
              onClick={handleRefresh}
              aria-label="Refresh Report"
            >
              <RedoOutlined
                className="refresh_icon"
                spin={isRefreshing || isLoading}
              />
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* ====================================================================
          Pre-Sales Top-Level Tabs: Summary | Detailed
          ==================================================================== */}
      <div className="accounts_main_tabs_bar">
        <button
          type="button"
          className="accounts_main_tab_btn active"
          onClick={() => setActiveTab("summary")}
        >
          <FiBarChart2 size={15} />
          <span>Summary</span>
        </button>
        <button
          type="button"
          className="accounts_main_tab_btn"
          onClick={() => setActiveTab("detailed")}
        >
          <FiFileText size={15} />
          <span>Detailed</span>
        </button>
      </div>

      {/* ====================================================================
          Filters Row (Matches AdmissionReport.jsx permission & alignment)
          ==================================================================== */}
      <Row gutter={[12, 8]} style={{ marginTop: "0px" }}>
        <Col span={24}>
          <Row gutter={[12, 8]} align="middle">
            <Col flex="1 1 240px" style={{ maxWidth: 290 }}>
              <CommonMuiCustomDatePicker
                label="Select Date"
                width="100%"
                value={selectedDates}
                onDateChange={(dates) => {
                  setSelectedDates(dates);
                  fetchPreSalesData({
                    startDate: dates?.[0],
                    endDate: dates?.[1],
                  });
                }}
              />
            </Col>

            {canFilterRegion && (
              <Col flex="1 1 150px" style={{ maxWidth: 195 }}>
                <CommonSelectField
                  height="33px"
                  label="Select Region"
                  labelMarginTop="0px"
                  labelFontSize="11px"
                  options={regionOptions}
                  onChange={(e) => handleRegionFilterChange(e.target.value)}
                  value={selectedRegionId}
                  disableClearable={isRegionDisabled ? true : false}
                  disabled={isRegionDisabled}
                />
              </Col>
            )}

            {canFilterBranch && (
              <Col flex="1 1 150px" style={{ maxWidth: 195 }}>
                <CommonSelectField
                  height="33px"
                  label="Select Branch"
                  labelMarginTop="0px"
                  labelFontSize="11px"
                  options={filterBranchOptions}
                  onChange={(e) => handleBranchFilterChange(e.target.value)}
                  value={selectedBranchId}
                  disableClearable={false}
                  disabled={selectedRegionId == 3 ? true : false}
                />
              </Col>
            )}

            {canFilterUser && (
              <Col flex="1 1 160px" style={{ maxWidth: 205 }}>
                <CommonMultiSelectField
                  height="34px"
                  label="Select User"
                  labelMarginTop="1px"
                  labelFontSize="11px"
                  width="100%"
                  options={saleDownliners}
                  onChange={handleSelectUser}
                  onBlur={handleSelectUserBlur}
                  value={selectedUserId}
                />
              </Col>
            )}
          </Row>
        </Col>
      </Row>

      <Divider className="customer_statusupdate_divider" />

      {isLoading ? (
        <PreSalesReportsSkeleton />
      ) : (
        <div ref={reportContentRef} className="presales_printable_content">
          {/* ====================================================================
              1. Lead Inflow & Allocation (4 Metrics)
              ==================================================================== */}
          <div className="presales_section_header" style={{ marginTop: 20 }}>
            <h2 className="presales_section_title">
              <FiCompass style={{ color: "#5b69ca" }} size={19} /> Lead Inflow
              &amp; Allocation
            </h2>
            <span className="presales_section_title_badge">Top of Funnel</span>
          </div>

          <Row gutter={[16, 16]}>
            {/* Total Leads */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_indigo">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Total Leads</p>
                    <h3 className="presales_stat_value">
                      {formatCount(reportData.totalLeads)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiUsers />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiTrendingUp size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      {avgTotalLeads}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">leads / day</span>
                </div>
              </div>
            </Col>

            {/* Live Leads */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_emerald">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">
                      Picked from Live Leads
                    </p>
                    <h3 className="presales_stat_value">
                      {formatCount(reportData.liveLeads)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiActivity />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <HiOutlineSparkles size={13} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">{avgLiveLeads}</strong>
                  </span>
                  <span className="presales_stat_subtext">leads / day</span>
                </div>
              </div>
            </Col>

            {/* Assigned Leads */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_sky">
                <div className="presales_card_top">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="presales_card_title_row">
                      <p className="presales_stat_label" style={{ margin: 0 }}>
                        Picked from Assigned Leads
                      </p>
                    </div>
                    <h3 className="presales_stat_value">
                      {formatCount(reportData.assignedLeads)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiUserCheck />
                  </div>
                </div>
                <div className="presales_card_bottom presales_assign_card_bottom">
                  <div>
                    <span className="presales_badge presales_badge_awaiting">
                      <span className="presales_assign_dot dot_awaiting" />
                      <span className="presales_assign_lbl">Awaiting:</span>
                      <strong className="presales_assign_val">
                        {formatCount(reportData.awaitingLeads)}
                      </strong>
                    </span>
                  </div>
                  <div>
                    <span className="presales_badge presales_badge_consigned">
                      <span className="presales_assign_dot dot_consigned" />
                      <span className="presales_assign_lbl">Consigned:</span>
                      <strong className="presales_assign_val">
                        {formatCount(reportData.consignedLeads)}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            </Col>

            {/* Open Leads */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_amber">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">
                      Picked from Open Leads
                    </p>
                    <h3 className="presales_stat_value">
                      {formatCount(reportData.openLeads)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiClock />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiClock size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">{avgOpenLeads}</strong>
                  </span>
                  <span className="presales_stat_subtext">leads / day</span>
                </div>
              </div>
            </Col>
          </Row>

          {/* ====================================================================
              2. Leads Summary & Regional Distribution (`all_new`)
              ==================================================================== */}
          <PreSalesRegionalSection
            title={leadsSectionMeta.sectionTitle}
            icon={<FiUsers style={{ color: "#4f46e5" }} size={19} />}
            badgeText={leadsSectionMeta.badgeText}
            badgeStyle={{ background: "#eef2ff", color: "#4f46e5" }}
            cards={leadsRegionalCards}
            emptyText="No user leads recorded"
            progressBarColor="rgb(79, 70, 229)"
            highlightUserId={highlightUserId}
            metricNoun="Leads"
            marginTop={28}
          />

          {/* ====================================================================
              3. Qualification Pipeline & Conversion (5 Metrics)
              ==================================================================== */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <TbTargetArrow style={{ color: "#059669" }} size={19} /> Lead
              Qualification &amp; Conversion Lifecycle
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#ecfdf5", color: "#059669" }}
            >
              {conversionRate}% Net Conversion
            </span>
          </div>

          <div className="presales_funnel_container">
            <div className="presales_funnel_steps">
              {/* Step 1: Valid Leads */}
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <p className="presales_funnel_step_label">1. Valid Leads</p>
                  <div className="presales_funnel_count_row">
                    <span className="presales_funnel_step_count">
                      {formatCount(reportData.validLeads)}
                    </span>
                    <span className="presales_funnel_step_rate">
                      {validRate}% of Total
                    </span>
                  </div>
                </div>
                <div className="presales_funnel_subitems">
                  {(reportData.validSubcategories || []).map((sub) => (
                    <div className="presales_funnel_subitem" key={sub.name}>
                      <span className="presales_funnel_subitem_name">
                        <span
                          className="presales_subitem_dot"
                          style={{ background: sub.color || "#16a34a" }}
                        />
                        {sub.name}
                      </span>
                      <span className="presales_funnel_subitem_count">
                        {formatCount(sub.count)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <FiArrowRight className="presales_funnel_arrow" />

              {/* Step 2: Eligible Leads */}
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <p className="presales_funnel_step_label">
                    2. Eligible Leads
                  </p>
                  <div className="presales_funnel_count_row">
                    <span className="presales_funnel_step_count">
                      {formatCount(reportData.eligibleLeads)}
                    </span>
                    <span className="presales_funnel_step_rate">
                      {eligibleRate}% of Valid
                    </span>
                  </div>
                </div>
                <div className="presales_funnel_subitems">
                  {(reportData.eligibleSubcategories || []).map((sub) => (
                    <div className="presales_funnel_subitem" key={sub.name}>
                      <span className="presales_funnel_subitem_name">
                        <span
                          className="presales_subitem_dot"
                          style={{ background: sub.color || "#4f46e5" }}
                        />
                        {sub.name}
                      </span>
                      <span className="presales_funnel_subitem_count">
                        {formatCount(sub.count)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <FiArrowRight className="presales_funnel_arrow" />

              {/* Step 3: Interested Leads */}
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <p className="presales_funnel_step_label">
                    3. Interested Leads
                  </p>
                  <div className="presales_funnel_count_row">
                    <span className="presales_funnel_step_count">
                      {formatCount(reportData.interestedLeads)}
                    </span>
                    <span className="presales_funnel_step_rate">
                      {interestedRate}% of Eligible
                    </span>
                  </div>
                </div>
                <div className="presales_funnel_subitems">
                  {(reportData.interestedSubcategories || []).map((sub) => (
                    <div className="presales_funnel_subitem" key={sub.name}>
                      <span className="presales_funnel_subitem_name">
                        <span
                          className="presales_subitem_dot"
                          style={{ background: sub.color || "#ea580c" }}
                        />
                        {sub.name}
                      </span>
                      <span className="presales_funnel_subitem_count">
                        {formatCount(sub.count)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <FiArrowRight className="presales_funnel_arrow" />

              {/* Step 4: Follow-up Leads */}
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <p className="presales_funnel_step_label">
                    4. Nxt Follow-up Leads
                  </p>
                  <div className="presales_funnel_count_row">
                    <span className="presales_funnel_step_count">
                      {formatCount(reportData.nextFollowupLeads)}
                    </span>
                    <span
                      className="presales_funnel_step_rate"
                      style={{ color: "#ea580c" }}
                    >
                      Active Nurturing
                    </span>
                  </div>
                </div>
                <div className="presales_funnel_subitems">
                  {(reportData.nxtFollowupSubcategories || []).map((sub) => (
                    <Tooltip
                      key={sub.name}
                      title={`${sub.name}: ${formatCount(sub.count)}`}
                      placement="top"
                      mouseEnterDelay={0.1}
                    >
                      <div className="presales_funnel_subitem">
                        <span className="presales_funnel_subitem_name">
                          <span
                            className="presales_subitem_dot"
                            style={{ background: sub.color || "#0284c7" }}
                          />
                          <span className="presales_subitem_text">
                            {sub.name}
                          </span>
                        </span>
                        <span className="presales_funnel_subitem_count">
                          {formatCount(sub.count)}
                        </span>
                      </div>
                    </Tooltip>
                  ))}
                </div>
              </div>

              <FiArrowRight className="presales_funnel_arrow" />

              {/* Step 5: Joining Count */}
              <div className="presales_funnel_step hero_step">
                <div className="presales_funnel_step_header">
                  <p
                    className="presales_funnel_step_label"
                    style={{ color: "#047857" }}
                  >
                    ★ Joining Count
                  </p>
                  <div className="presales_funnel_count_row">
                    <span
                      className="presales_funnel_step_count"
                      style={{ color: "#047857" }}
                    >
                      {formatCount(reportData.joiningCount)}
                    </span>
                    <span
                      className="presales_funnel_step_rate"
                      style={{ color: "#059669" }}
                    >
                      {joiningFromInterestedRate}% Win Rate
                    </span>
                  </div>
                </div>

                <div className="presales_funnel_hero_box">
                  <div className="presales_funnel_hero_tag">
                    <span>🎯 Goal Achievement</span>
                  </div>
                  <div className="presales_funnel_hero_stat">
                    <span className="presales_funnel_hero_stat_label">
                      Net Conversion
                    </span>
                    <strong className="presales_funnel_hero_stat_val">
                      {conversionRate}%
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ====================================================================
              4. Joinings Summary & Regional Distribution (`joinings_new`)
              ==================================================================== */}
          <PreSalesRegionalSection
            title={joiningsSectionMeta.sectionTitle}
            icon={
              <HiOutlineAcademicCap style={{ color: "#059669" }} size={20} />
            }
            badgeText={joiningsSectionMeta.badgeText}
            badgeStyle={{ background: "#ecfdf5", color: "#059669" }}
            cards={joiningsRegionalCards}
            emptyText="No user joinings recorded"
            progressBarColor="rgb(5, 150, 105)"
            highlightUserId={highlightUserId}
            metricNoun="Joinings"
            marginTop={28}
          />

          {/* ====================================================================
              5. Follow-up Activity & Status + User-Wise Regional Distribution
              ==================================================================== */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <FiPhoneCall style={{ color: "#0284c7" }} size={18} /> Follow-up
              Activity &amp; Status
            </h2>
            <span
              className="presales_section_title_badge"
              style={{
                background: "#f0fdf4",
                color: "#16a34a",
                borderColor: "#bbf7d0",
              }}
            >
              {followupHandledRate}% Handled Rate
            </span>
          </div>

          <Row gutter={[16, 16]}>
            {/* 1. Total Followup Count */}
            <Col xs={24} sm={24} md={8}>
              <div className="presales_stat_card presales_theme_sky">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Total Follow-ups</p>
                    <h3 className="presales_stat_value">
                      {formatCount(totalFollowups)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiPhoneCall size={17} />
                  </div>
                </div>

                <div className="presales_followup_progress_box">
                  <div className="presales_followup_progress_track">
                    <div
                      className="presales_followup_progress_fill handled"
                      style={{ width: `${followupHandledRate}%` }}
                    />
                    <div
                      className="presales_followup_progress_fill unhandled"
                      style={{ width: `${followupUnhandledRate}%` }}
                    />
                  </div>
                  <div className="presales_followup_progress_labels">
                    <span style={{ color: "#16a34a", fontWeight: 600 }}>
                      ● {followupHandledRate}% Handled
                    </span>
                    <span style={{ color: "#e11d48", fontWeight: 600 }}>
                      ● {followupUnhandledRate}% Pending
                    </span>
                  </div>
                </div>

                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#f0f9ff",
                      color: "#0284c7",
                      borderColor: "#bae6fd",
                    }}
                  >
                    <FiTrendingUp size={12} /> Total Scheduled
                  </span>
                  <span className="presales_stat_subtext">
                    Counselor pipeline
                  </span>
                </div>
              </div>
            </Col>

            {/* 2. Handled Followup Count */}
            <Col xs={24} sm={24} md={8}>
              <div className="presales_stat_card presales_theme_emerald">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Handled Follow-ups</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#16a34a" }}
                    >
                      {formatCount(handledFollowups)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiPhoneForwarded size={17} />
                  </div>
                </div>

                <div className="presales_followup_progress_box">
                  <div className="presales_followup_progress_track">
                    <div
                      className="presales_followup_progress_fill handled"
                      style={{ width: `${followupHandledRate}%` }}
                    />
                  </div>
                  <div className="presales_followup_progress_labels">
                    <span style={{ color: "#16a34a", fontWeight: 600 }}>
                      {followupHandledRate}% Execution Rate
                    </span>
                    <span style={{ color: "#64748b" }}>Actioned</span>
                  </div>
                </div>

                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#ecfdf5",
                      color: "#059669",
                      borderColor: "#a7f3d0",
                    }}
                  >
                    <FiCheckCircle size={12} /> Contact Completed
                  </span>
                  <span className="presales_stat_subtext">Calls logged</span>
                </div>
              </div>
            </Col>

            {/* 3. Un-Handled Followup Count */}
            <Col xs={24} sm={24} md={8}>
              <div className="presales_stat_card presales_theme_rose">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Un-Handled Follow-ups</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#e11d48" }}
                    >
                      {formatCount(unhandledFollowups)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiPhoneMissed size={17} />
                  </div>
                </div>

                <div className="presales_followup_progress_box">
                  <div className="presales_followup_progress_track">
                    <div
                      className="presales_followup_progress_fill unhandled"
                      style={{ width: `${followupUnhandledRate}%` }}
                    />
                  </div>
                  <div className="presales_followup_progress_labels">
                    <span style={{ color: "#e11d48", fontWeight: 600 }}>
                      {followupUnhandledRate}% Backlog Rate
                    </span>
                    <span style={{ color: "#e11d48" }}>Pending action</span>
                  </div>
                </div>

                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#fff1f2",
                      color: "#e11d48",
                      borderColor: "#fecdd3",
                    }}
                  >
                    <FiClock size={12} /> Pending Outreach
                  </span>
                  <span className="presales_stat_subtext">
                    Needs counselor call
                  </span>
                </div>
              </div>
            </Col>
          </Row>

          {/* Follow-ups User-Wise & Regional Distribution (`followup_leads_new`) */}
          <PreSalesRegionalSection
            title={followupsSectionMeta.sectionTitle}
            icon={<FiPhoneCall style={{ color: "#0284c7" }} size={18} />}
            badgeText={followupsSectionMeta.badgeText}
            badgeStyle={{ background: "#f0f9ff", color: "#0284c7" }}
            cards={followupRegionalCards}
            emptyText="No user follow-ups recorded"
            progressBarColor={USER_PROGRESS_BAR_COLOR}
            highlightUserId={highlightUserId}
            metricNoun="Follow-ups"
            isFollowup={true}
            marginTop={24}
          />

          {/* ====================================================================
              6. Channel & Attribution Breakdown (Sources, Sub-Sources & Domains)
              Matches AdmissionReport.jsx Domain Origins inside Enquiry Form
              ==================================================================== */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <FiLayers style={{ color: "#6366f1" }} size={17} /> Acquisition
              Channel Attribution
            </h2>
            <span className="presales_section_title_badge">
              Source &amp; Sub-Source Analytics
            </span>
          </div>

          <Row gutter={[16, 16]}>
            {/* Lead Sources Panel */}
            <Col xs={24} lg={12}>
              <div className="presales_panel_card">
                <div className="presales_panel_header">
                  <div className="presales_panel_title_box">
                    <div
                      className="presales_panel_title_icon"
                      style={{ background: "#eef2ff", color: "#4f46e5" }}
                    >
                      <FiCompass />
                    </div>
                    <div>
                      <h4 className="presales_panel_title">Lead Sources</h4>
                      <p className="presales_panel_subtitle">
                        Distribution across main marketing acquisition channels
                      </p>
                    </div>
                  </div>
                  <span className="presales_panel_total_badge">
                    {reportData.leadSourcesCount} Channels
                  </span>
                </div>

                <div className="presales_panel_body">
                  {reportData.leadSources.map((source, index) => (
                    <div key={index} className="presales_source_item">
                      <div className="presales_source_meta">
                        <span className="presales_source_name">
                          <span
                            className="presales_source_dot"
                            style={{ backgroundColor: source.color }}
                          />
                          {source.name}
                        </span>
                        <div className="presales_source_stats">
                          <span className="presales_source_count">
                            {formatCount(source.count)}
                          </span>
                          <span className="presales_source_pct">
                            {source.share}%
                          </span>
                        </div>
                      </div>
                      <div className="presales_source_bar_bg">
                        <div
                          className="presales_source_bar_fill"
                          style={{
                            width: `${source.share}%`,
                            backgroundColor: source.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Col>

            {/* Lead Sub-Sources & Enquiry Form Domain Origins Panel */}
            <Col xs={24} lg={12}>
              <div className="presales_panel_card">
                <div className="presales_panel_header">
                  <div className="presales_panel_title_box">
                    <div
                      className="presales_panel_title_icon"
                      style={{ background: "#f0fdf4", color: "#16a34a" }}
                    >
                      <FiLayers />
                    </div>
                    <div>
                      <h4 className="presales_panel_title">Lead Sub-Sources</h4>
                      <p className="presales_panel_subtitle">
                        Granular campaign, creative, and partner level
                        attribution
                      </p>
                    </div>
                  </div>
                  <span
                    className="presales_panel_total_badge"
                    style={{
                      background: "#f0fdf4",
                      color: "#16a34a",
                      borderColor: "#bbf7d0",
                    }}
                  >
                    {reportData.leadSubSourcesCount} Sub-Sources
                  </span>
                </div>

                <div className="presales_panel_body">
                  <div className="presales_subsource_grid">
                    {reportData.leadSubSources.map((sub, index) => {
                      const hasDomains =
                        Array.isArray(sub.domainOrigins) &&
                        sub.domainOrigins.length > 0;

                      if (!hasDomains) {
                        return (
                          <div
                            key={`${sub.parent}-${sub.name}-${index}`}
                            className="presales_subsource_row"
                          >
                            <div className="presales_subsource_name_box">
                              <span>{sub.name}</span>
                              <span className="presales_subsource_parent_tag">
                                {sub.parent}
                              </span>
                            </div>
                            <span className="presales_subsource_count_pill">
                              {formatCount(sub.count)} leads
                            </span>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={`${sub.parent}-${sub.name}-${index}`}
                          style={{
                            borderRadius: 8,
                            border: "1px solid #e2e8f0",
                            background: "#f8fafc",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              padding: "8px 12px",
                              background: "#f8fafc",
                            }}
                          >
                            <div className="presales_subsource_name_box">
                              <span>{sub.name}</span>
                              <span className="presales_subsource_parent_tag">
                                {sub.parent}
                              </span>
                            </div>
                            <span className="presales_subsource_count_pill">
                              {formatCount(sub.count)} leads
                            </span>
                          </div>

                          <div
                            style={{
                              padding: "8px 12px 10px",
                              background: "#ffffff",
                              borderTop: "1px solid #e2e8f0",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                marginBottom: 6,
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "10.5px",
                                  fontWeight: 600,
                                  color: "#64748b",
                                }}
                              >
                                Domain Origins ({sub.domainOrigins.length})
                              </span>
                              <span
                                style={{
                                  fontSize: "10.5px",
                                  fontWeight: 600,
                                  color: "#64748b",
                                }}
                              >
                                Total:{" "}
                                {formatCount(
                                  reportData.totalDomainOriginsCount,
                                )}{" "}
                                leads
                              </span>
                            </div>

                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns:
                                  "repeat(auto-fill, minmax(180px, 1fr))",
                                gap: 6,
                              }}
                            >
                              {sub.domainOrigins.map((dom) => {
                                const isActiveDom = dom.count > 0;
                                return (
                                  <div
                                    key={dom.name}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      gap: 8,
                                      padding: "5px 9px",
                                      borderRadius: 6,
                                      background: isActiveDom
                                        ? "#f0fdf4"
                                        : "#f8fafc",
                                      border: isActiveDom
                                        ? "1px solid #bbf7d0"
                                        : "1px solid #f1f5f9",
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 6,
                                        minWidth: 0,
                                      }}
                                    >
                                      <span
                                        style={{
                                          width: 6,
                                          height: 6,
                                          borderRadius: "50%",
                                          flexShrink: 0,
                                          background: isActiveDom
                                            ? "#16a34a"
                                            : "#cbd5e1",
                                        }}
                                      />
                                      <span
                                        style={{
                                          fontSize: "11.5px",
                                          fontWeight: isActiveDom ? 600 : 500,
                                          color: isActiveDom
                                            ? "#1e293b"
                                            : "#64748b",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          whiteSpace: "nowrap",
                                        }}
                                        title={dom.name}
                                      >
                                        {dom.name}
                                      </span>
                                    </div>
                                    <span
                                      style={{
                                        fontSize: "11px",
                                        fontWeight: 700,
                                        padding: "1px 7px",
                                        borderRadius: 999,
                                        flexShrink: 0,
                                        background: isActiveDom
                                          ? "#dcfce7"
                                          : "#ffffff",
                                        color: isActiveDom
                                          ? "#15803d"
                                          : "#64748b",
                                        border: isActiveDom
                                          ? "1px solid #86efac"
                                          : "1px solid #e2e8f0",
                                      }}
                                    >
                                      {formatCount(dom.count)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Col>
          </Row>
        </div>
      )}

      {/* Dedicated Off-Screen High-Resolution PDF Export Container */}
      <div
        ref={pdfExportRef}
        style={{
          position: "fixed",
          left: "-99999px",
          top: 0,
          width: 800,
          background: "#ffffff",
          zIndex: -1,
          pointerEvents: "none",
          fontFamily:
            "'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        }}
      >
        {isExporting && (
          <PreSalesPdfExportTemplate
            reportData={reportData}
            leadsRegionalCards={leadsRegionalCards}
            joiningsRegionalCards={joiningsRegionalCards}
            followupRegionalCards={followupRegionalCards}
            selectedDates={selectedDates}
            selectedRegionId={selectedRegionId}
            selectedBranchId={selectedBranchId}
            regionOptions={regionOptions}
            filterBranchOptions={filterBranchOptions}
            rates={{
              conversionRate,
              validRate,
              eligibleRate,
              interestedRate,
              joiningFromInterestedRate,
              followupHandledRate,
              followupUnhandledRate,
            }}
          />
        )}
      </div>
    </div>
  );
}
