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
  Table,
  Input,
  Tag,
  message,
} from "antd";
import { RedoOutlined } from "@ant-design/icons";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonSelectField from "../Common/CommonSelectField";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import CommonTable from "../Common/CommonTable";
import {
  getBranches,
  getUsersByTheirRole,
  getCustomersReportsCounts,
} from "../ApiService/action";
import * as XLSX from "xlsx";
import {
  FiUsers,
  FiActivity,
  FiArrowLeft,
  FiBarChart2,
  FiDownload,
  FiFileText,
  FiTable,
  FiTrendingUp,
  FiSearch,
  FiUserCheck,
  FiLayers,
  FiCheckCircle,
  FiRepeat,
  FiChevronRight,
  FiChevronDown,
} from "react-icons/fi";
import {
  HiOutlineAcademicCap,
  HiOutlineClipboardDocumentCheck,
  HiOutlineSparkles,
} from "react-icons/hi2";
import {
  getThisMonthDateRange,
  getFormattedDateString,
} from "../Common/Validation";
import { CommonMessage } from "../Common/CommonMessage";
import { exportReportPagesToPdf } from "./pdfExportHelper";
import moment from "moment";
import { useSelector } from "react-redux";
import PostSalesDetailsReport from "./PostSalesDetailsReport";

const RA_METRICS = [
  {
    key: "student_verified",
    label: "Student Verified",
    shortLabel: "Student Verified",
    color: "#ffa502",
    colWidth: 185,
  },
  {
    key: "class_scheduled",
    label: "Class Scheduled",
    shortLabel: "Scheduled",
    color: "#a29bfe",
    colWidth: 140,
  },
  {
    key: "class_going_updation",
    label: "Class % Update",
    shortLabel: "Class % Update",
    color: "#00cec9",
    colWidth: 180,
  },
  {
    key: "passedout_processed",
    label: "Passedout Process",
    shortLabel: "Passedout",
    color: "#fd79a8",
    colWidth: 145,
  },
  {
    key: "certificate_generated",
    label: "Certificate Generated",
    shortLabel: "Cert. Gen",
    color: "#7e61bb",
    colWidth: 140,
  },
  {
    key: "course_completed",
    label: "Completed",
    shortLabel: "Completed",
    color: "#3c9111",
    colWidth: 145,
  },
  {
    key: "escalated",
    label: "Escalated",
    shortLabel: "Escalated",
    color: "#d32f2f",
    colWidth: 145,
  },
  {
    key: "hold",
    label: "Hold",
    shortLabel: "Hold",
    color: "#ffa502",
    colWidth: 115,
  },
  {
    key: "partially_closed",
    label: "Partially Closed",
    shortLabel: "Part. Closed",
    color: "#d32f2f",
    colWidth: 165,
  },
  {
    key: "discontinued",
    label: "Discontinued",
    shortLabel: "Discontinued",
    color: "#d32f2f",
    colWidth: 165,
  },
  {
    key: "refund",
    label: "Refund",
    shortLabel: "Refund",
    color: "#d32f2f",
    colWidth: 125,
  },
];

const HR_METRICS = [
  {
    key: "trainer_assigned",
    label: "Trainer Assigned",
    shortLabel: "Assigned",
    color: "#2ed573",
  },
  {
    key: "trainer_reAssigned",
    label: "Trainer Re-Assigned",
    shortLabel: "Re-Assigned",
    color: "#eb6d4b",
  },
];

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

const REGION_ORDER = ["hub", "chennai", "bangalore"];

const formatCount = (val) =>
  Math.round(Number(val) || 0).toLocaleString("en-IN");

const sumMetricsForNode = (node, metricList) =>
  metricList.reduce((acc, m) => acc + (Number(node?.[m.key]) || 0), 0);

const getRegionSortRank = (name) => {
  const idx = REGION_ORDER.indexOf(
    String(name || "")
      .toLowerCase()
      .trim(),
  );
  return idx === -1 ? 99 : idx;
};

const chunkArray = (arr, size) => {
  const out = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out.length > 0 ? out : [[]];
};

const INITIAL_REPORT_DATA = {
  all_counts: 0,
  form_completed: 0,
  part_payment_collected: 0,
  payment_verified: 0,
  payment_rejected: 0,
  part_payment_verified: 0,
  student_verified: 0,
  trainer_assigned: 0,
  trainer_rejected: 0,
  trainer_verified: 0,
  trainer_approval_rejected: 0,
  trainer_approved: 0,
  class_scheduled: 0,
  escalated: 0,
  hold: 0,
  passedout_processed: 0,
  course_completed: 0,
  demo_completed: 0,
  videos_given: 0,
  refunded: 0,
  others: 0,
  partially_closed: 0,
  discontinued: 0,
  RA_counts: {
    student_verified: 0,
    class_scheduled: 0,
    class_going_updation: 0,
    passedout_processed: 0,
    certificate_generated: 0,
    course_completed: 0,
    escalated: 0,
    hold: 0,
    discontinued: 0,
    partially_closed: 0,
    refund: 0,
    region_branches_usersCounts: [],
  },
  HR_counts: {
    trainer_assigned: 0,
    trainer_reAssigned: 0,
    region_branches_usersCounts: [],
  },
};

/**
 * Normalizes RA_counts or HR_counts from backend into flat user rows,
 * branch rows, regional hierarchy, and ranked regional/branch cards.
 */
function buildRoleTeamAnalytics(
  roleCountsObj,
  metricList,
  selectedMetricKey = "totalActions",
  selectedRegionId = null,
) {
  const safeCounts = roleCountsObj || {};
  const rawRegions = Array.isArray(safeCounts.region_branches_usersCounts)
    ? safeCounts.region_branches_usersCounts
    : [];

  const totals = {};
  let grandTotalActions = 0;
  metricList.forEach((m) => {
    const val = Number(safeCounts[m.key]) || 0;
    totals[m.key] = val;
    grandTotalActions += val;
  });
  totals.totalActions = grandTotalActions;

  const getMetricValue = (item) =>
    selectedMetricKey === "totalActions"
      ? Number(item?.totalActions) || 0
      : Number(item?.[selectedMetricKey]) || 0;

  const regions = [];
  const branches = [];
  const users = [];

  const sortedRawRegions = [...rawRegions].sort((a, b) => {
    const diff =
      getRegionSortRank(a.region || a.region_name) -
      getRegionSortRank(b.region || b.region_name);
    if (diff !== 0) return diff;
    return String(a.region || "").localeCompare(String(b.region || ""));
  });

  sortedRawRegions.forEach((reg) => {
    const regionName = reg.region || reg.region_name || "Unassigned Region";
    const regionMetrics = {};
    metricList.forEach((m) => {
      regionMetrics[m.key] = Number(reg[m.key]) || 0;
    });
    const regionTotal = sumMetricsForNode(reg, metricList);
    const regionBranchList = [];

    (reg.branches || []).forEach((br) => {
      const branchName = br.branch_name || br.name || "Unassigned Branch";
      const branchMetrics = {};
      metricList.forEach((m) => {
        branchMetrics[m.key] = Number(br[m.key]) || 0;
      });
      const branchTotal = sumMetricsForNode(br, metricList);
      const branchUsersList = [];

      (br.users || []).forEach((u) => {
        const userMetrics = {};
        metricList.forEach((m) => {
          userMetrics[m.key] = Number(u[m.key]) || 0;
        });
        const userTotal = sumMetricsForNode(u, metricList);
        const userEntry = {
          key: String(u.user_id || `${branchName}-${u.user_name}`),
          user_id: u.user_id,
          view_user_id: u.view_user_id || u.user_id || "-",
          user_name: u.user_name || "Unknown User",
          displayName: u.view_user_id
            ? `${u.view_user_id} - ${u.user_name}`
            : u.user_name || "-",
          region: regionName,
          region_id: reg.region_id,
          branch_id: br.branch_id,
          branch_name: branchName,
          ...userMetrics,
          totalActions: userTotal,
        };
        branchUsersList.push(userEntry);
        users.push(userEntry);
      });

      branchUsersList.sort(
        (a, b) =>
          b.totalActions - a.totalActions ||
          a.user_name.localeCompare(b.user_name),
      );

      const branchEntry = {
        key: `${reg.region_id ?? regionName}-${br.branch_id ?? branchName}`,
        region: regionName,
        region_id: reg.region_id,
        branch_id: br.branch_id,
        branch_name: branchName,
        userCount: branchUsersList.length,
        users: branchUsersList,
        ...branchMetrics,
        totalActions: branchTotal,
      };
      regionBranchList.push(branchEntry);
      branches.push(branchEntry);
    });

    regionBranchList.sort(
      (a, b) =>
        b.totalActions - a.totalActions ||
        a.branch_name.localeCompare(b.branch_name),
    );

    regions.push({
      key: String(reg.region_id ?? regionName),
      region: regionName,
      region_id: reg.region_id,
      branches: regionBranchList,
      ...regionMetrics,
      totalActions: regionTotal,
    });
  });

  users.sort(
    (a, b) =>
      b.totalActions - a.totalActions || a.user_name.localeCompare(b.user_name),
  );
  branches.sort(
    (a, b) =>
      b.totalActions - a.totalActions ||
      a.branch_name.localeCompare(b.branch_name),
  );

  // Build Regional / Branch Distribution Cards (Overall + Region or Branch cards)
  const overallMetricTotal = getMetricValue(totals);
  const overallUsers = [...users]
    .sort((a, b) => getMetricValue(b) - getMetricValue(a))
    .map((u) => ({
      ...u,
      activeCount: getMetricValue(u),
    }));

  const cards = [
    {
      id: "overall",
      title: "1. OVERALL",
      total: overallMetricTotal,
      rateLabel: "TOTAL",
      color: "#4f46e5",
      users: overallUsers,
    },
  ];

  const hasSingleRegionWithBranches =
    regions.length === 1 &&
    regions[0].branches.length > 1 &&
    selectedRegionId !== null &&
    selectedRegionId !== undefined &&
    selectedRegionId !== "";

  if (hasSingleRegionWithBranches) {
    const reg = regions[0];
    const regUsers = branches
      .flatMap((b) => b.users)
      .sort((a, b) => getMetricValue(b) - getMetricValue(a))
      .map((u) => ({ ...u, activeCount: getMetricValue(u) }));
    const regVal = getMetricValue(reg);
    cards.push({
      id: `region-${reg.key}`,
      title: `2. ${String(reg.region).toUpperCase()}`,
      total: regVal,
      rateLabel: "REGION TOTAL",
      color: REGION_PALETTE[0],
      users: regUsers,
    });
    reg.branches.forEach((br, idx) => {
      const brVal = getMetricValue(br);
      const pct = regVal > 0 ? ((brVal / regVal) * 100).toFixed(1) : "0.0";
      cards.push({
        id: `branch-${br.key}`,
        title: `${idx + 3}. ${String(br.branch_name).toUpperCase()}`,
        total: brVal,
        rateLabel: `${pct}% in ${reg.region}`,
        color: REGION_PALETTE[(idx + 1) % REGION_PALETTE.length],
        users: [...br.users]
          .sort((a, b) => getMetricValue(b) - getMetricValue(a))
          .map((u) => ({ ...u, activeCount: getMetricValue(u) })),
      });
    });
  } else {
    regions.forEach((reg, idx) => {
      const regVal = getMetricValue(reg);
      const pct =
        overallMetricTotal > 0
          ? ((regVal / overallMetricTotal) * 100).toFixed(1)
          : "0.0";
      const regUsers = reg.branches
        .flatMap((b) => b.users)
        .sort((a, b) => getMetricValue(b) - getMetricValue(a))
        .map((u) => ({ ...u, activeCount: getMetricValue(u) }));

      cards.push({
        id: `region-${reg.key}`,
        title: `${idx + 2}. ${String(reg.region).toUpperCase()}`,
        total: regVal,
        rateLabel: `${pct}% in ${reg.region}`,
        color: REGION_PALETTE[idx % REGION_PALETTE.length],
        users: regUsers,
      });
    });
  }

  return {
    totals,
    regions,
    branches,
    users,
    cards,
  };
}

/**
 * Shared Regional Distribution Cards Grid (reused by both RA & HR sections)
 */
function RoleRegionalCardsGrid({ cards = [], unitLabel = "Actions" }) {
  return (
    <div className="presales_funnel_container" style={{ marginBottom: 16 }}>
      <Row gutter={[16, 16]}>
        {cards.map((card) => {
          const maxCount = Math.max(1, card.users?.[0]?.activeCount || 0);
          const cardColor = card.color || "#4f46e5";

          return (
            <Col xs={24} sm={12} lg={6} key={card.id}>
              <div
                className="presales_funnel_step"
                style={{
                  height: 295,
                  minHeight: 295,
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
                  <p className="presales_funnel_step_label" title={card.title}>
                    {card.title}
                  </p>
                  <div className="presales_funnel_count_row">
                    <span className="presales_funnel_step_count">
                      {formatCount(card.total)}
                    </span>
                    {card.rateLabel === "TOTAL" ||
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
                        {card.rateLabel}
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
                      No activity recorded
                    </div>
                  ) : (
                    card.users.map((user, idx) => {
                      const cnt = Number(user.activeCount || 0);
                      const percentOfMax = Math.min(
                        100,
                        Math.round((cnt / maxCount) * 100),
                      );
                      return (
                        <div
                          key={user.key || idx}
                          className="presales_funnel_subitem"
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 4,
                            padding: "5px 8px",
                          }}
                          title={`${user.displayName} (${user.branch_name}): ${formatCount(cnt)} ${unitLabel}`}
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
                                  color: "#64748b",
                                  minWidth: 14,
                                  flexShrink: 0,
                                }}
                              >
                                {idx + 1}.
                              </span>
                              <span
                                className="presales_subitem_text"
                                title={user.displayName}
                              >
                                {user.displayName}
                              </span>
                            </span>
                            <span
                              className="presales_funnel_subitem_count"
                              style={{
                                fontWeight: 700,
                                color: cnt > 0 ? "#0f172a" : "#94a3b8",
                              }}
                            >
                              {formatCount(cnt)}
                            </span>
                          </div>
                          <div
                            style={{
                              width: "100%",
                              height: 4,
                              borderRadius: 99,
                              background: "#e2e8f0",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                width: `${cnt > 0 ? Math.max(4, percentOfMax) : 0}%`,
                                height: "100%",
                                borderRadius: 99,
                                background: cardColor,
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
  );
}

/**
 * Dedicated Off-Screen A4 PDF Export Template matching Admissions / Accounts / Tickets Reports
 */
function PostSalesPdfExportTemplate({
  reportData,
  postSaleAnalytics,
  raAnalytics,
  hrAnalytics,
  selectedDates,
  dateType,
  selectedRegionName,
  selectedBranchName,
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

  const PAGE_STYLE = {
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

  const renderPageHeader = (
    title,
    subtitle,
    accent = "#4f46e5",
    isHero = false,
  ) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        borderBottom: `2px solid ${accent}`,
        paddingBottom: isHero ? 10 : 8,
        marginBottom: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <img
          src="/crm.png"
          alt="ACTE CRM"
          style={{
            height: isHero ? 34 : 28,
            width: "auto",
            objectFit: "contain",
          }}
        />
        <div>
          {!isHero && (
            <div
              style={{
                fontSize: 8.5,
                fontWeight: 700,
                color: accent,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              ACTE CRM POST-SALES OPERATIONS REPORT
            </div>
          )}
          <div
            style={{
              fontSize: isHero ? 17 : 13.5,
              fontWeight: 800,
              color: "#0f172a",
              lineHeight: 1.2,
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 9.5, color: "#64748b", marginTop: 2 }}>
            {subtitle}
          </div>
        </div>
      </div>
      <div
        style={{
          textAlign: "right",
          fontSize: 8.5,
          color: "#475569",
          lineHeight: 1.4,
        }}
      >
        <div>
          Period:{" "}
          <strong style={{ color: "#0f172a" }}>{dateRangeDisplay}</strong>
        </div>
        <div>
          Cohort: <strong style={{ color: "#0f172a" }}>{dateType} Date</strong>
          {selectedRegionName ? ` · ${selectedRegionName}` : ""}
          {selectedBranchName ? ` · ${selectedBranchName}` : ""}
        </div>
        <div>
          Generated:{" "}
          <strong style={{ color: "#0f172a" }}>
            {moment().format("DD MMM YYYY, hh:mm A")}
          </strong>
        </div>
      </div>
    </div>
  );

  const renderPageFooter = (pageNum, totalPages) => (
    <div
      style={{
        borderTop: "1px solid #e2e8f0",
        paddingTop: 6,
        display: "flex",
        justifyContent: "space-between",
        fontSize: 8.5,
        color: "#64748b",
      }}
    >
      <span>
        ACTE Technologies CRM — Post-Sales Operations & Team Performance
      </span>
      <span>
        Page {pageNum} of {totalPages}
      </span>
    </div>
  );

  const pdfPages = [];

  // PAGE 1: Executive Summary KPIs
  const raDailyAvg = (
    raAnalytics.totals.totalActions / postSaleAnalytics.daysDiff
  ).toFixed(1);
  const hrDailyAvg = (
    hrAnalytics.totals.totalActions / postSaleAnalytics.daysDiff
  ).toFixed(1);
  const execRows = [
    {
      label:
        dateType === "Joining" ? "Total Customers" : "Total Updated Customers",
      count: formatCount(reportData.all_counts),
      detail: `Daily Avg: ${postSaleAnalytics.totalCustomersDailyAvg} / day (100.0% of cohort)`,
    },
    {
      label: "RA Total Updation",
      count: formatCount(raAnalytics.totals.totalActions),
      detail: `Daily Avg: ${raDailyAvg} / day · ${raAnalytics.users.length} RA Executives across ${raAnalytics.regions.length} Regions`,
    },
    {
      label: "HR Total Updation",
      count: formatCount(hrAnalytics.totals.totalActions),
      detail: `Daily Avg: ${hrDailyAvg} / day · Assigned: ${formatCount(hrAnalytics.totals.trainer_assigned)} · Re-Assigned: ${formatCount(hrAnalytics.totals.trainer_reAssigned)}`,
    },
    {
      label: "Passout Process Total",
      count: formatCount(reportData.passedout_processed),
      detail: `Daily Avg: ${postSaleAnalytics.passedoutProcessedDailyAvg} / day (${postSaleAnalytics.calcRate(reportData.passedout_processed)})`,
    },
  ];

  pdfPages.push(
    <div key="pdf-overview" className="accounts_pdf_page" style={PAGE_STYLE}>
      <div>
        {renderPageHeader(
          "Post-Sales Executive Summary",
          "Operations KPIs, RA & HR Team Throughput",
          "#4f46e5",
          true,
        )}

        <div
          style={{
            fontSize: 10.5,
            fontWeight: 800,
            color: "#1e1b4b",
            marginBottom: 5,
          }}
        >
          Post-Sales Executive KPIs
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9,
            marginBottom: 14,
          }}
        >
          <thead>
            <tr style={{ background: "#4f46e5", color: "#ffffff" }}>
              <th style={{ padding: "5px 8px", textAlign: "left" }}>Metric</th>
              <th style={{ padding: "5px 8px", textAlign: "right", width: 90 }}>
                Volume
              </th>
              <th style={{ padding: "5px 8px", textAlign: "left" }}>
                Daily Average & Rate
              </th>
            </tr>
          </thead>
          <tbody>
            {execRows.map((r, idx) => (
              <tr
                key={r.label}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "4.5px 8px", fontWeight: 700 }}>
                  {r.label}
                </td>
                <td
                  style={{
                    padding: "4.5px 8px",
                    textAlign: "right",
                    fontWeight: 800,
                    color: "#4f46e5",
                  }}
                >
                  {r.count}
                </td>
                <td style={{ padding: "4.5px 8px", color: "#475569" }}>
                  {r.detail}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {renderPageFooter(1, 1)}
    </div>,
  );

  // PAGE 2+: RA Regional & Branch Breakdown + RA User Ledger
  const raUserChunks = chunkArray(raAnalytics.users, 26);
  raUserChunks.forEach((uChunk, chunkIdx) => {
    const isFirstChunk = chunkIdx === 0;
    const isLastChunk = chunkIdx === raUserChunks.length - 1;

    pdfPages.push(
      <div
        key={`pdf-ra-p${chunkIdx}`}
        className="accounts_pdf_page"
        style={PAGE_STYLE}
      >
        <div>
          {renderPageHeader(
            `RA Team Customer Progression Ledger${
              raUserChunks.length > 1
                ? ` (${chunkIdx + 1}/${raUserChunks.length})`
                : ""
            }`,
            "RA (Role 4) Customer Track Activity across Regions, Branches & Executives",
            "#0284c7",
          )}

          {isFirstChunk && (
            <div style={{ marginBottom: 12 }}>
              <div
                style={{
                  fontSize: 9.5,
                  fontWeight: 800,
                  color: "#0369a1",
                  marginBottom: 4,
                }}
              >
                3A. RA Regional Summary ({raAnalytics.regions.length} Regions ·{" "}
                {formatCount(raAnalytics.totals.totalActions)} Total Tracked
                Actions)
              </div>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 7.2,
                  tableLayout: "fixed",
                }}
              >
                <thead>
                  <tr style={{ background: "#0284c7", color: "#ffffff" }}>
                    <th
                      style={{
                        padding: "4px 4px",
                        textAlign: "left",
                        width: 80,
                      }}
                    >
                      Region
                    </th>
                    {RA_METRICS.map((m) => (
                      <th
                        key={`pdf-ra-rth-${m.key}`}
                        style={{ padding: "3.5px 2px", textAlign: "right" }}
                      >
                        {m.shortLabel}
                      </th>
                    ))}
                    <th
                      style={{
                        padding: "4px 4px",
                        textAlign: "right",
                        width: 46,
                      }}
                    >
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {raAnalytics.regions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={RA_METRICS.length + 2}
                        style={{
                          padding: 8,
                          textAlign: "center",
                          color: "#94a3b8",
                        }}
                      >
                        No RA regional records
                      </td>
                    </tr>
                  ) : (
                    raAnalytics.regions.map((reg, rIdx) => (
                      <tr
                        key={reg.key}
                        style={{
                          background: rIdx % 2 === 0 ? "#ffffff" : "#f8fafc",
                          borderBottom: "1px solid #e2e8f0",
                        }}
                      >
                        <td style={{ padding: "3.5px 4px", fontWeight: 700 }}>
                          {reg.region}
                        </td>
                        {RA_METRICS.map((m) => {
                          const v = reg[m.key] || 0;
                          return (
                            <td
                              key={`pdf-ra-r-${reg.key}-${m.key}`}
                              style={{
                                padding: "3.5px 2px",
                                textAlign: "right",
                                color: v > 0 ? "#0f172a" : "#94a3b8",
                                fontWeight: v > 0 ? 700 : 400,
                              }}
                            >
                              {v > 0 ? formatCount(v) : "–"}
                            </td>
                          );
                        })}
                        <td
                          style={{
                            padding: "3.5px 4px",
                            textAlign: "right",
                            fontWeight: 800,
                            color: "#0284c7",
                          }}
                        >
                          {formatCount(reg.totalActions)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <div
              style={{
                fontSize: 9.5,
                fontWeight: 800,
                color: "#0369a1",
                marginBottom: 4,
              }}
            >
              3B. RA Executive Detailed Ledger ({raAnalytics.users.length}{" "}
              Users)
            </div>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 7,
                tableLayout: "fixed",
              }}
            >
              <thead>
                <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                  <th
                    style={{ padding: "4px 3px", textAlign: "left", width: 52 }}
                  >
                    ID
                  </th>
                  <th
                    style={{ padding: "4px 3px", textAlign: "left", width: 88 }}
                  >
                    RA Name
                  </th>
                  <th
                    style={{ padding: "4px 3px", textAlign: "left", width: 62 }}
                  >
                    Branch
                  </th>
                  {RA_METRICS.map((m) => (
                    <th
                      key={`pdf-ra-uth-${m.key}`}
                      style={{ padding: "3.5px 2px", textAlign: "right" }}
                    >
                      {m.shortLabel}
                    </th>
                  ))}
                  <th
                    style={{
                      padding: "4px 3px",
                      textAlign: "right",
                      width: 40,
                    }}
                  >
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {uChunk.length === 0 ? (
                  <tr>
                    <td
                      colSpan={RA_METRICS.length + 4}
                      style={{
                        padding: 10,
                        textAlign: "center",
                        color: "#94a3b8",
                      }}
                    >
                      No RA user records available
                    </td>
                  </tr>
                ) : (
                  uChunk.map((u, idx) => (
                    <tr
                      key={u.key || idx}
                      style={{
                        background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                        borderBottom: "1px solid #e2e8f0",
                      }}
                    >
                      <td
                        style={{
                          padding: "3.5px 3px",
                          fontWeight: 700,
                          color: "#4f46e5",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {u.view_user_id}
                      </td>
                      <td
                        style={{
                          padding: "3.5px 3px",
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
                          padding: "3.5px 3px",
                          color: "#475569",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {u.branch_name}
                      </td>
                      {RA_METRICS.map((m) => {
                        const v = u[m.key] || 0;
                        return (
                          <td
                            key={`pdf-ra-u-${u.key}-${m.key}`}
                            style={{
                              padding: "3.5px 2px",
                              textAlign: "right",
                              color: v > 0 ? m.color : "#94a3b8",
                              fontWeight: v > 0 ? 700 : 400,
                            }}
                          >
                            {v > 0 ? formatCount(v) : "–"}
                          </td>
                        );
                      })}
                      <td
                        style={{
                          padding: "3.5px 3px",
                          textAlign: "right",
                          fontWeight: 800,
                          color: "#0284c7",
                        }}
                      >
                        {formatCount(u.totalActions)}
                      </td>
                    </tr>
                  ))
                )}

                {isLastChunk && (
                  <tr
                    style={{
                      background: "#e0f2fe",
                      borderTop: "1.5px solid #0284c7",
                      fontWeight: 800,
                    }}
                  >
                    <td
                      colSpan={3}
                      style={{ padding: "4px 3px", color: "#0c4a6e" }}
                    >
                      GRAND TOTAL ({raAnalytics.users.length} RA Executives)
                    </td>
                    {RA_METRICS.map((m) => (
                      <td
                        key={`pdf-ra-gt-${m.key}`}
                        style={{
                          padding: "4px 2px",
                          textAlign: "right",
                          color: "#0369a1",
                        }}
                      >
                        {formatCount(raAnalytics.totals[m.key])}
                      </td>
                    ))}
                    <td
                      style={{
                        padding: "4px 3px",
                        textAlign: "right",
                        color: "#0c4a6e",
                      }}
                    >
                      {formatCount(raAnalytics.totals.totalActions)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        {renderPageFooter(pdfPages.length + 1, 1)}
      </div>,
    );
  });

  // FINAL PAGE(S): HR Trainer Coordination — Regional Summary & HR Executive Ledger
  const hrUserChunks = chunkArray(hrAnalytics.users, 26);
  hrUserChunks.forEach((hChunk, chunkIdx) => {
    const isFirstChunk = chunkIdx === 0;
    const isLastChunk = chunkIdx === hrUserChunks.length - 1;
    const hrGrandTotal = hrAnalytics.totals.totalActions || 0;

    pdfPages.push(
      <div
        key={`pdf-hr-p${chunkIdx}`}
        className="accounts_pdf_page"
        style={PAGE_STYLE}
      >
        <div>
          {renderPageHeader(
            `HR Trainer Coordination Report${
              hrUserChunks.length > 1
                ? ` (${chunkIdx + 1}/${hrUserChunks.length})`
                : ""
            }`,
            "HR (Role 5) Trainer Assignment & Re-Assignment Distribution",
            "#7c3aed",
          )}

          {isFirstChunk && (
            <div style={{ marginBottom: 14 }}>
              <div
                style={{
                  fontSize: 9.5,
                  fontWeight: 800,
                  color: "#5b21b6",
                  marginBottom: 4,
                }}
              >
                4A. HR Regional Allocation Summary ({hrAnalytics.regions.length}{" "}
                Regions · {formatCount(hrGrandTotal)} Total Allocations)
              </div>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 8.5,
                }}
              >
                <thead>
                  <tr style={{ background: "#7c3aed", color: "#ffffff" }}>
                    <th style={{ padding: "5px 8px", textAlign: "left" }}>
                      Region
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      Trainer Assigned
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      Trainer Re-Assigned
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      Total Allocations
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      Share (%)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {hrAnalytics.regions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          padding: 8,
                          textAlign: "center",
                          color: "#94a3b8",
                        }}
                      >
                        No HR regional records
                      </td>
                    </tr>
                  ) : (
                    hrAnalytics.regions.map((reg, rIdx) => {
                      const pct =
                        hrGrandTotal > 0
                          ? ((reg.totalActions / hrGrandTotal) * 100).toFixed(1)
                          : "0.0";
                      return (
                        <tr
                          key={reg.key}
                          style={{
                            background: rIdx % 2 === 0 ? "#ffffff" : "#f8fafc",
                            borderBottom: "1px solid #e2e8f0",
                          }}
                        >
                          <td style={{ padding: "4.5px 8px", fontWeight: 700 }}>
                            {reg.region}
                          </td>
                          <td
                            style={{
                              padding: "4.5px 8px",
                              textAlign: "right",
                              fontWeight: 700,
                              color: "#4f46e5",
                            }}
                          >
                            {formatCount(reg.trainer_assigned)}
                          </td>
                          <td
                            style={{
                              padding: "4.5px 8px",
                              textAlign: "right",
                              fontWeight: 700,
                              color: "#d97706",
                            }}
                          >
                            {formatCount(reg.trainer_reAssigned)}
                          </td>
                          <td
                            style={{
                              padding: "4.5px 8px",
                              textAlign: "right",
                              fontWeight: 800,
                            }}
                          >
                            {formatCount(reg.totalActions)}
                          </td>
                          <td
                            style={{ padding: "4.5px 8px", textAlign: "right" }}
                          >
                            {pct}%
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <div
              style={{
                fontSize: 9.5,
                fontWeight: 800,
                color: "#5b21b6",
                marginBottom: 4,
              }}
            >
              4B. HR Executive Allocation Ledger ({hrAnalytics.users.length}{" "}
              Coordinators)
            </div>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 8.5,
              }}
            >
              <thead>
                <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                  <th
                    style={{ padding: "5px 6px", textAlign: "left", width: 78 }}
                  >
                    ID
                  </th>
                  <th style={{ padding: "5px 6px", textAlign: "left" }}>
                    HR Executive
                  </th>
                  <th style={{ padding: "5px 6px", textAlign: "left" }}>
                    Branch
                  </th>
                  <th style={{ padding: "5px 6px", textAlign: "left" }}>
                    Region
                  </th>
                  <th style={{ padding: "5px 6px", textAlign: "right" }}>
                    Assigned
                  </th>
                  <th style={{ padding: "5px 6px", textAlign: "right" }}>
                    Re-Assigned
                  </th>
                  <th style={{ padding: "5px 6px", textAlign: "right" }}>
                    Total
                  </th>
                  <th style={{ padding: "5px 6px", textAlign: "right" }}>
                    Share %
                  </th>
                </tr>
              </thead>
              <tbody>
                {hChunk.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{
                        padding: 10,
                        textAlign: "center",
                        color: "#94a3b8",
                      }}
                    >
                      No HR coordinator records available
                    </td>
                  </tr>
                ) : (
                  hChunk.map((u, idx) => {
                    const pct =
                      hrGrandTotal > 0
                        ? ((u.totalActions / hrGrandTotal) * 100).toFixed(1)
                        : "0.0";
                    return (
                      <tr
                        key={u.key || idx}
                        style={{
                          background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                          borderBottom: "1px solid #e2e8f0",
                        }}
                      >
                        <td
                          style={{
                            padding: "4px 6px",
                            fontWeight: 700,
                            color: "#4f46e5",
                          }}
                        >
                          {u.view_user_id}
                        </td>
                        <td style={{ padding: "4px 6px", fontWeight: 600 }}>
                          {u.user_name}
                        </td>
                        <td style={{ padding: "4px 6px", color: "#475569" }}>
                          {u.branch_name}
                        </td>
                        <td style={{ padding: "4px 6px", color: "#475569" }}>
                          {u.region}
                        </td>
                        <td
                          style={{
                            padding: "4px 6px",
                            textAlign: "right",
                            fontWeight: 700,
                            color: "#4f46e5",
                          }}
                        >
                          {formatCount(u.trainer_assigned)}
                        </td>
                        <td
                          style={{
                            padding: "4px 6px",
                            textAlign: "right",
                            fontWeight: 700,
                            color: "#d97706",
                          }}
                        >
                          {formatCount(u.trainer_reAssigned)}
                        </td>
                        <td
                          style={{
                            padding: "4px 6px",
                            textAlign: "right",
                            fontWeight: 800,
                          }}
                        >
                          {formatCount(u.totalActions)}
                        </td>
                        <td style={{ padding: "4px 6px", textAlign: "right" }}>
                          {pct}%
                        </td>
                      </tr>
                    );
                  })
                )}

                {isLastChunk && (
                  <tr
                    style={{
                      background: "#f5f3ff",
                      borderTop: "1.5px solid #7c3aed",
                      fontWeight: 800,
                    }}
                  >
                    <td
                      colSpan={4}
                      style={{ padding: "5px 6px", color: "#4c1d95" }}
                    >
                      GRAND TOTAL ({hrAnalytics.users.length} Coordinators)
                    </td>
                    <td
                      style={{
                        padding: "5px 6px",
                        textAlign: "right",
                        color: "#4f46e5",
                      }}
                    >
                      {formatCount(hrAnalytics.totals.trainer_assigned)}
                    </td>
                    <td
                      style={{
                        padding: "5px 6px",
                        textAlign: "right",
                        color: "#d97706",
                      }}
                    >
                      {formatCount(hrAnalytics.totals.trainer_reAssigned)}
                    </td>
                    <td
                      style={{
                        padding: "5px 6px",
                        textAlign: "right",
                        color: "#5b21b6",
                      }}
                    >
                      {formatCount(hrGrandTotal)}
                    </td>
                    <td style={{ padding: "5px 6px", textAlign: "right" }}>
                      {hrGrandTotal > 0 ? "100.0%" : "0.0%"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        {renderPageFooter(pdfPages.length + 1, 1)}
      </div>,
    );
  });

  const totalPages = pdfPages.length;
  return (
    <div>
      {pdfPages.map((pageEl, idx) =>
        React.cloneElement(
          pageEl,
          { key: pageEl.key || `pdf-page-${idx}` },
          pageEl.props.children[0],
          renderPageFooter(idx + 1, totalPages),
        ),
      )}
    </div>
  );
}

/**
 * Dedicated Skeleton Loader for Post-Sales Report
 */
function PostSalesReportSkeleton() {
  return (
    <div className="presales_skeleton_wrapper">
      <div className="presales_section_header" style={{ marginTop: 20 }}>
        <h2 className="presales_section_title">
          <HiOutlineClipboardDocumentCheck
            style={{ color: "#4f46e5" }}
            size={19}
          />{" "}
          Post-Sales Executive Summary
        </h2>
        <span
          className="presales_section_title_badge"
          style={{ background: "#eef2ff", color: "#4f46e5" }}
        >
          Operations & Retention KPIs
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
                  style={{ width: 110, height: 16 }}
                />
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 60, height: 14 }}
                />
              </div>
            </div>
          </Col>
        ))}
      </Row>

      <div
        className="accounts_details_ledger_card"
        style={{ marginTop: 24, padding: 20 }}
      >
        <Skeleton active paragraph={{ rows: 7 }} />
      </div>
    </div>
  );
}

export default function PostSalesReport({
  onBack,
  summaryStartAndEndDate = [],
  roleIds,
}) {
  const downlineUsers = useSelector((state) => state.downlineusers) || [];
  const regionOptions = useSelector((state) => state.globalregionslist) || [];
  const permissions = useSelector((state) => state.userpermissions) || [];
  const hasAllRegionsPermission = permissions.includes("Region-Wise Filtering");

  const prevSelectedUserIdRef = useRef("[]");
  const selectedUserIdRef = useRef([]);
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
        return { regionId: 3, disabled: true };
      } else if (userId.startsWith("CHN")) {
        return { regionId: 1, disabled: true };
      } else if (userId.startsWith("BNG")) {
        return { regionId: 2, disabled: true };
      }
    } catch (e) {
      console.error("Error reading loginUserDetails:", e);
    }
    return { regionId: null, disabled: false };
  };

  const roleRegionConfig = getRoleBasedRegionConfig();

  // Filter state
  const [selectedDates, setSelectedDates] = useState([]);
  const [dateType, setDateType] = useState("Updated"); // "Joining" or "Updated"
  const [postSaleUsers, setPostSaleUsers] = useState([]);
  const postSaleUsersRef = useRef([]);
  const [selectedUserId, setSelectedUserId] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState(
    roleRegionConfig.regionId,
  );
  const [isRegionDisabled, setIsRegionDisabled] = useState(
    roleRegionConfig.disabled,
  );
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);

  // Section 3 (RA) & Section 4 (HR) interactive table/card controls
  const [raCardMetric, setRaCardMetric] = useState("totalActions");
  const [raViewTab, setRaViewTab] = useState("users"); // "users" | "branches"
  const [raSearch, setRaSearch] = useState("");
  const [raActiveOnly, setRaActiveOnly] = useState(false);

  const [hrCardMetric, setHrCardMetric] = useState("totalActions");
  const [hrViewTab, setHrViewTab] = useState("users"); // "users" | "branches"
  const [hrSearch, setHrSearch] = useState("");
  const [hrActiveOnly, setHrActiveOnly] = useState(false);

  // Loading, refresh, and export states
  const [activeTab, setActiveTab] = useState("summary"); // "summary" | "detailed"
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Backend API Data State
  const [reportData, setReportData] = useState(INITIAL_REPORT_DATA);

  useEffect(() => {
    selectedUserIdRef.current = selectedUserId;
  }, [selectedUserId]);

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

  useEffect(() => {
    if (roleIds) {
      const roleConfig = getRoleBasedRegionConfig();
      setDateType("Updated");
      fetchPostSaleUsersData({
        startDate: summaryStartAndEndDate?.[0] || selectedDates?.[0],
        endDate: summaryStartAndEndDate?.[1] || selectedDates?.[1],
        regionId: roleConfig.regionId,
        branchId: null,
        dateType: "Updated",
      });
    }
  }, [roleIds]);

  const fetchPostSaleUsersData = async (overrides = {}) => {
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const startDate =
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null;
    const endDate =
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null;
    const currentDateType =
      overrides.dateType !== undefined ? overrides.dateType : dateType;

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

      const resolvedUserIds = hasAllRegionsPermission
        ? []
        : activeUsers.map((su) => su.user_id);

      fetchPostSalesData({
        startDate: startDate,
        endDate: endDate,
        regionId: regionId,
        branchId: branchId,
        user_ids: resolvedUserIds,
        dateType: currentDateType,
      });
    } catch (error) {
      console.log("get post-sale users error", error);
      postSaleUsersRef.current = [];
      setPostSaleUsers([]);
      fetchPostSalesData({
        startDate: startDate,
        endDate: endDate,
        regionId: regionId,
        branchId: branchId,
        user_ids: hasAllRegionsPermission
          ? []
          : downlineUsers.map((su) => su.user_id),
        dateType: currentDateType,
      });
    }
  };

  const fetchPostSalesData = (overrides = {}) => {
    const activeDropdownList =
      postSaleUsersRef.current.length > 0
        ? postSaleUsersRef.current
        : postSaleUsers;
    const defaultUserIds = hasAllRegionsPermission
      ? []
      : activeDropdownList.map((su) => su.user_id);
    const activeSelected = selectedUserIdRef.current || selectedUserId || [];
    const resolvedUserIds =
      overrides.user_ids !== undefined
        ? overrides.user_ids
        : activeSelected.length >= 1
          ? activeSelected
          : defaultUserIds;

    getPostSalesData(
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      resolvedUserIds,
      overrides.dateType !== undefined ? overrides.dateType : dateType,
    );
  };

  const getPostSalesData = async (
    startDate,
    endDate,
    regionId,
    branchId,
    user_ids,
    currentDateType = dateType,
  ) => {
    setIsLoading(true);
    const payload = {
      from_date: startDate
        ? moment(startDate).format("YYYY-MM-DD")
        : selectedDates?.[0]
          ? moment(selectedDates[0]).format("YYYY-MM-DD")
          : undefined,
      to_date: endDate
        ? moment(endDate).format("YYYY-MM-DD")
        : selectedDates?.[1]
          ? moment(selectedDates[1]).format("YYYY-MM-DD")
          : undefined,
      date_type: currentDateType,
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      ...(user_ids && user_ids.length >= 1
        ? { user_ids: user_ids }
        : { user_ids: [] }),
    };

    try {
      const response = await getCustomersReportsCounts(payload);
      const apiData = response?.data?.data || response?.data || {};

      if (apiData) {
        setReportData({
          all_counts: Number(apiData.all_counts) || 0,
          form_completed: Number(apiData.form_completed) || 0,
          part_payment_collected: Number(apiData.part_payment) || 0,
          payment_verified: Number(apiData.payment_verified) || 0,
          payment_rejected: Number(apiData.payment_rejected) || 0,
          part_payment_verified: Number(apiData.part_payment_verified) || 0,
          student_verified: Number(apiData.student_verified) || 0,
          trainer_assigned: Number(apiData.trainer_assigned) || 0,
          trainer_rejected: Number(apiData.trainer_rejected) || 0,
          trainer_verified: Number(apiData.trainer_verified) || 0,
          trainer_approval_rejected:
            Number(apiData.trainer_approval_rejected) || 0,
          trainer_approved: Number(apiData.trainer_approved) || 0,
          class_scheduled: Number(apiData.class_scheduled) || 0,
          escalated: Number(apiData.escalated) || 0,
          hold: Number(apiData.hold) || 0,
          passedout_processed: Number(apiData.passedout_processed) || 0,
          course_completed: Number(apiData.course_completed) || 0,
          demo_completed: Number(apiData.demo_completed) || 0,
          videos_given: Number(apiData.videos_given) || 0,
          refunded: Number(apiData.refunded) || 0,
          others: Number(apiData.others) || 0,
          partially_closed: Number(apiData.partially_closed) || 0,
          discontinued: Number(apiData.discontinued) || 0,
          RA_counts: apiData.RA_counts || INITIAL_REPORT_DATA.RA_counts,
          HR_counts: apiData.HR_counts || INITIAL_REPORT_DATA.HR_counts,
        });
      }
    } catch (error) {
      console.log("get post-sales reports error", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to fetch post-sales report data";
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
    setDateType("Updated");
    prevSelectedUserIdRef.current = "[]";
    selectedUserIdRef.current = [];
    setSelectedUserId([]);

    if (roleConfig.regionId) {
      getBranchesData(roleConfig.regionId);
    } else {
      setFilterBranchOptions([]);
    }

    fetchPostSaleUsersData({
      startDate: DefaultStartDateAndEndDate[0],
      endDate: DefaultStartDateAndEndDate[1],
      regionId: roleConfig.regionId,
      branchId: null,
      dateType: "Updated",
    });
  };

  const handleSelectUser = async (e) => {
    const value = e.target.value;
    selectedUserIdRef.current = value;
    setSelectedUserId(value);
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
      fetchPostSaleUsersData();
    } else {
      fetchPostSalesData({ user_ids: value });
    }
  };

  const handleDateTypeChange = (newType) => {
    if (newType === dateType) return;
    setDateType(newType);
    fetchPostSalesData({ dateType: newType });
  };

  // ---------------------------------------------------------------------------
  // Derived Analytics: Overall Lifecycle + RA Team + HR Team
  // ---------------------------------------------------------------------------
  const postSaleAnalytics = useMemo(() => {
    const totalCustomers = Number(reportData.all_counts) || 0;
    const passedoutProcessed = Number(reportData.passedout_processed) || 0;

    const startDate = selectedDates?.[0] ? moment(selectedDates[0]) : null;
    const endDate = selectedDates?.[1] ? moment(selectedDates[1]) : null;
    const daysDiff =
      startDate && endDate && startDate.isValid() && endDate.isValid()
        ? Math.max(1, endDate.diff(startDate, "days") + 1)
        : 1;

    const totalCustomersDailyAvg = (totalCustomers / daysDiff).toFixed(1);
    const passedoutProcessedDailyAvg = (passedoutProcessed / daysDiff).toFixed(
      1,
    );

    const calcRate = (count) => {
      if (!totalCustomers || totalCustomers <= 0) return "0.0%";
      return `${((count / totalCustomers) * 100).toFixed(1)}%`;
    };

    return {
      totalCustomers,
      totalCustomersDailyAvg,
      passedoutProcessedDailyAvg,
      daysDiff,
      calcRate,
    };
  }, [reportData, selectedDates]);

  const raAnalytics = useMemo(
    () =>
      buildRoleTeamAnalytics(
        reportData.RA_counts,
        RA_METRICS,
        raCardMetric,
        selectedRegionId,
      ),
    [reportData.RA_counts, raCardMetric, selectedRegionId],
  );

  const hrAnalytics = useMemo(
    () =>
      buildRoleTeamAnalytics(
        reportData.HR_counts,
        HR_METRICS,
        hrCardMetric,
        selectedRegionId,
      ),
    [reportData.HR_counts, hrCardMetric, selectedRegionId],
  );

  const filteredRaUsers = useMemo(() => {
    const q = raSearch.trim().toLowerCase();
    return raAnalytics.users.filter((u) => {
      if (raActiveOnly && u.totalActions <= 0) return false;
      if (!q) return true;
      return (
        String(u.user_name || "")
          .toLowerCase()
          .includes(q) ||
        String(u.view_user_id || "")
          .toLowerCase()
          .includes(q) ||
        String(u.branch_name || "")
          .toLowerCase()
          .includes(q) ||
        String(u.region || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [raAnalytics.users, raSearch, raActiveOnly]);

  const filteredRaBranches = useMemo(() => {
    const q = raSearch.trim().toLowerCase();
    return raAnalytics.branches.filter((b) => {
      if (raActiveOnly && b.totalActions <= 0) return false;
      if (!q) return true;
      return (
        String(b.branch_name || "")
          .toLowerCase()
          .includes(q) ||
        String(b.region || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [raAnalytics.branches, raSearch, raActiveOnly]);

  const filteredHrUsers = useMemo(() => {
    const q = hrSearch.trim().toLowerCase();
    return hrAnalytics.users.filter((u) => {
      if (hrActiveOnly && u.totalActions <= 0) return false;
      if (!q) return true;
      return (
        String(u.user_name || "")
          .toLowerCase()
          .includes(q) ||
        String(u.view_user_id || "")
          .toLowerCase()
          .includes(q) ||
        String(u.branch_name || "")
          .toLowerCase()
          .includes(q) ||
        String(u.region || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [hrAnalytics.users, hrSearch, hrActiveOnly]);

  const filteredHrBranches = useMemo(() => {
    const q = hrSearch.trim().toLowerCase();
    return hrAnalytics.branches.filter((b) => {
      if (hrActiveOnly && b.totalActions <= 0) return false;
      if (!q) return true;
      return (
        String(b.branch_name || "")
          .toLowerCase()
          .includes(q) ||
        String(b.region || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [hrAnalytics.branches, hrSearch, hrActiveOnly]);

  const selectedRegionName = useMemo(() => {
    if (!selectedRegionId) return "";
    const found = regionOptions.find(
      (r) =>
        String(r.value || r.region_id || r.id) === String(selectedRegionId),
    );
    return (
      found?.label ||
      found?.region ||
      found?.name ||
      (selectedRegionId == 3 ? "Hub" : `Region ${selectedRegionId}`)
    );
  }, [selectedRegionId, regionOptions]);

  const selectedBranchName = useMemo(() => {
    if (!selectedBranchId) return "";
    const found = filterBranchOptions.find(
      (b) =>
        String(b.value || b.branch_id || b.id) === String(selectedBranchId),
    );
    return found?.label || found?.branch_name || found?.name || "";
  }, [selectedBranchId, filterBranchOptions]);

  // ---------------------------------------------------------------------------
  // Table Columns for RA & HR Ledgers
  // ---------------------------------------------------------------------------
  const raUserColumns = useMemo(() => {
    const metricCols = RA_METRICS.map((m) => ({
      title: m.shortLabel,
      dataIndex: m.key,
      key: m.key,
      width: m.colWidth || 140,
      align: "right",
      sorter: (a, b) => (a[m.key] || 0) - (b[m.key] || 0),
      render: (val) =>
        val > 0 ? (
          <span style={{ fontWeight: 700, color: m.color }}>
            {formatCount(val)}
          </span>
        ) : (
          <span style={{ color: "#cbd5e1" }}>–</span>
        ),
    }));

    return [
      {
        title: "#",
        key: "idx",
        width: 48,
        align: "center",
        fixed: "left",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>{idx + 1}</span>
        ),
      },
      {
        title: "RA Executive",
        key: "user_name",
        width: 210,
        fixed: "left",
        sorter: (a, b) => a.user_name.localeCompare(b.user_name),
        render: (_, r) => (
          <div>
            <div
              style={{ fontWeight: 700, color: "#0f172a", lineHeight: 1.25 }}
            >
              {r.user_name}
            </div>
            <div
              style={{
                fontSize: "10.5px",
                fontFamily: "monospace",
                fontWeight: 700,
                color: "#4f46e5",
              }}
            >
              {r.view_user_id}
            </div>
          </div>
        ),
      },
      {
        title: "Branch",
        dataIndex: "branch_name",
        key: "branch_name",
        width: 145,
        sorter: (a, b) => a.branch_name.localeCompare(b.branch_name),
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#334155" }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region",
        key: "region",
        width: 115,
        sorter: (a, b) => a.region.localeCompare(b.region),
        render: (val) => (
          <span style={{ color: "#64748b", fontWeight: 500 }}>{val}</span>
        ),
      },
      ...metricCols,
      {
        title: "TOTAL",
        dataIndex: "totalActions",
        key: "totalActions",
        width: 115,
        align: "right",
        fixed: "right",
        sorter: (a, b) => (a.totalActions || 0) - (b.totalActions || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: 800,
              color: val > 0 ? "#4f46e5" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
    ];
  }, []);

  const raBranchColumns = useMemo(() => {
    const metricCols = RA_METRICS.map((m) => ({
      title: m.shortLabel,
      dataIndex: m.key,
      key: m.key,
      width: m.colWidth || 140,
      align: "right",
      sorter: (a, b) => (a[m.key] || 0) - (b[m.key] || 0),
      render: (val) =>
        val > 0 ? (
          <span style={{ fontWeight: 700, color: m.color }}>
            {formatCount(val)}
          </span>
        ) : (
          <span style={{ color: "#cbd5e1" }}>–</span>
        ),
    }));

    return [
      {
        title: "#",
        key: "idx",
        width: 48,
        align: "center",
        fixed: "left",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>{idx + 1}</span>
        ),
      },
      {
        title: "Branch",
        dataIndex: "branch_name",
        key: "branch_name",
        width: 175,
        fixed: "left",
        sorter: (a, b) => a.branch_name.localeCompare(b.branch_name),
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#0f172a" }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region",
        key: "region",
        width: 120,
        sorter: (a, b) => a.region.localeCompare(b.region),
        render: (val) => (
          <span style={{ color: "#64748b", fontWeight: 500 }}>{val}</span>
        ),
      },
      {
        title: "RA Users",
        dataIndex: "userCount",
        key: "userCount",
        width: 125,
        align: "center",
        sorter: (a, b) => (a.userCount || 0) - (b.userCount || 0),
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#475569" }}>{val}</span>
        ),
      },
      ...metricCols,
      {
        title: "TOTAL",
        dataIndex: "totalActions",
        key: "totalActions",
        width: 115,
        align: "right",
        fixed: "right",
        sorter: (a, b) => (a.totalActions || 0) - (b.totalActions || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: 800,
              color: val > 0 ? "#4f46e5" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
    ];
  }, []);

  const hrUserColumns = useMemo(() => {
    const hrTotal = hrAnalytics.totals.totalActions || 0;
    return [
      {
        title: "#",
        key: "idx",
        width: 52,
        align: "center",
        fixed: "left",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>{idx + 1}</span>
        ),
      },
      {
        title: "HR Executive",
        key: "user_name",
        width: 230,
        fixed: "left",
        sorter: (a, b) => a.user_name.localeCompare(b.user_name),
        render: (_, r) => (
          <div>
            <div
              style={{ fontWeight: 700, color: "#0f172a", lineHeight: 1.25 }}
            >
              {r.user_name}
            </div>
            <div
              style={{
                fontSize: "10.5px",
                fontFamily: "monospace",
                fontWeight: 700,
                color: "#7c3aed",
              }}
            >
              {r.view_user_id}
            </div>
          </div>
        ),
      },
      {
        title: "Branch",
        dataIndex: "branch_name",
        key: "branch_name",
        width: 160,
        sorter: (a, b) => a.branch_name.localeCompare(b.branch_name),
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#334155" }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region",
        key: "region",
        width: 120,
        sorter: (a, b) => a.region.localeCompare(b.region),
        render: (val) => (
          <span style={{ color: "#64748b", fontWeight: 500 }}>{val}</span>
        ),
      },
      {
        title: "Trainer Assigned",
        dataIndex: "trainer_assigned",
        key: "trainer_assigned",
        width: 185,
        align: "right",
        sorter: (a, b) => (a.trainer_assigned || 0) - (b.trainer_assigned || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#4f46e5" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Trainer Re-Assigned",
        dataIndex: "trainer_reAssigned",
        key: "trainer_reAssigned",
        width: 205,
        align: "right",
        sorter: (a, b) =>
          (a.trainer_reAssigned || 0) - (b.trainer_reAssigned || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#d97706" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Total Allocations",
        dataIndex: "totalActions",
        key: "totalActions",
        width: 185,
        align: "right",
        sorter: (a, b) => (a.totalActions || 0) - (b.totalActions || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: 800,
              color: val > 0 ? "#7c3aed" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Share %",
        key: "share",
        width: 115,
        align: "center",
        render: (_, r) => {
          const pct =
            hrTotal > 0 ? ((r.totalActions / hrTotal) * 100).toFixed(1) : "0.0";
          return (
            <Tag
              style={{
                margin: 0,
                fontSize: "11px",
                fontWeight: 600,
                borderRadius: 999,
                color: r.totalActions > 0 ? "#7c3aed" : "#94a3b8",
                background: r.totalActions > 0 ? "#f5f3ff" : "#f8fafc",
                borderColor: r.totalActions > 0 ? "#ddd6fe" : "#e2e8f0",
              }}
            >
              {pct}%
            </Tag>
          );
        },
      },
    ];
  }, [hrAnalytics.totals.totalActions]);

  const hrBranchColumns = useMemo(() => {
    const hrTotal = hrAnalytics.totals.totalActions || 0;
    return [
      {
        title: "#",
        key: "idx",
        width: 52,
        align: "center",
        fixed: "left",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>{idx + 1}</span>
        ),
      },
      {
        title: "Branch",
        dataIndex: "branch_name",
        key: "branch_name",
        width: 190,
        fixed: "left",
        sorter: (a, b) => a.branch_name.localeCompare(b.branch_name),
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#0f172a" }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region",
        key: "region",
        width: 120,
        sorter: (a, b) => a.region.localeCompare(b.region),
        render: (val) => (
          <span style={{ color: "#64748b", fontWeight: 500 }}>{val}</span>
        ),
      },
      {
        title: "HR Coordinators",
        dataIndex: "userCount",
        key: "userCount",
        width: 170,
        align: "center",
        sorter: (a, b) => (a.userCount || 0) - (b.userCount || 0),
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#475569" }}>{val}</span>
        ),
      },
      {
        title: "Trainer Assigned",
        dataIndex: "trainer_assigned",
        key: "trainer_assigned",
        width: 185,
        align: "right",
        sorter: (a, b) => (a.trainer_assigned || 0) - (b.trainer_assigned || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#4f46e5" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Trainer Re-Assigned",
        dataIndex: "trainer_reAssigned",
        key: "trainer_reAssigned",
        width: 205,
        align: "right",
        sorter: (a, b) =>
          (a.trainer_reAssigned || 0) - (b.trainer_reAssigned || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#d97706" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Total Allocations",
        dataIndex: "totalActions",
        key: "totalActions",
        width: 185,
        align: "right",
        sorter: (a, b) => (a.totalActions || 0) - (b.totalActions || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: 800,
              color: val > 0 ? "#7c3aed" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Share %",
        key: "share",
        width: 115,
        align: "center",
        render: (_, r) => {
          const pct =
            hrTotal > 0 ? ((r.totalActions / hrTotal) * 100).toFixed(1) : "0.0";
          return (
            <Tag
              style={{
                margin: 0,
                fontSize: "11px",
                fontWeight: 600,
                borderRadius: 999,
                color: r.totalActions > 0 ? "#7c3aed" : "#94a3b8",
                background: r.totalActions > 0 ? "#f5f3ff" : "#f8fafc",
                borderColor: r.totalActions > 0 ? "#ddd6fe" : "#e2e8f0",
              }}
            >
              {pct}%
            </Tag>
          );
        },
      },
    ];
  }, [hrAnalytics.totals.totalActions]);

  // ---------------------------------------------------------------------------
  // PDF Export (Dedicated A4 Print Layout matching other reports)
  // ---------------------------------------------------------------------------
  const handleDownloadPDF = async () => {
    if (isLoading || !pdfExportRef.current) {
      CommonMessage("warning", "Please wait for report data to finish loading");
      return;
    }

    const toastKey = "postsales-summary-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Post-Sales PDF report...",
        key: toastKey,
        duration: 0,
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      if (document.fonts) {
        await document.fonts.ready;
      }

      const filename = `Post_Sales_Report_${getFormattedDateString(
        selectedDates[0],
        selectedDates[1],
      )}.pdf`;

      const exported = await exportReportPagesToPdf({
        rootEl: pdfExportRef.current,
        filename,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          message.loading({
            content: `Generating Post-Sales PDF (${curr}/${total})...`,
            key: toastKey,
            duration: 0,
          });
        },
      });

      if (!exported) {
        throw new Error("No PDF pages generated");
      }

      message.destroy(toastKey);
      CommonMessage(
        "success",
        "Post-Sales PDF report downloaded successfully!",
      );
    } catch (error) {
      message.destroy(toastKey);
      console.error("PDF Export Error:", error);
      CommonMessage("error", "Failed to generate PDF report");
    } finally {
      setIsExporting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Multi-Sheet Excel Report (.xlsx matching sibling reports)
  // ---------------------------------------------------------------------------
  const handleDownloadExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      // Sheet 1: Post-Sales Summary (Executive KPIs + RA/HR Totals)
      const summaryRows = [
        ["ACTE CRM — Post-Sales Operations & Team Performance Report"],
        [
          "Filter Period:",
          selectedDates?.[0]
            ? `${moment(selectedDates[0]).format("DD/MM/YYYY")} to ${moment(selectedDates[1]).format("DD/MM/YYYY")}`
            : "All Time",
        ],
        ["Cohort Basis:", `${dateType} Date`],
        ["Region:", selectedRegionName || "All Regions"],
        ["Branch:", selectedBranchName || "All Branches"],
        ["Generated At:", moment().format("YYYY-MM-DD HH:mm:ss")],
        [],
        ["1. POST-SALES EXECUTIVE KPIS"],
        ["Metric Name", "Volume Count", "Daily Average", "Progression Rate"],
        [
          dateType === "Joining"
            ? "Total Customers"
            : "Total Updated Customers",
          reportData.all_counts,
          `${postSaleAnalytics.totalCustomersDailyAvg} / day`,
          "100.0%",
        ],
        [
          "RA Total Updation",
          raAnalytics.totals.totalActions,
          `${(raAnalytics.totals.totalActions / postSaleAnalytics.daysDiff).toFixed(1)} / day`,
          "-",
        ],
        [
          "HR Total Updation",
          hrAnalytics.totals.totalActions,
          `${(hrAnalytics.totals.totalActions / postSaleAnalytics.daysDiff).toFixed(1)} / day`,
          "-",
        ],
        [
          "Passout Process Total",
          reportData.passedout_processed,
          `${postSaleAnalytics.passedoutProcessedDailyAvg} / day`,
          postSaleAnalytics.calcRate(reportData.passedout_processed),
        ],
      ];
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.aoa_to_sheet(summaryRows),
        "Post-Sales Summary",
      );

      // Sheet 2: RA Team Performance (Users)
      const raUserSheetRows = raAnalytics.users.map((u, idx) => {
        const row = {
          "S.No": idx + 1,
          "RA ID": u.view_user_id,
          "RA Name": u.user_name,
          Branch: u.branch_name,
          Region: u.region,
        };
        RA_METRICS.forEach((m) => {
          row[m.label] = u[m.key] || 0;
        });
        row["Total Actions"] = u.totalActions || 0;
        return row;
      });
      if (raUserSheetRows.length > 0) {
        const totRow = {
          "S.No": "",
          "RA ID": "TOTAL",
          "RA Name": `${raAnalytics.users.length} RA Executives`,
          Branch: "-",
          Region: "-",
        };
        RA_METRICS.forEach((m) => {
          totRow[m.label] = raAnalytics.totals[m.key] || 0;
        });
        totRow["Total Actions"] = raAnalytics.totals.totalActions || 0;
        raUserSheetRows.push(totRow);
      } else {
        raUserSheetRows.push({
          "S.No": 1,
          "RA ID": "-",
          "RA Name": "No RA data available",
          Branch: "-",
          Region: "-",
          "Total Actions": 0,
        });
      }
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(raUserSheetRows),
        "RA Team Performance",
      );

      // Sheet 3: RA Branch & Region
      const raBranchSheetRows = raAnalytics.branches.map((br, idx) => {
        const row = {
          "S.No": idx + 1,
          Branch: br.branch_name,
          Region: br.region,
          "RA Users": br.userCount,
        };
        RA_METRICS.forEach((m) => {
          row[m.label] = br[m.key] || 0;
        });
        row["Total Actions"] = br.totalActions || 0;
        return row;
      });
      if (raBranchSheetRows.length === 0) {
        raBranchSheetRows.push({
          "S.No": 1,
          Branch: "No branch data",
          Region: "-",
          "RA Users": 0,
          "Total Actions": 0,
        });
      }
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(raBranchSheetRows),
        "RA Branch & Region",
      );

      // Sheet 4: HR Trainer Coordination (Users)
      const hrGrandTotal = hrAnalytics.totals.totalActions || 0;
      const hrUserSheetRows = hrAnalytics.users.map((u, idx) => ({
        "S.No": idx + 1,
        "HR ID": u.view_user_id,
        "HR Name": u.user_name,
        Branch: u.branch_name,
        Region: u.region,
        "Trainer Assigned": u.trainer_assigned || 0,
        "Trainer Re-Assigned": u.trainer_reAssigned || 0,
        "Total Allocations": u.totalActions || 0,
        "Share (%)":
          hrGrandTotal > 0
            ? `${((u.totalActions / hrGrandTotal) * 100).toFixed(1)}%`
            : "0.0%",
      }));
      if (hrUserSheetRows.length > 0) {
        hrUserSheetRows.push({
          "S.No": "",
          "HR ID": "TOTAL",
          "HR Name": `${hrAnalytics.users.length} Coordinators`,
          Branch: "-",
          Region: "-",
          "Trainer Assigned": hrAnalytics.totals.trainer_assigned || 0,
          "Trainer Re-Assigned": hrAnalytics.totals.trainer_reAssigned || 0,
          "Total Allocations": hrGrandTotal,
          "Share (%)": hrGrandTotal > 0 ? "100.0%" : "0.0%",
        });
      } else {
        hrUserSheetRows.push({
          "S.No": 1,
          "HR ID": "-",
          "HR Name": "No HR data available",
          Branch: "-",
          Region: "-",
          "Trainer Assigned": 0,
          "Trainer Re-Assigned": 0,
          "Total Allocations": 0,
          "Share (%)": "0.0%",
        });
      }
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(hrUserSheetRows),
        "HR Trainer Coordination",
      );

      // Sheet 5: HR Branch & Region
      const hrBranchSheetRows = hrAnalytics.branches.map((br, idx) => ({
        "S.No": idx + 1,
        Branch: br.branch_name,
        Region: br.region,
        "HR Coordinators": br.userCount,
        "Trainer Assigned": br.trainer_assigned || 0,
        "Trainer Re-Assigned": br.trainer_reAssigned || 0,
        "Total Allocations": br.totalActions || 0,
        "Share (%)":
          hrGrandTotal > 0
            ? `${((br.totalActions / hrGrandTotal) * 100).toFixed(1)}%`
            : "0.0%",
      }));
      if (hrBranchSheetRows.length === 0) {
        hrBranchSheetRows.push({
          "S.No": 1,
          Branch: "No branch data",
          Region: "-",
          "HR Coordinators": 0,
          "Trainer Assigned": 0,
          "Trainer Re-Assigned": 0,
          "Total Allocations": 0,
          "Share (%)": "0.0%",
        });
      }
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(hrBranchSheetRows),
        "HR Branch & Region",
      );

      const dateStr = getFormattedDateString(
        selectedDates[0],
        selectedDates[1],
      );
      XLSX.writeFile(wb, `Post_Sales_Report_${dateStr}.xlsx`);
      CommonMessage("success", "Post-Sales Excel report downloaded!");
    } catch (error) {
      console.error("Excel export error:", error);
      CommonMessage(
        "error",
        "Failed to export Excel report. Please try again.",
      );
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
              Formatted executive A4 report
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

  const renderExpandButton = ({ expanded, onExpand, record, hasChildren }) =>
    hasChildren ? (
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

  const hrReAssignRate =
    hrAnalytics.totals.totalActions > 0
      ? (
          (hrAnalytics.totals.trainer_reAssigned /
            hrAnalytics.totals.totalActions) *
          100
        ).toFixed(1)
      : "0.0";

  const handleSwitchTab = (nextTab, updatedFilters = null) => {
    if (nextTab === "summary" && updatedFilters) {
      const nextDates =
        Array.isArray(updatedFilters.selectedDates) &&
        updatedFilters.selectedDates.length === 2
          ? updatedFilters.selectedDates
          : selectedDates;
      const nextDateType =
        updatedFilters.dateType !== undefined
          ? updatedFilters.dateType
          : dateType;
      const nextRegionId =
        updatedFilters.selectedRegionId !== undefined
          ? updatedFilters.selectedRegionId
          : selectedRegionId;
      const nextBranchId =
        updatedFilters.selectedBranchId !== undefined
          ? updatedFilters.selectedBranchId
          : selectedBranchId;
      const nextUsers =
        updatedFilters.selectedUsers !== undefined
          ? updatedFilters.selectedUsers
          : selectedUserId;

      if (updatedFilters.selectedDates) setSelectedDates(nextDates);
      if (updatedFilters.dateType !== undefined) setDateType(nextDateType);
      if (updatedFilters.selectedRegionId !== undefined) {
        setSelectedRegionId(nextRegionId);
        if (nextRegionId) {
          getBranchesData(nextRegionId);
        } else {
          setFilterBranchOptions([]);
        }
      }
      if (updatedFilters.selectedBranchId !== undefined) {
        setSelectedBranchId(nextBranchId);
      }
      if (updatedFilters.selectedUsers !== undefined) {
        selectedUserIdRef.current = nextUsers;
        prevSelectedUserIdRef.current = JSON.stringify(nextUsers || []);
        setSelectedUserId(nextUsers);
      }

      fetchPostSalesData({
        startDate: nextDates?.[0],
        endDate: nextDates?.[1],
        regionId: nextRegionId,
        branchId: nextBranchId,
        dateType: nextDateType,
        user_ids:
          nextUsers && nextUsers.length >= 1
            ? nextUsers
            : hasAllRegionsPermission
              ? []
              : undefined,
      });
    }
    setActiveTab(nextTab);
  };

  if (activeTab === "detailed") {
    return (
      <PostSalesDetailsReport
        onBack={onBack}
        onSwitchTab={handleSwitchTab}
        summaryStartAndEndDate={selectedDates}
        roleIds={roleIds}
        initialDateType={dateType}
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
      <div className="presales_header_card">
        <div className="presales_header_left">
          {onBack && (
            <Tooltip placement="top" title="Back to Summary">
              <Button onClick={onBack} className="wcd-back-btn">
                <FiArrowLeft size={16} />
              </Button>
            </Tooltip>
          )}
          <div className="postsales_header_icon_box">
            <HiOutlineClipboardDocumentCheck />
          </div>
          <div>
            <h1 className="presales_header_title">Post-Sales Report</h1>
            <p className="presales_header_subtitle">
              End-to-end customer lifecycle, RA customer progression, HR trainer
              allocations, and retention monitoring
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

      {/* Main View Tabs (Summary vs Detailed) */}
      <div className="accounts_main_tabs_bar">
        <button
          type="button"
          className={`accounts_main_tab_btn ${activeTab === "summary" ? "active" : ""}`}
          onClick={() => setActiveTab("summary")}
        >
          <FiBarChart2 size={15} />
          <span>Summary</span>
        </button>
        <button
          type="button"
          className={`accounts_main_tab_btn ${activeTab === "detailed" ? "active" : ""}`}
          onClick={() => setActiveTab("detailed")}
        >
          <FiFileText size={15} />
          <span>Detailed</span>
        </button>
      </div>

      {/* ====================================================================
          2. Filters Row (Cohort Basis, Date Range, Region, Branch, User)
          ==================================================================== */}
      <Row gutter={[12, 8]} style={{ marginTop: "0px" }}>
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

            <Col flex="1 1 240px" style={{ maxWidth: 290 }}>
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
                  fetchPostSalesData({
                    startDate: dates?.[0],
                    endDate: dates?.[1],
                  });
                }}
              />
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
                    onChange={(e) => {
                      const value = e.target.value;
                      setSelectedRegionId(value);
                      setSelectedBranchId(null);
                      prevSelectedUserIdRef.current = "[]";
                      selectedUserIdRef.current = [];
                      setSelectedUserId([]);
                      fetchPostSaleUsersData({
                        regionId: value,
                        branchId: null,
                      });
                      if (value) {
                        getBranchesData(value);
                      } else {
                        setFilterBranchOptions([]);
                      }
                    }}
                    value={selectedRegionId}
                    disableClearable={isRegionDisabled ? true : false}
                    disabled={isRegionDisabled}
                  />
                </Col>

                <Col flex="1 1 150px" style={{ maxWidth: 195 }}>
                  <CommonSelectField
                    height="33px"
                    label="Select Branch"
                    labelMarginTop="0px"
                    labelFontSize="11px"
                    options={filterBranchOptions}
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
                    value={selectedBranchId}
                    disableClearable={false}
                    disabled={selectedRegionId == 3 ? true : false}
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

      <Divider className="customer_statusupdate_divider" />

      {/* ====================================================================
          3. Live Content or Skeleton Loader
          ==================================================================== */}
      {isLoading ? (
        <PostSalesReportSkeleton />
      ) : (
        <div className="presales_printable_content">
          {/* SECTION 1: Post-Sales Executive Summary */}
          <div className="presales_section_header" style={{ marginTop: 6 }}>
            <h2 className="presales_section_title">
              <HiOutlineClipboardDocumentCheck
                style={{ color: "#4f46e5" }}
                size={20}
              />{" "}
              Post-Sales Executive Summary
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#eef2ff", color: "#4f46e5" }}
            >
              Operations & Retention KPIs
            </span>
          </div>

          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_indigo">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">
                      {dateType === "Joining"
                        ? "Total Customers"
                        : "Total Updated Customers"}
                    </p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5" }}
                    >
                      {formatCount(reportData.all_counts)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiUsers size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <HiOutlineSparkles size={13} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      {postSaleAnalytics.totalCustomersDailyAvg}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">customers / day</span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_sky">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">RA Total Updation</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#0284c7" }}
                    >
                      {formatCount(raAnalytics.totals.totalActions)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiUserCheck size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiTrendingUp size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      {(
                        raAnalytics.totals.totalActions /
                        postSaleAnalytics.daysDiff
                      ).toFixed(1)}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">updates / day</span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_emerald">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">HR Total Updation</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669" }}
                    >
                      {formatCount(hrAnalytics.totals.totalActions)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiRepeat size={18} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiActivity size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      {(
                        hrAnalytics.totals.totalActions /
                        postSaleAnalytics.daysDiff
                      ).toFixed(1)}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">updates / day</span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_amber">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Passout Process Total</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#d97706" }}
                    >
                      {formatCount(reportData.passedout_processed)}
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
                      {postSaleAnalytics.passedoutProcessedDailyAvg}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">passouts / day</span>
                </div>
              </div>
            </Col>
          </Row>

          {/* SECTION 2: RA Team Performance & Customer Track Analytics (RA_counts) */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <FiUserCheck style={{ color: "#0284c7" }} size={19} /> RA Team
              Customer Progression & Regional Distribution
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#e0f2fe", color: "#0369a1" }}
            >
              Role 4 · {formatCount(raAnalytics.totals.totalActions)} Tracked
              Updates
            </span>
          </div>

          {/* 3A. Overall RA KPI Pill Strip & Metric Selector for Cards */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginBottom: 12,
              background: "#f8fafc",
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid #e2e8f0",
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                alignItems: "center",
              }}
            >
              <button
                type="button"
                className={`accounts_details_subtab_btn ${raCardMetric === "totalActions" ? "active" : ""}`}
                style={{ padding: "4px 10px", fontSize: "11.5px" }}
                onClick={() => setRaCardMetric("totalActions")}
              >
                All Milestones ({formatCount(raAnalytics.totals.totalActions)})
              </button>
              {RA_METRICS.map((m) => (
                <button
                  key={`ra-pill-${m.key}`}
                  type="button"
                  className={`accounts_details_subtab_btn ${raCardMetric === m.key ? "active" : ""}`}
                  style={{
                    padding: "4px 10px",
                    fontSize: "11.5px",
                    color: m.color,
                    ...(raCardMetric === m.key
                      ? {
                          backgroundColor: `${m.color}18`,
                          border: `1px solid ${m.color}`,
                        }
                      : {}),
                  }}
                  onClick={() => setRaCardMetric(m.key)}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      backgroundColor: m.color,
                      display: "inline-block",
                    }}
                  />
                  <span>
                    {m.shortLabel} ({formatCount(raAnalytics.totals[m.key])})
                  </span>
                </button>
              ))}
            </div>
          </div>

          <RoleRegionalCardsGrid
            cards={raAnalytics.cards}
            unitLabel="Updates"
          />

          {/* 3B. RA Detailed Ledger Table */}
          <div
            className="accounts_details_ledger_card"
            style={{ marginBottom: 26 }}
          >
            <div
              className="accounts_details_toolbar"
              style={{
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div className="accounts_details_subtabs">
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${raViewTab === "users" ? "active" : ""}`}
                  onClick={() => setRaViewTab("users")}
                >
                  <FiUsers size={14} />
                  <span>RA Executives</span>
                  <span className="accounts_details_count_pill">
                    {filteredRaUsers.length}
                  </span>
                </button>
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${raViewTab === "branches" ? "active" : ""}`}
                  onClick={() => setRaViewTab("branches")}
                >
                  <FiLayers size={14} />
                  <span>Branch Summary</span>
                  <span className="accounts_details_count_pill">
                    {filteredRaBranches.length}
                  </span>
                </button>
              </div>

              <div
                className="accounts_details_toolbar_right"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${raActiveOnly ? "active" : ""}`}
                  style={{ padding: "5px 11px", fontSize: "11.5px" }}
                  onClick={() => setRaActiveOnly((p) => !p)}
                >
                  <FiCheckCircle size={13} />
                  <span>Active Only</span>
                </button>
                <Input
                  allowClear
                  size="small"
                  prefix={<FiSearch style={{ color: "#94a3b8" }} />}
                  placeholder="Search RA name, ID or branch..."
                  value={raSearch}
                  onChange={(e) => setRaSearch(e.target.value)}
                  style={{ width: 230, borderRadius: 8 }}
                />
              </div>
            </div>

            {raViewTab === "users" ? (
              <CommonTable
                className="accounts_details_table"
                rowKey="key"
                checkBox="false"
                floatingScrollOnPageScroll={true}
                columns={raUserColumns}
                dataSource={filteredRaUsers}
                limit={15}
                pageSizeOptions={["10", "15", "30", "50"]}
                showTotal={(total) => `Showing ${total} RA Executives`}
                scroll={{
                  x: raUserColumns.reduce((s, c) => s + (c.width || 110), 0),
                }}
                summary={() => (
                  <Table.Summary>
                    <Table.Summary.Row>
                      <Table.Summary.Cell index={0} align="center">
                        Σ
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={1} colSpan={3}>
                        GRAND TOTAL ({filteredRaUsers.length} RA Executives)
                      </Table.Summary.Cell>
                      {RA_METRICS.map((m, mIdx) => {
                        const sumVal = filteredRaUsers.reduce(
                          (s, r) => s + (r[m.key] || 0),
                          0,
                        );
                        return (
                          <Table.Summary.Cell
                            key={`ra-u-tot-${m.key}`}
                            index={4 + mIdx}
                            align="right"
                          >
                            <span
                              style={{
                                color: sumVal > 0 ? m.color : "#94a3b8",
                              }}
                            >
                              {sumVal > 0 ? formatCount(sumVal) : "–"}
                            </span>
                          </Table.Summary.Cell>
                        );
                      })}
                      <Table.Summary.Cell
                        index={4 + RA_METRICS.length}
                        align="right"
                      >
                        <span style={{ fontWeight: 800, color: "#4f46e5" }}>
                          {formatCount(
                            filteredRaUsers.reduce(
                              (s, r) => s + (r.totalActions || 0),
                              0,
                            ),
                          )}
                        </span>
                      </Table.Summary.Cell>
                    </Table.Summary.Row>
                  </Table.Summary>
                )}
              />
            ) : (
              <CommonTable
                className="accounts_details_table"
                rowKey="key"
                checkBox="false"
                disableLocalPagination={true}
                floatingScrollOnPageScroll={true}
                columns={raBranchColumns}
                dataSource={filteredRaBranches}
                scroll={{
                  x: raBranchColumns.reduce((s, c) => s + (c.width || 110), 42),
                }}
                expandable={{
                  columnWidth: 42,
                  rowExpandable: (r) => (r.users?.length || 0) > 0,
                  expandIcon: ({ expanded, onExpand, record }) =>
                    renderExpandButton({
                      expanded,
                      onExpand,
                      record,
                      hasChildren: (record.users?.length || 0) > 0,
                    }),
                  expandedRowRender: (br) => (
                    <div
                      style={{
                        padding: "10px 14px 12px 32px",
                        background: "#f8fafc",
                        borderTop: "1px solid #e2e8f0",
                      }}
                    >
                      <CommonTable
                        className="accounts_details_table accounts_nested_table"
                        rowKey="key"
                        size="small"
                        checkBox="false"
                        sticky={false}
                        disableLocalPagination={true}
                        dataSource={br.users}
                        columns={raUserColumns.filter(
                          (c) => c.key !== "branch_name" && c.key !== "region",
                        )}
                        scroll={{ x: "max-content" }}
                      />
                    </div>
                  ),
                }}
                summary={() => (
                  <Table.Summary>
                    <Table.Summary.Row>
                      <Table.Summary.Cell index={0} />
                      <Table.Summary.Cell index={1} align="center">
                        Σ
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={2} colSpan={2}>
                        ALL BRANCHES ({filteredRaBranches.length})
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={4} align="center">
                        {filteredRaBranches.reduce(
                          (s, b) => s + (b.userCount || 0),
                          0,
                        )}
                      </Table.Summary.Cell>
                      {RA_METRICS.map((m, mIdx) => {
                        const sumVal = filteredRaBranches.reduce(
                          (s, b) => s + (b[m.key] || 0),
                          0,
                        );
                        return (
                          <Table.Summary.Cell
                            key={`ra-b-tot-${m.key}`}
                            index={5 + mIdx}
                            align="right"
                          >
                            <span
                              style={{
                                color: sumVal > 0 ? m.color : "#94a3b8",
                              }}
                            >
                              {sumVal > 0 ? formatCount(sumVal) : "–"}
                            </span>
                          </Table.Summary.Cell>
                        );
                      })}
                      <Table.Summary.Cell
                        index={5 + RA_METRICS.length}
                        align="right"
                      >
                        <span style={{ fontWeight: 800, color: "#4f46e5" }}>
                          {formatCount(
                            filteredRaBranches.reduce(
                              (s, b) => s + (b.totalActions || 0),
                              0,
                            ),
                          )}
                        </span>
                      </Table.Summary.Cell>
                    </Table.Summary.Row>
                  </Table.Summary>
                )}
              />
            )}
          </div>

          {/* SECTION 4: HR Trainer Coordination Analytics (HR_counts) */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <FiRepeat style={{ color: "#7c3aed" }} size={19} /> HR Trainer
              Coordination & Allocation Distribution
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#f5f3ff", color: "#6d28d9" }}
            >
              Role 5 · {formatCount(hrAnalytics.totals.totalActions)} Trainer
              Allocations
            </span>
          </div>

          {/* 4A. HR Metric Selector Bar + Overall KPI Summary */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              marginBottom: 12,
              background: "#f8fafc",
              padding: "10px 12px",
              borderRadius: 10,
              border: "1px solid #e2e8f0",
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                alignItems: "center",
              }}
            >
              <button
                type="button"
                className={`accounts_details_subtab_btn ${hrCardMetric === "totalActions" ? "active" : ""}`}
                style={{ padding: "4px 12px", fontSize: "11.5px" }}
                onClick={() => setHrCardMetric("totalActions")}
              >
                All Allocations ({formatCount(hrAnalytics.totals.totalActions)})
              </button>
              {HR_METRICS.map((m) => (
                <button
                  key={`hr-pill-${m.key}`}
                  type="button"
                  className={`accounts_details_subtab_btn ${hrCardMetric === m.key ? "active" : ""}`}
                  style={{
                    padding: "4px 12px",
                    fontSize: "11.5px",
                    color: m.color,
                    ...(hrCardMetric === m.key
                      ? {
                          backgroundColor: `${m.color}18`,
                          border: `1px solid ${m.color}`,
                        }
                      : {}),
                  }}
                  onClick={() => setHrCardMetric(m.key)}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      backgroundColor: m.color,
                      display: "inline-block",
                    }}
                  />
                  <span>
                    {m.label} ({formatCount(hrAnalytics.totals[m.key])})
                  </span>
                </button>
              ))}
            </div>

            <Tag
              style={{
                margin: 0,
                fontSize: "11.5px",
                fontWeight: 700,
                borderRadius: 999,
                padding: "2px 10px",
                color: "#7c3aed",
                background: "#f5f3ff",
                borderColor: "#ddd6fe",
              }}
            >
              Re-Assign Rate: {hrReAssignRate}%
            </Tag>
          </div>

          <RoleRegionalCardsGrid
            cards={hrAnalytics.cards}
            unitLabel="Allocations"
          />

          {/* 4B. HR Detailed Ledger Table */}
          <div className="accounts_details_ledger_card">
            <div
              className="accounts_details_toolbar"
              style={{
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div className="accounts_details_subtabs">
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${hrViewTab === "users" ? "active" : ""}`}
                  onClick={() => setHrViewTab("users")}
                >
                  <FiUsers size={14} />
                  <span>HR Coordinators</span>
                  <span className="accounts_details_count_pill">
                    {filteredHrUsers.length}
                  </span>
                </button>
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${hrViewTab === "branches" ? "active" : ""}`}
                  onClick={() => setHrViewTab("branches")}
                >
                  <FiLayers size={14} />
                  <span>Branch Summary</span>
                  <span className="accounts_details_count_pill">
                    {filteredHrBranches.length}
                  </span>
                </button>
              </div>

              <div
                className="accounts_details_toolbar_right"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${hrActiveOnly ? "active" : ""}`}
                  style={{ padding: "5px 11px", fontSize: "11.5px" }}
                  onClick={() => setHrActiveOnly((p) => !p)}
                >
                  <FiCheckCircle size={13} />
                  <span>Active Only</span>
                </button>
                <Input
                  allowClear
                  size="small"
                  prefix={<FiSearch style={{ color: "#94a3b8" }} />}
                  placeholder="Search HR name, ID or branch..."
                  value={hrSearch}
                  onChange={(e) => setHrSearch(e.target.value)}
                  style={{ width: 230, borderRadius: 8 }}
                />
              </div>
            </div>

            {hrViewTab === "users" ? (
              <CommonTable
                className="accounts_details_table"
                rowKey="key"
                checkBox="false"
                floatingScrollOnPageScroll={true}
                columns={hrUserColumns}
                dataSource={filteredHrUsers}
                limit={15}
                pageSizeOptions={["10", "15", "30", "50"]}
                showTotal={(total) => `Showing ${total} HR Coordinators`}
                scroll={{
                  x: hrUserColumns.reduce((s, c) => s + (c.width || 120), 0),
                }}
                summary={() => {
                  const sumAssigned = filteredHrUsers.reduce(
                    (s, r) => s + (r.trainer_assigned || 0),
                    0,
                  );
                  const sumReAssigned = filteredHrUsers.reduce(
                    (s, r) => s + (r.trainer_reAssigned || 0),
                    0,
                  );
                  const sumTotal = filteredHrUsers.reduce(
                    (s, r) => s + (r.totalActions || 0),
                    0,
                  );
                  return (
                    <Table.Summary>
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} align="center">
                          Σ
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={1} colSpan={3}>
                          GRAND TOTAL ({filteredHrUsers.length} Coordinators)
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={4} align="right">
                          <span style={{ color: "#4f46e5" }}>
                            {formatCount(sumAssigned)}
                          </span>
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={5} align="right">
                          <span style={{ color: "#d97706" }}>
                            {formatCount(sumReAssigned)}
                          </span>
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={6} align="right">
                          <span style={{ fontWeight: 800, color: "#7c3aed" }}>
                            {formatCount(sumTotal)}
                          </span>
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={7} align="center">
                          {sumTotal > 0 ? "100.0%" : "0.0%"}
                        </Table.Summary.Cell>
                      </Table.Summary.Row>
                    </Table.Summary>
                  );
                }}
              />
            ) : (
              <CommonTable
                className="accounts_details_table"
                rowKey="key"
                checkBox="false"
                disableLocalPagination={true}
                floatingScrollOnPageScroll={true}
                columns={hrBranchColumns}
                dataSource={filteredHrBranches}
                scroll={{
                  x: hrBranchColumns.reduce((s, c) => s + (c.width || 120), 42),
                }}
                expandable={{
                  columnWidth: 42,
                  rowExpandable: (r) => (r.users?.length || 0) > 0,
                  expandIcon: ({ expanded, onExpand, record }) =>
                    renderExpandButton({
                      expanded,
                      onExpand,
                      record,
                      hasChildren: (record.users?.length || 0) > 0,
                    }),
                  expandedRowRender: (br) => (
                    <div
                      style={{
                        padding: "10px 14px 12px 32px",
                        background: "#f8fafc",
                        borderTop: "1px solid #e2e8f0",
                      }}
                    >
                      <CommonTable
                        className="accounts_details_table accounts_nested_table"
                        rowKey="key"
                        size="small"
                        checkBox="false"
                        sticky={false}
                        disableLocalPagination={true}
                        dataSource={br.users}
                        columns={hrUserColumns.filter(
                          (c) => c.key !== "branch_name" && c.key !== "region",
                        )}
                        scroll={{ x: "max-content" }}
                      />
                    </div>
                  ),
                }}
                summary={() => {
                  const sumAssigned = filteredHrBranches.reduce(
                    (s, b) => s + (b.trainer_assigned || 0),
                    0,
                  );
                  const sumReAssigned = filteredHrBranches.reduce(
                    (s, b) => s + (b.trainer_reAssigned || 0),
                    0,
                  );
                  const sumTotal = filteredHrBranches.reduce(
                    (s, b) => s + (b.totalActions || 0),
                    0,
                  );
                  return (
                    <Table.Summary>
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} />
                        <Table.Summary.Cell index={1} align="center">
                          Σ
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={2} colSpan={2}>
                          ALL BRANCHES ({filteredHrBranches.length})
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={4} align="center">
                          {filteredHrBranches.reduce(
                            (s, b) => s + (b.userCount || 0),
                            0,
                          )}
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={5} align="right">
                          <span style={{ color: "#4f46e5" }}>
                            {formatCount(sumAssigned)}
                          </span>
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={6} align="right">
                          <span style={{ color: "#d97706" }}>
                            {formatCount(sumReAssigned)}
                          </span>
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={7} align="right">
                          <span style={{ fontWeight: 800, color: "#7c3aed" }}>
                            {formatCount(sumTotal)}
                          </span>
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={8} align="center">
                          {sumTotal > 0 ? "100.0%" : "0.0%"}
                        </Table.Summary.Cell>
                      </Table.Summary.Row>
                    </Table.Summary>
                  );
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* Off-Screen Structured A4 PDF Export Pages */}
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
        }}
      >
        {isExporting && (
          <PostSalesPdfExportTemplate
            reportData={reportData}
            postSaleAnalytics={postSaleAnalytics}
            raAnalytics={raAnalytics}
            hrAnalytics={hrAnalytics}
            selectedDates={selectedDates}
            dateType={dateType}
            selectedRegionName={selectedRegionName}
            selectedBranchName={selectedBranchName}
          />
        )}
      </div>
    </div>
  );
}
