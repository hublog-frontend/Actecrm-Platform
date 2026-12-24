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
  getUsersByTheirRole,
  getAdmissionsReportsCounts,
} from "../ApiService/action";
import { exportReportPagesToPdf } from "./pdfExportHelper";
import * as XLSX from "xlsx";
import {
  FiActivity,
  FiUserCheck,
  FiLayers,
  FiCompass,
  FiArrowLeft,
  FiTrendingUp,
  FiDownload,
  FiFileText,
  FiTable,
  FiChevronDown,
  FiChevronUp,
  FiBarChart2,
} from "react-icons/fi";
import AdmissionDetailsReport from "./AdmissionDetailsReport";
import { TbTargetArrow } from "react-icons/tb";
import {
  HiOutlineAcademicCap,
  HiOutlineSparkles,
  HiOutlineTrophy,
} from "react-icons/hi2";
import {
  getThisMonthDateRange,
  getFormattedDateString,
} from "../Common/Validation";
import { CommonMessage } from "../Common/CommonMessage";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import moment from "moment";
import { useSelector } from "react-redux";
import CommonSelectField from "../Common/CommonSelectField";

// Unified progress bar color for all user progress bars across all admission cards
const USER_PROGRESS_BAR_COLOR = "rgb(2, 132, 199)";

// Default / Initial API Mock Data matching the new backend API structure
const INITIAL_ADMISSION_REPORT_DATA = {
  admission: {
    total_count: 0,
    online_mode: 0,
    classroom_mode: 0,
  },
  sources: {
    direct: 0,
    website: 0,
    reference: 0,
    smo: 0,
    call: 0,
    live_chat: 0,
  },
  sub_sources: {
    branch: 0,
    instant_form: 0,
    reference: 0,
    whatsapp_smo: 0,
    enquiry_form: 0,
    ivr: 0,
    whatsapp_website: 0,
    google_ads: 0,
  },
  domain_origins: {
    "acte.in": 0,
    "learnovita.com": 0,
    "acte.co.in": 0,
    "acte.courses": 0,
    "Google Ads": 0,
    "careerfast.in": 0,
  },
  leadsCount: {
    all_leads: 0,
  },
  courseResult: [],
  companies_top_10_courses: [],
  region_branches_usersCounts: [],
};

// ---------------------------------------------------------------------------
// Dedicated Off-Screen Print Component for Executive Admissions PDF Report
// Matches AccountsPdfExportTemplate design: 800x1130 A4 pages & structured tables
// ---------------------------------------------------------------------------
function AdmissionPdfExportTemplate({
  admissionReportData,
  regionalCardsData = [],
  selectedDates,
  selectedModeOfTraining,
  selectedRegionId,
  selectedBranchId,
  regionOptions = [],
  filterBranchOptions = [],
}) {
  const formatPdfCount = (val) => {
    const num = Math.round(Number(val) || 0);
    return num.toLocaleString("en-IN");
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

  const stripDivNum = (title) =>
    String(title || "")
      .replace(/^\s*\d+\.\s*/, "")
      .trim();

  const isSelectedRegHub =
    selectedRegionId == 3 || String(selectedRegionId).toLowerCase() === "hub";
  const isBranchMode = Boolean(selectedRegionId && !isSelectedRegHub);

  let selectedRegionName = "";
  let selectedBranchName = "";
  if (selectedRegionId) {
    const regObj = regionOptions.find(
      (r) =>
        String(r.value || r.region_id || r.id) === String(selectedRegionId),
    );
    selectedRegionName =
      regObj?.label ||
      regObj?.region ||
      regObj?.name ||
      (selectedRegionId == 3 ? "Hub" : `Region ${selectedRegionId}`);
  }
  if (selectedBranchId) {
    const brObj = filterBranchOptions.find(
      (b) =>
        String(b.value || b.branch_id || b.id) === String(selectedBranchId),
    );
    selectedBranchName =
      brObj?.label ||
      brObj?.branch_name ||
      brObj?.name ||
      `Branch ${selectedBranchId}`;
  }

  const formatDivisionHeading = (rawTitle, cardId = "") => {
    const clean = stripDivNum(rawTitle);
    const isBranchCard = String(cardId || "").startsWith("branch-");
    if (isBranchCard && selectedRegionName) {
      return `${selectedRegionName.toUpperCase()} — ${clean}`;
    }
    return clean;
  };

  const branchCards = regionalCardsData.filter((c) =>
    String(c.id || "").startsWith("branch-"),
  );
  const regionCards = regionalCardsData.filter((c) =>
    String(c.id || "").startsWith("region-"),
  );
  const divisionCards =
    branchCards.length > 0
      ? branchCards
      : regionCards.length > 0
        ? regionCards
        : regionalCardsData.filter((c) =>
            String(c.id || "").startsWith("overall"),
          );

  // Build consolidated User Performance Ledger list from active cards
  const getRegionName = (name, id) => {
    const code = String(id || name || "").toUpperCase();
    if (code.includes("HUB")) return "Hub";
    if (code.includes("CHN")) return "Chennai";
    if (code.includes("BNG")) return "Bangalore";
    return "Branch";
  };

  const userBranchMap = {};
  branchCards.forEach((c) => {
    const bName = stripDivNum(c.title);
    (c.users || []).forEach((u) => {
      const key = u.id || u.name;
      if (key && !userBranchMap[key]) {
        userBranchMap[key] = bName;
      }
    });
  });
  const hasBranchBreakdown = Object.keys(userBranchMap).length > 0;

  const masterUsersMap = {};
  divisionCards.forEach((srcCard) => {
    (srcCard?.users || []).forEach((u) => {
      const key = u.id || u.name;
      if (!masterUsersMap[key]) {
        const parsed = splitUserLabel(u.name, u.id);
        masterUsersMap[key] = {
          id: key,
          view_user_id: parsed.code,
          user_name: parsed.name,
          rawName: u.name,
          divisionName: userBranchMap[key] || getRegionName(u.name, u.id),
          admissions: 0,
        };
      }
      masterUsersMap[key].admissions += Math.round(Number(u.count || 0));
    });
  });

  const masterUsersList = Object.values(masterUsersMap).sort(
    (a, b) => (b.admissions || 0) - (a.admissions || 0),
  );
  const totalMasterAdmissions = masterUsersList.reduce(
    (sum, u) => sum + (u.admissions || 0),
    0,
  );

  const normalizeFilterId = (val) => {
    if (val === null || val === undefined) return "";
    const trimmed = String(val).trim();
    return trimmed && trimmed.toLowerCase() !== "all" ? trimmed : "";
  };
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
      selectedRegionName ||
      "All"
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
      selectedBranchName ||
      "All"
    : "All";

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
        <div style={{ marginTop: "2px" }}>
          Mode: {selectedModeOfTraining || "All Modes"}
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
      <span>ACTE CRM Admissions Summary Report</span>
      <span>
        Page {pageNum} of {totalPages}
      </span>
    </div>
  );

  const pagesList = [];

  const totalAdm = Number(admissionReportData.totalAdmissions) || 0;
  const classroomAdm = Number(admissionReportData.directWalkinAdmissions) || 0;
  const onlineAdm = Number(admissionReportData.onlineAdmissions) || 0;
  const totalLeads = Number(admissionReportData.totalQualifiedLeads) || 0;
  const classroomShare =
    totalAdm > 0 ? `${((classroomAdm / totalAdm) * 100).toFixed(1)}%` : "0.0%";
  const onlineShare =
    totalAdm > 0 ? `${((onlineAdm / totalAdm) * 100).toFixed(1)}%` : "0.0%";

  const overallCard =
    regionalCardsData.find((c) => String(c.id || "").startsWith("overall")) ||
    regionalCardsData[0];
  const topOverallUser = overallCard?.users?.[0];
  const topCourse = admissionReportData.topCourses?.[0];

  // ---------------------------------------------------------------------------
  // PAGE 1: Executive Overview (4 KPI Cards + Metrics Overview + Division Totals)
  // ---------------------------------------------------------------------------
  const overviewMetricRows = [
    {
      label: "Total Admissions",
      count: totalAdm,
      avg: `${admissionReportData.dailyAverage || 0} / day`,
      share: `${admissionReportData.netConversionRate || 0}% Conv.`,
      topName: topOverallUser?.name || "-",
      topCount: topOverallUser ? topOverallUser.count : "-",
      color: "#059669",
    },
    {
      label: "Direct Walk-In (Classroom)",
      count: classroomAdm,
      avg: `${admissionReportData.walkinDailyAverage || 0} / day`,
      share: `${classroomShare} of Adm.`,
      topName: topCourse?.course || "-",
      topCount: topCourse ? topCourse.count : "-",
      color: "#4f46e5",
    },
    {
      label: "Online Mode Admissions",
      count: onlineAdm,
      avg: `${admissionReportData.onlineDailyAverage || 0} / day`,
      share: `${onlineShare} of Adm.`,
      topName: admissionReportData.leadSources?.[0]?.name || "-",
      topCount:
        admissionReportData.leadSources?.[0]?.count !== undefined
          ? admissionReportData.leadSources[0].count
          : "-",
      color: "#0284c7",
    },
    {
      label: "Total Qualified Leads",
      count: totalLeads,
      avg: `${admissionReportData.netConversionRate || 0}% Conversion`,
      share: `${totalAdm} / ${totalLeads}`,
      topName: admissionReportData.leadSubSources?.[0]?.name || "-",
      topCount:
        admissionReportData.leadSubSources?.[0]?.count !== undefined
          ? admissionReportData.leadSubSources[0].count
          : "-",
      color: "#7c3aed",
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
                ADMISSIONS SUMMARY REPORT
              </h2>
              <div style={{ fontSize: 10.5, color: "#64748b", marginTop: 1 }}>
                Executive Enrollment Performance & Regional Summary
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
            <div style={{ marginTop: "2px" }}>
              Mode: {selectedModeOfTraining || "All Modes"}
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
              label: "TOTAL ADMISSIONS",
              val: formatPdfCount(totalAdm),
              color: "#059669",
              bg: "#ecfdf5",
            },
            {
              label: "CONVERSION RATE",
              val: `${admissionReportData.netConversionRate || 0}%`,
              color: "#4f46e5",
              bg: "#f5f3ff",
            },
            {
              label: "DIRECT WALK-IN",
              val: formatPdfCount(classroomAdm),
              color: "#0284c7",
              bg: "#f0f9ff",
            },
            {
              label: "ONLINE ADMISSIONS",
              val: formatPdfCount(onlineAdm),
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

        {/* Table 1: Admission Metrics Overview */}
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          Admission Metrics Overview
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9,
            tableLayout: "fixed",
            marginBottom: 18,
          }}
        >
          <thead>
            <tr style={{ background: "#1e1b4b", color: "#ffffff" }}>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "26%" }}
              >
                Metric Section
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "14%" }}
              >
                Count
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "18%",
                }}
              >
                Daily Avg / Rate
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "16%",
                }}
              >
                Benchmark / Share
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "16%" }}
              >
                Top Highlight
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "10%" }}
              >
                Value
              </th>
            </tr>
          </thead>
          <tbody>
            {overviewMetricRows.map((row, idx) => (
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
                  {formatPdfCount(row.count)}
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
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "center",
                    color: "#475569",
                  }}
                >
                  {row.share}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    color: "#1e293b",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {row.topName}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "right",
                    fontWeight: 600,
                  }}
                >
                  {typeof row.topCount === "number"
                    ? formatPdfCount(row.topCount)
                    : row.topCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Table 2: Division Totals Summary */}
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
            : "Region Totals Summary"}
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
                style={{ padding: "6px 6px", textAlign: "left", width: "26%" }}
              >
                {isBranchMode ? "Region / Branch" : "Region Name"}
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
              >
                Admissions
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "20%",
                }}
              >
                Share / Rate
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "24%" }}
              >
                Top Performer
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "14%" }}
              >
                Top Count
              </th>
            </tr>
          </thead>
          <tbody>
            {regionalCardsData.map((card, idx) => {
              const isOverall =
                String(card.id || "").startsWith("overall") ||
                (Boolean(selectedBranchId) &&
                  String(card.id || "").startsWith("region-"));
              const topUser = card.users?.[0];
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
                      color: "#059669",
                      fontWeight: 700,
                    }}
                  >
                    {formatPdfCount(card.totalAdmissions)}
                  </td>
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
                      color: "#1e293b",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {topUser?.name || "-"}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "right",
                      fontWeight: 600,
                    }}
                  >
                    {topUser ? formatPdfCount(topUser.count) : "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>,
  );

  // ---------------------------------------------------------------------------
  // SECTION 1: Regional / Branch & User Breakdown Tables (Dynamic Pagination)
  // ---------------------------------------------------------------------------
  const secTitle =
    selectedBranchName && selectedRegionName && !isSelectedRegHub
      ? `Admissions Summary — ${selectedRegionName} | ${selectedBranchName}`
      : selectedRegionName
        ? isSelectedRegHub
          ? `Admissions Summary — ${selectedRegionName}`
          : `Branch-Wise Admissions Summary — ${selectedRegionName}`
        : "Admission Summary & Regional Distribution";

  const summaryTableHeight = 60 + regionalCardsData.length * 24;
  const MAX_PAGE_CONTENT_H = 920;
  const ROW_H = 22.5;
  const TABLE_OVERHEAD = 76;

  const sectionPages = [{ showSummary: true, blocks: [] }];
  let currentPage = sectionPages[0];
  let usedH = summaryTableHeight;

  const pushNewSectionPage = () => {
    const next = { showSummary: false, blocks: [] };
    sectionPages.push(next);
    currentPage = next;
    usedH = 0;
  };

  divisionCards.forEach((divCard, divIdx) => {
    const cleanDivName = stripDivNum(divCard.title);
    const tableHeading = formatDivisionHeading(divCard.title, divCard.id);
    const divTotal = Math.round(Number(divCard.totalAdmissions || 0));
    const divUsers = divCard.users || [];

    if (divUsers.length === 0) {
      const emptyH = 112;
      if (usedH > 0 && usedH + emptyH > MAX_PAGE_CONTENT_H) {
        pushNewSectionPage();
      }
      currentPage.blocks.push({
        key: `adm-${divCard.id || divIdx}-empty`,
        heading: tableHeading,
        cleanDivName,
        divTotal,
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
      if (fullTableH <= MAX_PAGE_CONTENT_H) {
        pushNewSectionPage();
      }
    }

    let cursor = 0;
    let chunkIdx = 0;
    while (cursor < divUsers.length) {
      const remainingH = MAX_PAGE_CONTENT_H - usedH;
      const maxRowsHere = Math.floor((remainingH - TABLE_OVERHEAD) / ROW_H);
      if (maxRowsHere < 6 && usedH > 0) {
        pushNewSectionPage();
        continue;
      }
      const safeCap = Math.max(6, maxRowsHere);
      const slice = divUsers.slice(cursor, cursor + safeCap);
      const isLastSlice = cursor + slice.length >= divUsers.length;
      const hasMultipleParts = chunkIdx > 0 || !isLastSlice;

      currentPage.blocks.push({
        key: `adm-${divCard.id || divIdx}-c${chunkIdx}`,
        heading: hasMultipleParts
          ? `${tableHeading} (Part ${chunkIdx + 1})`
          : tableHeading,
        cleanDivName,
        divTotal,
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

      if (!isLastSlice) {
        pushNewSectionPage();
      }
    }
  });

  sectionPages.forEach((secPage, secPageIdx) => {
    const pageSuffix =
      sectionPages.length > 1
        ? ` (${secPageIdx + 1}/${sectionPages.length})`
        : "";
    pagesList.push(
      <div
        key={`pdf-sec-div-${secPageIdx}`}
        className="accounts_pdf_page"
        style={PAGE_STYLE}
      >
        <div>
          {renderPageHeader(
            `1. ${secTitle.toUpperCase()}${pageSuffix}`,
            secPageIdx === 0
              ? `${branchCards.length > 0 ? "Branch" : "Region"} Totals & User-Level Admissions Breakdown`
              : `${secTitle} — Continued`,
            "#4f46e5",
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
                {branchCards.length > 0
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
                  <tr style={{ background: "#4338ca", color: "#ffffff" }}>
                    <th
                      style={{
                        padding: "6px 6px",
                        textAlign: "left",
                        width: "28%",
                      }}
                    >
                      {branchCards.length > 0
                        ? "Region / Branch"
                        : "Region Name"}
                    </th>
                    <th
                      style={{
                        padding: "6px 6px",
                        textAlign: "right",
                        width: "18%",
                      }}
                    >
                      Total Admissions
                    </th>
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
                        width: "22%",
                      }}
                    >
                      Top Performer
                    </th>
                    <th
                      style={{
                        padding: "6px 6px",
                        textAlign: "right",
                        width: "14%",
                      }}
                    >
                      Top Count
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {regionalCardsData.map((card, rIdx) => {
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
                            color: "#059669",
                            fontWeight: 700,
                          }}
                        >
                          {formatPdfCount(card.totalAdmissions)}
                        </td>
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
                          {topUser?.name || "-"}
                        </td>
                        <td
                          style={{
                            padding: "5px 6px",
                            textAlign: "right",
                            fontWeight: 600,
                          }}
                        >
                          {topUser ? formatPdfCount(topUser.count) : "-"}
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
                  {block.heading} — Admissions ({block.totalRowsCount} Users)
                </span>
                <span style={{ color: "#059669", fontWeight: 800 }}>
                  Total: {formatPdfCount(block.divTotal)}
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
                        width: "8%",
                      }}
                    >
                      Rank
                    </th>
                    <th
                      style={{
                        padding: "5.5px 5px",
                        textAlign: "left",
                        width: "14%",
                      }}
                    >
                      ID
                    </th>
                    <th
                      style={{
                        padding: "5.5px 5px",
                        textAlign: "left",
                        width: "34%",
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
                      {branchCards.length > 0 ? "Branch" : "Region"}
                    </th>
                    <th
                      style={{
                        padding: "5.5px 5px",
                        textAlign: "center",
                        width: "12%",
                      }}
                    >
                      Share
                    </th>
                    <th
                      style={{
                        padding: "5.5px 5px",
                        textAlign: "right",
                        width: "14%",
                      }}
                    >
                      Admissions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {block.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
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
                      const parsed = splitUserLabel(u.name, u.id);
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
                          <td
                            style={{
                              padding: "4.5px 5px",
                              textAlign: "center",
                              color: "#475569",
                            }}
                          >
                            {sharePct}
                          </td>
                          <td
                            style={{
                              padding: "4.5px 5px",
                              textAlign: "right",
                              color: "#059669",
                              fontWeight: 700,
                            }}
                          >
                            {formatPdfCount(cnt)}
                          </td>
                        </tr>
                      );
                    })
                  )}

                  {block.showGrandTotal && (
                    <tr
                      style={{
                        background: "#f5f3ff",
                        borderTop: "2px solid #4f46e5",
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
                        {block.cleanDivName} GRAND TOTAL ({block.totalRowsCount}{" "}
                        Users)
                      </td>
                      <td
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "center",
                          color: "#1e1b4b",
                        }}
                      >
                        100.0%
                      </td>
                      <td
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "right",
                          color: "#059669",
                        }}
                      >
                        {formatPdfCount(block.divTotal)}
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

  // ---------------------------------------------------------------------------
  // SECTION 2: TOP ENROLLED COURSES (Filtered + Company-Wide Top 10)
  // ---------------------------------------------------------------------------
  const filteredCoursesList =
    admissionReportData.filteredCourses || admissionReportData.topCourses || [];
  const companyTopCoursesList = admissionReportData.companyTop10Courses || [];

  const renderCoursesTable = (
    chunk,
    allList,
    showGrandTotal,
    emptyMsg,
    offset = 0,
  ) => {
    const totalCount = allList.reduce(
      (sum, c) => sum + (Number(c.count) || 0),
      0,
    );
    return (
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
              style={{ padding: "6px 6px", textAlign: "center", width: "10%" }}
            >
              Rank
            </th>
            <th style={{ padding: "6px 6px", textAlign: "left", width: "58%" }}>
              Course Name
            </th>
            <th
              style={{ padding: "6px 6px", textAlign: "center", width: "16%" }}
            >
              Share %
            </th>
            <th
              style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
            >
              Admissions
            </th>
          </tr>
        </thead>
        <tbody>
          {chunk.length === 0 ? (
            <tr>
              <td
                colSpan={4}
                style={{
                  padding: "16px 8px",
                  textAlign: "center",
                  color: "#94a3b8",
                }}
              >
                {emptyMsg}
              </td>
            </tr>
          ) : (
            chunk.map((c, idx) => {
              const cnt = Number(c.count) || 0;
              const sharePct =
                totalCount > 0
                  ? `${((cnt / totalCount) * 100).toFixed(1)}%`
                  : "0.0%";
              return (
                <tr
                  key={c.rank || idx}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "center",
                      color: "#64748b",
                      fontWeight: 700,
                    }}
                  >
                    {c.rank || offset + idx + 1}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      fontWeight: 600,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {c.name}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "center",
                      color: "#475569",
                    }}
                  >
                    {sharePct}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "right",
                      color: "#4f46e5",
                      fontWeight: 700,
                    }}
                  >
                    {formatPdfCount(cnt)}
                  </td>
                </tr>
              );
            })
          )}

          {showGrandTotal && allList.length > 0 && (
            <tr
              style={{
                background: "#f5f3ff",
                borderTop: "2px solid #4f46e5",
                fontWeight: 800,
              }}
            >
              <td colSpan={2} style={{ padding: "6px 6px", color: "#1e1b4b" }}>
                GRAND TOTAL ({allList.length} Courses)
              </td>
              <td
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  color: "#1e1b4b",
                }}
              >
                100.0%
              </td>
              <td
                style={{
                  padding: "6px 6px",
                  textAlign: "right",
                  color: "#4f46e5",
                }}
              >
                {formatPdfCount(totalCount)}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    );
  };

  if (filteredCoursesList.length <= 14) {
    pagesList.push(
      <div
        key="pdf-courses-combined"
        className="accounts_pdf_page"
        style={PAGE_STYLE}
      >
        <div>
          {renderPageHeader(
            "2. TOP ENROLLED COURSES",
            "Filtered Rankings & Company-Wide Top 10 Best-Selling Courses",
            "#4f46e5",
          )}
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: "#1e1b4b",
              marginBottom: 5,
            }}
          >
            2A. Filtered Course Demand Rankings ({filteredCoursesList.length}{" "}
            Courses)
          </div>
          {renderCoursesTable(
            filteredCoursesList,
            filteredCoursesList,
            true,
            "No course enrollment data available",
          )}
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: "#1e1b4b",
              marginTop: 18,
              marginBottom: 5,
            }}
          >
            2B. Top 10 Company-Wide Best-Selling Courses (
            {companyTopCoursesList.length} Courses)
          </div>
          {renderCoursesTable(
            companyTopCoursesList,
            companyTopCoursesList,
            true,
            "No company-wide course enrollment data available",
          )}
        </div>
      </div>,
    );
  } else {
    const COURSES_PER_PAGE = 36;
    const courseChunks = [];
    for (let i = 0; i < filteredCoursesList.length; i += COURSES_PER_PAGE) {
      courseChunks.push(filteredCoursesList.slice(i, i + COURSES_PER_PAGE));
    }
    courseChunks.forEach((cChunk, cIdx) => {
      const isLastCoursePage = cIdx === courseChunks.length - 1;
      pagesList.push(
        <div
          key={`pdf-courses-${cIdx}`}
          className="accounts_pdf_page"
          style={PAGE_STYLE}
        >
          <div>
            {renderPageHeader(
              `2A. TOP ENROLLED COURSES${courseChunks.length > 1 ? ` (${cIdx + 1}/${courseChunks.length})` : ""}`,
              `Filtered Course Demand Rankings (${filteredCoursesList.length} Courses)`,
              "#4f46e5",
            )}
            {renderCoursesTable(
              cChunk,
              filteredCoursesList,
              isLastCoursePage,
              "No course enrollment data available",
              cIdx * COURSES_PER_PAGE,
            )}
          </div>
        </div>,
      );
    });

    pagesList.push(
      <div
        key="pdf-courses-company"
        className="accounts_pdf_page"
        style={PAGE_STYLE}
      >
        <div>
          {renderPageHeader(
            "2B. TOP 10 COMPANY-WIDE BEST-SELLING COURSES",
            `Company-Wide Overall Course Rankings (${companyTopCoursesList.length} Courses)`,
            "#4338ca",
          )}
          {renderCoursesTable(
            companyTopCoursesList,
            companyTopCoursesList,
            true,
            "No company-wide course enrollment data available",
          )}
        </div>
      </div>,
    );
  }

  // ---------------------------------------------------------------------------
  // SECTION 3: LEAD SOURCES & SUB-SOURCES BREAKDOWN (Dedicated Page)
  // ---------------------------------------------------------------------------
  const leadSources = admissionReportData.leadSources || [];
  const leadSubSources = admissionReportData.leadSubSources || [];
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
          "3. LEAD SOURCES & SUB-SOURCES BREAKDOWN",
          "Attribution Channel Performance & Granular Sub-Source Distribution",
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
                Admissions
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
                    {formatPdfCount(cnt)}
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
                {formatPdfCount(sourcesSum)}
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
          Lead Sub-Sources Distribution ({leadSubSources.length} Sub-Sources)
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
                <React.Fragment key={sub.name || idx}>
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
                      {formatPdfCount(cnt)}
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
                        {formatPdfCount(dom.count)}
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
                {formatPdfCount(subSourcesSum)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>,
  );

  // ---------------------------------------------------------------------------
  // SECTION 4: USER PERFORMANCE LEDGER (38 rows/page -> exact Accounts style)
  // ---------------------------------------------------------------------------
  const MASTER_USERS_PER_PAGE = 38;
  const masterPageChunks = [];
  for (let i = 0; i < masterUsersList.length; i += MASTER_USERS_PER_PAGE) {
    masterPageChunks.push(masterUsersList.slice(i, i + MASTER_USERS_PER_PAGE));
  }
  if (masterPageChunks.length === 0) masterPageChunks.push([]);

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
            `Consolidated Admissions Breakdown (${masterUsersList.length} Users)`,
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
                    padding: "6px 5px",
                    textAlign: "center",
                    width: "8%",
                  }}
                >
                  Rank
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "left",
                    width: "14%",
                  }}
                >
                  ID
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "left",
                    width: "32%",
                  }}
                >
                  Name
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "left",
                    width: "20%",
                  }}
                >
                  {hasBranchBreakdown ? "Branch" : "Region"}
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "center",
                    width: "12%",
                  }}
                >
                  Share %
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "right",
                    width: "14%",
                  }}
                >
                  Admissions
                </th>
              </tr>
            </thead>
            <tbody>
              {chunk.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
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
                chunk.map((u, idx) => {
                  const sharePct =
                    totalMasterAdmissions > 0
                      ? `${((u.admissions / totalMasterAdmissions) * 100).toFixed(1)}%`
                      : "0.0%";
                  return (
                    <tr
                      key={u.id || idx}
                      style={{
                        background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                        borderBottom: "1px solid #e2e8f0",
                      }}
                    >
                      <td
                        style={{
                          padding: "4px 5px",
                          textAlign: "center",
                          color: "#64748b",
                          fontWeight: 600,
                        }}
                      >
                        {chunkIdx * MASTER_USERS_PER_PAGE + idx + 1}
                      </td>
                      <td
                        style={{
                          padding: "4px 5px",
                          fontWeight: 700,
                          color: "#4f46e5",
                        }}
                      >
                        {u.view_user_id}
                      </td>
                      <td
                        style={{
                          padding: "4px 5px",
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
                          padding: "4px 5px",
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
                          padding: "4px 5px",
                          textAlign: "center",
                          color: "#475569",
                        }}
                      >
                        {sharePct}
                      </td>
                      <td
                        style={{
                          padding: "4px 5px",
                          textAlign: "right",
                          color: "#059669",
                          fontWeight: 700,
                        }}
                      >
                        {formatPdfCount(u.admissions)}
                      </td>
                    </tr>
                  );
                })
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
                    style={{
                      padding: "6px 5px",
                      color: "#1e1b4b",
                    }}
                  >
                    GRAND TOTAL ({masterUsersList.length} Users)
                  </td>
                  <td
                    style={{
                      padding: "6px 5px",
                      textAlign: "center",
                      color: "#1e1b4b",
                    }}
                  >
                    100.0%
                  </td>
                  <td
                    style={{
                      padding: "6px 5px",
                      textAlign: "right",
                      color: "#059669",
                    }}
                  >
                    {formatPdfCount(totalMasterAdmissions)}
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
          { key: pageEl.key || `adm-pdf-page-${pageIdx}` },
          pageEl.props.children,
          renderPageFooter(pageIdx + 1, totalPages),
        ),
      )}
    </div>
  );
}

/**
 * Dedicated Skeleton Loader for Admissions Report
 * Replicates the exact layout, cards, and structure of the live analytics view.
 */
function AdmissionReportSkeleton() {
  return (
    <div className="presales_skeleton_wrapper">
      {/* 1. Admission Summary Skeleton (4 Cards) */}
      <div className="presales_section_header" style={{ marginTop: 20 }}>
        <h2 className="presales_section_title">
          <HiOutlineAcademicCap style={{ color: "#059669" }} size={19} />{" "}
          Admission Summary
        </h2>
        <span
          className="presales_section_title_badge"
          style={{ background: "#ecfdf5", color: "#059669" }}
        >
          Executive KPIs
        </span>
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
                    style={{ width: 90, height: 14 }}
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
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 120, height: 16 }}
                />
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 65, height: 14 }}
                />
              </div>
            </div>
          </Col>
        ))}
      </Row>

      {/* 2. Regional & User Admission Summary Skeleton */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <TbTargetArrow style={{ color: "#059669" }} size={19} /> Admission
          Summary & Regional Distribution
        </h2>
        <span
          className="presales_section_title_badge"
          style={{ background: "#ecfdf5", color: "#059669" }}
        >
          Overall & 3 Regional Divisions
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
                      style={{ width: i === 1 ? 36 : 75, height: 12 }}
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
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          width: "100%",
                        }}
                      >
                        <span className="presales_funnel_subitem_name">
                          <Skeleton.Input
                            active
                            size="small"
                            style={{ width: 14, height: 12, marginRight: 2 }}
                          />
                          <Skeleton.Input
                            active
                            size="small"
                            style={{ width: "65%", height: 12 }}
                          />
                        </span>
                        <Skeleton.Input
                          active
                          size="small"
                          style={{ width: 22, height: 12 }}
                        />
                      </div>
                      <div
                        style={{
                          height: 3,
                          background: "#f1f5f9",
                          borderRadius: 2,
                          width: "100%",
                          overflow: "hidden",
                        }}
                      >
                        <Skeleton.Input
                          active
                          size="small"
                          style={{ width: "80%", height: 3, borderRadius: 2 }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Col>
          ))}
        </Row>
      </div>

      {/* 3. Top 10 Courses Skeleton */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <HiOutlineTrophy style={{ color: "#d97706" }} size={18} /> Top 10
          Best-Selling Courses
        </h2>
        <span className="presales_section_title_badge">Demand Analysis</span>
      </div>

      <Row gutter={[16, 16]}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Col xs={24} md={12} key={i}>
            <div className="admission_course_card">
              <Skeleton.Input active style={{ width: "100%", height: 35 }} />
            </div>
          </Col>
        ))}
      </Row>

      {/* 4. Acquisition Channel Attribution Skeleton (2 Panels) */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <FiLayers style={{ color: "#6366f1" }} size={17} /> Acquisition
          Channel Attribution
        </h2>
        <span className="presales_section_title_badge">Source Analytics</span>
      </div>

      <Row gutter={[16, 16]}>
        {/* Left Panel: Sources */}
        <Col xs={24} lg={12}>
          <div className="presales_panel_card">
            <div className="presales_panel_header">
              <div className="presales_panel_title_box">
                <Skeleton.Avatar
                  active
                  size={32}
                  shape="square"
                  style={{ borderRadius: 8 }}
                />
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 4 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 110, height: 14 }}
                  />
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 180, height: 11 }}
                  />
                </div>
              </div>
              <Skeleton.Button
                active
                size="small"
                style={{ width: 75, height: 20, borderRadius: 12 }}
              />
            </div>

            <div
              className="presales_panel_body"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 14,
                paddingTop: 6,
              }}
            >
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 6 }}
                    >
                      <Skeleton.Avatar active size={7} shape="circle" />
                      <Skeleton.Input
                        active
                        size="small"
                        style={{ width: 90, height: 12 }}
                      />
                    </div>
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: 50, height: 12 }}
                    />
                  </div>
                  <Skeleton.Button
                    active
                    size="small"
                    style={{ width: "100%", height: 6, borderRadius: 3 }}
                  />
                </div>
              ))}
            </div>
          </div>
        </Col>

        {/* Right Panel: Sub-Sources */}
        <Col xs={24} lg={12}>
          <div className="presales_panel_card">
            <div className="presales_panel_header">
              <div className="presales_panel_title_box">
                <Skeleton.Avatar
                  active
                  size={32}
                  shape="square"
                  style={{ borderRadius: 8 }}
                />
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 4 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 130, height: 14 }}
                  />
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 200, height: 11 }}
                  />
                </div>
              </div>
              <Skeleton.Button
                active
                size="small"
                style={{ width: 90, height: 20, borderRadius: 12 }}
              />
            </div>

            <div className="presales_panel_body">
              <div className="presales_subsource_grid">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div key={i} className="presales_subsource_row">
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: 110, height: 13 }}
                    />
                    <Skeleton.Button
                      active
                      size="small"
                      style={{ width: 65, height: 20, borderRadius: 12 }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Col>
      </Row>
    </div>
  );
}

export default function AdmissionReport({
  onBack,
  summaryStartAndEndDate = [],
  roleIds,
}) {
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

  const prevSelectedUserIdRef = useRef("[]");
  const selectedUserIdRef = useRef([]);
  const counselorUsersRef = useRef([]);
  const reportContentRef = useRef(null);
  const pdfExportRef = useRef(null);

  // Helper to determine role-based region from loginUserDetails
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

  // Filter state
  const [selectedDates, setSelectedDates] = useState([]);
  const [counselorUsers, setCounselorUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState(
    roleRegionConfig.regionId,
  );
  const [isRegionDisabled, setIsRegionDisabled] = useState(
    roleRegionConfig.disabled,
  );
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);
  const [selectedModeOfTraining, setSelectedModeOfTraining] = useState(null);

  // Loading, refresh, and export states
  const [activeTab, setActiveTab] = useState("summary"); // "summary" | "detailed"
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [courseFilterType, setCourseFilterType] = useState("courseResult"); // "courseResult" | "company"

  // Backend API Data State (Initialized with latest API response structure)
  const [reportData, setReportData] = useState(INITIAL_ADMISSION_REPORT_DATA);
  const [globalRegionsData, setGlobalRegionsData] = useState({
    totalCount: 0,
    regions: [],
    cacheKey: "",
  });
  const globalRegionsCacheRef = useRef({
    totalCount: 0,
    regions: [],
    cacheKey: "",
  });

  // Synchronize ref with selectedUserId
  useEffect(() => {
    selectedUserIdRef.current = selectedUserId;
  }, [selectedUserId]);

  // Initial Date Setup and Role-Based Region Selection
  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = getLoginUserDetails
      ? JSON.parse(getLoginUserDetails)
      : null;

    // Preserve existing date selection logic using summaryStartAndEndDate
    if (summaryStartAndEndDate && summaryStartAndEndDate.length === 2) {
      setSelectedDates(summaryStartAndEndDate);
    } else {
      const dates = getThisMonthDateRange();
      setSelectedDates(dates);
    }

    // Role-based region selection using convertAsJson.user_id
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

  // Initial Counselor Load & Data Fetch
  useEffect(() => {
    if (roleIds) {
      const roleConfig = getRoleBasedRegionConfig();
      fetchCounselorUsersData({
        startDate: summaryStartAndEndDate?.[0] || selectedDates?.[0],
        endDate: summaryStartAndEndDate?.[1] || selectedDates?.[1],
        mode_of_training: null,
        regionId: roleConfig.regionId,
        branchId: null,
      });
    }
  }, [roleIds]);

  const fetchCounselorUsersData = async (overrides = {}) => {
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const modeOfClass =
      overrides.mode_of_training !== undefined
        ? overrides.mode_of_training
        : selectedModeOfTraining;
    const startDate =
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null;
    const endDate =
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null;

    setIsLoading(true);
    const payload = {
      roles: [roleIds.sale_role_id],
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      page: 1,
      limit: 1000,
    };
    try {
      const response = await getUsersByTheirRole(payload);
      console.log("user by their role response", response);
      const users = response?.data?.data || [];
      const downlines = downlineUsers.filter((downline) =>
        users.some((user) => user.user_id === downline.user_id),
      );
      const activeCounselors = hasAllRegionsPermission
        ? downlines.length > 0
          ? downlines
          : users
        : downlines.length > 0
          ? downlines
          : downlineUsers;
      counselorUsersRef.current = activeCounselors;
      setCounselorUsers(activeCounselors);
      console.log("admission sale users", activeCounselors);

      const resolvedUsers =
        overrides.user_ids !== undefined
          ? overrides.user_ids.length >= 1
            ? overrides.user_ids
            : hasAllRegionsPermission
              ? []
              : activeCounselors.map((su) => su.user_id)
          : hasAllRegionsPermission
            ? []
            : activeCounselors.map((su) => su.user_id);

      getAdmissionReportsData(
        startDate,
        endDate,
        modeOfClass,
        regionId,
        branchId,
        resolvedUsers,
      );
    } catch (error) {
      console.log("get counselor users error", error);
      const fallbackCounselors = hasAllRegionsPermission ? [] : downlineUsers;
      counselorUsersRef.current = fallbackCounselors;
      setCounselorUsers(fallbackCounselors);
      const fallbackUserIds =
        overrides.user_ids && overrides.user_ids.length >= 1
          ? overrides.user_ids
          : hasAllRegionsPermission
            ? []
            : fallbackCounselors.map((su) => su.user_id);
      getAdmissionReportsData(
        startDate,
        endDate,
        modeOfClass,
        regionId,
        branchId,
        fallbackUserIds,
      );
    }
  };

  const handleSwitchTab = (nextTab, updatedFilters = null) => {
    if (nextTab === "summary" && updatedFilters) {
      const nextDates =
        Array.isArray(updatedFilters.selectedDates) &&
        updatedFilters.selectedDates.length === 2
          ? updatedFilters.selectedDates
          : selectedDates;
      const nextMode =
        updatedFilters.selectedModeOfTraining !== undefined
          ? updatedFilters.selectedModeOfTraining
          : selectedModeOfTraining;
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
      setSelectedModeOfTraining(nextMode);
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

      fetchCounselorUsersData({
        startDate: nextDates?.[0],
        endDate: nextDates?.[1],
        mode_of_training: nextMode,
        regionId: nextReg,
        branchId: nextBranch,
        user_ids: nextUsers,
      });
    }
    setActiveTab(nextTab);
  };

  const fetchAdmissionData = (overrides = {}) => {
    const activeDropdownList =
      counselorUsersRef.current.length > 0
        ? counselorUsersRef.current
        : counselorUsers.length > 0
          ? counselorUsers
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

    getAdmissionReportsData(
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.mode_of_training !== undefined
        ? overrides.mode_of_training
        : selectedModeOfTraining,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      resolvedUserIds,
    );
  };

  // Fetch report counts from backend API:
  // - Passes region & branch so Admission Summary KPIs, Courses, Sources & Sub-Sources update per filter
  // - Also keeps cached unfiltered globalRegionsData (without region/branch) so the Regional/Branch cards section preserves OVERALL + Selected Region + Branches
  const getAdmissionReportsData = async (
    startDate,
    endDate,
    mode_of_training,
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
      ...(mode_of_training && { mode_of_class: mode_of_training }),
      ...(regionId && { region: regionId }),
      ...(branchId && { branch: branchId }),
      ...(user_ids && user_ids.length >= 1
        ? { user_ids: user_ids }
        : { user_ids: [] }),
    };

    const explicitUsers = selectedUserIdRef.current || [];
    const baseCacheKey = `${startFmt || ""}|${endFmt || ""}|${mode_of_training || ""}|${
      hasAllRegionsPermission
        ? `admin|${JSON.stringify(explicitUsers)}`
        : `restricted|${regionId || ""}`
    }`;
    const needsGlobalRegionsFetch = hasAllRegionsPermission
      ? Boolean(regionId || branchId) &&
        globalRegionsCacheRef.current.cacheKey !== baseCacheKey
      : globalRegionsCacheRef.current.cacheKey !== baseCacheKey;

    try {
      const filteredPromise = getAdmissionsReportsCounts(payload);
      const globalPromise = needsGlobalRegionsFetch
        ? getAdmissionsReportsCounts({
            start_date: startFmt,
            end_date: endFmt,
            ...(mode_of_training && { mode_of_class: mode_of_training }),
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
      console.log("admissions report response", response);
      const apiData = response?.data?.data || response?.data || {};

      if (apiData) {
        const filteredRegions = Array.isArray(
          apiData.region_branches_usersCounts,
        )
          ? apiData.region_branches_usersCounts
          : [];
        setReportData({
          admission: apiData.admission || {},
          sources: apiData.sources || {},
          sub_sources: apiData.sub_sources || {},
          domain_origins: apiData.domain_origins || {},
          leadsCount: apiData.leadsCount || { all_leads: 0 },
          courseResult: Array.isArray(apiData.courseResult)
            ? apiData.courseResult
            : [],
          companies_top_10_courses: Array.isArray(
            apiData.companies_top_10_courses,
          )
            ? apiData.companies_top_10_courses
            : [],
          region_branches_usersCounts: filteredRegions,
        });

        if (hasAllRegionsPermission && !regionId && !branchId) {
          const nextGlobal = {
            totalCount: Number(apiData.admission?.total_count) || 0,
            regions: filteredRegions,
            cacheKey: baseCacheKey,
          };
          globalRegionsCacheRef.current = nextGlobal;
          setGlobalRegionsData(nextGlobal);
        } else if (globalRes) {
          const gApiData = globalRes?.data?.data || globalRes?.data || {};
          const gRegions = Array.isArray(gApiData.region_branches_usersCounts)
            ? gApiData.region_branches_usersCounts
            : [];
          if (gRegions.length > 0) {
            const nextGlobal = {
              totalCount: Number(gApiData.admission?.total_count) || 0,
              regions: gRegions,
              cacheKey: baseCacheKey,
            };
            globalRegionsCacheRef.current = nextGlobal;
            setGlobalRegionsData(nextGlobal);
          }
        }
      }
    } catch (error) {
      console.log("get admissions reports error", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to fetch admissions report data";
      CommonMessage("error", errorMessage);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const getBranchesData = async (regionId) => {
    const payload = { region_id: regionId };
    try {
      const response = await getBranches(payload);
      const branch_data = response?.data?.result || [];
      if (branch_data.length >= 1) {
        if (regionId == 1 || regionId == 2) {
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
      console.log("branches error", error);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    const DefaultStartDateAndEndDate = getThisMonthDateRange();
    setSelectedDates(DefaultStartDateAndEndDate);

    const roleConfig = getRoleBasedRegionConfig();
    setSelectedRegionId(roleConfig.regionId);
    setSelectedBranchId(null);
    setSelectedModeOfTraining(null);
    prevSelectedUserIdRef.current = "[]";
    selectedUserIdRef.current = [];
    setSelectedUserId([]);

    if (roleConfig.regionId) {
      getBranchesData(roleConfig.regionId);
    } else {
      setFilterBranchOptions([]);
    }

    fetchCounselorUsersData({
      startDate: DefaultStartDateAndEndDate[0],
      endDate: DefaultStartDateAndEndDate[1],
      mode_of_training: null,
      regionId: roleConfig.regionId,
      branchId: null,
    });
  };

  const handleSelectUser = async (e) => {
    const value = e.target.value;
    selectedUserIdRef.current = value;
    setSelectedUserId(value);
    if (
      Array.isArray(value) &&
      value.length === 0 &&
      prevSelectedUserIdRef.current !== "[]"
    ) {
      prevSelectedUserIdRef.current = "[]";
      fetchAdmissionData();
    }
  };

  const handleSelectUserBlur = async () => {
    const value =
      selectedUserIdRef.current !== undefined
        ? selectedUserIdRef.current
        : selectedUserId;

    const stringifiedValue = JSON.stringify(value || []);
    if (prevSelectedUserIdRef.current === stringifiedValue) {
      return;
    }
    prevSelectedUserIdRef.current = stringifiedValue;

    if (Array.isArray(value) && value.length <= 0) {
      fetchAdmissionData();
    } else {
      fetchAdmissionData({ user_ids: value });
    }
  };

  // ---------------------------------------------------------------------------
  // Dynamic Data Model for Admission Report (Derived from API state)
  // ---------------------------------------------------------------------------
  const admissionReportData = useMemo(() => {
    const admission = reportData?.admission || {};
    const sources = reportData?.sources || {};
    const sub_sources = reportData?.sub_sources || {};
    const domain_origins = reportData?.domain_origins || {};
    const leadsCount = reportData?.leadsCount || {};

    const totalAdmissions = Number(admission.total_count) || 0;
    const directWalkinAdmissions = Number(admission.classroom_mode) || 0;
    const onlineAdmissions = Number(admission.online_mode) || 0;
    const totalQualifiedLeads = Number(leadsCount.all_leads) || 0;

    // Date diff calculation for daily averages
    const startDate = selectedDates?.[0] ? moment(selectedDates[0]) : null;
    const endDate = selectedDates?.[1] ? moment(selectedDates[1]) : null;
    const daysDiff =
      startDate && endDate && startDate.isValid() && endDate.isValid()
        ? Math.max(1, endDate.diff(startDate, "days") + 1)
        : 1;

    const dailyAverage = (totalAdmissions / daysDiff).toFixed(1);
    const walkinDailyAverage = (directWalkinAdmissions / daysDiff).toFixed(1);
    const onlineDailyAverage = (onlineAdmissions / daysDiff).toFixed(1);

    const netConversionRate =
      totalQualifiedLeads > 0
        ? ((totalAdmissions / totalQualifiedLeads) * 100).toFixed(1)
        : "0.0";

    // Top Courses (Filtered & Company-Wide Top 10)
    const buildCoursesRankList = (rawArr = [], limit = null) => {
      const sorted = [...(Array.isArray(rawArr) ? rawArr : [])].sort(
        (a, b) =>
          (Number(b.customer_count) || 0) - (Number(a.customer_count) || 0),
      );
      const sliced = limit ? sorted.slice(0, limit) : sorted;
      return sliced.map((c, idx) => {
        const count = Number(c.customer_count) || 0;
        const share =
          totalAdmissions > 0
            ? Number(((count / totalAdmissions) * 100).toFixed(1))
            : 0;
        const rank = idx + 1;
        const demand =
          rank === 1
            ? "🔥 Highest Enrolled"
            : rank <= 3
              ? "🔥 High Demand"
              : "▲ Consistent";

        return {
          rank,
          id: c.course_id || idx,
          name: c.course_name || "Unknown Course",
          category: "Technology",
          count,
          share,
          demand,
        };
      });
    };

    const filteredCourses = buildCoursesRankList(reportData?.courseResult);
    const companyTop10Courses = buildCoursesRankList(
      reportData?.companies_top_10_courses,
      10,
    );
    const topCourses =
      courseFilterType === "company" ? companyTop10Courses : filteredCourses;

    // Raw Sources (Matching PreSalesReport.jsx standard)
    const rawSources = [
      {
        name: "Call",
        count: Number(sources.call) || 0,
        color: "#4f46e5",
      },
      {
        name: "Direct",
        count: Number(sources.direct) || 0,
        color: "#ec4899",
      },
      {
        name: "Website",
        count: Number(sources.website) || 0,
        color: "#10b981",
      },
      {
        name: "SMO",
        count: Number(sources.smo) || 0,
        color: "#8b5cf6",
      },
      {
        name: "Live Chat",
        count: Number(sources.live_chat) || 0,
        color: "#06b6d4",
      },
      {
        name: "Reference",
        count: Number(sources.reference) || 0,
        color: "#f59e0b",
      },
    ];

    const totalSrcCount = rawSources.reduce((acc, curr) => acc + curr.count, 0);

    const leadSources = rawSources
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
      new Set([...defaultDomainKeys, ...Object.keys(domain_origins)]),
    );
    const totalDomainOriginsCount = allDomainKeys.reduce(
      (sum, key) => sum + (Number(domain_origins[key]) || 0),
      0,
    );
    const domainOrigins = allDomainKeys
      .map((name) => {
        const count = Number(domain_origins[name]) || 0;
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

    // Sub-sources formatting (Matching PreSalesReport.jsx standard)
    const rawSubSources = [
      {
        name: "IVR",
        parent: "Call",
        count: Number(sub_sources.ivr) || 0,
      },
      {
        name: "Branch",
        parent: "Call",
        count: Number(sub_sources.branch) || 0,
      },
      {
        name: "Enquiry Form",
        parent: "Website",
        count: Number(sub_sources.enquiry_form) || 0,
        domainOrigins,
      },
      {
        name: "WhatsApp",
        parent: "Website",
        count: Number(sub_sources.whatsapp_website) || 0,
      },
      {
        name: "Google Ads",
        parent: "Website",
        count: Number(sub_sources.google_ads) || 0,
      },
      {
        name: "Instant Form",
        parent: "SMO",
        count: Number(sub_sources.instant_form) || 0,
      },
      {
        name: "Call",
        parent: "SMO",
        count: Number(sub_sources.call_sub || sub_sources.call || 0),
      },
      {
        name: "WhatsApp",
        parent: "SMO",
        count: Number(sub_sources.whatsapp_smo) || 0,
      },
    ];

    if (Number(sub_sources.reference) > 0) {
      rawSubSources.push({
        name: "Reference",
        parent: "Reference",
        count: Number(sub_sources.reference) || 0,
      });
    }

    const leadSubSources = rawSubSources.sort((a, b) => b.count - a.count);

    const leadSourcesCount =
      leadSources.filter((s) => s.count > 0).length || leadSources.length;
    const leadSubSourcesCount =
      leadSubSources.filter((s) => s.count > 0).length || leadSubSources.length;

    return {
      totalAdmissions,
      netConversionRate,
      directWalkinAdmissions,
      onlineAdmissions,
      dailyAverage,
      walkinDailyAverage,
      onlineDailyAverage,
      totalQualifiedLeads,
      topCourses,
      filteredCourses,
      companyTop10Courses,
      leadSources,
      leadSubSources,
      domainOrigins,
      totalDomainOriginsCount,
      leadSourcesCount,
      leadSubSourcesCount,
    };
  }, [reportData, selectedDates, courseFilterType]);

  // Max count for scaling the course comparison bar
  const maxCourseCount = Math.max(
    1,
    ...(admissionReportData?.topCourses?.map((c) => c.count) || [1]),
  );

  // ---------------------------------------------------------------------------
  // Dynamic Regional / Branch Cards Data Model (matches AccountsReport buildRegionalSection)
  // State 1: Initial render -> 1. OVERALL + all region cards
  // State 2: Region selected -> 1. OVERALL + Selected Region card + that region's branch cards (HUB shows Overall + HUB)
  // State 3: Branch selected -> 1. Selected Region card + 2. Selected Branch card
  // ---------------------------------------------------------------------------
  const regionalCardsData = useMemo(() => {
    const rawRegions =
      globalRegionsData.regions && globalRegionsData.regions.length > 0
        ? globalRegionsData.regions
        : reportData?.region_branches_usersCounts;
    const apiRegions =
      Array.isArray(rawRegions) && rawRegions.length > 0
        ? rawRegions
        : INITIAL_ADMISSION_REPORT_DATA.region_branches_usersCounts;

    const REGION_PALETTE = [
      "#0284c7", // Sky Blue
      "#4f46e5", // Indigo
      "#ea580c", // Orange
      "#10b981", // Emerald
      "#ec4899", // Pink
      "#8b5cf6", // Purple
      "#06b6d4", // Cyan
      "#f59e0b", // Amber
    ];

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

    const isRegHub = (reg) => {
      if (!reg) return false;
      const regId = String(reg.region_id || reg.id || "");
      const regName = String(reg.region || reg.region_name || "")
        .toLowerCase()
        .trim();
      return regId === "3" || regName === "hub";
    };

    // Overall Card across all regions
    const allUsersMap = {};
    let calculatedTotal = 0;

    apiRegions.forEach((reg) => {
      let calculatedRegTotal = 0;
      (reg.branches || []).forEach((br) => {
        (br.users || []).forEach((u) => {
          const key = u.user_id || u.view_user_id || u.user_name;
          const count = Number(u.customer_count) || 0;
          calculatedRegTotal += count;
          const displayName = u.view_user_id
            ? `${u.view_user_id} - ${u.user_name}`
            : u.user_name;

          if (!allUsersMap[key]) {
            allUsersMap[key] = {
              id: key,
              viewUserId: u.view_user_id || "",
              name: displayName,
              count: count,
            };
          } else {
            allUsersMap[key].count += count;
          }
        });
      });
      calculatedTotal += Number(reg.total_count) || calculatedRegTotal || 0;
    });

    const overallTotal =
      globalRegionsData.regions && globalRegionsData.regions.length > 0
        ? globalRegionsData.totalCount || calculatedTotal || 0
        : Number(reportData?.admission?.total_count) || calculatedTotal || 0;
    const overallUsers = Object.values(allUsersMap).sort(
      (a, b) => b.count - a.count,
    );

    const overallCard = {
      id: "overall",
      title: "1. OVERALL",
      totalAdmissions: overallTotal,
      rateLabel: "TOTAL",
      color: "#059669",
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
      (reg.branches || []).forEach((br) => {
        (br.users || []).forEach((u) => {
          const key = u.user_id || u.view_user_id || u.user_name;
          const count = Number(u.customer_count) || 0;
          calculatedRegTotal += count;
          const displayName = u.view_user_id
            ? `${u.view_user_id} - ${u.user_name}`
            : u.user_name;

          if (!regUsersMap[key]) {
            regUsersMap[key] = {
              id: key,
              viewUserId: u.view_user_id || "",
              name: displayName,
              count: count,
            };
          } else {
            regUsersMap[key].count += count;
          }
        });
      });

      const regUsers = Object.values(regUsersMap).sort(
        (a, b) => b.count - a.count,
      );
      const regCount = Number(reg.total_count) || calculatedRegTotal || 0;
      const pct =
        overallTotal > 0 ? ((regCount / overallTotal) * 100).toFixed(1) : "0.0";

      return {
        id: `region-${reg.region_id || cardIndex}`,
        regionId: reg.region_id ?? reg.id,
        regionName: reg.region || reg.region_name,
        title: `${cardIndex}. ${String(reg.region || reg.region_name || "").toUpperCase()}`,
        totalAdmissions: regCount,
        rateLabel:
          customRateLabel !== null
            ? customRateLabel
            : `${pct}% In ${reg.region || reg.region_name}`,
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
        .map((u) => ({
          id: u.user_id || u.view_user_id || u.user_name,
          viewUserId: u.view_user_id || "",
          name: u.view_user_id
            ? `${u.view_user_id} - ${u.user_name}`
            : u.user_name,
          count: Number(u.customer_count) || 0,
        }))
        .sort((a, b) => b.count - a.count);

      const calculatedBrTotal = brUsers.reduce((sum, u) => sum + u.count, 0);
      const brCount = Number(br.total_count) || calculatedBrTotal || 0;
      const targetBase = baseTotal > 0 ? baseTotal : overallTotal;
      const pct =
        targetBase > 0 ? ((brCount / targetBase) * 100).toFixed(1) : "0.0";
      const branchNameUpper = String(
        br.branch_name || br.name || "",
      ).toUpperCase();
      const cardTitle = options.customTitle
        ? `${cardIndex}. ${options.customTitle}`
        : `${cardIndex}. ${branchNameUpper}`;
      const rateLabel =
        options.useOfRegionLabel && regName
          ? `${pct}% of ${regName}`
          : `${pct}% In ${br.branch_name || br.name}`;

      return {
        id: `branch-${br.branch_id || cardIndex}`,
        branchId: br.branch_id ?? br.id,
        branchName: br.branch_name || br.name,
        title: cardTitle,
        totalAdmissions: brCount,
        rateLabel,
        color: REGION_PALETTE[paletteIdx % REGION_PALETTE.length],
        users: brUsers,
      };
    };

    const findRegion = (targetId) =>
      apiRegions.find(
        (r) =>
          String(r.region_id) === String(targetId) ||
          String(r.id) === String(targetId) ||
          String(r.region || r.region_name || "")
            .toLowerCase()
            .trim() === String(targetId).toLowerCase().trim(),
      );

    // Restricted Users (!hasAllRegionsPermission): 4-Tier Role Layout
    if (!hasAllRegionsPermission) {
      const downlinerRegions = Array.isArray(
        reportData?.region_branches_usersCounts,
      )
        ? reportData.region_branches_usersCounts
        : [];
      const allUsersRegions = Array.isArray(globalRegionsData.regions)
        ? globalRegionsData.regions
        : [];
      const effectiveRegionPool =
        allUsersRegions.length > 0 ? allUsersRegions : downlinerRegions;

      const matchReg = (list) =>
        (activeRegionId
          ? list.find(
              (r) =>
                String(r.region_id) === String(activeRegionId) ||
                String(r.id) === String(activeRegionId) ||
                String(r.region || r.region_name || "")
                  .toLowerCase()
                  .trim() === String(activeRegionId).toLowerCase().trim(),
            )
          : null) || list[0];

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
        const regCard = buildRegionCard(
          regionForAllUsers,
          1,
          0,
          "REGION TOTAL",
        );
        const regDisplayUpper = String(
          regionForAllUsers.region || regionForAllUsers.region_name || "",
        ).toUpperCase();
        if (isSingleUserScope) {
          regCard.title = `1. ${regDisplayUpper} PEER RANKING`;
        }
        regCardTotal = regCard.totalAdmissions;
        regCardUsersCount = regCard.users?.length || 0;
        cards.push(regCard);
      }

      const activeFilterIds =
        selectedUserId.length > 0
          ? selectedUserId
          : counselorUsers?.length > 0
            ? counselorUsers.map((u) => u.user_id)
            : downlineUsers?.length > 0
              ? downlineUsers.map((u) => u.user_id)
              : roleRegionConfig.viewUserId
                ? [roleRegionConfig.viewUserId]
                : [];
      const allowedSet = new Set(
        activeFilterIds.map((id) => String(id).trim()).filter(Boolean),
      );

      let rawDownlinerBranches = [];
      if (isSingleUserScope && regionForAllUsers?.branches) {
        rawDownlinerBranches = (regionForAllUsers.branches || []).filter((br) =>
          (br.users || []).some(
            (u) =>
              allowedSet.has(String(u.user_id || "").trim()) ||
              allowedSet.has(String(u.view_user_id || "").trim()),
          ),
        );
      } else if (regionForDownliners?.branches?.length > 0) {
        rawDownlinerBranches = regionForDownliners.branches;
      } else if (regionForAllUsers?.branches) {
        rawDownlinerBranches = (regionForAllUsers.branches || [])
          .map((br) => {
            const matchedUsers = (br.users || []).filter(
              (u) =>
                allowedSet.has(String(u.user_id || "").trim()) ||
                allowedSet.has(String(u.view_user_id || "").trim()),
            );
            if (matchedUsers.length === 0) return null;
            const brTotal = matchedUsers.reduce(
              (sum, u) => sum + (Number(u.customer_count) || 0),
              0,
            );
            return {
              ...br,
              total_count: brTotal,
              users: matchedUsers,
            };
          })
          .filter(Boolean);
      }

      const matchingBranches = activeBranchId
        ? rawDownlinerBranches.filter(
            (b) =>
              String(b.branch_id || b.id) === String(activeBranchId) ||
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
      let selectedReg = activeRegionId ? findRegion(activeRegionId) : null;
      if (!selectedReg) {
        selectedReg = apiRegions.find((r) =>
          (r.branches || []).some(
            (b) =>
              String(b.branch_id || b.id) === String(activeBranchId) ||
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
            String(b.branch_id || b.id) === String(activeBranchId) ||
            String(b.branch_name || b.name || "")
              .toLowerCase()
              .trim() === String(activeBranchId).toLowerCase().trim(),
        ) || (selectedReg.branches || [])[0];

      if (selectedBranch) {
        return [regionCard, buildBranchCard(selectedBranch, 2, 1)];
      }
      return [regionCard];
    }

    // State 2: Region selected (no branch selected) -> Overall + Selected Region + Branches of that Region
    if (activeRegionId) {
      const selectedReg = findRegion(activeRegionId) || apiRegions[0];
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

    // State 1: Neither Region nor Branch selected -> Overall + HUB + Chennai + Bangalore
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
  }, [
    globalRegionsData,
    reportData,
    selectedRegionId,
    selectedBranchId,
    hasAllRegionsPermission,
    counselorUsers,
    downlineUsers,
    selectedUserId,
    roleRegionConfig.viewUserId,
  ]);

  // Shared region / branch selection handler (dropdowns + clicking cards)
  // Passes region & branch to update KPIs/Courses/Sources while regionalCardsData preserves Overall + Selected Region + Branches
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

    fetchCounselorUsersData({
      regionId: resolvedRegionId,
      branchId: null,
    });
  };

  const handleBranchFilterChange = (nextBranchId) => {
    const resolvedBranchId = nextBranchId || null;
    setSelectedBranchId(resolvedBranchId);
    prevSelectedUserIdRef.current = "[]";
    selectedUserIdRef.current = [];
    setSelectedUserId([]);

    fetchCounselorUsersData({
      regionId: selectedRegionId,
      branchId: resolvedBranchId,
    });
  };

  // ---------------------------------------------------------------------------
  // Export Handlers (PDF & CSV) - matches AccountsReport PDF export mechanism
  // ---------------------------------------------------------------------------
  const handleDownloadPDF = async () => {
    if (isLoading) {
      CommonMessage("warning", "Please wait for report data to finish loading");
      return;
    }

    const toastKey = "admissions-summary-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Admissions Summary PDF...",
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

      const filename = `Admissions_Report_${getFormattedDateString(selectedDates[0], selectedDates[1])}.pdf`;
      const exported = await exportReportPagesToPdf({
        rootEl: pdfExportRef.current,
        filename,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Admissions Summary PDF (${curr}/${total})...`,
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
      CommonMessage(
        "success",
        "Admissions PDF report downloaded successfully!",
      );
    } catch (error) {
      message.destroy(toastKey);
      console.error("PDF export error:", error);
      CommonMessage("error", "Failed to generate PDF report");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCSV = () => {
    try {
      const rows = [];
      rows.push(["ACTE CRM — Admissions Analytics Report"]);
      rows.push([
        "Period:",
        selectedDates?.[0]
          ? `${moment(selectedDates[0]).format("DD/MM/YYYY")} to ${moment(selectedDates[1]).format("DD/MM/YYYY")}`
          : "All Time",
      ]);
      rows.push(["Generated At:", moment().format("YYYY-MM-DD HH:mm:ss")]);
      rows.push([]);

      // 1. Summary
      rows.push(["1. ADMISSION SUMMARY"]);
      rows.push(["Metric", "Value"]);
      rows.push(["Total Admissions", admissionReportData.totalAdmissions]);
      rows.push([
        "Net Conversion Rate",
        `${admissionReportData.netConversionRate}% (Daily Avg: ${admissionReportData.dailyAverage}/day)`,
      ]);
      rows.push([
        "Direct / Walk-in Admissions",
        `${admissionReportData.directWalkinAdmissions} (Daily Avg: ${admissionReportData.walkinDailyAverage}/day)`,
      ]);
      rows.push([
        "Online / Remote Admissions",
        `${admissionReportData.onlineAdmissions} (Daily Avg: ${admissionReportData.onlineDailyAverage}/day)`,
      ]);
      rows.push([
        "Overall Daily Average",
        `${admissionReportData.dailyAverage} admissions/day`,
      ]);
      rows.push([]);

      // 2A. Top Courses (Filtered)
      rows.push(["2A. TOP BEST-SELLING COURSES (FILTERED)"]);
      rows.push([
        "Rank",
        "Course Name",
        "Category",
        "Admissions",
        "Share (%)",
        "Demand Trend",
      ]);
      (admissionReportData.filteredCourses || []).forEach((c) => {
        rows.push([
          c.rank,
          c.name,
          c.category,
          c.count,
          `${c.share}%`,
          c.demand,
        ]);
      });
      rows.push([]);

      // 2B. Top 10 Company-Wide Best-Selling Courses
      rows.push(["2B. TOP 10 COMPANY-WIDE BEST-SELLING COURSES"]);
      rows.push([
        "Rank",
        "Course Name",
        "Category",
        "Admissions",
        "Share (%)",
        "Demand Trend",
      ]);
      (admissionReportData.companyTop10Courses || []).forEach((c) => {
        rows.push([
          c.rank,
          c.name,
          c.category,
          c.count,
          `${c.share}%`,
          c.demand,
        ]);
      });
      rows.push([]);

      // 3. Regional & User-Wise Admission Summary
      rows.push(["3. REGIONAL & USER-WISE ADMISSION SUMMARY"]);
      rows.push([
        "Card Title",
        "Total Admissions",
        "Counsellor / User",
        "User Admissions",
      ]);
      regionalCardsData.forEach((card) => {
        (card.users || []).forEach((u) => {
          rows.push([card.title, card.totalAdmissions, u.name, u.count]);
        });
      });
      rows.push([]);

      // 5. Sources
      rows.push(["5. ACQUISITION CHANNEL ATTRIBUTION (SOURCES)"]);
      rows.push(["Source Channel", "Count", "Share (%)"]);
      (admissionReportData.leadSources || []).forEach((s) => {
        rows.push([s.name, s.count, `${s.share}%`]);
      });
      rows.push([]);

      // 6. Sub-Sources
      rows.push(["6. ACQUISITION SUB-SOURCES ATTRIBUTION"]);
      rows.push(["Sub-Source Name", "Parent Channel", "Count"]);
      (admissionReportData.leadSubSources || []).forEach((sub) => {
        rows.push([sub.name, sub.parent, sub.count]);
      });
      rows.push([]);

      // 7. Enquiry Form Domain Origins
      rows.push(["7. ENQUIRY FORM — DOMAIN ORIGINS BREAKDOWN"]);
      rows.push([
        "Domain Origin",
        "Sub-Source",
        "Parent Channel",
        "Count",
        "Share (%)",
      ]);
      (admissionReportData.domainOrigins || []).forEach((dom) => {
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
      XLSX.utils.book_append_sheet(workbook, worksheet, "Admissions Report");
      XLSX.writeFile(
        workbook,
        `Admissions_Report_${getFormattedDateString(selectedDates[0], selectedDates[1])}.csv`,
      );
      CommonMessage("success", "CSV downloaded successfully!");
    } catch (error) {
      console.error("CSV export error:", error);
      CommonMessage("error", "Failed to export CSV. Please try again.");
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

  if (activeTab === "detailed") {
    return (
      <AdmissionDetailsReport
        onBack={onBack}
        onSwitchTab={handleSwitchTab}
        summaryStartAndEndDate={selectedDates}
        roleIds={roleIds}
        initialModeOfTraining={selectedModeOfTraining}
        initialRegionId={selectedRegionId}
        initialBranchId={selectedBranchId}
        initialSelectedUsers={selectedUserId}
      />
    );
  }

  return (
    <div className="presales_report_wrapper">
      {/* ====================================================================
          1. Header & Controls (Matching Pre-Sales Report standard)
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
          <div className="admission_header_icon_box">
            <HiOutlineAcademicCap />
          </div>
          <div>
            <h1 className="presales_header_title">Admissions Report</h1>
            <p className="presales_header_subtitle">
              Comprehensive analytics on student enrollments, course popularity,
              and onboarding milestones
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          {/* Download Dropdown */}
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
                  <RedoOutlined spin style={{ color: "#10b981" }} />
                ) : (
                  <FiDownload />
                )}
              </button>
            </Tooltip>
          </Dropdown>

          {/* Refresh Button */}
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
          Admissions Top-Level Tabs: Summary | Detailed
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
          Filters Row (Date Range, Mode, Region, Branch, Counselor)
          ==================================================================== */}
      {(() => {
        const canFilterRegion = permissions.includes("Region-Wise Filtering");
        const canFilterBranch = permissions.includes("Branch-Wise Filtering");
        const canFilterUser = downlineUsers.length >= 2;
        return (
          <Row gutter={[12, 8]} style={{ marginTop: "0px" }}>
            <Col span={24}>
              <Row gutter={[12, 8]} align="middle">
                <Col flex="1 1 240px" style={{ maxWidth: 290 }}>
                  <CommonMuiCustomDatePicker
                    label={"Filter by Joining Date"}
                    width="100%"
                    value={selectedDates}
                    onDateChange={(dates) => {
                      setSelectedDates(dates);
                      fetchAdmissionData({
                        startDate: dates?.[0],
                        endDate: dates?.[1],
                      });
                    }}
                  />
                </Col>

                <Col flex="1 1 150px" style={{ maxWidth: 195 }}>
                  <CommonSelectField
                    height="33px"
                    label="Select Mode Of Training"
                    labelMarginTop="0px"
                    labelFontSize="10.5px"
                    options={[
                      { id: "Online", name: " Online" },
                      { id: "Classroom", name: " Classroom" },
                    ]}
                    width="100%"
                    onChange={(e) => {
                      setSelectedModeOfTraining(e.target.value);
                      fetchAdmissionData({
                        mode_of_training: e.target.value,
                      });
                    }}
                    value={selectedModeOfTraining}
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
                      options={counselorUsers}
                      onChange={handleSelectUser}
                      onBlur={handleSelectUserBlur}
                      value={selectedUserId}
                    />
                  </Col>
                )}
              </Row>
            </Col>
          </Row>
        );
      })()}

      <Divider className="customer_statusupdate_divider" />

      {/* Render Skeleton or Main Live Content */}
      {isLoading ? (
        <AdmissionReportSkeleton />
      ) : (
        <div ref={reportContentRef} className="presales_printable_content">
          {/* ====================================================================
              1. Admission Summary (Executive KPI Cards)
              ==================================================================== */}
          <div className="presales_section_header" style={{ marginTop: 20 }}>
            <h2 className="presales_section_title">
              <HiOutlineAcademicCap style={{ color: "#059669" }} size={20} />{" "}
              Admission Summary
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#ecfdf5", color: "#059669" }}
            >
              Confirmed Enrollments
            </span>
          </div>

          <Row gutter={[16, 16]}>
            {/* Card 1: Total Admissions */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_emerald">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Total Admissions</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669" }}
                    >
                      {admissionReportData.totalAdmissions}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <HiOutlineAcademicCap size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <HiOutlineSparkles size={13} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      {admissionReportData.dailyAverage}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">joinings / day</span>
                </div>
              </div>
            </Col>

            {/* Card 2: Conversion Rate */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_indigo">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Net Conversion Rate</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5" }}
                    >
                      {admissionReportData.netConversionRate}%
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <TbTargetArrow size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiTrendingUp size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      {admissionReportData.dailyAverage}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">
                    {admissionReportData.totalAdmissions} of{" "}
                    {admissionReportData.totalQualifiedLeads} leads
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 3: Direct / Walk-in Admissions */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_sky">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Classroom Training</p>
                    <h3 className="presales_stat_value">
                      {admissionReportData.directWalkinAdmissions}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiUserCheck size={18} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiUserCheck size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      {admissionReportData.walkinDailyAverage}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">classroom / day</span>
                </div>
              </div>
            </Col>

            {/* Card 4: Online / Remote Admissions */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_amber">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Online Training</p>
                    <h3 className="presales_stat_value">
                      {admissionReportData.onlineAdmissions}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiActivity size={18} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiActivity size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      {admissionReportData.onlineDailyAverage}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">online / day</span>
                </div>
              </div>
            </Col>
          </Row>

          {/* ====================================================================
              2. Admission Summary & Regional / Branch Distribution
              ==================================================================== */}
          {(() => {
            const isSelectedRegHub =
              selectedRegionId == 3 ||
              String(selectedRegionId).toLowerCase() === "hub";
            const isSingleUserScope =
              !hasAllRegionsPermission &&
              selectedUserId.length === 0 &&
              (counselorUsers?.length > 0
                ? counselorUsers.length
                : downlineUsers?.length || 0) <= 1;
            const sectionTitle = !hasAllRegionsPermission
              ? isSingleUserScope
                ? "Admission Summary & Peer Standing"
                : isSelectedRegHub
                  ? "Admission Summary & Regional Distribution"
                  : "Branch-Wise Admission Summary"
              : selectedBranchId && !isSelectedRegHub
                ? "Admission Summary"
                : selectedRegionId
                  ? isSelectedRegHub
                    ? "Admission Summary & Regional Distribution"
                    : "Branch-Wise Admission Summary"
                  : "Admission Summary & Regional Distribution";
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

            return (
              <div
                className="presales_section_header"
                style={{ marginTop: 28 }}
              >
                <h2 className="presales_section_title">
                  <TbTargetArrow style={{ color: "#059669" }} size={19} />{" "}
                  {sectionTitle}
                </h2>
                <span
                  className="presales_section_title_badge"
                  style={{ background: "#ecfdf5", color: "#059669" }}
                >
                  {badgeText}
                </span>
              </div>
            );
          })()}

          <div className="presales_funnel_container">
            <Row gutter={[16, 16]}>
              {regionalCardsData.map((card) => {
                const maxCount = card.users?.[0]?.count || 1;
                const cardColor = card.color || "#059669";
                const isClickable = card.id.startsWith("region-")
                  ? !isRegionDisabled
                  : card.id.startsWith("branch-")
                    ? selectedRegionId != 3
                    : Boolean(
                        selectedBranchId ||
                        (!isRegionDisabled && selectedRegionId),
                      );
                const isCardSelected =
                  (card.id.startsWith("region-") &&
                    String(selectedRegionId) === String(card.regionId)) ||
                  (card.id.startsWith("branch-") &&
                    String(selectedBranchId) === String(card.branchId));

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
                            {Number(card.totalAdmissions).toLocaleString(
                              "en-IN",
                            )}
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
                            No user admissions recorded
                          </div>
                        ) : (
                          card.users.map((user, idx) => {
                            const percentOfMax = Math.min(
                              100,
                              Math.round((user.count / maxCount) * 100),
                            );
                            const highlightUserId = !hasAllRegionsPermission
                              ? roleRegionConfig.viewUserId
                              : "";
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
                                title={`${user.name}: ${user.count} Admissions`}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    width: "100%",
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
                                          ? {
                                              fontWeight: 700,
                                              color: "#065f46",
                                            }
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
                                  <span className="presales_funnel_subitem_count">
                                    {user.count}
                                  </span>
                                </div>

                                {/* Progress Bar Track & Fill */}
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
                                      background: USER_PROGRESS_BAR_COLOR,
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

          {/* ====================================================================
              3. Top 10 Best-Selling Courses (Clean & Attractive Comparison Grid)
              ==================================================================== */}
          <div
            className="presales_section_header"
            style={{
              marginTop: 28,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <h2 className="presales_section_title">
                <HiOutlineTrophy style={{ color: "#d97706" }} size={20} />{" "}
                {courseFilterType === "company"
                  ? "Top 10 Company-Wide Best-Selling Courses"
                  : admissionReportData.topCourses.length > 10
                    ? "Best-Selling Courses"
                    : "Top 10 Best-Selling Courses"}
              </h2>
              <span className="presales_section_title_badge">
                {courseFilterType === "company"
                  ? "Company-Wide Benchmark"
                  : admissionReportData.topCourses.length <= 5
                    ? `Showing ${admissionReportData.topCourses.length} Courses`
                    : showAllCourses || isExporting
                      ? `Showing All ${admissionReportData.topCourses.length} Courses`
                      : "Showing Top 5 Courses"}
              </span>
            </div>

            {/* Filter Toggle Buttons matching PostSalesReport */}
            <div
              className="postsales_datetype_toggle"
              style={{
                width: "auto",
                padding: "3px 4px",
                background: "#f1f5f9",
                borderRadius: 8,
                display: "inline-flex",
                alignItems: "center",
                gap: 2,
              }}
            >
              <button
                type="button"
                className={`postsales_toggle_btn ${courseFilterType === "courseResult" ? "active" : ""}`}
                onClick={() => setCourseFilterType("courseResult")}
                style={{
                  padding: "4px 12px",
                  fontSize: "11px",
                  borderRadius: 6,
                  fontWeight: courseFilterType === "courseResult" ? 700 : 600,
                  cursor: "pointer",
                }}
              >
                Top 10 Best-Selling Courses
              </button>
              <button
                type="button"
                className={`postsales_toggle_btn ${courseFilterType === "company" ? "active" : ""}`}
                onClick={() => setCourseFilterType("company")}
                style={{
                  padding: "4px 12px",
                  fontSize: "11px",
                  borderRadius: 6,
                  fontWeight: courseFilterType === "company" ? 700 : 600,
                  cursor: "pointer",
                }}
              >
                Top 10 Company-Wide Best-Selling Courses
              </button>
            </div>
          </div>

          {admissionReportData.topCourses.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "36px 16px",
                background: "#f8fafc",
                borderRadius: "12px",
                border: "1px dashed #cbd5e1",
                color: "#64748b",
                marginBottom: 16,
              }}
            >
              No course enrollments found for the selected criteria.
            </div>
          ) : (
            <Row gutter={[16, 16]}>
              {(showAllCourses || isExporting
                ? admissionReportData.topCourses
                : admissionReportData.topCourses.slice(0, 5)
              ).map((course) => {
                const rankClass =
                  course.rank === 1
                    ? "rank_1"
                    : course.rank === 2
                      ? "rank_2"
                      : course.rank === 3
                        ? "rank_3"
                        : "rank_standard";

                const cardClass =
                  course.rank === 1
                    ? "top_1"
                    : course.rank === 2
                      ? "top_2"
                      : course.rank === 3
                        ? "top_3"
                        : "";

                const barWidthPercent = (course.count / maxCourseCount) * 100;

                return (
                  <Col xs={24} sm={24} md={12} key={course.rank}>
                    <div className={`admission_course_card ${cardClass}`}>
                      <div className="admission_course_top_row">
                        <div className="admission_course_left">
                          <div className={`admission_rank_badge ${rankClass}`}>
                            {course.rank <= 3 ? `#${course.rank}` : course.rank}
                          </div>
                          <div className="admission_course_info">
                            <h4
                              className="admission_course_title"
                              title={course.name}
                            >
                              {course.name}
                            </h4>
                            {/* <span className="admission_course_category">
                              {course.category}
                            </span> */}
                          </div>
                        </div>

                        <div className="admission_course_count_box">
                          <span className="admission_course_count">
                            {course.count}
                          </span>
                          <span className="admission_course_count_lbl">
                            Enrolled
                          </span>
                        </div>
                      </div>

                      {/* Relative Popularity Fill Bar */}
                      <div className="admission_course_progress_track">
                        <div
                          className="admission_course_progress_fill"
                          style={{
                            width: `${barWidthPercent}%`,
                            background:
                              course.rank === 1
                                ? "linear-gradient(90deg, #f59e0b 0%, #d97706 100%)"
                                : course.rank === 2
                                  ? "linear-gradient(90deg, #f97316 0%, #ea580c 100%)"
                                  : course.rank === 3
                                    ? "linear-gradient(90deg, #fb923c 0%, #ea580c 100%)"
                                    : "linear-gradient(90deg, #10b981 0%, #059669 100%)",
                          }}
                        />
                      </div>

                      <div className="admission_course_footer">
                        <span className="admission_course_share_pill">
                          {course.share}% of Total Admissions
                        </span>
                        <span className="admission_demand_pill">
                          {course.demand}
                        </span>
                      </div>
                    </div>
                  </Col>
                );
              })}
            </Row>
          )}

          {admissionReportData.topCourses.length > 5 && !isExporting && (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginTop: 18,
                marginBottom: 6,
              }}
            >
              <button
                type="button"
                onClick={() => setShowAllCourses(!showAllCourses)}
                className="admission_show_more_btn"
              >
                {showAllCourses ? (
                  <>
                    Show Less <FiChevronUp size={16} />
                  </>
                ) : (
                  <>
                    Show All {admissionReportData.topCourses.length} Courses (
                    {admissionReportData.topCourses.length - 5} More){" "}
                    <FiChevronDown size={16} />
                  </>
                )}
              </button>
            </div>
          )}

          {/* ====================================================================
              4. Channel & Attribution Breakdown (Sources & Sub-Sources)
              (Exact match with PreSalesReport.jsx standard)
              ==================================================================== */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <FiLayers style={{ color: "#6366f1" }} size={17} /> Acquisition
              Channel Attribution
            </h2>
            <span className="presales_section_title_badge">
              Source & Sub-Source Analytics
            </span>
          </div>

          <Row gutter={[16, 16]}>
            {/* Metric 4: Lead Sources Panel */}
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
                    {admissionReportData.leadSourcesCount} Channels
                  </span>
                </div>

                <div className="presales_panel_body">
                  {admissionReportData.leadSources.map((source, index) => (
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
                            {Number(source.count).toLocaleString("en-IN")}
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

            {/* Metric 5: Lead Sub-Sources Panel */}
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
                    {admissionReportData.leadSubSourcesCount} Sub-Sources
                  </span>
                </div>

                <div className="presales_panel_body">
                  <div className="presales_subsource_grid">
                    {admissionReportData.leadSubSources.map((sub, index) => {
                      const hasDomains =
                        Array.isArray(sub.domainOrigins) &&
                        sub.domainOrigins.length > 0;

                      if (!hasDomains) {
                        return (
                          <div
                            key={sub.name || index}
                            className="presales_subsource_row"
                          >
                            <div className="presales_subsource_name_box">
                              <span>{sub.name}</span>
                              <span className="presales_subsource_parent_tag">
                                {sub.parent}
                              </span>
                            </div>
                            <span className="presales_subsource_count_pill">
                              {Number(sub.count).toLocaleString("en-IN")} leads
                            </span>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={sub.name || index}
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
                              {Number(sub.count).toLocaleString("en-IN")} leads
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
                                {Number(
                                  admissionReportData.totalDomainOriginsCount ||
                                    0,
                                ).toLocaleString("en-IN")}{" "}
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
                                      {Number(dom.count).toLocaleString(
                                        "en-IN",
                                      )}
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
          <AdmissionPdfExportTemplate
            admissionReportData={admissionReportData}
            regionalCardsData={regionalCardsData}
            selectedDates={selectedDates}
            selectedModeOfTraining={selectedModeOfTraining}
            selectedRegionId={selectedRegionId}
            selectedBranchId={selectedBranchId}
            regionOptions={regionOptions}
            filterBranchOptions={filterBranchOptions}
          />
        )}
      </div>
    </div>
  );
}
