import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useTransition,
} from "react";
import { useSelector } from "react-redux";
import {
  Button,
  Col,
  Row,
  Tooltip,
  Skeleton,
  Dropdown,
  Table,
  Input,
  Tag,
  message,
} from "antd";
import { RedoOutlined } from "@ant-design/icons";
import {
  FiArrowLeft,
  FiDownload,
  FiSearch,
  FiCalendar,
  FiFileText,
  FiBarChart2,
  FiChevronRight,
  FiChevronDown,
  FiTable,
  FiUsers,
  FiUserCheck,
  FiRepeat,
  FiLayers,
  FiActivity,
} from "react-icons/fi";
import {
  HiOutlineAcademicCap,
  HiOutlineClipboardDocumentCheck,
} from "react-icons/hi2";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonDoubleMonthPicker from "../Common/CommonDoubleMonthPicker";
import CommonSelectField from "../Common/CommonSelectField";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import CommonTable from "../Common/CommonTable";
import { CommonMessage } from "../Common/CommonMessage";
import {
  customizeStartDateAndEndDate,
  getThisMonthDateRange,
  getLast3Months,
  getFormattedDateString,
} from "../Common/Validation";
import {
  getBranches,
  getUsersByTheirRole,
  getCustomersDetailsReportsCounts,
} from "../ApiService/action";
import moment from "moment";
import * as XLSX from "xlsx";
import { exportReportPagesToPdf } from "./pdfExportHelper";
import "./styles.css";

const formatCount = (val) => {
  const num = Math.round(Number(val) || 0);
  return num.toLocaleString("en-IN");
};

const toSafeCount = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num) : 0;
};

const EMPTY_CELL = (
  <span style={{ color: "#cbd5e1", fontSize: "12px" }}>–</span>
);

const RA_METRICS = [
  {
    key: "student_verified",
    label: "Student Verified",
    shortLabel: "Student Ver.",
    color: "#ffa502",
    colWidth: 130,
  },
  {
    key: "class_scheduled",
    label: "Class Scheduled",
    shortLabel: "Scheduled",
    color: "#a29bfe",
    colWidth: 115,
  },
  {
    key: "class_going_updation",
    label: "Class % Update",
    shortLabel: "Class % Update",
    color: "#00cec9",
    colWidth: 165,
  },
  {
    key: "passedout_processed",
    label: "Passedout Process",
    shortLabel: "Passedout",
    color: "#fd79a8",
    colWidth: 120,
  },
  {
    key: "certificate_generated",
    label: "Certificate Generated",
    shortLabel: "Cert. Gen",
    color: "#7e61bb",
    colWidth: 115,
  },
  {
    key: "course_completed",
    label: "Completed",
    shortLabel: "Completed",
    color: "#3c9111",
    colWidth: 115,
  },
  {
    key: "escalated",
    label: "Escalated",
    shortLabel: "Escalated",
    color: "#d32f2f",
    colWidth: 110,
  },
  {
    key: "hold",
    label: "Hold",
    shortLabel: "Hold",
    color: "#ffa502",
    colWidth: 95,
  },
  {
    key: "partially_closed",
    label: "Partially Closed",
    shortLabel: "Part. Closed",
    color: "#d32f2f",
    colWidth: 125,
  },
  {
    key: "discontinued",
    label: "Discontinued",
    shortLabel: "Discontinued",
    color: "#d32f2f",
    colWidth: 120,
  },
  {
    key: "refund",
    label: "Refund",
    shortLabel: "Refund",
    color: "#d32f2f",
    colWidth: 100,
  },
];

const RA_MATRIX_METRICS = [
  { key: "totalActions", label: "All Actions", color: "#4f46e5" },
  ...RA_METRICS.map((m) => ({
    key: m.key,
    label: m.shortLabel,
    color: m.color,
  })),
];

const HR_METRICS = [
  {
    key: "trainer_assigned",
    label: "Trainer Assigned",
    shortLabel: "Assigned",
    color: "#4f46e5",
    colWidth: 155,
  },
  {
    key: "trainer_reAssigned",
    label: "Trainer Re-Assigned",
    shortLabel: "Re-Assigned",
    color: "#d97706",
    colWidth: 170,
  },
];

const HR_MATRIX_METRICS = [
  { key: "totalActions", label: "Total Allocations", color: "#7c3aed" },
  { key: "trainer_assigned", label: "Trainer Assigned", color: "#4f46e5" },
  { key: "trainer_reAssigned", label: "Trainer Re-Assigned", color: "#d97706" },
];

const LIFECYCLE_STATUS_COLUMNS = [
  {
    key: "student_verified",
    label: "Student Verified",
    color: "#ffa502",
    width: 145,
    source: "RA_counts",
  },
  {
    key: "class_scheduled",
    label: "Class Scheduled",
    color: "#a29bfe",
    width: 140,
    source: "RA_counts",
  },
  {
    key: "class_going_updation",
    label: "Class % Update",
    color: "#00cec9",
    width: 145,
    source: "RA_counts",
  },
  {
    key: "passedout_processed",
    label: "Passedout",
    color: "#fd79a8",
    width: 115,
    source: "RA_counts",
  },
  {
    key: "certificate_generated",
    label: "Cert. Gen",
    color: "#7e61bb",
    width: 115,
    source: "RA_counts",
  },
  {
    key: "course_completed",
    label: "Completed",
    color: "#3c9111",
    width: 120,
    source: "RA_counts",
  },
  {
    key: "escalated",
    label: "Escalated",
    color: "#d32f2f",
    width: 110,
    source: "RA_counts",
  },
  {
    key: "hold",
    label: "Hold",
    color: "#ffa502",
    width: 95,
    source: "RA_counts",
  },
  {
    key: "partially_closed",
    label: "Part. Closed",
    color: "#d32f2f",
    width: 125,
    source: "RA_counts",
  },
  {
    key: "discontinued",
    label: "Discontinued",
    color: "#d32f2f",
    width: 125,
    source: "RA_counts",
  },
  {
    key: "refund",
    label: "Refund",
    color: "#d32f2f",
    width: 100,
    source: "RA_counts",
  },
  {
    key: "trainer_assigned",
    label: "Trainer Assigned",
    color: "#4f46e5",
    width: 145,
    source: "HR_counts",
  },
  {
    key: "trainer_reAssigned",
    label: "Trainer Re-Assigned",
    color: "#d97706",
    width: 165,
    source: "HR_counts",
  },
];

const getReportPeriodMeta = (day, idx) => {
  if (day?.month) {
    const rawMonth = String(day.month).trim();
    const rawYear = day.year ? String(day.year).trim() : "";
    const monthMoment = moment(
      `${rawMonth} ${rawYear}`.trim(),
      ["YYYY-MM", "YYYY-M", "YYYY/MM", "MMMM YYYY", "MMM YYYY", "MMMM", "MMM"],
      true,
    );
    const formattedMonth = monthMoment.isValid()
      ? monthMoment.format("MMM YYYY").toUpperCase()
      : null;
    const displayDate =
      formattedMonth || (rawYear ? `${rawMonth} ${rawYear}` : rawMonth);
    const shortDate =
      formattedMonth ||
      `${rawMonth.slice(0, 3)}${rawYear ? ` ${rawYear}` : ""}`;
    const cycleLabel =
      day.start_date && day.end_date
        ? `${moment(day.start_date).format("DD MMM")} - ${moment(day.end_date).format("DD MMM")}`
        : "";
    const sortKey =
      day.start_date ||
      day.end_date ||
      (monthMoment.isValid() ? monthMoment.format("YYYY-MM-DD") : displayDate);

    return {
      key: `${rawYear}-${rawMonth}-${day.start_date || idx}`,
      sortKey,
      displayDate,
      shortDate,
      weekday: cycleLabel,
    };
  }

  const dateStr = day?.date || `Day-${idx + 1}`;
  const mDate = moment(dateStr, "YYYY-MM-DD", true);
  const displayDate = mDate.isValid() ? mDate.format("DD MMM YYYY") : dateStr;
  return {
    key: dateStr,
    sortKey: dateStr,
    displayDate,
    shortDate: mDate.isValid() ? mDate.format("DD MMM") : displayDate,
    weekday: mDate.isValid() ? mDate.format("ddd") : "",
  };
};

/**
 * Aggregates period-wise RA_counts or HR_counts into Region -> Branch -> User hierarchy
 * with per-period history + periodMap attached to each user for O(1) matrix lookup.
 */
function aggregateRoleHierarchy(periodReports, roleKey, metricsConfig) {
  const regionMap = new Map();
  const totals = { totalActions: 0 };
  metricsConfig.forEach((m) => {
    totals[m.key] = 0;
  });

  (periodReports || []).forEach((period) => {
    const roleData = period?.[roleKey];
    if (!roleData) return;

    metricsConfig.forEach((m) => {
      const val = toSafeCount(roleData[m.key]);
      totals[m.key] += val;
      totals.totalActions += val;
    });

    (roleData.region_branches_usersCounts || []).forEach((reg) => {
      const regKey = String(reg.region_id ?? reg.region ?? "no_region");
      if (!regionMap.has(regKey)) {
        const regObj = {
          key: `reg_${regKey}`,
          rowType: "region",
          name: reg.region || "Unassigned Region",
          region_id: reg.region_id,
          totalActions: 0,
          branchesMap: new Map(),
        };
        metricsConfig.forEach((m) => {
          regObj[m.key] = 0;
        });
        regionMap.set(regKey, regObj);
      }
      const regNode = regionMap.get(regKey);

      (reg.branches || []).forEach((br) => {
        const brKey = `${regKey}_br_${br.branch_id ?? br.branch_name ?? "no_branch"}`;
        if (!regNode.branchesMap.has(brKey)) {
          const brObj = {
            key: brKey,
            rowType: "branch",
            name: br.branch_name || "Unassigned Branch",
            regionName: regNode.name,
            branch_id: br.branch_id,
            totalActions: 0,
            usersMap: new Map(),
            dailyHistoryMap: new Map(),
          };
          metricsConfig.forEach((m) => {
            brObj[m.key] = 0;
          });
          regNode.branchesMap.set(brKey, brObj);
        }
        const brNode = regNode.branchesMap.get(brKey);

        if (!brNode.dailyHistoryMap.has(period.key)) {
          const brPeriodEntry = {
            key: period.key,
            sortKey: period.sortKey,
            displayDate: period.displayDate,
            shortDate: period.shortDate,
            weekday: period.weekday,
            totalActions: 0,
          };
          metricsConfig.forEach((m) => {
            brPeriodEntry[m.key] = 0;
          });
          brNode.dailyHistoryMap.set(period.key, brPeriodEntry);
        }
        const brPeriodNode = brNode.dailyHistoryMap.get(period.key);

        (br.users || []).forEach((usr) => {
          const usrKey = `${brKey}_usr_${usr.user_id}`;
          if (!brNode.usersMap.has(usrKey)) {
            const usrObj = {
              key: usrKey,
              rowType: "user",
              user_id: usr.user_id,
              view_user_id: usr.view_user_id,
              name: usr.user_name || usr.view_user_id || usr.user_id,
              regionName: regNode.name,
              branchName: brNode.name,
              totalActions: 0,
              dailyHistory: [],
              periodMap: {},
            };
            metricsConfig.forEach((m) => {
              usrObj[m.key] = 0;
            });
            brNode.usersMap.set(usrKey, usrObj);
          }
          const usrNode = brNode.usersMap.get(usrKey);

          let periodTotal = 0;
          const periodEntry = {
            key: period.key,
            sortKey: period.sortKey,
            displayDate: period.displayDate,
            shortDate: period.shortDate,
            weekday: period.weekday,
            totalActions: 0,
          };

          metricsConfig.forEach((m) => {
            const cnt = toSafeCount(usr[m.key]);
            periodEntry[m.key] = cnt;
            periodTotal += cnt;
            usrNode[m.key] += cnt;
            brNode[m.key] += cnt;
            regNode[m.key] += cnt;
            brPeriodNode[m.key] += cnt;
          });

          periodEntry.totalActions = periodTotal;
          usrNode.totalActions += periodTotal;
          brNode.totalActions += periodTotal;
          regNode.totalActions += periodTotal;
          brPeriodNode.totalActions += periodTotal;
          usrNode.dailyHistory.push(periodEntry);
          usrNode.periodMap[period.key] = periodEntry;
        });
      });
    });
  });

  const allUsers = [];
  const allBranches = [];
  const regions = Array.from(regionMap.values()).map((reg) => {
    const branches = Array.from(reg.branchesMap.values()).map((br) => {
      const users = Array.from(br.usersMap.values()).sort(
        (a, b) => b.totalActions - a.totalActions,
      );
      allUsers.push(...users);
      const dailyHistory = Array.from(br.dailyHistoryMap.values()).sort(
        (a, b) =>
          String(a.sortKey || "").localeCompare(String(b.sortKey || "")),
      );
      const branchClean = {
        ...br,
        usersList: users,
        dailyHistory,
        usersCount: users.length,
      };
      delete branchClean.usersMap;
      delete branchClean.dailyHistoryMap;
      allBranches.push(branchClean);
      return branchClean;
    });
    branches.sort((a, b) => b.totalActions - a.totalActions);

    const regClean = {
      ...reg,
      branchesList: branches,
      branchesCount: branches.length,
    };
    delete regClean.branchesMap;
    return regClean;
  });

  regions.sort((a, b) => b.totalActions - a.totalActions);
  allBranches.sort((a, b) => b.totalActions - a.totalActions);
  allUsers.sort((a, b) => b.totalActions - a.totalActions);

  return { totals, regions, allBranches, allUsers };
}

function PostSalesDetailsSkeleton() {
  return (
    <div className="presales_skeleton_wrapper">
      <Row gutter={[16, 16]}>
        {[1, 2, 3, 4].map((k) => (
          <Col xs={24} sm={12} md={12} lg={6} key={k}>
            <div className="presales_stat_card">
              <Skeleton active paragraph={{ rows: 2 }} />
            </div>
          </Col>
        ))}
      </Row>
      <div className="accounts_details_ledger_card" style={{ marginTop: 20 }}>
        <div style={{ padding: 20 }}>
          <Skeleton active paragraph={{ rows: 10 }} />
        </div>
      </div>
    </div>
  );
}

/**
 * Off-screen Multi-Page A4 Executive PDF Export Template
 */
function PostSalesDetailsPdfExportTemplate({
  parsedData,
  selectedDates,
  isMonthWise,
  dateType,
  selectedRegionId,
  selectedBranchId,
  regionOptions = [],
  filterBranchOptions = [],
}) {
  const sStr = selectedDates?.[0]
    ? moment(selectedDates[0]).format("DD MMM YYYY")
    : "Start";
  const eStr = selectedDates?.[1]
    ? moment(selectedDates[1]).format("DD MMM YYYY")
    : "End";
  const generatedAt = moment().format("DD MMM YYYY, hh:mm A");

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
          String(r?.id ?? r?.region_id ?? "").trim() === activeRegionVal ||
          String(r?.name ?? r?.region_name ?? "")
            .toLowerCase()
            .trim() === activeRegionVal.toLowerCase(),
      )
    : null;
  const pdfRegionLabel = activeRegionVal
    ? matchedRegionObj?.name || matchedRegionObj?.region_name || "All"
    : "All";
  const matchedBranchObj = activeBranchVal
    ? (filterBranchOptions || []).find(
        (b) =>
          String(b?.id ?? b?.branch_id ?? "").trim() === activeBranchVal ||
          String(b?.name ?? b?.branch_name ?? "")
            .toLowerCase()
            .trim() === activeBranchVal.toLowerCase(),
      )
    : null;
  const pdfBranchLabel = activeBranchVal
    ? matchedBranchObj?.name || matchedBranchObj?.branch_name || "All"
    : "All";

  const periodList = parsedData?.periods || [];
  const totals = parsedData?.totals || {};
  const raAnalytics = parsedData?.raAnalytics || {
    totals: {},
    allBranches: [],
    allUsers: [],
  };
  const hrAnalytics = parsedData?.hrAnalytics || {
    totals: {},
    allBranches: [],
    allUsers: [],
  };

  const PDF_PAGE_STYLE = {
    width: 800,
    height: 1130,
    padding: "28px 34px",
    background: "#ffffff",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    fontFamily:
      "'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    color: "#0f172a",
    position: "relative",
    overflow: "hidden",
  };

  const renderPageHeader = (title, subtitle) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        borderBottom: "2.5px solid #4f46e5",
        paddingBottom: 10,
        marginBottom: 14,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <img
          src="/crm.png"
          alt="ACTE CRM"
          style={{
            width: 36,
            height: 36,
            objectFit: "contain",
            borderRadius: 8,
          }}
        />
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
            {title}
          </div>
          <div style={{ fontSize: 10.5, color: "#64748b", fontWeight: 500 }}>
            {subtitle}
          </div>
        </div>
      </div>
      <div style={{ textAlign: "right" }}>
        <div
          style={{
            fontSize: 10,
            fontWeight: 600,
            color: "#4f46e5",
            background: "#eef2ff",
            padding: "3px 10px",
            borderRadius: 999,
            display: "inline-block",
          }}
        >
          {sStr} – {eStr} ({dateType} Date)
        </div>
        <div style={{ fontSize: 9.5, color: "#475569", marginTop: 4 }}>
          Region: <strong>{pdfRegionLabel}</strong> &bull; Branch:{" "}
          <strong>{pdfBranchLabel}</strong>
        </div>
        <div style={{ fontSize: 9, color: "#94a3b8", marginTop: 2 }}>
          Generated: {generatedAt}
        </div>
      </div>
    </div>
  );

  const renderPageFooter = (pageNum, totalPages) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        borderTop: "1px solid #e2e8f0",
        paddingTop: 8,
        fontSize: 9.5,
        color: "#94a3b8",
      }}
    >
      <span>ACTE CRM · Post-Sales Detailed Operations Report</span>
      <span>
        Page {pageNum} of {totalPages}
      </span>
    </div>
  );

  const chunkArray = (arr, size) => {
    const out = [];
    for (let i = 0; i < (arr || []).length; i += size) {
      out.push(arr.slice(i, i + size));
    }
    return out;
  };

  const PERIOD_ROWS_PER_PAGE = 36;
  const periodChunks = chunkArray(periodList, PERIOD_ROWS_PER_PAGE);
  if (periodChunks.length === 0) periodChunks.push([]);

  const raBranchChunks = chunkArray(raAnalytics.allBranches || [], 36);
  const raUserChunks = chunkArray(raAnalytics.allUsers || [], 36);
  const hrBranchChunks = chunkArray(hrAnalytics.allBranches || [], 36);
  const hrUserChunks = chunkArray(hrAnalytics.allUsers || [], 36);

  const periodDateChunks = chunkArray(periodList, 8);
  const buildMatrixPageConfigs = (roleLabel, users, matrixMetrics) => {
    if (!users.length || !periodDateChunks.length) return [];
    const uChunks = chunkArray(users, 36);
    const configs = [];
    matrixMetrics.forEach((metric) => {
      periodDateChunks.forEach((pChunk, pIdx) => {
        uChunks.forEach((uChunk, uIdx) => {
          configs.push({
            key: `${roleLabel}_${metric.key}_${pIdx}_${uIdx}`,
            roleLabel,
            metric,
            pChunk,
            pIdx,
            pTotal: periodDateChunks.length,
            uChunk,
            uIdx,
            uTotal: uChunks.length,
            allUsers: users,
          });
        });
      });
    });
    return configs;
  };

  const raMatrixPages = buildMatrixPageConfigs(
    "RA Team Progression",
    raAnalytics.allUsers || [],
    RA_MATRIX_METRICS,
  );
  const hrMatrixPages = buildMatrixPageConfigs(
    "HR Team Progression",
    hrAnalytics.allUsers || [],
    HR_MATRIX_METRICS,
  );

  const totalPages =
    1 +
    periodChunks.length +
    raBranchChunks.length +
    raUserChunks.length +
    raMatrixPages.length +
    hrBranchChunks.length +
    hrUserChunks.length +
    hrMatrixPages.length;
  let pageCounter = 0;

  const thStyle = {
    padding: "5px 4px",
    fontSize: 7.8,
    fontWeight: 700,
    color: "#334155",
    background: "#f8fafc",
    borderBottom: "1.5px solid #cbd5e1",
    textAlign: "right",
    whiteSpace: "nowrap",
  };
  const tdStyle = {
    padding: "4.5px 4px",
    fontSize: 7.8,
    color: "#1e293b",
    borderBottom: "1px solid #f1f5f9",
    textAlign: "right",
    whiteSpace: "nowrap",
  };

  const RA_PDF_HEADERS = [
    { key: "student_verified", label: "Stu.Ver" },
    { key: "class_scheduled", label: "Sched." },
    { key: "class_going_updation", label: "Cls % Upd" },
    { key: "passedout_processed", label: "Passout" },
    { key: "certificate_generated", label: "Cert" },
    { key: "course_completed", label: "Comp." },
    { key: "escalated", label: "Esc." },
    { key: "hold", label: "Hold" },
    { key: "partially_closed", label: "P.Cls" },
    { key: "discontinued", label: "Disc." },
    { key: "refund", label: "Refund" },
  ];

  const LEDGER_PDF_HEADERS = [
    ...RA_PDF_HEADERS,
    { key: "trainer_assigned", label: "Tr.Asgn" },
    { key: "trainer_reAssigned", label: "Tr.ReAsgn" },
  ];

  const sumRowsField = (rows, key) =>
    (rows || []).reduce((s, r) => s + (Number(r?.[key]) || 0), 0);

  return (
    <div
      style={{
        position: "fixed",
        left: "-99999px",
        top: 0,
        pointerEvents: "none",
      }}
    >
      {/* Page 1: Executive Summary */}
      {(() => {
        pageCounter += 1;
        return (
          <div className="accounts_pdf_page" style={PDF_PAGE_STYLE}>
            <div>
              {renderPageHeader(
                "Post-Sales Detailed Report",
                `${isMonthWise ? "Month-Wise" : "Date-Wise"} Customer Lifecycle, RA & HR Analytics`,
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: 10,
                  marginBottom: 16,
                }}
              >
                {[
                  {
                    label: "Total Customers",
                    value: formatCount(totals.all_counts),
                    sub: `Form Comp: ${formatCount(totals.form_completed)}`,
                    color: "#4f46e5",
                    bg: "#eef2ff",
                  },
                  {
                    label: "Course Completed",
                    value: formatCount(totals.course_completed),
                    sub: `Passedout: ${formatCount(totals.passedout_processed)}`,
                    color: "#16a34a",
                    bg: "#f0fdf4",
                  },
                  {
                    label: "RA Total Updations",
                    value: formatCount(raAnalytics.totals.totalActions),
                    sub: `Class % Update: ${formatCount(raAnalytics.totals.class_going_updation)}`,
                    color: "#0284c7",
                    bg: "#f0f9ff",
                  },
                  {
                    label: "HR Total Allocations",
                    value: formatCount(hrAnalytics.totals.totalActions),
                    sub: `Assigned: ${formatCount(hrAnalytics.totals.trainer_assigned)}`,
                    color: "#7c3aed",
                    bg: "#f5f3ff",
                  },
                ].map((c, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: c.bg,
                      border: `1px solid ${c.color}30`,
                      borderRadius: 10,
                      padding: "12px 14px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        color: "#475569",
                      }}
                    >
                      {c.label}
                    </div>
                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: c.color,
                        margin: "4px 0",
                      }}
                    >
                      {c.value}
                    </div>
                    <div style={{ fontSize: 9.5, color: "#64748b" }}>
                      {c.sub}
                    </div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#0f172a",
                  marginBottom: 8,
                }}
              >
                RA & HR Action Summary
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: 8,
                }}
              >
                {RA_METRICS.map((m) => (
                  <div
                    key={m.key}
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                      padding: "7px 10px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 9.5,
                        color: "#475569",
                        fontWeight: 600,
                      }}
                    >
                      {m.shortLabel}
                    </span>
                    <span
                      style={{ fontSize: 11, fontWeight: 700, color: m.color }}
                    >
                      {formatCount(raAnalytics.totals[m.key])}
                    </span>
                  </div>
                ))}
                {HR_METRICS.map((m) => (
                  <div
                    key={m.key}
                    style={{
                      border: "1px solid #ddd6fe",
                      background: "#faf5ff",
                      borderRadius: 8,
                      padding: "7px 10px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 9.5,
                        color: "#5b21b6",
                        fontWeight: 600,
                      }}
                    >
                      {m.label}
                    </span>
                    <span
                      style={{ fontSize: 11, fontWeight: 700, color: m.color }}
                    >
                      {formatCount(hrAnalytics.totals[m.key])}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            {renderPageFooter(pageCounter, totalPages)}
          </div>
        );
      })()}

      {/* Period Matrix Pages (All 13 RA + HR Status Columns) */}
      {periodChunks.map((chunk, chunkIdx) => {
        pageCounter += 1;
        return (
          <div
            key={`period_page_${chunkIdx}`}
            className="accounts_pdf_page"
            style={PDF_PAGE_STYLE}
          >
            <div>
              {renderPageHeader(
                `${isMonthWise ? "Month-Wise" : "Date-Wise"} Ledger Breakdown`,
                `Part ${chunkIdx + 1} of ${periodChunks.length}`,
              )}
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: "left" }}>
                      {isMonthWise ? "Month" : "Date"}
                    </th>
                    {LEDGER_PDF_HEADERS.map((h) => (
                      <th key={h.key} style={thStyle}>
                        {h.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {chunk.map((row) => (
                    <tr key={row.key}>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 600,
                        }}
                      >
                        {row.shortDate}
                      </td>
                      {LEDGER_PDF_HEADERS.map((h) => (
                        <td key={h.key} style={tdStyle}>
                          {formatCount(row[h.key])}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {chunkIdx === periodChunks.length - 1 && (
                    <tr style={{ background: "#eef2ff", fontWeight: 700 }}>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 700,
                        }}
                      >
                        GRAND TOTAL
                      </td>
                      {LEDGER_PDF_HEADERS.map((h) => (
                        <td key={h.key} style={{ ...tdStyle, fontWeight: 700 }}>
                          {formatCount(totals[h.key])}
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {renderPageFooter(pageCounter, totalPages)}
          </div>
        );
      })}

      {/* RA Branch-Wise Pages */}
      {raBranchChunks.map((chunk, chunkIdx) => {
        pageCounter += 1;
        const allBr = raAnalytics.allBranches || [];
        return (
          <div
            key={`ra_br_${chunkIdx}`}
            className="accounts_pdf_page"
            style={PDF_PAGE_STYLE}
          >
            <div>
              {renderPageHeader(
                "RA Team Progression — Branch-Wise",
                `Part ${chunkIdx + 1} of ${raBranchChunks.length}`,
              )}
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: "left" }}>Branch</th>
                    <th style={{ ...thStyle, textAlign: "left" }}>Region</th>
                    <th style={thStyle}>RA Usr</th>
                    {RA_PDF_HEADERS.map((h) => (
                      <th key={h.key} style={thStyle}>
                        {h.label}
                      </th>
                    ))}
                    <th style={thStyle}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {chunk.map((b) => (
                    <tr key={b.key}>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 600,
                        }}
                      >
                        {b.name}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          color: "#64748b",
                        }}
                      >
                        {b.regionName}
                      </td>
                      <td style={tdStyle}>{formatCount(b.usersCount)}</td>
                      {RA_PDF_HEADERS.map((h) => (
                        <td key={h.key} style={tdStyle}>
                          {formatCount(b[h.key])}
                        </td>
                      ))}
                      <td
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          color: "#4f46e5",
                        }}
                      >
                        {formatCount(b.totalActions)}
                      </td>
                    </tr>
                  ))}
                  {chunkIdx === raBranchChunks.length - 1 && (
                    <tr style={{ background: "#eef2ff", fontWeight: 700 }}>
                      <td
                        colSpan={2}
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 700,
                        }}
                      >
                        ALL BRANCHES ({allBr.length})
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>
                        {formatCount(sumRowsField(allBr, "usersCount"))}
                      </td>
                      {RA_PDF_HEADERS.map((h) => (
                        <td key={h.key} style={{ ...tdStyle, fontWeight: 700 }}>
                          {formatCount(sumRowsField(allBr, h.key))}
                        </td>
                      ))}
                      <td style={{ ...tdStyle, fontWeight: 800 }}>
                        {formatCount(sumRowsField(allBr, "totalActions"))}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {renderPageFooter(pageCounter, totalPages)}
          </div>
        );
      })}

      {/* RA Executive Pages */}
      {raUserChunks.map((chunk, chunkIdx) => {
        pageCounter += 1;
        const allUsr = raAnalytics.allUsers || [];
        return (
          <div
            key={`ra_usr_${chunkIdx}`}
            className="accounts_pdf_page"
            style={PDF_PAGE_STYLE}
          >
            <div>
              {renderPageHeader(
                "RA Team Progression — Executive Summary",
                `Part ${chunkIdx + 1} of ${raUserChunks.length}`,
              )}
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: "left" }}>User</th>
                    <th style={{ ...thStyle, textAlign: "left" }}>Branch</th>
                    {RA_PDF_HEADERS.map((h) => (
                      <th key={h.key} style={thStyle}>
                        {h.label}
                      </th>
                    ))}
                    <th style={thStyle}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {chunk.map((u) => (
                    <tr key={u.key}>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 600,
                        }}
                      >
                        <span
                          style={{ color: "#4338ca", fontFamily: "monospace" }}
                        >
                          {u.view_user_id || u.user_id}
                        </span>{" "}
                        {u.name}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          color: "#64748b",
                        }}
                      >
                        {u.branchName}
                      </td>
                      {RA_PDF_HEADERS.map((h) => (
                        <td key={h.key} style={tdStyle}>
                          {formatCount(u[h.key])}
                        </td>
                      ))}
                      <td
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          color: "#4f46e5",
                        }}
                      >
                        {formatCount(u.totalActions)}
                      </td>
                    </tr>
                  ))}
                  {chunkIdx === raUserChunks.length - 1 && (
                    <tr style={{ background: "#eef2ff", fontWeight: 700 }}>
                      <td
                        colSpan={2}
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 700,
                        }}
                      >
                        ALL RA EXECUTIVES ({allUsr.length})
                      </td>
                      {RA_PDF_HEADERS.map((h) => (
                        <td key={h.key} style={{ ...tdStyle, fontWeight: 700 }}>
                          {formatCount(sumRowsField(allUsr, h.key))}
                        </td>
                      ))}
                      <td style={{ ...tdStyle, fontWeight: 800 }}>
                        {formatCount(sumRowsField(allUsr, "totalActions"))}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {renderPageFooter(pageCounter, totalPages)}
          </div>
        );
      })}

      {/* HR Branch-Wise Pages */}
      {hrBranchChunks.map((chunk, chunkIdx) => {
        pageCounter += 1;
        const allBr = hrAnalytics.allBranches || [];
        return (
          <div
            key={`hr_br_${chunkIdx}`}
            className="accounts_pdf_page"
            style={PDF_PAGE_STYLE}
          >
            <div>
              {renderPageHeader(
                "HR Team Progression — Branch-Wise",
                `Part ${chunkIdx + 1} of ${hrBranchChunks.length}`,
              )}
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: "left" }}>Branch</th>
                    <th style={{ ...thStyle, textAlign: "left" }}>Region</th>
                    <th style={thStyle}>HR Users</th>
                    <th style={thStyle}>Trainer Assigned</th>
                    <th style={thStyle}>Trainer Re-Assigned</th>
                    <th style={thStyle}>Total Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {chunk.map((b) => (
                    <tr key={b.key}>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 600,
                        }}
                      >
                        {b.name}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          color: "#64748b",
                        }}
                      >
                        {b.regionName}
                      </td>
                      <td style={tdStyle}>{formatCount(b.usersCount)}</td>
                      <td
                        style={{
                          ...tdStyle,
                          color: "#4f46e5",
                          fontWeight: 600,
                        }}
                      >
                        {formatCount(b.trainer_assigned)}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          color: "#d97706",
                          fontWeight: 600,
                        }}
                      >
                        {formatCount(b.trainer_reAssigned)}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          color: "#7c3aed",
                        }}
                      >
                        {formatCount(b.totalActions)}
                      </td>
                    </tr>
                  ))}
                  {chunkIdx === hrBranchChunks.length - 1 && (
                    <tr style={{ background: "#f5f3ff", fontWeight: 700 }}>
                      <td
                        colSpan={2}
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 700,
                        }}
                      >
                        ALL BRANCHES ({allBr.length})
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>
                        {formatCount(sumRowsField(allBr, "usersCount"))}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>
                        {formatCount(sumRowsField(allBr, "trainer_assigned"))}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>
                        {formatCount(sumRowsField(allBr, "trainer_reAssigned"))}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 800 }}>
                        {formatCount(sumRowsField(allBr, "totalActions"))}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {renderPageFooter(pageCounter, totalPages)}
          </div>
        );
      })}

      {/* HR Executive Pages */}
      {hrUserChunks.map((chunk, chunkIdx) => {
        pageCounter += 1;
        const allUsr = hrAnalytics.allUsers || [];
        return (
          <div
            key={`hr_usr_${chunkIdx}`}
            className="accounts_pdf_page"
            style={PDF_PAGE_STYLE}
          >
            <div>
              {renderPageHeader(
                "HR Team Progression — Executive Summary",
                `Part ${chunkIdx + 1} of ${hrUserChunks.length}`,
              )}
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: "left" }}>User</th>
                    <th style={{ ...thStyle, textAlign: "left" }}>Branch</th>
                    <th style={{ ...thStyle, textAlign: "left" }}>Region</th>
                    <th style={thStyle}>Trainer Assigned</th>
                    <th style={thStyle}>Trainer Re-Assigned</th>
                    <th style={thStyle}>Total Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {chunk.map((u) => (
                    <tr key={u.key}>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 600,
                        }}
                      >
                        <span
                          style={{ color: "#4338ca", fontFamily: "monospace" }}
                        >
                          {u.view_user_id || u.user_id}
                        </span>{" "}
                        {u.name}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          color: "#64748b",
                        }}
                      >
                        {u.branchName}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          color: "#64748b",
                        }}
                      >
                        {u.regionName}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          color: "#4f46e5",
                          fontWeight: 600,
                        }}
                      >
                        {formatCount(u.trainer_assigned)}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          color: "#d97706",
                          fontWeight: 600,
                        }}
                      >
                        {formatCount(u.trainer_reAssigned)}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          color: "#7c3aed",
                        }}
                      >
                        {formatCount(u.totalActions)}
                      </td>
                    </tr>
                  ))}
                  {chunkIdx === hrUserChunks.length - 1 && (
                    <tr style={{ background: "#f5f3ff", fontWeight: 700 }}>
                      <td
                        colSpan={3}
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 700,
                        }}
                      >
                        ALL HR EXECUTIVES ({allUsr.length})
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>
                        {formatCount(sumRowsField(allUsr, "trainer_assigned"))}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>
                        {formatCount(
                          sumRowsField(allUsr, "trainer_reAssigned"),
                        )}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 800 }}>
                        {formatCount(sumRowsField(allUsr, "totalActions"))}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {renderPageFooter(pageCounter, totalPages)}
          </div>
        );
      })}

      {/* Per-Metric Date-Wise / Month-Wise Matrix Pages (RA & HR) */}
      {[...raMatrixPages, ...hrMatrixPages].map((cfg) => {
        pageCounter += 1;
        const {
          key,
          roleLabel,
          metric,
          pChunk,
          pIdx,
          pTotal,
          uChunk,
          uIdx,
          uTotal,
          allUsers,
        } = cfg;
        const isLastPageForMetric = uIdx === uTotal - 1;
        return (
          <div key={key} className="accounts_pdf_page" style={PDF_PAGE_STYLE}>
            <div>
              {renderPageHeader(
                `${roleLabel} — ${metric.label} (${isMonthWise ? "Month-Wise" : "Date-Wise"})`,
                `Period Part ${pIdx + 1}/${pTotal} · Executives Part ${uIdx + 1}/${uTotal}`,
              )}
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: "left" }}>User</th>
                    <th style={{ ...thStyle, textAlign: "left" }}>Branch</th>
                    {pChunk.map((p) => (
                      <th key={p.key} style={thStyle}>
                        {p.shortDate}
                      </th>
                    ))}
                    <th style={thStyle}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {uChunk.map((u) => (
                    <tr key={u.key}>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 600,
                        }}
                      >
                        <span
                          style={{ color: "#4338ca", fontFamily: "monospace" }}
                        >
                          {u.view_user_id || u.user_id}
                        </span>{" "}
                        {u.name}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          color: "#64748b",
                        }}
                      >
                        {u.branchName}
                      </td>
                      {pChunk.map((p) => (
                        <td key={p.key} style={tdStyle}>
                          {formatCount(u.periodMap?.[p.key]?.[metric.key] || 0)}
                        </td>
                      ))}
                      <td
                        style={{
                          ...tdStyle,
                          fontWeight: 700,
                          color: metric.color || "#4f46e5",
                        }}
                      >
                        {formatCount(u[metric.key] || 0)}
                      </td>
                    </tr>
                  ))}
                  {isLastPageForMetric && (
                    <tr style={{ background: "#eef2ff", fontWeight: 700 }}>
                      <td
                        colSpan={2}
                        style={{
                          ...tdStyle,
                          textAlign: "left",
                          fontWeight: 700,
                        }}
                      >
                        GRAND TOTAL ({allUsers.length})
                      </td>
                      {pChunk.map((p) => (
                        <td key={p.key} style={{ ...tdStyle, fontWeight: 700 }}>
                          {formatCount(
                            allUsers.reduce(
                              (s, u) =>
                                s + (u.periodMap?.[p.key]?.[metric.key] || 0),
                              0,
                            ),
                          )}
                        </td>
                      ))}
                      <td style={{ ...tdStyle, fontWeight: 800 }}>
                        {formatCount(sumRowsField(allUsers, metric.key))}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {renderPageFooter(pageCounter, totalPages)}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Expandable User Period-Wise Activity Panel (for RA & HR Summary tables)
 */
function RoleUserPeriodExpandedPanel({ user, metricsConfig, isMonthWise }) {
  const rows = useMemo(() => {
    return (user?.dailyHistory || []).filter((d) => d.totalActions > 0);
  }, [user?.dailyHistory]);

  const cols = useMemo(
    () => [
      {
        title: isMonthWise ? "Month" : "Date",
        dataIndex: "displayDate",
        key: "displayDate",
        width: isMonthWise ? 200 : 155,
        fixed: "left",
        render: (text, r) => (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
            {r.weekday && (
              <span
                style={{
                  fontSize: "10.5px",
                  fontWeight: 600,
                  color: "#64748b",
                  background: "#f1f5f9",
                  padding: "1px 6px",
                  borderRadius: 4,
                }}
              >
                {r.weekday}
              </span>
            )}
          </div>
        ),
      },
      ...metricsConfig.map((m) => ({
        title: m.shortLabel,
        dataIndex: m.key,
        key: m.key,
        width: m.colWidth || 110,
        align: "right",
        render: (val) =>
          val > 0 ? (
            <span style={{ fontWeight: 700, color: m.color }}>
              {formatCount(val)}
            </span>
          ) : (
            EMPTY_CELL
          ),
      })),
      {
        title: "Total",
        dataIndex: "totalActions",
        key: "totalActions",
        width: 100,
        align: "right",
        render: (val) => (
          <span style={{ fontWeight: 800, color: "#0f172a" }}>
            {formatCount(val)}
          </span>
        ),
      },
    ],
    [metricsConfig, isMonthWise],
  );

  if (rows.length === 0) {
    return (
      <div
        style={{
          padding: "12px 20px",
          background: "#f8fafc",
          color: "#64748b",
          fontSize: 12,
        }}
      >
        No tracked updates recorded for {user?.name} in this period.
      </div>
    );
  }

  return (
    <div
      style={{
        padding: "12px 14px",
        background: "#ffffff",
        borderRadius: 10,
        border: "1px solid #e2e8f0",
        position: "relative",
        zIndex: 1,
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
          marginBottom: 10,
        }}
      >
        <div style={{ fontSize: "12px", fontWeight: 600, color: "#1e293b" }}>
          {isMonthWise ? "Month-Wise Activity" : "Date-Wise Activity"} —{" "}
          <span style={{ color: "#4f46e5", fontFamily: "monospace" }}>
            {user?.view_user_id || user?.user_id}
          </span>{" "}
          {user?.name} ({user?.branchName})
        </div>

        <span style={{ fontSize: "11.5px", fontWeight: 600, color: "#64748b" }}>
          {rows.length} {isMonthWise ? "Months" : "Days"}
        </span>
      </div>

      <CommonTable
        className="accounts_details_table accounts_nested_table"
        rowKey="key"
        checkBox="false"
        sticky={false}
        size="small"
        tableLayout="auto"
        disableLocalPagination={true}
        columns={cols}
        dataSource={rows}
        scroll={{ x: "max-content" }}
      />
    </div>
  );
}

/**
 * Expandable Branch Panel (matching AccountsDetailsReport BranchExpandedPanel: Date-Wise Data | Users)
 */
function RoleBranchExpandedPanel({
  branch,
  metricsConfig,
  userColumns,
  isMonthWise = false,
}) {
  const [innerTab, setInnerTab] = useState("daily");

  const dailyData = useMemo(
    () => branch?.dailyHistory || [],
    [branch?.dailyHistory],
  );
  const usersData = useMemo(() => branch?.usersList || [], [branch?.usersList]);

  const dailyCols = useMemo(
    () => [
      {
        title: isMonthWise ? "Month" : "Date",
        dataIndex: "displayDate",
        key: "displayDate",
        width: isMonthWise ? 200 : 155,
        fixed: "left",
        render: (text, r) => (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
            {r.weekday && (
              <span
                style={{
                  fontSize: "10.5px",
                  fontWeight: 600,
                  color: "#64748b",
                  background: "#f1f5f9",
                  padding: "1px 6px",
                  borderRadius: 4,
                }}
              >
                {r.weekday}
              </span>
            )}
          </div>
        ),
      },
      ...metricsConfig.map((m) => ({
        title: m.shortLabel,
        dataIndex: m.key,
        key: m.key,
        width: m.colWidth || 110,
        align: "right",
        sorter: (a, b) => (a[m.key] || 0) - (b[m.key] || 0),
        render: (val) =>
          val > 0 ? (
            <span style={{ fontWeight: 700, color: m.color }}>
              {formatCount(val)}
            </span>
          ) : (
            EMPTY_CELL
          ),
      })),
      {
        title: "Total Actions",
        dataIndex: "totalActions",
        key: "totalActions",
        width: 150,
        fixed: "right",
        align: "right",
        sorter: (a, b) => (a.totalActions || 0) - (b.totalActions || 0),
        render: (val) => (
          <span style={{ fontWeight: 800, color: "#0f172a" }}>
            {formatCount(val)}
          </span>
        ),
      },
    ],
    [metricsConfig, isMonthWise],
  );

  return (
    <div
      style={{
        padding: "12px 14px",
        background: "#ffffff",
        borderRadius: 10,
        border: "1px solid #e2e8f0",
        position: "relative",
        zIndex: 1,
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
          marginBottom: 10,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            gap: 4,
            background: "#eef2f6",
            padding: 3,
            borderRadius: 7,
          }}
        >
          <button
            type="button"
            className={`accounts_details_subtab_btn ${innerTab === "daily" ? "active" : ""}`}
            style={{ padding: "4px 12px", fontSize: "11.5px" }}
            onClick={() => setInnerTab("daily")}
          >
            <FiCalendar size={12} />
            <span>
              {isMonthWise ? "Month-Wise Data" : "Date-Wise Data"} (
              {dailyData.length})
            </span>
          </button>
          <button
            type="button"
            className={`accounts_details_subtab_btn ${innerTab === "users" ? "active" : ""}`}
            style={{ padding: "4px 12px", fontSize: "11.5px" }}
            onClick={() => setInnerTab("users")}
          >
            <FiUsers size={12} />
            <span>Users ({usersData.length})</span>
          </button>
        </div>

        <span style={{ fontSize: "11.5px", fontWeight: 600, color: "#64748b" }}>
          {branch?.name} ({branch?.regionName})
        </span>
      </div>

      {innerTab === "daily" ? (
        <CommonTable
          className="accounts_details_table accounts_nested_table"
          rowKey="key"
          checkBox="false"
          sticky={false}
          size="small"
          tableLayout="auto"
          disableLocalPagination={true}
          columns={dailyCols}
          dataSource={dailyData}
          scroll={{ x: "max-content" }}
        />
      ) : (
        <CommonTable
          className="accounts_details_table accounts_nested_table"
          rowKey="key"
          checkBox="false"
          sticky={false}
          size="small"
          tableLayout="auto"
          disableLocalPagination={true}
          columns={userColumns}
          dataSource={usersData}
          scroll={{ x: "max-content" }}
        />
      )}
    </div>
  );
}

export default function PostSalesDetailsReport({
  onBack,
  onSwitchTab,
  summaryStartAndEndDate = [],
  roleIds,
  initialDateType = "Updated",
  initialRegionId = null,
  initialBranchId = null,
  initialSelectedUsers = [],
}) {
  const downlineUsers = useSelector((state) => state.downlineusers) || [];
  const regionOptions = useSelector((state) => state.globalregionslist) || [];
  const permissions = useSelector((state) => state.userpermissions) || [];
  const hasAllRegionsPermission = permissions.includes("Region-Wise Filtering");

  const pdfExportRef = useRef(null);
  const postSaleUsersRef = useRef([]);
  const selectedUserIdRef = useRef(initialSelectedUsers || []);
  const prevSelectedUserIdRef = useRef(
    JSON.stringify(initialSelectedUsers || []),
  );
  const [isViewPending, startTransition] = useTransition();

  const getRoleBasedRegionConfig = () => {
    try {
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = getLoginUserDetails
        ? JSON.parse(getLoginUserDetails)
        : null;
      const userId = convertAsJson?.user_id
        ? String(convertAsJson.user_id).toUpperCase()
        : "";

      if (userId.startsWith("HUB")) return { regionId: 3, disabled: true };
      if (userId.startsWith("CHN")) return { regionId: 1, disabled: true };
      if (userId.startsWith("BNG")) return { regionId: 2, disabled: true };
    } catch (e) {
      console.error("Error reading loginUserDetails:", e);
    }
    return { regionId: null, disabled: false };
  };

  const roleRegionConfig = getRoleBasedRegionConfig();

  // Granularity ("day" | "month") & Cohort Basis ("Joining" | "Updated")
  const [periodMode, setPeriodMode] = useState("day");
  const [dateType, setDateType] = useState(initialDateType || "Updated");
  const [selectedDates, setSelectedDates] = useState(() =>
    Array.isArray(summaryStartAndEndDate) && summaryStartAndEndDate.length === 2
      ? summaryStartAndEndDate
      : getThisMonthDateRange(),
  );
  const [selectedMonths, setSelectedMonths] = useState(() => getLast3Months());

  // Region / Branch / Users filters
  const [selectedRegionId, setSelectedRegionId] = useState(
    roleRegionConfig.disabled ? roleRegionConfig.regionId : initialRegionId,
  );
  const [isRegionDisabled] = useState(roleRegionConfig.disabled);
  const [selectedBranchId, setSelectedBranchId] = useState(initialBranchId);
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);
  const [postSaleUsers, setPostSaleUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(
    initialSelectedUsers || [],
  );

  // Sub-tabs, view modes (Summary vs Date-Wise Matrix), matrix metrics & pagination
  const [activeSubTab, setActiveSubTab] = useState("daily"); // "daily" | "ra" | "hr"
  const [raViewMode, setRaViewMode] = useState("grouped"); // "grouped" | "datewise"
  const [hrViewMode, setHrViewMode] = useState("grouped"); // "grouped" | "datewise"
  const [raMatrixMetric, setRaMatrixMetric] = useState("totalActions");
  const [hrMatrixMetric, setHrMatrixMetric] = useState("totalActions");
  const [searchTerm, setSearchTerm] = useState("");
  const [dailyPagination, setDailyPagination] = useState({
    page: 1,
    limit: 15,
  });
  const [raPagination, setRaPagination] = useState({ page: 1, limit: 15 });
  const [hrPagination, setHrPagination] = useState({ page: 1, limit: 15 });

  // API & UI State
  const [rawReports, setRawReports] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const isMonthWise = periodMode === "month";

  const activeDateRange = useMemo(() => {
    if (isMonthWise) {
      const mStart = selectedMonths?.[0];
      const mEnd = selectedMonths?.[1] || selectedMonths?.[0];
      if (mStart && mEnd) {
        const custom = customizeStartDateAndEndDate([
          moment(mStart).format("YYYY-MM-DD"),
          moment(mEnd).format("YYYY-MM-DD"),
        ]);
        if (Array.isArray(custom) && custom.length === 2) return custom;
      }
      return getThisMonthDateRange();
    }
    return Array.isArray(selectedDates) && selectedDates.length === 2
      ? selectedDates
      : getThisMonthDateRange();
  }, [isMonthWise, selectedDates, selectedMonths]);

  const getBranchesData = async (regionId) => {
    if (!regionId) {
      setFilterBranchOptions([]);
      return;
    }
    try {
      const response = await getBranches({ region_id: regionId });
      setFilterBranchOptions(response?.data?.data || []);
    } catch (e) {
      setFilterBranchOptions([]);
    }
  };

  useEffect(() => {
    const reg = roleRegionConfig.disabled
      ? roleRegionConfig.regionId
      : initialRegionId;
    if (reg) {
      getBranchesData(reg);
    }
  }, []);

  useEffect(() => {
    if (roleIds) {
      fetchPostSaleUsersData({
        regionId: selectedRegionId,
        branchId: selectedBranchId,
        dates: activeDateRange,
        mode: periodMode,
        filterDateType: dateType,
      });
    }
  }, [roleIds]);

  const fetchPostSaleUsersData = async (overrides = {}) => {
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const dates = overrides.dates || activeDateRange;
    const mode = overrides.mode || periodMode;
    const filterDateType =
      overrides.filterDateType !== undefined
        ? overrides.filterDateType
        : dateType;

    setIsLoading(true);
    const activeRoles = roleIds
      ? [roleIds.ra_role_id, roleIds.hr_role_id].filter(Boolean)
      : [];

    const payload = {
      ...(activeRoles.length > 0 && { roles: activeRoles }),
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      page: 1,
      limit: 1000,
    };

    try {
      const response = await getUsersByTheirRole(payload);
      const users = response?.data?.data || [];
      const downlines = downlineUsers.filter((downline) =>
        users.some((user) => user.user_id === downline.user_id),
      );
      const activeUsers = downlines.length > 0 ? downlines : users;
      postSaleUsersRef.current = activeUsers;
      setPostSaleUsers(activeUsers);

      const activeSelected = selectedUserIdRef.current || [];
      const resolvedUserIds =
        activeSelected.length > 0
          ? activeSelected
          : hasAllRegionsPermission
            ? []
            : activeUsers.map((u) => u.user_id);

      fetchDetailsData({
        dates,
        mode,
        filterDateType,
        regionId,
        branchId,
        userIds: resolvedUserIds,
      });
    } catch (error) {
      postSaleUsersRef.current = [];
      setPostSaleUsers([]);
      fetchDetailsData({
        dates,
        mode,
        filterDateType,
        regionId,
        branchId,
        userIds: hasAllRegionsPermission
          ? []
          : downlineUsers.map((u) => u.user_id),
      });
    }
  };

  const fetchDetailsData = async (overrides = {}) => {
    const dates = overrides.dates || activeDateRange;
    const mode = overrides.mode || periodMode;
    const filterDateType =
      overrides.filterDateType !== undefined
        ? overrides.filterDateType
        : dateType;
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;

    const activeDropdownList =
      postSaleUsersRef.current.length > 0
        ? postSaleUsersRef.current
        : postSaleUsers;
    const defaultUserIds = hasAllRegionsPermission
      ? []
      : activeDropdownList.map((u) => u.user_id);
    const activeSelected = selectedUserIdRef.current || [];
    const resolvedUserIds =
      overrides.userIds !== undefined
        ? overrides.userIds
        : activeSelected.length > 0
          ? activeSelected
          : defaultUserIds;

    setIsLoading(true);
    const payload = {
      from_date: dates?.[0] ? moment(dates[0]).format("YYYY-MM-DD") : undefined,
      to_date: dates?.[1] ? moment(dates[1]).format("YYYY-MM-DD") : undefined,
      date_type: mode,
      filter_date_type: filterDateType,
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      user_ids: resolvedUserIds,
    };

    try {
      const response = await getCustomersDetailsReportsCounts(payload);
      const data = response?.data?.data || {};
      const list =
        mode === "month"
          ? data.month_wise_reports || []
          : data.date_wise_reports || [];
      setRawReports(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("Error fetching post-sales details:", error);
      CommonMessage("error", "Failed to load Post-Sales detailed report");
      setRawReports([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const parsedData = useMemo(() => {
    const totals = {
      all_counts: 0,
      form_completed: 0,
      passedout_processed: 0,
      course_completed: 0,
    };
    LIFECYCLE_STATUS_COLUMNS.forEach((c) => {
      totals[c.key] = 0;
    });

    const periods = (rawReports || []).map((item, idx) => {
      const meta = getReportPeriodMeta(item, idx);
      const row = {
        ...item,
        ...meta,
      };
      totals.all_counts += toSafeCount(item.all_counts);
      totals.form_completed += toSafeCount(item.form_completed);
      LIFECYCLE_STATUS_COLUMNS.forEach((c) => {
        const val = c.source
          ? toSafeCount(item?.[c.source]?.[c.key])
          : toSafeCount(item[c.key]);
        row[c.key] = val;
        totals[c.key] += val;
      });
      return row;
    });

    periods.sort((a, b) =>
      String(a.sortKey || "").localeCompare(String(b.sortKey || "")),
    );

    const raAnalytics = aggregateRoleHierarchy(
      periods,
      "RA_counts",
      RA_METRICS,
    );
    const hrAnalytics = aggregateRoleHierarchy(
      periods,
      "HR_counts",
      HR_METRICS,
    );

    return {
      periods,
      totals,
      raAnalytics,
      hrAnalytics,
    };
  }, [rawReports]);

  const handleSelectUser = (values) => {
    const arr = Array.isArray(values) ? values : [];
    selectedUserIdRef.current = arr;
    setSelectedUserId(arr);
  };

  const handleSelectUserBlur = () => {
    const serialized = JSON.stringify(selectedUserIdRef.current || []);
    if (serialized !== prevSelectedUserIdRef.current) {
      prevSelectedUserIdRef.current = serialized;
      fetchDetailsData();
    }
  };

  const handlePeriodModeChange = (nextMode) => {
    if (nextMode === periodMode) return;
    setPeriodMode(nextMode);
    setDailyPagination((prev) => ({ ...prev, page: 1 }));
    if (nextMode === "month") {
      const mStart = selectedMonths?.[0];
      const mEnd = selectedMonths?.[1] || selectedMonths?.[0];
      const custom = customizeStartDateAndEndDate([
        moment(mStart).format("YYYY-MM-DD"),
        moment(mEnd).format("YYYY-MM-DD"),
      ]);
      fetchDetailsData({
        mode: "month",
        dates:
          Array.isArray(custom) && custom.length === 2 ? custom : selectedDates,
      });
    } else {
      fetchDetailsData({
        mode: "day",
        dates: selectedDates,
      });
    }
  };

  const handleDateTypeChange = (nextType) => {
    if (nextType === dateType) return;
    setDateType(nextType);
    fetchDetailsData({ filterDateType: nextType });
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    const defaultDates = getThisMonthDateRange();
    const defaultMonths = getLast3Months();
    const defaultReg = roleRegionConfig.disabled
      ? roleRegionConfig.regionId
      : null;
    setSelectedDates(defaultDates);
    setSelectedMonths(defaultMonths);
    setDateType("Updated");
    setSelectedRegionId(defaultReg);
    setSelectedBranchId(null);
    selectedUserIdRef.current = [];
    prevSelectedUserIdRef.current = "[]";
    setSelectedUserId([]);
    if (defaultReg) {
      getBranchesData(defaultReg);
    } else {
      setFilterBranchOptions([]);
    }
    fetchPostSaleUsersData({
      regionId: defaultReg,
      branchId: null,
      dates: periodMode === "month" ? activeDateRange : defaultDates,
      mode: periodMode,
      filterDateType: "Updated",
    });
  };

  // Filtered Datasets
  const filteredPeriods = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return parsedData.periods.filter((p) => {
      if (!q) return true;
      return (
        String(p.displayDate || "")
          .toLowerCase()
          .includes(q) ||
        String(p.weekday || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [parsedData.periods, searchTerm]);

  const filterHierarchy = (regions) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return regions;
    return regions
      .map((reg) => {
        const regMatches = String(reg.name || "")
          .toLowerCase()
          .includes(q);
        const filteredBranches = (reg.children || [])
          .map((br) => {
            const brMatches = String(br.name || "")
              .toLowerCase()
              .includes(q);
            const filteredUsers = (br.children || []).filter(
              (u) =>
                regMatches ||
                brMatches ||
                String(u.name || "")
                  .toLowerCase()
                  .includes(q) ||
                String(u.view_user_id || "")
                  .toLowerCase()
                  .includes(q),
            );
            if (!regMatches && !brMatches && filteredUsers.length === 0) {
              return null;
            }
            return { ...br, children: filteredUsers };
          })
          .filter(Boolean);

        if (!regMatches && filteredBranches.length === 0) return null;
        return { ...reg, children: filteredBranches };
      })
      .filter(Boolean);
  };

  const filteredRaRegions = useMemo(
    () => filterHierarchy(parsedData.raAnalytics.regions),
    [parsedData.raAnalytics.regions, searchTerm],
  );

  const filteredRaUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return parsedData.raAnalytics.allUsers;
    return parsedData.raAnalytics.allUsers.filter(
      (u) =>
        String(u.name || "")
          .toLowerCase()
          .includes(q) ||
        String(u.view_user_id || "")
          .toLowerCase()
          .includes(q) ||
        String(u.branchName || "")
          .toLowerCase()
          .includes(q) ||
        String(u.regionName || "")
          .toLowerCase()
          .includes(q),
    );
  }, [parsedData.raAnalytics.allUsers, searchTerm]);

  const filteredHrRegions = useMemo(
    () => filterHierarchy(parsedData.hrAnalytics.regions),
    [parsedData.hrAnalytics.regions, searchTerm],
  );

  const filteredHrUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return parsedData.hrAnalytics.allUsers;
    return parsedData.hrAnalytics.allUsers.filter(
      (u) =>
        String(u.name || "")
          .toLowerCase()
          .includes(q) ||
        String(u.view_user_id || "")
          .toLowerCase()
          .includes(q) ||
        String(u.branchName || "")
          .toLowerCase()
          .includes(q) ||
        String(u.regionName || "")
          .toLowerCase()
          .includes(q),
    );
  }, [parsedData.hrAnalytics.allUsers, searchTerm]);

  const filterBranchList = (branches) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (b) =>
        String(b.name || "")
          .toLowerCase()
          .includes(q) ||
        String(b.regionName || "")
          .toLowerCase()
          .includes(q) ||
        (b.usersList || []).some(
          (u) =>
            String(u.name || "")
              .toLowerCase()
              .includes(q) ||
            String(u.view_user_id || "")
              .toLowerCase()
              .includes(q),
        ),
    );
  };

  const filteredRaBranches = useMemo(
    () => filterBranchList(parsedData.raAnalytics.allBranches),
    [parsedData.raAnalytics.allBranches, searchTerm],
  );

  const filteredHrBranches = useMemo(
    () => filterBranchList(parsedData.hrAnalytics.allBranches),
    [parsedData.hrAnalytics.allBranches, searchTerm],
  );

  // Ledger Columns
  const lifecycleColumns = useMemo(
    () => [
      {
        title: isMonthWise ? "Month" : "Date",
        dataIndex: "displayDate",
        key: "displayDate",
        fixed: "left",
        width: isMonthWise ? 215 : 155,
        render: (text, r) => (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
            {r.weekday && (
              <span
                style={{
                  fontSize: "10.5px",
                  fontWeight: 600,
                  color: "#64748b",
                  background: "#f1f5f9",
                  padding: "1px 6px",
                  borderRadius: 4,
                }}
              >
                {r.weekday}
              </span>
            )}
          </div>
        ),
      },
      ...LIFECYCLE_STATUS_COLUMNS.map((col) => ({
        title: col.label,
        dataIndex: col.key,
        key: col.key,
        width: col.width,
        align: "right",
        sorter: (a, b) => (a[col.key] || 0) - (b[col.key] || 0),
        render: (val) =>
          val > 0 ? (
            <span style={{ fontWeight: 700, color: col.color }}>
              {formatCount(val)}
            </span>
          ) : (
            EMPTY_CELL
          ),
      })),
    ],
    [isMonthWise],
  );

  // Summary User Columns (RA & HR - matching AccountsDetailsReport # / User / Branch / Region pattern)
  const buildRoleSummaryColumns = (
    metricsConfig,
    totalAll,
    paginationState,
  ) => [
    {
      title: "#",
      key: "idx",
      width: 52,
      fixed: "left",
      align: "center",
      render: (_, __, idx) => (
        <span style={{ fontWeight: 600, color: "#64748b" }}>
          {(paginationState.page - 1) * paginationState.limit + idx + 1}
        </span>
      ),
    },
    {
      title: "User",
      dataIndex: "name",
      key: "name",
      fixed: "left",
      width: 225,
      render: (text, r) => (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              fontFamily: "monospace",
              fontSize: "11px",
              fontWeight: 600,
              color: "#4338ca",
              background: "#eef2ff",
              padding: "2px 7px",
              borderRadius: 5,
            }}
          >
            {r.view_user_id || r.user_id}
          </span>
          <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
        </div>
      ),
    },
    {
      title: "Branch",
      dataIndex: "branchName",
      key: "branchName",
      width: 145,
      render: (val) => (
        <span style={{ color: "#334155", fontWeight: 500 }}>{val || "—"}</span>
      ),
    },
    {
      title: "Region",
      dataIndex: "regionName",
      key: "regionName",
      width: 120,
      render: (val) => (
        <span style={{ color: "#64748b", fontWeight: 500 }}>{val || "—"}</span>
      ),
    },
    ...metricsConfig.map((m) => ({
      title: m.shortLabel,
      dataIndex: m.key,
      key: m.key,
      width: m.colWidth || 120,
      align: "right",
      sorter: (a, b) => (a[m.key] || 0) - (b[m.key] || 0),
      render: (val) =>
        val > 0 ? (
          <span style={{ fontWeight: 700, color: m.color }}>
            {formatCount(val)}
          </span>
        ) : (
          EMPTY_CELL
        ),
    })),
    {
      title: "Total Actions",
      dataIndex: "totalActions",
      key: "totalActions",
      width: 150,
      fixed: "right",
      align: "right",
      sorter: (a, b) => (a.totalActions || 0) - (b.totalActions || 0),
      render: (val) => (
        <span style={{ fontWeight: 800, color: "#0f172a" }}>
          {formatCount(val)}
        </span>
      ),
    },
  ];

  const raSummaryColumns = useMemo(
    () =>
      buildRoleSummaryColumns(
        RA_METRICS,
        parsedData.raAnalytics.totals.totalActions,
        raPagination,
      ),
    [
      parsedData.raAnalytics.totals.totalActions,
      raPagination.page,
      raPagination.limit,
    ],
  );

  const hrSummaryColumns = useMemo(
    () =>
      buildRoleSummaryColumns(
        HR_METRICS,
        parsedData.hrAnalytics.totals.totalActions,
        hrPagination,
      ),
    [
      parsedData.hrAnalytics.totals.totalActions,
      hrPagination.page,
      hrPagination.limit,
    ],
  );

  const buildRoleBranchColumns = (
    metricsConfig,
    totalAll,
    teamColTitle = "Users",
    paginationState,
  ) => [
    {
      title: "#",
      key: "idx",
      width: 52,
      fixed: "left",
      align: "center",
      render: (_, __, idx) => (
        <span style={{ fontWeight: 600, color: "#64748b" }}>
          {(paginationState.page - 1) * paginationState.limit + idx + 1}
        </span>
      ),
    },
    {
      title: "Branch",
      dataIndex: "name",
      key: "name",
      fixed: "left",
      width: 180,
      render: (text) => (
        <span style={{ fontWeight: 700, color: "#0f172a" }}>{text}</span>
      ),
    },
    {
      title: "Region",
      dataIndex: "regionName",
      key: "regionName",
      width: 120,
      render: (val) => (
        <span style={{ color: "#64748b", fontWeight: 500 }}>{val || "—"}</span>
      ),
    },
    {
      title: teamColTitle,
      dataIndex: "usersCount",
      key: "usersCount",
      width: 115,
      align: "center",
      sorter: (a, b) => (a.usersCount || 0) - (b.usersCount || 0),
      render: (val) => (
        <Tag
          style={{
            margin: 0,
            fontSize: 11,
            fontWeight: 600,
            borderRadius: 999,
            color: "#475569",
            background: "#f1f5f9",
            borderColor: "#e2e8f0",
          }}
        >
          {val || 0}
        </Tag>
      ),
    },
    ...metricsConfig.map((m) => ({
      title: m.shortLabel,
      dataIndex: m.key,
      key: m.key,
      width: m.colWidth || 120,
      align: "right",
      sorter: (a, b) => (a[m.key] || 0) - (b[m.key] || 0),
      render: (val) =>
        val > 0 ? (
          <span style={{ fontWeight: 700, color: m.color }}>
            {formatCount(val)}
          </span>
        ) : (
          EMPTY_CELL
        ),
    })),
    {
      title: "Total Actions",
      dataIndex: "totalActions",
      key: "totalActions",
      width: 150,
      fixed: "right",
      align: "right",
      sorter: (a, b) => (a.totalActions || 0) - (b.totalActions || 0),
      render: (val) => (
        <span style={{ fontWeight: 800, color: "#0f172a" }}>
          {formatCount(val)}
        </span>
      ),
    },
  ];

  const raBranchColumns = useMemo(
    () =>
      buildRoleBranchColumns(
        RA_METRICS,
        parsedData.raAnalytics.totals.totalActions,
        "RA Users",
        raPagination,
      ),
    [
      parsedData.raAnalytics.totals.totalActions,
      raPagination.page,
      raPagination.limit,
    ],
  );

  const hrBranchColumns = useMemo(
    () =>
      buildRoleBranchColumns(
        HR_METRICS,
        parsedData.hrAnalytics.totals.totalActions,
        "HR Users",
        hrPagination,
      ),
    [
      parsedData.hrAnalytics.totals.totalActions,
      hrPagination.page,
      hrPagination.limit,
    ],
  );

  // Horizontal Matrix Columns (Users as rows, Dates/Months as columns)
  const buildUserMatrixColumns = (
    metricKey,
    matrixMetricList,
    detailMetrics,
    paginationState,
  ) => {
    const activeMeta =
      matrixMetricList.find((m) => m.key === metricKey) || matrixMetricList[0];

    return [
      {
        title: "#",
        key: "idx",
        width: 48,
        fixed: "left",
        align: "center",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(paginationState.page - 1) * paginationState.limit + idx + 1}
          </span>
        ),
      },
      {
        title: "User",
        dataIndex: "name",
        key: "name",
        fixed: "left",
        width: 210,
        render: (text, r) => (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                fontFamily: "monospace",
                fontSize: "10.5px",
                fontWeight: 600,
                color: "#4338ca",
                background: "#eef2ff",
                padding: "1px 6px",
                borderRadius: 4,
                flexShrink: 0,
              }}
            >
              {r.view_user_id || r.user_id}
            </span>
            <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
          </div>
        ),
      },
      {
        title: "Branch",
        dataIndex: "branchName",
        key: "branchName",
        width: 135,
        render: (val) => (
          <span style={{ color: "#334155", fontWeight: 500 }}>
            {val || "—"}
          </span>
        ),
      },
      {
        title: "Region",
        dataIndex: "regionName",
        key: "regionName",
        width: 110,
        render: (val) => (
          <span style={{ color: "#64748b", fontWeight: 500 }}>
            {val || "—"}
          </span>
        ),
      },
      ...parsedData.periods.map((p) => ({
        title: (
          <div style={{ textAlign: "right", lineHeight: 1.2 }}>
            <div style={{ fontWeight: 700, fontSize: 11.5 }}>{p.shortDate}</div>
            {p.weekday && (
              <div style={{ fontSize: 9.5, color: "#94a3b8", fontWeight: 500 }}>
                {p.weekday}
              </div>
            )}
          </div>
        ),
        key: `p_${p.key}`,
        width: isMonthWise ? 120 : 95,
        align: "right",
        sorter: (a, b) =>
          (a.periodMap?.[p.key]?.[metricKey] || 0) -
          (b.periodMap?.[p.key]?.[metricKey] || 0),
        render: (_, r) => {
          const entry = r.periodMap?.[p.key];
          const val = entry?.[metricKey] || 0;
          if (!val) return EMPTY_CELL;
          return (
            <Tooltip
              title={
                <div style={{ fontSize: 11 }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>
                    {r.name} · {p.displayDate}
                  </div>
                  {detailMetrics
                    .filter((dm) => (entry?.[dm.key] || 0) > 0)
                    .map((dm) => (
                      <div
                        key={dm.key}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                        }}
                      >
                        <span>{dm.shortLabel}:</span>
                        <strong>{formatCount(entry[dm.key])}</strong>
                      </div>
                    ))}
                </div>
              }
            >
              <span
                style={{
                  fontWeight: 700,
                  color: activeMeta?.color || "#4f46e5",
                  cursor: "default",
                }}
              >
                {formatCount(val)}
              </span>
            </Tooltip>
          );
        },
      })),
      {
        title: "Total",
        dataIndex: metricKey,
        key: "matrix_total",
        fixed: "right",
        width: 105,
        align: "right",
        sorter: (a, b) => (a[metricKey] || 0) - (b[metricKey] || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: 800,
              color: val > 0 ? activeMeta?.color || "#0f172a" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
    ];
  };

  const raMatrixColumns = useMemo(
    () =>
      buildUserMatrixColumns(
        raMatrixMetric,
        RA_MATRIX_METRICS,
        RA_METRICS,
        raPagination,
      ),
    [
      raMatrixMetric,
      parsedData.periods,
      isMonthWise,
      raPagination.page,
      raPagination.limit,
    ],
  );

  const hrMatrixColumns = useMemo(
    () =>
      buildUserMatrixColumns(
        hrMatrixMetric,
        HR_MATRIX_METRICS,
        HR_METRICS,
        hrPagination,
      ),
    [
      hrMatrixMetric,
      parsedData.periods,
      isMonthWise,
      hrPagination.page,
      hrPagination.limit,
    ],
  );

  // PDF Export
  const handleDownloadPDF = async () => {
    if (isLoading || !pdfExportRef.current) {
      CommonMessage("warning", "Please wait for report data to finish loading");
      return;
    }
    const toastKey = "postsales-details-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Post-Sales Detailed PDF...",
        key: toastKey,
        duration: 0,
      });
      await new Promise((resolve) => setTimeout(resolve, 100));
      if (document.fonts) await document.fonts.ready;

      const filename = `Post_Sales_Detailed_${isMonthWise ? "Monthly" : "Daily"}_${getFormattedDateString(
        activeDateRange[0],
        activeDateRange[1],
      )}.pdf`;

      const exported = await exportReportPagesToPdf({
        rootEl: pdfExportRef.current,
        filename,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          message.loading({
            content: `Generating PDF (${curr}/${total})...`,
            key: toastKey,
            duration: 0,
          });
        },
      });
      if (!exported) throw new Error("No PDF pages generated");
      message.destroy(toastKey);
      CommonMessage("success", "Post-Sales Detailed PDF downloaded!");
    } catch (error) {
      message.destroy(toastKey);
      console.error("PDF Export Error:", error);
      CommonMessage("error", "Failed to generate PDF report");
    } finally {
      setIsExporting(false);
    }
  };

  // Excel Export (Multi-sheet matching AccountsDetailsReport: Overview, Ledger, Branch-Wise, Executives, Period Matrices)
  const handleDownloadExcel = () => {
    if (isLoading) {
      CommonMessage("warning", "Please wait for report data to finish loading");
      return;
    }
    try {
      setIsExporting(true);
      const wb = XLSX.utils.book_new();

      const appendSheetWithWidths = (sheetName, aoa) => {
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const colCount = aoa.reduce((m, r) => Math.max(m, r.length), 0);
        ws["!cols"] = Array.from({ length: colCount }, (_, cIdx) => {
          const maxLen = aoa.reduce((m, r) => {
            const val =
              r[cIdx] !== undefined && r[cIdx] !== null ? String(r[cIdx]) : "";
            return Math.max(m, val.length);
          }, 8);
          return { wch: Math.min(maxLen + 3, 36) };
        });
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      };

      const sumCol = (rows, key) =>
        (rows || []).reduce((s, r) => s + (Number(r?.[key]) || 0), 0);

      // Sheet 1: Overview (KPIs + RA & HR Action Summary without duplicate Lifecycle block)
      const overviewRows = [
        ["Post-Sales Detailed Report"],
        ["Granularity", isMonthWise ? "Month-Wise" : "Date-Wise"],
        ["Cohort Basis", `${dateType} Date`],
        [
          "Date Range",
          `${moment(activeDateRange[0]).format("DD MMM YYYY")} - ${moment(activeDateRange[1]).format("DD MMM YYYY")}`,
        ],
        [],
        ["KPI Summary", "Total"],
        ["Total Customers", parsedData.totals.all_counts || 0],
        ["Form Completed", parsedData.totals.form_completed || 0],
        ["Course Completed", parsedData.totals.course_completed || 0],
        ["Passedout Process", parsedData.totals.passedout_processed || 0],
        ["RA Total Updations", parsedData.raAnalytics.totals.totalActions || 0],
        [
          "HR Total Allocations",
          parsedData.hrAnalytics.totals.totalActions || 0,
        ],
        [],
        ["RA Metrics", "Total"],
        ...RA_METRICS.map((m) => [
          m.label,
          parsedData.raAnalytics.totals[m.key] || 0,
        ]),
        [],
        ["HR Metrics", "Total"],
        ...HR_METRICS.map((m) => [
          m.label,
          parsedData.hrAnalytics.totals[m.key] || 0,
        ]),
      ];
      appendSheetWithWidths("Overview", overviewRows);

      // Sheet 2: Date-Wise / Month-Wise Ledger (All 13 Status Columns + Total Actions)
      const periodHeaders = [
        isMonthWise ? "Month" : "Date",
        "Sub Label",
        ...LIFECYCLE_STATUS_COLUMNS.map((c) => c.label),
        "Total Actions",
      ];
      const periodRows = parsedData.periods.map((p) => {
        const rowTotal = LIFECYCLE_STATUS_COLUMNS.reduce(
          (s, c) => s + (p[c.key] || 0),
          0,
        );
        return [
          p.displayDate,
          p.weekday || "",
          ...LIFECYCLE_STATUS_COLUMNS.map((c) => p[c.key] || 0),
          rowTotal,
        ];
      });
      const periodGrandTotal = LIFECYCLE_STATUS_COLUMNS.reduce(
        (s, c) => s + (parsedData.totals[c.key] || 0),
        0,
      );
      periodRows.push([
        "GRAND TOTAL",
        "",
        ...LIFECYCLE_STATUS_COLUMNS.map((c) => parsedData.totals[c.key] || 0),
        periodGrandTotal,
      ]);
      appendSheetWithWidths(
        isMonthWise ? "Month-Wise Ledger" : "Date-Wise Ledger",
        [periodHeaders, ...periodRows],
      );

      // Sheet 3: RA Branch-Wise
      const raBranches = parsedData.raAnalytics.allBranches || [];
      const raBrHeaders = [
        "#",
        "Branch",
        "Region",
        "RA Users",
        ...RA_METRICS.map((m) => m.label),
        "Total Actions",
      ];
      const raBrRows = raBranches.map((b, idx) => [
        idx + 1,
        b.name,
        b.regionName,
        b.usersCount || 0,
        ...RA_METRICS.map((m) => b[m.key] || 0),
        b.totalActions || 0,
      ]);
      raBrRows.push([
        "Σ",
        `ALL BRANCHES (${raBranches.length})`,
        "",
        sumCol(raBranches, "usersCount"),
        ...RA_METRICS.map((m) => sumCol(raBranches, m.key)),
        sumCol(raBranches, "totalActions"),
      ]);
      appendSheetWithWidths("RA Branch-Wise", [raBrHeaders, ...raBrRows]);

      // Sheet 4: RA Executives
      const raUsers = parsedData.raAnalytics.allUsers || [];
      const raUsrHeaders = [
        "#",
        "User ID",
        "Executive",
        "Branch",
        "Region",
        ...RA_METRICS.map((m) => m.label),
        "Total Actions",
      ];
      const raUsrRows = raUsers.map((u, idx) => [
        idx + 1,
        u.view_user_id || u.user_id,
        u.name,
        u.branchName,
        u.regionName,
        ...RA_METRICS.map((m) => u[m.key] || 0),
        u.totalActions || 0,
      ]);
      raUsrRows.push([
        "Σ",
        "",
        `ALL RA EXECUTIVES (${raUsers.length})`,
        "",
        "",
        ...RA_METRICS.map((m) => sumCol(raUsers, m.key)),
        sumCol(raUsers, "totalActions"),
      ]);
      appendSheetWithWidths("RA Executives", [raUsrHeaders, ...raUsrRows]);

      // Sheet 5: HR Branch-Wise
      const hrBranches = parsedData.hrAnalytics.allBranches || [];
      const hrBrHeaders = [
        "#",
        "Branch",
        "Region",
        "HR Users",
        ...HR_METRICS.map((m) => m.label),
        "Total Actions",
      ];
      const hrBrRows = hrBranches.map((b, idx) => [
        idx + 1,
        b.name,
        b.regionName,
        b.usersCount || 0,
        ...HR_METRICS.map((m) => b[m.key] || 0),
        b.totalActions || 0,
      ]);
      hrBrRows.push([
        "Σ",
        `ALL BRANCHES (${hrBranches.length})`,
        "",
        sumCol(hrBranches, "usersCount"),
        ...HR_METRICS.map((m) => sumCol(hrBranches, m.key)),
        sumCol(hrBranches, "totalActions"),
      ]);
      appendSheetWithWidths("HR Branch-Wise", [hrBrHeaders, ...hrBrRows]);

      // Sheet 6: HR Executives
      const hrUsers = parsedData.hrAnalytics.allUsers || [];
      const hrUsrHeaders = [
        "#",
        "User ID",
        "Executive",
        "Branch",
        "Region",
        ...HR_METRICS.map((m) => m.label),
        "Total Actions",
      ];
      const hrUsrRows = hrUsers.map((u, idx) => [
        idx + 1,
        u.view_user_id || u.user_id,
        u.name,
        u.branchName,
        u.regionName,
        ...HR_METRICS.map((m) => u[m.key] || 0),
        u.totalActions || 0,
      ]);
      hrUsrRows.push([
        "Σ",
        "",
        `ALL HR EXECUTIVES (${hrUsers.length})`,
        "",
        "",
        ...HR_METRICS.map((m) => sumCol(hrUsers, m.key)),
        sumCol(hrUsers, "totalActions"),
      ]);
      appendSheetWithWidths("HR Executives", [hrUsrHeaders, ...hrUsrRows]);

      // Per-Metric Period Matrix Sheets (RA & HR: one sheet per metric)
      const matrixPeriodCols = parsedData.periods.map((p) => p.shortDate);
      const appendMetricMatrixSheets = (
        prefix,
        users,
        matrixMetrics,
        totalLabel,
      ) => {
        matrixMetrics.forEach((metric) => {
          const headers = [
            "#",
            "User ID",
            "Executive",
            "Branch",
            "Region",
            ...matrixPeriodCols,
            `Total (${metric.label})`,
          ];
          const rows = users.map((u, idx) => [
            idx + 1,
            u.view_user_id || u.user_id,
            u.name,
            u.branchName,
            u.regionName,
            ...parsedData.periods.map(
              (p) => u.periodMap?.[p.key]?.[metric.key] || 0,
            ),
            u[metric.key] || 0,
          ]);
          rows.push([
            "Σ",
            "",
            `${totalLabel} (${users.length})`,
            "",
            "",
            ...parsedData.periods.map((p) =>
              users.reduce(
                (s, u) => s + (u.periodMap?.[p.key]?.[metric.key] || 0),
                0,
              ),
            ),
            sumCol(users, metric.key),
          ]);
          const safeSheetName = `${prefix} - ${metric.label}`
            .replace(/[\\/?*[\]:]/g, "")
            .slice(0, 31);
          appendSheetWithWidths(safeSheetName, [headers, ...rows]);
        });
      };

      appendMetricMatrixSheets(
        "RA",
        raUsers,
        RA_MATRIX_METRICS,
        "ALL RA EXECUTIVES",
      );
      appendMetricMatrixSheets(
        "HR",
        hrUsers,
        HR_MATRIX_METRICS,
        "ALL HR EXECUTIVES",
      );

      const filename = `Post_Sales_Detailed_${isMonthWise ? "Monthly" : "Daily"}_${getFormattedDateString(
        activeDateRange[0],
        activeDateRange[1],
      )}.xlsx`;
      XLSX.writeFile(wb, filename);
      CommonMessage("success", "Post-Sales Detailed Excel downloaded!");
    } catch (error) {
      console.error("Excel Export Error:", error);
      CommonMessage("error", "Failed to export Excel");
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
              Multi-page A4 executive PDF
            </span>
          </div>
        </div>
      ),
      onClick: handleDownloadPDF,
    },
    { type: "divider" },
    {
      key: "excel",
      label: (
        <div className="presales_export_menu_item">
          <div className="presales_export_icon_box presales_export_icon_csv">
            <FiTable />
          </div>
          <div className="presales_export_text_box">
            <span className="presales_export_title">Download as Excel</span>
            <span className="presales_export_desc">
              Multi-sheet .xlsx workbook
            </span>
          </div>
        </div>
      ),
      onClick: handleDownloadExcel,
    },
  ];

  const renderExpandIcon = ({ expanded, onExpand, record, expandable }) =>
    expandable ? (
      <button
        type="button"
        onClick={(e) => onExpand(record, e)}
        style={{
          border: "1px solid #cbd5e1",
          background: expanded ? "#eef2ff" : "#ffffff",
          borderRadius: 6,
          width: 22,
          height: 22,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          color: expanded ? "#4f46e5" : "#475569",
          padding: 0,
        }}
      >
        {expanded ? <FiChevronDown size={13} /> : <FiChevronRight size={13} />}
      </button>
    ) : null;

  const activeMetricBarList =
    activeSubTab === "ra" ? RA_MATRIX_METRICS : HR_MATRIX_METRICS;
  const activeMetricKey =
    activeSubTab === "ra" ? raMatrixMetric : hrMatrixMetric;
  const setActiveMetricKey =
    activeSubTab === "ra" ? setRaMatrixMetric : setHrMatrixMetric;

  const renderRoleSummaryFooter = (
    rows,
    metricsConfig,
    { hasExpand = false, isBranch = false, label = "ALL" },
  ) => {
    const startIdx = hasExpand ? 1 : 0;
    const labelSpan = isBranch ? 2 : 3;
    const afterLabelIdx = startIdx + 1 + labelSpan;
    const metricStartIdx = isBranch ? afterLabelIdx + 1 : afterLabelIdx;
    const totalActionsSum = (rows || []).reduce(
      (s, r) => s + (r.totalActions || 0),
      0,
    );
    const totalUsersSum = isBranch
      ? (rows || []).reduce((s, r) => s + (r.usersCount || 0), 0)
      : 0;

    return (
      <Table.Summary>
        <Table.Summary.Row>
          {hasExpand && <Table.Summary.Cell index={0} />}
          <Table.Summary.Cell index={startIdx} align="center">
            Σ
          </Table.Summary.Cell>
          <Table.Summary.Cell index={startIdx + 1} colSpan={labelSpan}>
            {label} ({rows?.length || 0})
          </Table.Summary.Cell>
          {isBranch && (
            <Table.Summary.Cell index={afterLabelIdx} align="center">
              {formatCount(totalUsersSum)}
            </Table.Summary.Cell>
          )}
          {metricsConfig.map((m, mIdx) => {
            const sum = (rows || []).reduce((s, r) => s + (r[m.key] || 0), 0);
            return (
              <Table.Summary.Cell
                key={m.key}
                index={metricStartIdx + mIdx}
                align="right"
              >
                <span style={{ fontWeight: 700, color: m.color }}>
                  {formatCount(sum)}
                </span>
              </Table.Summary.Cell>
            );
          })}
          <Table.Summary.Cell
            index={metricStartIdx + metricsConfig.length}
            align="right"
          >
            <span style={{ fontWeight: 800, color: "#0f172a" }}>
              {formatCount(totalActionsSum)}
            </span>
          </Table.Summary.Cell>
        </Table.Summary.Row>
      </Table.Summary>
    );
  };

  const renderMatrixSummaryFooter = (
    rows,
    metricKey,
    matrixMetricList,
    label = "ALL EXECUTIVES",
  ) => {
    const activeMeta =
      matrixMetricList.find((m) => m.key === metricKey) || matrixMetricList[0];
    const grandTotal = (rows || []).reduce(
      (s, r) => s + (r[metricKey] || 0),
      0,
    );

    return (
      <Table.Summary>
        <Table.Summary.Row>
          <Table.Summary.Cell index={0} align="center">
            Σ
          </Table.Summary.Cell>
          <Table.Summary.Cell index={1} colSpan={3}>
            {label} ({rows?.length || 0})
          </Table.Summary.Cell>
          {parsedData.periods.map((p, pIdx) => {
            const colSum = (rows || []).reduce(
              (s, r) => s + (r.periodMap?.[p.key]?.[metricKey] || 0),
              0,
            );
            return (
              <Table.Summary.Cell
                key={`sum_${p.key}`}
                index={4 + pIdx}
                align="right"
              >
                <span
                  style={{
                    fontWeight: 700,
                    color:
                      colSum > 0 ? activeMeta?.color || "#0f172a" : "#94a3b8",
                  }}
                >
                  {formatCount(colSum)}
                </span>
              </Table.Summary.Cell>
            );
          })}
          <Table.Summary.Cell
            index={4 + parsedData.periods.length}
            align="right"
          >
            <span
              style={{
                fontWeight: 800,
                color: activeMeta?.color || "#0f172a",
              }}
            >
              {formatCount(grandTotal)}
            </span>
          </Table.Summary.Cell>
        </Table.Summary.Row>
      </Table.Summary>
    );
  };

  return (
    <div className="presales_report_wrapper">
      {/* Off-screen PDF Template */}
      <div ref={pdfExportRef}>
        <PostSalesDetailsPdfExportTemplate
          parsedData={parsedData}
          selectedDates={activeDateRange}
          isMonthWise={isMonthWise}
          dateType={dateType}
          selectedRegionId={selectedRegionId}
          selectedBranchId={selectedBranchId}
          regionOptions={regionOptions}
          filterBranchOptions={filterBranchOptions}
        />
      </div>

      {/* Header */}
      <div className="presales_header_card">
        <div className="presales_header_left">
          {onBack && (
            <Tooltip placement="top" title="Back to Reports">
              <Button onClick={onBack} className="wcd-back-btn">
                <FiArrowLeft size={16} />
              </Button>
            </Tooltip>
          )}
          <div className="postsales_header_icon_box">
            <HiOutlineClipboardDocumentCheck />
          </div>
          <div>
            <h1 className="presales_header_title">
              Post-Sales Detailed Report
            </h1>
            <p className="presales_header_subtitle">
              {isMonthWise ? "Month-Wise" : "Date-Wise"} customer lifecycle, RA
              progression, and HR trainer coordination breakdown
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
                  : "Export Report (PDF / Excel)"
              }
            >
              <button
                className={`presales_icon_button ${isExporting ? "is_exporting" : ""}`}
                aria-label="Export Data"
                disabled={isLoading || isExporting}
              >
                {isExporting ? (
                  <RedoOutlined spin style={{ color: "#4f46e5" }} />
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

      {/* Main View Tabs (Summary vs Detailed) + Date-Wise / Month-Wise Toggle */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div className="accounts_main_tabs_bar" style={{ margin: 0 }}>
          <button
            type="button"
            className="accounts_main_tab_btn"
            onClick={() =>
              onSwitchTab?.("summary", {
                selectedDates,
                dateType,
                selectedRegionId,
                selectedBranchId,
                selectedUsers: selectedUserId,
              })
            }
          >
            <FiBarChart2 size={15} />
            <span>Summary</span>
          </button>
          <button
            type="button"
            className="accounts_main_tab_btn active"
            onClick={() => onSwitchTab?.("detailed")}
          >
            <FiFileText size={15} />
            <span>Detailed</span>
          </button>
        </div>

        <div className="postsales_datetype_box" style={{ width: "auto" }}>
          <div className="postsales_datetype_toggle">
            <button
              type="button"
              className={`postsales_toggle_btn ${periodMode === "day" ? "active" : ""}`}
              onClick={() => handlePeriodModeChange("day")}
            >
              Date-Wise
            </button>
            <button
              type="button"
              className={`postsales_toggle_btn ${periodMode === "month" ? "active" : ""}`}
              onClick={() => handlePeriodModeChange("month")}
            >
              Month-Wise
            </button>
          </div>
        </div>
      </div>

      {/* Filters Row (Matching AccountsReport / AccountsDetailsReport) */}
      <Row gutter={[12, 8]} style={{ marginTop: 0, marginBottom: 16 }}>
        <Col span={24}>
          <Row gutter={[12, 8]} align="middle">
            <Col flex="0 0 auto">
              <div className="postsales_datetype_box">
                <div className="postsales_datetype_toggle">
                  <button
                    type="button"
                    className={`postsales_toggle_btn ${dateType === "Joining" ? "active" : ""}`}
                    onClick={() => handleDateTypeChange("Joining")}
                  >
                    Joining Date
                  </button>
                  <button
                    type="button"
                    className={`postsales_toggle_btn ${dateType === "Updated" ? "active" : ""}`}
                    onClick={() => handleDateTypeChange("Updated")}
                  >
                    Updated Date
                  </button>
                </div>
              </div>
            </Col>

            <Col
              flex={isMonthWise ? "0 0 auto" : "1 1 240px"}
              style={isMonthWise ? undefined : { maxWidth: 290 }}
            >
              {isMonthWise ? (
                <CommonDoubleMonthPicker
                  label="Select Month Range"
                  value={selectedMonths}
                  onChange={(months) => {
                    setSelectedMonths(months);
                    if (months?.[0]) {
                      const custom = customizeStartDateAndEndDate([
                        moment(months[0]).format("YYYY-MM-DD"),
                        moment(months[1] || months[0]).format("YYYY-MM-DD"),
                      ]);
                      fetchDetailsData({ dates: custom, mode: "month" });
                    }
                  }}
                />
              ) : (
                <CommonMuiCustomDatePicker
                  label={
                    dateType === "Updated"
                      ? "Filter by Status Updated Date"
                      : "Filter by Joining Date"
                  }
                  width="100%"
                  value={selectedDates}
                  onDateChange={(dates) => {
                    setSelectedDates(dates);
                    fetchDetailsData({ dates, mode: "day" });
                  }}
                />
              )}
            </Col>

            {downlineUsers.length >= 2 && (
              <>
                <Col flex="1 1 150px" style={{ maxWidth: 195 }}>
                  <CommonSelectField
                    height="33px"
                    label="Select Region"
                    labelMarginTop="0px"
                    labelFontSize="11px"
                    options={regionOptions}
                    value={selectedRegionId}
                    disableClearable={isRegionDisabled}
                    disabled={isRegionDisabled}
                    onChange={(e) => {
                      const value = e.target.value;
                      setSelectedRegionId(value);
                      setSelectedBranchId(null);
                      prevSelectedUserIdRef.current = "[]";
                      selectedUserIdRef.current = [];
                      setSelectedUserId([]);
                      if (value) getBranchesData(value);
                      else setFilterBranchOptions([]);
                      fetchPostSaleUsersData({
                        regionId: value,
                        branchId: null,
                      });
                    }}
                  />
                </Col>

                <Col flex="1 1 150px" style={{ maxWidth: 195 }}>
                  <CommonSelectField
                    height="33px"
                    label="Select Branch"
                    labelMarginTop="0px"
                    labelFontSize="11px"
                    options={filterBranchOptions}
                    value={selectedBranchId}
                    disableClearable={false}
                    disabled={selectedRegionId == 3}
                    onChange={(e) => {
                      const value = e.target.value;
                      setSelectedBranchId(value);
                      prevSelectedUserIdRef.current = "[]";
                      selectedUserIdRef.current = [];
                      setSelectedUserId([]);
                      fetchPostSaleUsersData({
                        regionId: selectedRegionId,
                        branchId: value,
                      });
                    }}
                  />
                </Col>

                <Col flex="1 1 180px" style={{ maxWidth: 240 }}>
                  <CommonMultiSelectField
                    height="34px"
                    label="Select User"
                    labelMarginTop="1px"
                    labelFontSize="11px"
                    width="100%"
                    options={postSaleUsers}
                    onChange={handleSelectUser}
                    onBlur={handleSelectUserBlur}
                    value={selectedUserId}
                  />
                </Col>
              </>
            )}
          </Row>
        </Col>
      </Row>

      {isLoading ? (
        <PostSalesDetailsSkeleton />
      ) : (
        <>
          {/* KPI Summary Cards (Matching AccountsDetailsReport) */}
          <Row gutter={[16, 16]} style={{ marginBottom: 18 }}>
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Total Customers</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.all_counts)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#eef2ff", color: "#4f46e5" }}
                  >
                    <FiUsers size={19} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#eef2ff",
                      color: "#4338ca",
                      border: "1px solid #c7d2fe",
                    }}
                  >
                    Form Completed:{" "}
                    {formatCount(parsedData.totals.form_completed)}
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Course Completed</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#16a34a", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.course_completed)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#f0fdf4", color: "#16a34a" }}
                  >
                    <HiOutlineAcademicCap size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#f0fdf4",
                      color: "#15803d",
                      border: "1px solid #bbf7d0",
                    }}
                  >
                    Passedout:{" "}
                    {formatCount(parsedData.totals.passedout_processed)}
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">RA Total Updations</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#0284c7", marginTop: 2 }}
                    >
                      {formatCount(parsedData.raAnalytics.totals.totalActions)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#f0f9ff", color: "#0284c7" }}
                  >
                    <FiUserCheck size={19} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#f0f9ff",
                      color: "#0369a1",
                      border: "1px solid #bae6fd",
                    }}
                  >
                    Class % Update:{" "}
                    {formatCount(
                      parsedData.raAnalytics.totals.class_going_updation,
                    )}
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">HR Total Allocations</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#7c3aed", marginTop: 2 }}
                    >
                      {formatCount(parsedData.hrAnalytics.totals.totalActions)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#f5f3ff", color: "#7c3aed" }}
                  >
                    <FiRepeat size={18} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#f5f3ff",
                      color: "#6d28d9",
                      border: "1px solid #ddd6fe",
                    }}
                  >
                    Assigned:{" "}
                    {formatCount(
                      parsedData.hrAnalytics.totals.trainer_assigned,
                    )}{" "}
                    · Re-Asgn:{" "}
                    {formatCount(
                      parsedData.hrAnalytics.totals.trainer_reAssigned,
                    )}
                  </span>
                </div>
              </div>
            </Col>
          </Row>

          {/* Interactive Ledger Card (Matching AccountsDetailsReport) */}
          <div className="accounts_details_ledger_card">
            <div className="accounts_details_toolbar">
              <div className="accounts_details_subtabs">
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${activeSubTab === "daily" ? "active" : ""}`}
                  onClick={() =>
                    startTransition(() => setActiveSubTab("daily"))
                  }
                >
                  <FiCalendar size={14} />
                  <span>
                    {isMonthWise ? "Month-Wise Ledger" : "Date-Wise Ledger"}
                  </span>
                  <span className="accounts_details_count_pill">
                    {filteredPeriods.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${activeSubTab === "ra" ? "active" : ""}`}
                  onClick={() => startTransition(() => setActiveSubTab("ra"))}
                >
                  <FiActivity size={14} />
                  <span>RA Team Progression</span>
                  <span className="accounts_details_count_pill">
                    {parsedData.raAnalytics.allUsers.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${activeSubTab === "hr" ? "active" : ""}`}
                  onClick={() => startTransition(() => setActiveSubTab("hr"))}
                >
                  <FiLayers size={14} />
                  <span>HR Team Progression</span>
                  <span className="accounts_details_count_pill">
                    {parsedData.hrAnalytics.allUsers.length}
                  </span>
                </button>
              </div>

              <div className="accounts_details_toolbar_right">
                {(activeSubTab === "ra" || activeSubTab === "hr") && (
                  <div
                    className="accounts_details_subtabs"
                    style={{ padding: 3 }}
                  >
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        (activeSubTab === "ra" ? raViewMode : hrViewMode) ===
                        "grouped"
                          ? "active"
                          : ""
                      }`}
                      style={{ padding: "4px 12px", fontSize: "12px" }}
                      onClick={() => {
                        startTransition(() => {
                          if (activeSubTab === "ra") {
                            setRaViewMode("grouped");
                            setRaPagination((p) => ({ ...p, page: 1 }));
                          } else {
                            setHrViewMode("grouped");
                            setHrPagination((p) => ({ ...p, page: 1 }));
                          }
                        });
                      }}
                    >
                      Summary
                    </button>
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        (activeSubTab === "ra" ? raViewMode : hrViewMode) ===
                        "branches"
                          ? "active"
                          : ""
                      }`}
                      style={{ padding: "4px 12px", fontSize: "12px" }}
                      onClick={() => {
                        startTransition(() => {
                          if (activeSubTab === "ra") {
                            setRaViewMode("branches");
                            setRaPagination((p) => ({ ...p, page: 1 }));
                          } else {
                            setHrViewMode("branches");
                            setHrPagination((p) => ({ ...p, page: 1 }));
                          }
                        });
                      }}
                    >
                      Branch-Wise
                    </button>
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        (activeSubTab === "ra" ? raViewMode : hrViewMode) ===
                        "datewise"
                          ? "active"
                          : ""
                      }`}
                      style={{ padding: "4px 12px", fontSize: "12px" }}
                      onClick={() => {
                        startTransition(() => {
                          if (activeSubTab === "ra") {
                            setRaViewMode("datewise");
                            setRaPagination((p) => ({ ...p, page: 1 }));
                          } else {
                            setHrViewMode("datewise");
                            setHrPagination((p) => ({ ...p, page: 1 }));
                          }
                        });
                      }}
                    >
                      {isMonthWise ? "Month-Wise" : "Date-Wise"}
                    </button>
                  </div>
                )}

                <Input
                  prefix={<FiSearch style={{ color: "#94a3b8" }} />}
                  placeholder={
                    activeSubTab === "daily"
                      ? isMonthWise
                        ? "Search month or cycle..."
                        : "Search date or day..."
                      : "Search region, branch or executive..."
                  }
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setDailyPagination((prev) => ({ ...prev, page: 1 }));
                    setRaPagination((prev) => ({ ...prev, page: 1 }));
                    setHrPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                  allowClear
                  style={{
                    width: 245,
                    height: 34,
                    borderRadius: 8,
                    fontSize: 12.5,
                  }}
                />
              </div>
            </div>

            {/* Matrix Metric Selector Bar (for RA / HR Date-Wise Matrix mode) */}
            {((activeSubTab === "ra" && raViewMode === "datewise") ||
              (activeSubTab === "hr" && hrViewMode === "datewise")) && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                  padding: "10px 18px",
                  background: "#ffffff",
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 700,
                      color: "#64748b",
                      marginRight: 4,
                    }}
                  >
                    Metric:
                  </span>
                  {activeMetricBarList.map((m) => {
                    const isActive = activeMetricKey === m.key;
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() =>
                          startTransition(() => setActiveMetricKey(m.key))
                        }
                        style={{
                          padding: "4px 11px",
                          borderRadius: 999,
                          border: isActive
                            ? `1px solid ${m.color}`
                            : "1px solid #e2e8f0",
                          background: isActive ? `${m.color}14` : "#f8fafc",
                          color: isActive ? m.color : "#475569",
                          fontSize: "11.5px",
                          fontWeight: isActive ? 700 : 600,
                          cursor: "pointer",
                          transition: "all 0.15s ease",
                        }}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
                <span
                  style={{
                    fontSize: "11.5px",
                    color: "#64748b",
                    fontWeight: 500,
                  }}
                >
                  {parsedData.periods.length} {isMonthWise ? "month" : "date"}{" "}
                  columns (hover any count for full breakdown)
                </span>
              </div>
            )}

            <div
              className={`accounts_table_stage ${isViewPending ? "is-pending" : ""}`}
            >
              {/* Sub-Tab 1: Date-Wise / Month-Wise Lifecycle Ledger */}
              {activeSubTab === "daily" && (
                <CommonTable
                  className="accounts_details_table"
                  rowKey="key"
                  checkBox="false"
                  floatingScrollOnPageScroll={true}
                  columns={lifecycleColumns}
                  dataSource={filteredPeriods}
                  scroll={{
                    x: lifecycleColumns.reduce(
                      (acc, col) => acc + (col.width || 120),
                      48,
                    ),
                  }}
                  limit={dailyPagination.limit}
                  page_number={dailyPagination.page}
                  totalPageNumber={filteredPeriods.length}
                  pageSizeOptions={["10", "15", "31", "60"]}
                  showTotal={(total) =>
                    `Showing ${total} ${isMonthWise ? "Months" : "Days"}`
                  }
                  onPaginationChange={({ page, limit }) =>
                    setDailyPagination({ page, limit })
                  }
                  summary={() => (
                    <Table.Summary>
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0}>
                          GRAND TOTAL
                        </Table.Summary.Cell>
                        {LIFECYCLE_STATUS_COLUMNS.map((c, idx) => (
                          <Table.Summary.Cell
                            key={c.key}
                            index={idx + 1}
                            align="right"
                          >
                            <span style={{ fontWeight: 700, color: c.color }}>
                              {formatCount(parsedData.totals[c.key])}
                            </span>
                          </Table.Summary.Cell>
                        ))}
                      </Table.Summary.Row>
                    </Table.Summary>
                  )}
                />
              )}

              {/* Sub-Tab 2: RA Team Progression */}
              {activeSubTab === "ra" &&
                (raViewMode === "grouped" ? (
                  <CommonTable
                    className="accounts_details_table"
                    rowKey="key"
                    checkBox="false"
                    floatingScrollOnPageScroll={true}
                    columns={raSummaryColumns}
                    dataSource={filteredRaUsers}
                    scroll={{ x: "max-content" }}
                    limit={raPagination.limit}
                    page_number={raPagination.page}
                    totalPageNumber={filteredRaUsers.length}
                    pageSizeOptions={["10", "15", "31", "60"]}
                    showTotal={(total) => `Showing ${total} RA Executives`}
                    onPaginationChange={({ page, limit }) =>
                      setRaPagination({ page, limit })
                    }
                    summary={() =>
                      renderRoleSummaryFooter(filteredRaUsers, RA_METRICS, {
                        hasExpand: filteredRaUsers.some((r) =>
                          (r.dailyHistory || []).some(
                            (d) => d.totalActions > 0,
                          ),
                        ),
                        isBranch: false,
                        label: "ALL RA EXECUTIVES",
                      })
                    }
                    expandable={
                      filteredRaUsers.some((r) =>
                        (r.dailyHistory || []).some((d) => d.totalActions > 0),
                      )
                        ? {
                            columnWidth: 40,
                            expandIcon: renderExpandIcon,
                            rowExpandable: (record) =>
                              (record.dailyHistory || []).some(
                                (d) => d.totalActions > 0,
                              ),
                            expandedRowRender: (record) => (
                              <RoleUserPeriodExpandedPanel
                                user={record}
                                metricsConfig={RA_METRICS}
                                isMonthWise={isMonthWise}
                              />
                            ),
                          }
                        : undefined
                    }
                  />
                ) : raViewMode === "branches" ? (
                  <CommonTable
                    className="accounts_details_table"
                    rowKey="key"
                    checkBox="false"
                    floatingScrollOnPageScroll={true}
                    columns={raBranchColumns}
                    dataSource={filteredRaBranches}
                    scroll={{ x: "max-content" }}
                    limit={raPagination.limit}
                    page_number={raPagination.page}
                    totalPageNumber={filteredRaBranches.length}
                    pageSizeOptions={["10", "15", "31", "60"]}
                    showTotal={(total) => `Showing ${total} Branches`}
                    onPaginationChange={({ page, limit }) =>
                      setRaPagination({ page, limit })
                    }
                    summary={() =>
                      renderRoleSummaryFooter(filteredRaBranches, RA_METRICS, {
                        hasExpand: true,
                        isBranch: true,
                        label: "ALL BRANCHES",
                      })
                    }
                    expandable={{
                      columnWidth: 40,
                      expandIcon: renderExpandIcon,
                      rowExpandable: (r) =>
                        (r.usersList?.length || 0) > 0 ||
                        (r.dailyHistory?.length || 0) > 0,
                      expandedRowRender: (br) => (
                        <RoleBranchExpandedPanel
                          branch={br}
                          metricsConfig={RA_METRICS}
                          userColumns={raSummaryColumns.filter(
                            (c) =>
                              c.key !== "branchName" && c.key !== "regionName",
                          )}
                          isMonthWise={isMonthWise}
                        />
                      ),
                    }}
                  />
                ) : (
                  <CommonTable
                    className="accounts_details_table"
                    rowKey="key"
                    checkBox="false"
                    floatingScrollOnPageScroll={true}
                    columns={raMatrixColumns}
                    dataSource={filteredRaUsers}
                    scroll={{ x: "max-content" }}
                    limit={raPagination.limit}
                    page_number={raPagination.page}
                    totalPageNumber={filteredRaUsers.length}
                    pageSizeOptions={["10", "15", "31", "60"]}
                    showTotal={(total) => `Showing ${total} RA Executives`}
                    onPaginationChange={({ page, limit }) =>
                      setRaPagination({ page, limit })
                    }
                    summary={() =>
                      renderMatrixSummaryFooter(
                        filteredRaUsers,
                        raMatrixMetric,
                        RA_MATRIX_METRICS,
                        "ALL RA EXECUTIVES",
                      )
                    }
                  />
                ))}

              {/* Sub-Tab 3: HR Team Progression */}
              {activeSubTab === "hr" &&
                (hrViewMode === "grouped" ? (
                  <CommonTable
                    className="accounts_details_table"
                    rowKey="key"
                    checkBox="false"
                    floatingScrollOnPageScroll={true}
                    columns={hrSummaryColumns}
                    dataSource={filteredHrUsers}
                    scroll={{ x: "max-content" }}
                    limit={hrPagination.limit}
                    page_number={hrPagination.page}
                    totalPageNumber={filteredHrUsers.length}
                    pageSizeOptions={["10", "15", "31", "60"]}
                    showTotal={(total) => `Showing ${total} HR Executives`}
                    onPaginationChange={({ page, limit }) =>
                      setHrPagination({ page, limit })
                    }
                    summary={() =>
                      renderRoleSummaryFooter(filteredHrUsers, HR_METRICS, {
                        hasExpand: filteredHrUsers.some((r) =>
                          (r.dailyHistory || []).some(
                            (d) => d.totalActions > 0,
                          ),
                        ),
                        isBranch: false,
                        label: "ALL HR EXECUTIVES",
                      })
                    }
                    expandable={
                      filteredHrUsers.some((r) =>
                        (r.dailyHistory || []).some((d) => d.totalActions > 0),
                      )
                        ? {
                            columnWidth: 40,
                            expandIcon: renderExpandIcon,
                            rowExpandable: (record) =>
                              (record.dailyHistory || []).some(
                                (d) => d.totalActions > 0,
                              ),
                            expandedRowRender: (record) => (
                              <RoleUserPeriodExpandedPanel
                                user={record}
                                metricsConfig={HR_METRICS}
                                isMonthWise={isMonthWise}
                              />
                            ),
                          }
                        : undefined
                    }
                  />
                ) : hrViewMode === "branches" ? (
                  <CommonTable
                    className="accounts_details_table"
                    rowKey="key"
                    checkBox="false"
                    floatingScrollOnPageScroll={true}
                    columns={hrBranchColumns}
                    dataSource={filteredHrBranches}
                    scroll={{ x: "max-content" }}
                    limit={hrPagination.limit}
                    page_number={hrPagination.page}
                    totalPageNumber={filteredHrBranches.length}
                    pageSizeOptions={["10", "15", "31", "60"]}
                    showTotal={(total) => `Showing ${total} Branches`}
                    onPaginationChange={({ page, limit }) =>
                      setHrPagination({ page, limit })
                    }
                    summary={() =>
                      renderRoleSummaryFooter(filteredHrBranches, HR_METRICS, {
                        hasExpand: true,
                        isBranch: true,
                        label: "ALL BRANCHES",
                      })
                    }
                    expandable={{
                      columnWidth: 40,
                      expandIcon: renderExpandIcon,
                      rowExpandable: (r) =>
                        (r.usersList?.length || 0) > 0 ||
                        (r.dailyHistory?.length || 0) > 0,
                      expandedRowRender: (br) => (
                        <RoleBranchExpandedPanel
                          branch={br}
                          metricsConfig={HR_METRICS}
                          userColumns={hrSummaryColumns.filter(
                            (c) =>
                              c.key !== "branchName" && c.key !== "regionName",
                          )}
                          isMonthWise={isMonthWise}
                        />
                      ),
                    }}
                  />
                ) : (
                  <CommonTable
                    className="accounts_details_table"
                    rowKey="key"
                    checkBox="false"
                    floatingScrollOnPageScroll={true}
                    columns={hrMatrixColumns}
                    dataSource={filteredHrUsers}
                    scroll={{ x: "max-content" }}
                    limit={hrPagination.limit}
                    page_number={hrPagination.page}
                    totalPageNumber={filteredHrUsers.length}
                    pageSizeOptions={["10", "15", "31", "60"]}
                    showTotal={(total) => `Showing ${total} HR Executives`}
                    onPaginationChange={({ page, limit }) =>
                      setHrPagination({ page, limit })
                    }
                    summary={() =>
                      renderMatrixSummaryFooter(
                        filteredHrUsers,
                        hrMatrixMetric,
                        HR_MATRIX_METRICS,
                        "ALL HR EXECUTIVES",
                      )
                    }
                  />
                ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
