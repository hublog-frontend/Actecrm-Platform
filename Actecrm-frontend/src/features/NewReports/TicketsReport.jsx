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
  Input,
  message,
} from "antd";
import { RedoOutlined } from "@ant-design/icons";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import { getTicketsReportsCounts } from "../ApiService/action";
import * as XLSX from "xlsx";
import {
  FiArrowLeft,
  FiBarChart2,
  FiDownload,
  FiFileText,
  FiTable,
  FiTrendingUp,
  FiCheckCircle,
  FiClock,
  FiAlertTriangle,
  FiUserCheck,
  FiPauseCircle,
  FiUsers,
  FiTag,
  FiSearch,
} from "react-icons/fi";
import { IoTicketOutline } from "react-icons/io5";
import { HiOutlineSparkles } from "react-icons/hi2";
import {
  getThisMonthDateRange,
  getFormattedDateString,
} from "../Common/Validation";
import { CommonMessage } from "../Common/CommonMessage";
import moment from "moment";
import { exportReportPagesToPdf } from "./pdfExportHelper";
import TicketsDetailsReport from "./TicketsDetailsReport";

const INITIAL_TICKETS_DATA = {
  statusCount: [],
  closed_ticket_counts: [],
  categoryCount: [],
};

/**
 * Off-screen A4 Executive PDF Export Template for Tickets Summary Report
 */
function TicketsPdfExportTemplate({ metrics, statusItems, categoryItems, requesterItems, selectedDates }) {
  const formatCount = (val) =>
    Math.round(Number(val) || 0).toLocaleString("en-IN");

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
    padding: "30px 36px",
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

  const renderPageHeader = (title, subtitle, isHero = false) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        borderBottom: isHero ? "2.5px solid #e11d48" : "2px solid #e11d48",
        paddingBottom: isHero ? 12 : 9,
        marginBottom: isHero ? 14 : 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <img
          src="/crm.png"
          alt="ACTE CRM"
          style={{
            height: isHero ? 36 : 30,
            width: "auto",
            objectFit: "contain",
          }}
        />
        <div>
          {!isHero && (
            <div
              style={{
                fontSize: 9,
                fontWeight: 700,
                color: "#e11d48",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              ACTE CRM TICKETS ANALYTICS REPORT
            </div>
          )}
          <div
            style={{
              fontSize: isHero ? 19 : 14,
              fontWeight: 800,
              color: "#0f172a",
              letterSpacing: "-0.01em",
              lineHeight: 1.2,
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>
            {subtitle}
          </div>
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
        <div>
          Period: <strong style={{ color: "#0f172a" }}>{dateRangeDisplay}</strong>
        </div>
        <div>
          Generated:{" "}
          <strong style={{ color: "#0f172a" }}>
            {moment().format("DD MMM YYYY, HH:mm")}
          </strong>
        </div>
      </div>
    </div>
  );

  const renderPageFooter = (pageNum, totalPages) => (
    <div
      style={{
        borderTop: "1px solid #e2e8f0",
        paddingTop: 8,
        display: "flex",
        justifyContent: "space-between",
        fontSize: 9,
        color: "#64748b",
      }}
    >
      <span>ACTE Technologies CRM — Support & Escalations Summary</span>
      <span>
        Page {pageNum} of {totalPages}
      </span>
    </div>
  );

  const coreKpiRows = [
    {
      label: "Total Tickets Raised",
      value: formatCount(metrics.totalTickets),
      detail: `Daily Avg: ${metrics.dailyAvg} / day`,
    },
    {
      label: "Tickets Closed (Period Total)",
      value: formatCount(metrics.closedInPeriod),
      detail: `${metrics.resolutionRate}% cohort resolution (${formatCount(metrics.closedInCohort)} closed from cohort)`,
    },
    {
      label: "Active Queue (Open Pipeline)",
      value: formatCount(metrics.activePipelineCount),
      detail: `${metrics.activeRate}% of total (Hold, Assigned, Awaiting, Close Req.)`,
    },
    {
      label: "Overdue SLA Tickets",
      value: formatCount(metrics.overdue),
      detail: `${metrics.overdueRate}% of total tickets`,
    },
  ];

  return (
    <div>
      <div className="accounts_pdf_page" style={PAGE_STYLE}>
        <div>
          {renderPageHeader(
            "Tickets Analytics & Resolution Summary",
            "Status Pipeline, Requester Origin & Category Distribution",
            true,
          )}

          {/* KPI Summary Table */}
          <div
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              color: "#0f172a",
              marginBottom: 6,
            }}
          >
            1. Core Ticket Metrics Overview
          </div>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 10,
              marginBottom: 14,
            }}
          >
            <thead>
              <tr style={{ background: "#881337", color: "#fff" }}>
                <th style={{ padding: "6px 10px", textAlign: "left" }}>
                  Metric
                </th>
                <th style={{ padding: "6px 10px", textAlign: "right" }}>
                  Count
                </th>
                <th style={{ padding: "6px 10px", textAlign: "left" }}>
                  Benchmark / Detail
                </th>
              </tr>
            </thead>
            <tbody>
              {coreKpiRows.map((row, idx) => (
                <tr
                  key={row.label}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#fff1f2",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <td style={{ padding: "6px 10px", fontWeight: 600 }}>
                    {row.label}
                  </td>
                  <td
                    style={{
                      padding: "6px 10px",
                      textAlign: "right",
                      fontWeight: 700,
                    }}
                  >
                    {row.value}
                  </td>
                  <td style={{ padding: "6px 10px", color: "#475569" }}>
                    {row.detail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Status Pipeline + Requesters side by side */}
          <div style={{ display: "flex", gap: 14, marginBottom: 14 }}>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: "#0f172a",
                  marginBottom: 6,
                }}
              >
                2. Status Pipeline Breakdown
              </div>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 10,
                }}
              >
                <thead>
                  <tr style={{ background: "#0f172a", color: "#fff" }}>
                    <th style={{ padding: "5px 8px", textAlign: "left" }}>
                      Status
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      Count
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      Share
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {statusItems.map((st, idx) => (
                    <tr
                      key={st.key}
                      style={{
                        background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                        borderBottom: "1px solid #e2e8f0",
                      }}
                    >
                      <td style={{ padding: "5px 8px", fontWeight: 600 }}>
                        {st.label}
                      </td>
                      <td
                        style={{
                          padding: "5px 8px",
                          textAlign: "right",
                          fontWeight: 700,
                        }}
                      >
                        {formatCount(st.count)}
                      </td>
                      <td style={{ padding: "5px 8px", textAlign: "right" }}>
                        {st.percent}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: "#0f172a",
                  marginBottom: 6,
                }}
              >
                3. Raised By Breakdown
              </div>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 10,
                }}
              >
                <thead>
                  <tr style={{ background: "#0f172a", color: "#fff" }}>
                    <th style={{ padding: "5px 8px", textAlign: "left" }}>
                      Requester
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      Tickets
                    </th>
                    <th style={{ padding: "5px 8px", textAlign: "right" }}>
                      Share
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {requesterItems.map((req, idx) => (
                    <tr
                      key={req.key}
                      style={{
                        background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                        borderBottom: "1px solid #e2e8f0",
                      }}
                    >
                      <td style={{ padding: "5px 8px", fontWeight: 600 }}>
                        {req.label}
                      </td>
                      <td
                        style={{
                          padding: "5px 8px",
                          textAlign: "right",
                          fontWeight: 700,
                        }}
                      >
                        {formatCount(req.count)}
                      </td>
                      <td style={{ padding: "5px 8px", textAlign: "right" }}>
                        {req.percent}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Categories Table */}
          <div
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              color: "#0f172a",
              marginBottom: 6,
            }}
          >
            4. Category Distribution ({categoryItems.length} Categories)
          </div>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 9.5,
            }}
          >
            <thead>
              <tr style={{ background: "#4f46e5", color: "#fff" }}>
                <th style={{ padding: "5px 8px", textAlign: "center", width: 40 }}>
                  #
                </th>
                <th style={{ padding: "5px 8px", textAlign: "left" }}>
                  Category Name
                </th>
                <th style={{ padding: "5px 8px", textAlign: "right", width: 90 }}>
                  Tickets
                </th>
                <th style={{ padding: "5px 8px", textAlign: "right", width: 80 }}>
                  Share (%)
                </th>
              </tr>
            </thead>
            <tbody>
              {categoryItems.map((cat, idx) => (
                <tr
                  key={cat.category_id || idx}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <td style={{ padding: "4.5px 8px", textAlign: "center" }}>
                    {idx + 1}
                  </td>
                  <td style={{ padding: "4.5px 8px", fontWeight: 600 }}>
                    {cat.category_name}
                  </td>
                  <td
                    style={{
                      padding: "4.5px 8px",
                      textAlign: "right",
                      fontWeight: 700,
                    }}
                  >
                    {formatCount(cat.ticket_count)}
                  </td>
                  <td style={{ padding: "4.5px 8px", textAlign: "right" }}>
                    {cat.percent}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {renderPageFooter(1, 1)}
      </div>
    </div>
  );
}

/**
 * Dedicated Skeleton Loader for Tickets Summary Report
 */
function TicketsReportSkeleton() {
  return (
    <div className="presales_skeleton_wrapper">
      <Row gutter={[16, 16]}>
        {[1, 2, 3, 4].map((i) => (
          <Col xs={24} sm={12} md={12} lg={6} key={i}>
            <div className="presales_stat_card">
              <div className="presales_card_top">
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <Skeleton.Input active size="small" style={{ width: 95, height: 14 }} />
                  <Skeleton.Input active style={{ width: 85, height: 28, marginTop: 4 }} />
                </div>
                <Skeleton.Avatar active size={38} shape="square" style={{ borderRadius: 10 }} />
              </div>
              <div className="presales_card_bottom">
                <Skeleton.Input active size="small" style={{ width: 90, height: 16 }} />
                <Skeleton.Input active size="small" style={{ width: 65, height: 12 }} />
              </div>
            </div>
          </Col>
        ))}
      </Row>

      <div style={{ marginTop: 24 }}>
        <Row gutter={[16, 16]}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Col xs={24} sm={12} md={8} lg={4} key={i}>
              <div className="presales_stat_card" style={{ padding: 14 }}>
                <Skeleton active paragraph={{ rows: 2 }} title={false} />
              </div>
            </Col>
          ))}
        </Row>
      </div>

      <div style={{ marginTop: 24 }}>
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={15}>
            <div className="presales_stat_card" style={{ minHeight: 320 }}>
              <Skeleton active paragraph={{ rows: 8 }} />
            </div>
          </Col>
          <Col xs={24} lg={9}>
            <div className="presales_stat_card" style={{ minHeight: 320 }}>
              <Skeleton active paragraph={{ rows: 6 }} />
            </div>
          </Col>
        </Row>
      </div>
    </div>
  );
}

export default function TicketsReport({ onBack, summaryStartAndEndDate = [] }) {
  const [activeTab, setActiveTab] = useState("summary"); // "summary" | "detailed"
  const [selectedDates, setSelectedDates] = useState(() =>
    Array.isArray(summaryStartAndEndDate) && summaryStartAndEndDate.length === 2
      ? summaryStartAndEndDate
      : getThisMonthDateRange(),
  );
  const [reportData, setReportData] = useState(INITIAL_TICKETS_DATA);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const [categorySearch, setCategorySearch] = useState("");
  const [hideZeroCategories, setHideZeroCategories] = useState(false);

  const pdfExportRef = useRef(null);

  useEffect(() => {
    const initialDates =
      Array.isArray(summaryStartAndEndDate) &&
      summaryStartAndEndDate.length === 2
        ? summaryStartAndEndDate
        : getThisMonthDateRange();
    setSelectedDates(initialDates);
    fetchTicketsData(initialDates?.[0], initialDates?.[1]);
  }, []);

  const fetchTicketsData = async (startDate, endDate) => {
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
      ...(startFmt && { start_date: startFmt }),
      ...(endFmt && { end_date: endFmt }),
    };

    try {
      const response = await getTicketsReportsCounts(payload);
      const data = response?.data?.data || {};
      setReportData({
        statusCount: Array.isArray(data.statusCount) ? data.statusCount : [],
        closed_ticket_counts: Array.isArray(data.closed_ticket_counts)
          ? data.closed_ticket_counts
          : [],
        categoryCount: Array.isArray(data.categoryCount)
          ? data.categoryCount
          : [],
      });
    } catch (error) {
      console.error("getTicketsReportsCounts error:", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to fetch tickets report data";
      CommonMessage("error", errorMessage);
      setReportData(INITIAL_TICKETS_DATA);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    const defaultDates = getThisMonthDateRange();
    setSelectedDates(defaultDates);
    setCategorySearch("");
    fetchTicketsData(defaultDates[0], defaultDates[1]);
  };

  const handleSwitchTab = (nextTab, updatedFilters = null) => {
    if (nextTab === "summary" && updatedFilters?.selectedDates?.length === 2) {
      setSelectedDates(updatedFilters.selectedDates);
      fetchTicketsData(
        updatedFilters.selectedDates[0],
        updatedFilters.selectedDates[1],
      );
    }
    setActiveTab(nextTab);
  };

  // Derived Executive Metrics
  const metrics = useMemo(() => {
    const statusRow = reportData?.statusCount?.[0] || {};
    const closedRow = reportData?.closed_ticket_counts?.[0] || {};

    const totalTickets = Number(statusRow.total_tickets_counts) || 0;
    const awaitingEmployee = Number(statusRow.awaiting_employee) || 0;
    const hold = Number(statusRow.hold) || 0;
    const closedInCohort = Number(statusRow.closed) || 0;
    const overdue = Number(statusRow.overdue) || 0;
    const assigned = Number(statusRow.assigned) || 0;
    const closeRequest = Number(statusRow.close_request) || 0;
    const studentCounts = Number(statusRow.student_counts) || 0;
    const trainerCounts = Number(statusRow.trainer_counts) || 0;

    const closedInPeriod = Number(
      closedRow.total_tickets_counts ?? closedInCohort,
    ) || 0;

    const activePipelineCount =
      hold + assigned + awaitingEmployee + closeRequest;
    const otherOriginCounts = Math.max(
      0,
      totalTickets - (studentCounts + trainerCounts),
    );

    const daysCount =
      selectedDates?.[0] && selectedDates?.[1]
        ? Math.max(
            1,
            moment(selectedDates[1]).diff(moment(selectedDates[0]), "days") + 1,
          )
        : 30;

    const dailyAvg = (totalTickets / daysCount).toFixed(1);
    const pct = (val) =>
      totalTickets > 0 ? ((val / totalTickets) * 100).toFixed(1) : "0.0";

    return {
      totalTickets,
      awaitingEmployee,
      hold,
      closedInCohort,
      closedInPeriod,
      overdue,
      assigned,
      closeRequest,
      studentCounts,
      trainerCounts,
      otherOriginCounts,
      activePipelineCount,
      dailyAvg,
      resolutionRate: pct(closedInCohort),
      activeRate: pct(activePipelineCount),
      overdueRate: pct(overdue),
    };
  }, [reportData, selectedDates]);

  const statusItems = useMemo(() => {
    const total = metrics.totalTickets;
    const toPct = (count) =>
      total > 0 ? ((count / total) * 100).toFixed(1) : "0.0";

    return [
      {
        key: "hold",
        label: "Hold",
        count: metrics.hold,
        percent: toPct(metrics.hold),
        color: "#d97706",
        bg: "#fffbeb",
        border: "#fde68a",
        icon: <FiPauseCircle size={15} />,
      },
      {
        key: "assigned",
        label: "Assigned",
        count: metrics.assigned,
        percent: toPct(metrics.assigned),
        color: "#0284c7",
        bg: "#f0f9ff",
        border: "#bae6fd",
        icon: <FiUserCheck size={15} />,
      },
      {
        key: "closed",
        label: "Closed",
        count: metrics.closedInCohort,
        percent: toPct(metrics.closedInCohort),
        color: "#059669",
        bg: "#ecfdf5",
        border: "#a7f3d0",
        icon: <FiCheckCircle size={15} />,
      },
      {
        key: "awaiting_employee",
        label: "Awaiting Employee",
        count: metrics.awaitingEmployee,
        percent: toPct(metrics.awaitingEmployee),
        color: "#4f46e5",
        bg: "#eef2ff",
        border: "#c7d2fe",
        icon: <FiClock size={15} />,
      },
      {
        key: "close_request",
        label: "Close Request",
        count: metrics.closeRequest,
        percent: toPct(metrics.closeRequest),
        color: "#7c3aed",
        bg: "#f5f3ff",
        border: "#ddd6fe",
        icon: <FiTrendingUp size={15} />,
      },
      {
        key: "overdue",
        label: "Overdue",
        count: metrics.overdue,
        percent: toPct(metrics.overdue),
        color: "#e11d48",
        bg: "#fff1f2",
        border: "#fecdd3",
        icon: <FiAlertTriangle size={15} />,
      },
    ];
  }, [metrics]);

  const sortedCategories = useMemo(() => {
    const total = metrics.totalTickets;
    return [...(reportData?.categoryCount || [])]
      .map((c) => {
        const count = Number(c.ticket_count) || 0;
        const pct = total > 0 ? ((count / total) * 100).toFixed(1) : "0.0";
        return {
          category_id: c.category_id,
          category_name: String(c.category_name || "Uncategorized")
            .replace(/\s+/g, " ")
            .trim(),
          ticket_count: count,
          percent: pct,
        };
      })
      .sort((a, b) => b.ticket_count - a.ticket_count);
  }, [reportData, metrics.totalTickets]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.toLowerCase().trim();
    return sortedCategories.filter((c) => {
      if (hideZeroCategories && c.ticket_count <= 0) return false;
      if (q && !c.category_name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sortedCategories, categorySearch, hideZeroCategories]);

  const maxCategoryCount = useMemo(
    () => Math.max(1, ...(sortedCategories.map((c) => c.ticket_count) || [1])),
    [sortedCategories],
  );

  const requesterItems = useMemo(() => {
    const total = metrics.totalTickets;
    const toPct = (count) =>
      total > 0 ? ((count / total) * 100).toFixed(1) : "0.0";

    const items = [
      {
        key: "student",
        label: "Student Raised",
        count: metrics.studentCounts,
        percent: toPct(metrics.studentCounts),
        color: "#0284c7",
        bg: "#f0f9ff",
      },
      {
        key: "trainer",
        label: "Trainer Raised",
        count: metrics.trainerCounts,
        percent: toPct(metrics.trainerCounts),
        color: "#4f46e5",
        bg: "#eef2ff",
      },
    ];

    if (metrics.otherOriginCounts > 0) {
      items.push({
        key: "other",
        label: "Staff / Internal / Other",
        count: metrics.otherOriginCounts,
        percent: toPct(metrics.otherOriginCounts),
        color: "#64748b",
        bg: "#f8fafc",
      });
    }

    return items;
  }, [metrics]);

  // Export Handlers (PDF & CSV)
  const handleDownloadPDF = async () => {
    if (isLoading || !pdfExportRef.current) return;
    const toastKey = "tickets-summary-pdf-export";
    setIsExporting(true);
    message.loading({
      content: "Generating Tickets Report PDF...",
      key: toastKey,
      duration: 0,
    });

    try {
      await new Promise((resolve) => setTimeout(resolve, 100));
      if (document.fonts) {
        await document.fonts.ready;
      }

      const filename = `Tickets_Report_${getFormattedDateString(
        selectedDates[0],
        selectedDates[1],
      )}.pdf`;

      await exportReportPagesToPdf({
        rootEl: pdfExportRef.current,
        filename,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          message.loading({
            content: `Generating Tickets Report PDF (${curr}/${total})...`,
            key: toastKey,
            duration: 0,
          });
        },
      });

      message.destroy(toastKey);
      CommonMessage("success", "Tickets report PDF downloaded successfully!");
    } catch (error) {
      message.destroy(toastKey);
      console.error("PDF export error:", error);
      CommonMessage("error", "Failed to generate PDF. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCSV = () => {
    try {
      const rows = [];
      rows.push(["ACTE CRM — Tickets Analytics & Resolution Summary Report"]);
      rows.push([
        "Period:",
        selectedDates?.[0]
          ? `${moment(selectedDates[0]).format("DD/MM/YYYY")} to ${moment(selectedDates[1]).format("DD/MM/YYYY")}`
          : "All Time",
      ]);
      rows.push(["Generated At:", moment().format("YYYY-MM-DD HH:mm:ss")]);
      rows.push([]);

      rows.push(["1. CORE TICKETS KPI SUMMARY"]);
      rows.push(["Metric", "Count", "Notes"]);
      rows.push([
        "Total Tickets Raised",
        metrics.totalTickets,
        `Daily Avg: ${metrics.dailyAvg} / day`,
      ]);
      rows.push([
        "Tickets Closed (In Period)",
        metrics.closedInPeriod,
        `Created Cohort Closed: ${metrics.closedInCohort} (${metrics.resolutionRate}%)`,
      ]);
      rows.push([
        "Active Open Queue",
        metrics.activePipelineCount,
        `${metrics.activeRate}% of total`,
      ]);
      rows.push([
        "Overdue Tickets",
        metrics.overdue,
        `${metrics.overdueRate}% SLA overdue`,
      ]);
      rows.push([]);

      rows.push(["2. STATUS PIPELINE BREAKDOWN"]);
      rows.push(["Status", "Count", "Share (%)"]);
      statusItems.forEach((st) => {
        rows.push([st.label, st.count, `${st.percent}%`]);
      });
      rows.push([]);

      rows.push(["3. RAISED BY BREAKDOWN"]);
      rows.push(["Requester", "Count", "Share (%)"]);
      requesterItems.forEach((req) => {
        rows.push([req.label, req.count, `${req.percent}%`]);
      });
      rows.push([]);

      rows.push(["4. CATEGORY BREAKDOWN"]);
      rows.push(["Rank", "Category", "Ticket Count", "Share (%)"]);
      sortedCategories.forEach((cat, idx) => {
        rows.push([
          idx + 1,
          cat.category_name,
          cat.ticket_count,
          `${cat.percent}%`,
        ]);
      });

      const worksheet = XLSX.utils.aoa_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Tickets Report");
      XLSX.writeFile(
        workbook,
        `Tickets_Report_${getFormattedDateString(selectedDates[0], selectedDates[1])}.csv`,
      );
      CommonMessage("success", "Tickets report CSV downloaded successfully!");
    } catch (error) {
      console.error("CSV Export Error:", error);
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
              Formatted A4 visual analytics report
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
              Spreadsheet data export (.csv)
            </span>
          </div>
        </div>
      ),
      onClick: handleDownloadCSV,
    },
  ];

  if (activeTab === "detailed") {
    return (
      <TicketsDetailsReport
        onBack={onBack}
        onSwitchTab={handleSwitchTab}
        summaryStartAndEndDate={selectedDates}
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

          <div className="tickets_header_icon_box">
            <IoTicketOutline />
          </div>

          <div>
            <h1 className="presales_header_title">
              Tickets Analytics & Resolution Summary
            </h1>
            <p className="presales_header_subtitle">
              Real-time overview of ticket volume, status pipeline, requester
              sources, and category distribution
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <Dropdown
            menu={{ items: downloadMenuItems }}
            trigger={["click"]}
            placement="bottomRight"
            disabled={isLoading || isExporting || activeTab === "detailed"}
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
                disabled={isLoading || isExporting || activeTab === "detailed"}
              >
                {isExporting ? (
                  <RedoOutlined spin style={{ color: "#e11d48" }} />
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

      {/* Top-Level Tabs: Summary | Detailed */}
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

      <>
        {/* ====================================================================
            2. Filters Row (Date Range)
            ==================================================================== */}
          <Row gutter={[12, 8]} style={{ marginTop: "0px" }}>
            <Col span={24}>
              <Row gutter={[12, 8]} align="middle">
                <Col flex="1 1 240px" style={{ maxWidth: 290 }}>
                  <CommonMuiCustomDatePicker
                    label="Filter by Date"
                    width="100%"
                    value={selectedDates}
                    onDateChange={(dates) => {
                      setSelectedDates(dates);
                      if (dates?.[0] && dates?.[1]) {
                        fetchTicketsData(dates[0], dates[1]);
                      }
                    }}
                  />
                </Col>
              </Row>
            </Col>
          </Row>

          <Divider className="customer_statusupdate_divider" />

          {isLoading ? (
            <TicketsReportSkeleton />
          ) : (
            <div className="presales_printable_content">
              {/* ====================================================================
                  3. Executive KPI Summary (4 Cards)
                  ==================================================================== */}
              <Row gutter={[16, 16]}>
                {/* Card 1: Total Tickets Raised */}
                <Col xs={24} sm={12} md={12} lg={6}>
                  <div className="presales_stat_card presales_theme_indigo">
                    <div className="presales_card_top">
                      <div>
                        <p className="presales_stat_label">
                          Total Tickets Raised
                        </p>
                        <h3
                          className="presales_stat_value"
                          style={{ color: "#4f46e5" }}
                        >
                          {metrics.totalTickets.toLocaleString("en-IN")}
                        </h3>
                      </div>
                      <div className="presales_stat_icon_wrapper">
                        <IoTicketOutline size={21} />
                      </div>
                    </div>
                    <div className="presales_card_bottom">
                      <span className="presales_badge">
                        <FiTrendingUp size={12} />
                        <span>Daily Avg: {metrics.dailyAvg}</span>
                      </span>
                      <span className="presales_stat_subtext">
                        tickets / day in range
                      </span>
                    </div>
                  </div>
                </Col>

                {/* Card 2: Tickets Closed */}
                <Col xs={24} sm={12} md={12} lg={6}>
                  <div className="presales_stat_card presales_theme_emerald">
                    <div className="presales_card_top">
                      <div>
                        <p className="presales_stat_label">Tickets Closed</p>
                        <h3
                          className="presales_stat_value"
                          style={{ color: "#059669" }}
                        >
                          {metrics.closedInPeriod.toLocaleString("en-IN")}
                        </h3>
                      </div>
                      <div className="presales_stat_icon_wrapper">
                        <FiCheckCircle size={20} />
                      </div>
                    </div>
                    <div className="presales_card_bottom">
                      <span className="presales_badge">
                        <HiOutlineSparkles size={12} />
                        <span>{metrics.resolutionRate}% Resolved</span>
                      </span>
                      <span className="presales_stat_subtext">
                        cohort closed: {metrics.closedInCohort}
                      </span>
                    </div>
                  </div>
                </Col>

                {/* Card 3: Active Open Pipeline */}
                <Col xs={24} sm={12} md={12} lg={6}>
                  <div className="presales_stat_card presales_theme_amber">
                    <div className="presales_card_top">
                      <div>
                        <p className="presales_stat_label">
                          Active Open Queue
                        </p>
                        <h3
                          className="presales_stat_value"
                          style={{ color: "#d97706" }}
                        >
                          {metrics.activePipelineCount.toLocaleString("en-IN")}
                        </h3>
                      </div>
                      <div className="presales_stat_icon_wrapper">
                        <FiClock size={20} />
                      </div>
                    </div>
                    <div className="presales_card_bottom">
                      <span className="presales_badge">
                        <FiClock size={12} />
                        <span>{metrics.activeRate}% Open</span>
                      </span>
                      <span className="presales_stat_subtext">
                        Hold, Assigned, Awaiting & Close Req.
                      </span>
                    </div>
                  </div>
                </Col>

                {/* Card 4: Overdue Tickets */}
                <Col xs={24} sm={12} md={12} lg={6}>
                  <div className="presales_stat_card presales_theme_rose">
                    <div className="presales_card_top">
                      <div>
                        <p className="presales_stat_label">Overdue Tickets</p>
                        <h3
                          className="presales_stat_value"
                          style={{ color: "#e11d48" }}
                        >
                          {metrics.overdue.toLocaleString("en-IN")}
                        </h3>
                      </div>
                      <div className="presales_stat_icon_wrapper">
                        <FiAlertTriangle size={20} />
                      </div>
                    </div>
                    <div className="presales_card_bottom">
                      <span className="presales_badge">
                        <FiAlertTriangle size={12} />
                        <span>
                          {metrics.overdue > 0
                            ? `${metrics.overdueRate}% SLA Breach`
                            : "SLA On Track"}
                        </span>
                      </span>
                      <span className="presales_stat_subtext">
                        past due SLA deadline
                      </span>
                    </div>
                  </div>
                </Col>
              </Row>

              {/* ====================================================================
                  4. Status Pipeline Breakdown (6 Status Cards + Visual Share Bar)
                  ==================================================================== */}
              <div className="presales_section_header" style={{ marginTop: 28 }}>
                <h2 className="presales_section_title">
                  <FiBarChart2 style={{ color: "#e11d48" }} size={19} />{" "}
                  Ticket Status Pipeline Breakdown
                </h2>
                <span
                  className="presales_section_title_badge"
                  style={{ background: "#fff1f2", color: "#e11d48" }}
                >
                  6 Lifecycle Stages
                </span>
              </div>

              <div className="presales_funnel_container">
                {/* Stacked Distribution Bar */}
                {metrics.totalTickets > 0 && (
                  <div
                    style={{
                      display: "flex",
                      height: 10,
                      borderRadius: 999,
                      overflow: "hidden",
                      background: "#f1f5f9",
                      marginBottom: 16,
                      gap: 2,
                    }}
                  >
                    {statusItems
                      .filter((s) => s.count > 0)
                      .map((st) => (
                        <Tooltip
                          key={st.key}
                          title={`${st.label}: ${st.count} (${st.percent}%)`}
                        >
                          <div
                            style={{
                              width: `${Math.max(Number(st.percent), 1.5)}%`,
                              background: st.color,
                              transition: "width 0.35s ease",
                            }}
                          />
                        </Tooltip>
                      ))}
                  </div>
                )}

                <Row gutter={[14, 14]}>
                  {statusItems.map((st) => (
                    <Col xs={24} sm={12} md={8} lg={4} key={st.key}>
                      <div
                        style={{
                          background: "#ffffff",
                          border: `1px solid ${st.border}`,
                          borderRadius: 12,
                          padding: "12px 14px",
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                          height: "100%",
                          boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 6,
                          }}
                        >
                          <span
                            style={{
                              fontSize: "12px",
                              fontWeight: 600,
                              color: "#334155",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                            title={st.label}
                          >
                            {st.label}
                          </span>
                          <span
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: 8,
                              background: st.bg,
                              color: st.color,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            {st.icon}
                          </span>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            alignItems: "baseline",
                            justifyContent: "space-between",
                            gap: 6,
                          }}
                        >
                          <span
                            style={{
                              fontSize: "21px",
                              fontWeight: 700,
                              color: "#0f172a",
                              lineHeight: 1.15,
                            }}
                          >
                            {st.count.toLocaleString("en-IN")}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 700,
                              color: st.color,
                              background: st.bg,
                              padding: "1px 7px",
                              borderRadius: 999,
                            }}
                          >
                            {st.percent}%
                          </span>
                        </div>

                        <div
                          style={{
                            height: 4,
                            background: "#f1f5f9",
                            borderRadius: 999,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              height: "100%",
                              width: `${Math.min(100, Number(st.percent))}%`,
                              background: st.color,
                              borderRadius: 999,
                              transition: "width 0.35s ease",
                            }}
                          />
                        </div>
                      </div>
                    </Col>
                  ))}
                </Row>
              </div>

              {/* ====================================================================
                  5. Category Breakdown & Raised-By Analytics (2 Panels)
                  ==================================================================== */}
              <div className="presales_section_header" style={{ marginTop: 28 }}>
                <h2 className="presales_section_title">
                  <FiTag style={{ color: "#4f46e5" }} size={18} /> Category &
                  Requester Breakdown
                </h2>
                <span
                  className="presales_section_title_badge"
                  style={{ background: "#eef2ff", color: "#4f46e5" }}
                >
                  {sortedCategories.length} Categories • Student vs Trainer
                </span>
              </div>

              <Row gutter={[16, 16]}>
                {/* Left Panel: Categories */}
                <Col xs={24} lg={15}>
                  <div
                    style={{
                      background: "#ffffff",
                      borderRadius: 12,
                      border: "1px solid #edf2f7",
                      padding: "18px 20px",
                      boxShadow: "0 1px 3px rgba(0, 0, 0, 0.03)",
                      height: "100%",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 10,
                        marginBottom: 14,
                      }}
                    >
                      <div>
                        <h3
                          style={{
                            margin: 0,
                            fontSize: "14px",
                            fontWeight: 700,
                            color: "#0f172a",
                          }}
                        >
                          Tickets by Category
                        </h3>
                        <p
                          style={{
                            margin: 0,
                            fontSize: "11.5px",
                            color: "#64748b",
                          }}
                        >
                          Sorted by ticket volume across{" "}
                          {sortedCategories.length} categories
                        </p>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <Input
                          allowClear
                          placeholder="Search category..."
                          prefix={<FiSearch style={{ color: "#94a3b8" }} />}
                          value={categorySearch}
                          onChange={(e) => setCategorySearch(e.target.value)}
                          style={{
                            width: 205,
                            height: 34,
                            borderRadius: 6,
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setHideZeroCategories((prev) => !prev)}
                          style={{
                            border: "1px solid #e2e8f0",
                            background: hideZeroCategories
                              ? "#eef2ff"
                              : "#f8fafc",
                            color: hideZeroCategories ? "#4f46e5" : "#475569",
                            borderRadius: 6,
                            height: 34,
                            padding: "0 12px",
                            display: "inline-flex",
                            alignItems: "center",
                            fontSize: "11.5px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {hideZeroCategories ? "Active Only" : "Show All"}
                        </button>
                      </div>
                    </div>

                    <div
                      className="admission_subitems_scroll"
                      style={{
                        flex: 1,
                        maxHeight: 350,
                        overflowY: "auto",
                        paddingRight: 4,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      {filteredCategories.length === 0 ? (
                        <div
                          style={{
                            textAlign: "center",
                            padding: "36px 12px",
                            color: "#94a3b8",
                            fontSize: "12px",
                          }}
                        >
                          No matching categories found
                        </div>
                      ) : (
                        filteredCategories.map((cat, idx) => {
                          const barWidth = Math.min(
                            100,
                            maxCategoryCount > 0
                              ? Math.round(
                                  (cat.ticket_count / maxCategoryCount) * 100,
                                )
                              : 0,
                          );
                          const barColor =
                            idx === 0
                              ? "#e11d48"
                              : idx <= 2
                                ? "#4f46e5"
                                : "#0284c7";

                          return (
                            <div
                              key={cat.category_id || idx}
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: 6,
                                width: "100%",
                                padding: "9px 12px",
                                borderRadius: 8,
                                border:
                                  idx === 0
                                    ? "1px solid #fecdd3"
                                    : "1px solid #edf2f7",
                                background: idx === 0 ? "#fff1f2" : "#ffffff",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 8,
                                  marginBottom: 5,
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 7,
                                    minWidth: 0,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: 700,
                                      color: "#64748b",
                                      minWidth: 18,
                                    }}
                                  >
                                    {idx + 1}.
                                  </span>
                                  <span
                                    style={{
                                      fontSize: "12.5px",
                                      fontWeight: 600,
                                      color: "#1e293b",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                    }}
                                    title={cat.category_name}
                                  >
                                    {cat.category_name}
                                  </span>
                                </div>

                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                    flexShrink: 0,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: "11px",
                                      fontWeight: 600,
                                      color: "#64748b",
                                    }}
                                  >
                                    {cat.percent}%
                                  </span>
                                  <span
                                    style={{
                                      fontSize: "12.5px",
                                      fontWeight: 700,
                                      color: barColor,
                                      minWidth: 32,
                                      textAlign: "right",
                                    }}
                                  >
                                    {cat.ticket_count.toLocaleString("en-IN")}
                                  </span>
                                </div>
                              </div>

                              <div
                                style={{
                                  height: 4,
                                  background: "#f1f5f9",
                                  borderRadius: 999,
                                  overflow: "hidden",
                                }}
                              >
                                <div
                                  style={{
                                    height: "100%",
                                    width: `${barWidth}%`,
                                    background: barColor,
                                    borderRadius: 999,
                                    transition: "width 0.35s ease",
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

                {/* Right Panel: Raised By Breakdown & Resolution Snapshot */}
                <Col xs={24} lg={9}>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 16,
                      height: "100%",
                    }}
                  >
                    {/* Raised By Card */}
                    <div
                      style={{
                        background: "#ffffff",
                        borderRadius: 12,
                        border: "1px solid #edf2f7",
                        padding: "18px 20px",
                        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.03)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: 14,
                        }}
                      >
                        <div>
                          <h3
                            style={{
                              margin: 0,
                              fontSize: "14px",
                              fontWeight: 700,
                              color: "#0f172a",
                            }}
                          >
                            Raised By Origin
                          </h3>
                          <p
                            style={{
                              margin: 0,
                              fontSize: "11.5px",
                              color: "#64748b",
                            }}
                          >
                            Student vs Trainer vs Internal tickets
                          </p>
                        </div>
                        <span
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: "#f0f9ff",
                            color: "#0284c7",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <FiUsers size={16} />
                        </span>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 12,
                        }}
                      >
                        {requesterItems.map((req) => (
                          <div
                            key={req.key}
                            style={{
                              padding: "10px 12px",
                              borderRadius: 10,
                              background: req.bg,
                              border: "1px solid #e2e8f0",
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
                                  fontSize: "12.5px",
                                  fontWeight: 600,
                                  color: "#1e293b",
                                }}
                              >
                                {req.label}
                              </span>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 8,
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: 600,
                                    color: "#64748b",
                                  }}
                                >
                                  {req.percent}%
                                </span>
                                <span
                                  style={{
                                    fontSize: "15px",
                                    fontWeight: 700,
                                    color: req.color,
                                  }}
                                >
                                  {req.count.toLocaleString("en-IN")}
                                </span>
                              </div>
                            </div>
                            <div
                              style={{
                                height: 5,
                                background: "#ffffff",
                                borderRadius: 999,
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  height: "100%",
                                  width: `${Math.min(100, Number(req.percent))}%`,
                                  background: req.color,
                                  borderRadius: 999,
                                  transition: "width 0.35s ease",
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Closure Snapshot Card */}
                    <div
                      style={{
                        background: "#ffffff",
                        borderRadius: 12,
                        border: "1px solid #edf2f7",
                        padding: "18px 20px",
                        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.03)",
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: 12,
                        }}
                      >
                        <div>
                          <h3
                            style={{
                              margin: 0,
                              fontSize: "14px",
                              fontWeight: 700,
                              color: "#0f172a",
                            }}
                          >
                            Closure Summary
                          </h3>
                          <p
                            style={{
                              margin: 0,
                              fontSize: "11.5px",
                              color: "#64748b",
                            }}
                          >
                            Created cohort vs closed-in-period counts
                          </p>
                        </div>
                        <span
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: "#ecfdf5",
                            color: "#059669",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <FiCheckCircle size={16} />
                        </span>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 10,
                        }}
                      >
                        <div
                          style={{
                            padding: "10px 12px",
                            borderRadius: 10,
                            background: "#ecfdf5",
                            border: "1px solid #a7f3d0",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#047857",
                              marginBottom: 4,
                            }}
                          >
                            Closed in Period
                          </div>
                          <div
                            style={{
                              fontSize: "20px",
                              fontWeight: 700,
                              color: "#065f46",
                            }}
                          >
                            {metrics.closedInPeriod.toLocaleString("en-IN")}
                          </div>
                          <div style={{ fontSize: "10px", color: "#059669" }}>
                            by closed_at range
                          </div>
                        </div>

                        <div
                          style={{
                            padding: "10px 12px",
                            borderRadius: 10,
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#475569",
                              marginBottom: 4,
                            }}
                          >
                            Cohort Closed
                          </div>
                          <div
                            style={{
                              fontSize: "20px",
                              fontWeight: 700,
                              color: "#0f172a",
                            }}
                          >
                            {metrics.closedInCohort.toLocaleString("en-IN")}
                          </div>
                          <div style={{ fontSize: "10px", color: "#64748b" }}>
                            {metrics.resolutionRate}% of created
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </Col>
              </Row>
            </div>
          )}

          {/* Off-screen PDF export container */}
          <div
            style={{
              position: "fixed",
              left: "-99999px",
              top: 0,
              pointerEvents: "none",
              zIndex: -1,
            }}
            aria-hidden="true"
          >
            <div ref={pdfExportRef}>
              <TicketsPdfExportTemplate
                metrics={metrics}
                statusItems={statusItems}
                categoryItems={sortedCategories}
                requesterItems={requesterItems}
                selectedDates={selectedDates}
              />
            </div>
          </div>
      </>
    </div>
  );
}
