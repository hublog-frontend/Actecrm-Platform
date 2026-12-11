import React, { useState, useEffect, useMemo, useRef, useTransition } from "react";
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
  FiTrendingUp,
  FiCheckCircle,
  FiClock,
  FiAlertTriangle,
  FiTag,
} from "react-icons/fi";
import { IoTicketOutline } from "react-icons/io5";
import { HiOutlineSparkles } from "react-icons/hi2";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonDoubleMonthPicker from "../Common/CommonDoubleMonthPicker";
import CommonTable from "../Common/CommonTable";
import { CommonMessage } from "../Common/CommonMessage";
import {
  customizeStartDateAndEndDate,
  getThisMonthDateRange,
  getLast3Months,
} from "../Common/Validation";
import { getTicketsDetailsReportsCounts } from "../ApiService/action";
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

const EMPTY_MATRIX_CELL = (
  <span style={{ color: "#cbd5e1", fontSize: "12px" }}>–</span>
);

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
 * Dedicated Skeleton Loader for Tickets Detailed Report
 */
function TicketsDetailsSkeleton() {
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
      <div className="accounts_details_table_card" style={{ marginTop: 20 }}>
        <div style={{ padding: 20 }}>
          <Skeleton active paragraph={{ rows: 10 }} />
        </div>
      </div>
    </div>
  );
}

/**
 * Off-screen Multi-Page A4 Executive PDF Export Template for Tickets Detailed Report
 * Matches AdmissionDetailsReport / AccountsDetailsReport / ServerDetailsReport PDF pattern
 */
function TicketsDetailsPdfExportTemplate({
  parsedData,
  selectedDates,
  isMonthWise,
}) {
  const sStr = selectedDates?.[0]
    ? moment(selectedDates[0]).format("DD MMM YYYY")
    : "Start";
  const eStr = selectedDates?.[1]
    ? moment(selectedDates[1]).format("DD MMM YYYY")
    : "End";
  const generatedAt = moment().format("DD MMM YYYY, hh:mm A");

  const dailyList = parsedData?.dailySummary || [];
  const categoryList = parsedData?.allCategories || [];
  const totals = parsedData?.totals || {};
  const matrixDates = [...dailyList].sort((a, b) =>
    String(a.sortKey || "").localeCompare(String(b.sortKey || "")),
  );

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

  const renderPageHeader = (subtitle, rightTag = "") => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        borderBottom: "2px solid #e11d48",
        paddingBottom: 9,
        marginBottom: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <img
          src="/crm.png"
          alt="ACTE CRM"
          style={{
            width: 34,
            height: 34,
            objectFit: "contain",
            flexShrink: 0,
          }}
        />
        <div>
          <div
            style={{
              fontSize: 9,
              fontWeight: 800,
              color: "#e11d48",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              marginBottom: 1,
            }}
          >
            ACTE CRM Report {rightTag ? `• ${rightTag}` : ""}
          </div>
          <h2
            style={{
              margin: 0,
              fontSize: 16,
              fontWeight: 800,
              color: "#0f172a",
            }}
          >
            TICKETS DETAILED ANALYTICS REPORT
          </h2>
          <div style={{ fontSize: 10, color: "#64748b", marginTop: 1 }}>
            {subtitle}
          </div>
        </div>
      </div>
      <div
        style={{
          textAlign: "right",
          fontSize: 10,
          color: "#475569",
          lineHeight: 1.45,
        }}
      >
        <div>
          Period: <strong style={{ color: "#0f172a" }}>{sStr}</strong> to{" "}
          <strong style={{ color: "#0f172a" }}>{eStr}</strong>
        </div>
        <div>
          Granularity:{" "}
          <strong style={{ color: "#0f172a" }}>
            {isMonthWise ? "Month-Wise" : "Date-Wise"}
          </strong>{" "}
          • Generated: {generatedAt}
        </div>
      </div>
    </div>
  );

  const renderFooter = (pageNum, totalPages) => (
    <div
      style={{
        borderTop: "1px solid #e2e8f0",
        paddingTop: 7,
        display: "flex",
        justifyContent: "space-between",
        fontSize: 9,
        color: "#64748b",
      }}
    >
      <span>ACTE Technologies CRM — Tickets Detailed Audit Report</span>
      <span>
        Page {pageNum} of {totalPages}
      </span>
    </div>
  );

  const rawPages = [];

  // 1. Executive Summary + Date/Month-Wise Ledger Pages
  const dailyFirstCap = 24;
  const dailyContCap = 36;
  const dailyChunks = [];
  if (dailyList.length <= dailyFirstCap) {
    dailyChunks.push(dailyList);
  } else {
    dailyChunks.push(dailyList.slice(0, dailyFirstCap));
    for (let i = dailyFirstCap; i < dailyList.length; i += dailyContCap) {
      dailyChunks.push(dailyList.slice(i, i + dailyContCap));
    }
  }

  dailyChunks.forEach((chunk, chunkIdx) => {
    const isFirst = chunkIdx === 0;
    const isLast = chunkIdx === dailyChunks.length - 1;
    rawPages.push(
      <div key={`daily-page-${chunkIdx}`}>
        {renderPageHeader(
          isMonthWise
            ? "Month-Wise Ticket Status & Requester Ledger"
            : "Date-Wise Ticket Status & Requester Ledger",
          dailyChunks.length > 1
            ? `Ledger (${chunkIdx + 1}/${dailyChunks.length})`
            : "Ledger",
        )}

        {isFirst && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 8,
              marginBottom: 12,
            }}
          >
            {[
              {
                label: "Total Tickets",
                val: formatCount(totals.total_tickets_counts),
                sub: `Daily Avg: ${totals.daily_avg} / ${isMonthWise ? "period" : "day"}`,
                bg: "#eef2ff",
                color: "#4338ca",
                border: "#c7d2fe",
              },
              {
                label: "Closed (Period)",
                val: formatCount(totals.closed_in_period),
                sub: `${totals.resolution_rate}% cohort (${formatCount(totals.closed)} closed)`,
                bg: "#ecfdf5",
                color: "#047857",
                border: "#a7f3d0",
              },
              {
                label: "Active Open Queue",
                val: formatCount(totals.active_queue),
                sub: `Hold ${formatCount(totals.hold)} • Assigned ${formatCount(totals.assigned)}`,
                bg: "#fffbeb",
                color: "#b45309",
                border: "#fde68a",
              },
              {
                label: "Overdue / Origin",
                val: formatCount(totals.overdue),
                sub: `Stu ${formatCount(totals.student_counts)} • Tr ${formatCount(totals.trainer_counts)}`,
                bg: "#fff1f2",
                color: "#be123c",
                border: "#fecdd3",
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                style={{
                  background: kpi.bg,
                  border: `1px solid ${kpi.border}`,
                  borderRadius: 8,
                  padding: "7px 10px",
                }}
              >
                <div
                  style={{
                    fontSize: 9,
                    fontWeight: 700,
                    color: kpi.color,
                    textTransform: "uppercase",
                  }}
                >
                  {kpi.label}
                </div>
                <div
                  style={{
                    fontSize: 16,
                    fontWeight: 800,
                    color: "#0f172a",
                    lineHeight: 1.2,
                    margin: "2px 0",
                  }}
                >
                  {kpi.val}
                </div>
                <div style={{ fontSize: 8.5, color: "#475569" }}>{kpi.sub}</div>
              </div>
            ))}
          </div>
        )}

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9,
          }}
        >
          <thead>
            <tr style={{ background: "#881337", color: "#ffffff" }}>
              <th style={{ padding: "5px 6px", textAlign: "left" }}>
                {isMonthWise ? "Month" : "Date"}
              </th>
              <th style={{ padding: "5px 5px", textAlign: "right" }}>Total</th>
              <th style={{ padding: "5px 5px", textAlign: "right" }}>
                Closed (Per)
              </th>
              <th style={{ padding: "5px 5px", textAlign: "right" }}>Hold</th>
              <th style={{ padding: "5px 5px", textAlign: "right" }}>Assigned</th>
              <th style={{ padding: "5px 5px", textAlign: "right" }}>Awaiting</th>
              <th style={{ padding: "5px 5px", textAlign: "right" }}>
                Close Req
              </th>
              <th style={{ padding: "5px 5px", textAlign: "right" }}>Overdue</th>
              <th style={{ padding: "5px 5px", textAlign: "right" }}>Student</th>
              <th style={{ padding: "5px 5px", textAlign: "right" }}>Trainer</th>
            </tr>
          </thead>
          <tbody>
            {chunk.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  style={{
                    padding: 20,
                    textAlign: "center",
                    color: "#64748b",
                  }}
                >
                  No ledger rows available
                </td>
              </tr>
            ) : (
              chunk.map((r, idx) => (
                <tr
                  key={r.key || idx}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <td style={{ padding: "4.5px 6px", fontWeight: 600 }}>
                    {r.displayDate}{" "}
                    <span style={{ color: "#64748b", fontWeight: 500 }}>
                      ({r.weekday})
                    </span>
                  </td>
                  <td
                    style={{
                      padding: "4.5px 5px",
                      textAlign: "right",
                      fontWeight: 700,
                      color: "#4338ca",
                    }}
                  >
                    {formatCount(r.total_tickets_counts)}
                  </td>
                  <td
                    style={{
                      padding: "4.5px 5px",
                      textAlign: "right",
                      fontWeight: 700,
                      color: "#059669",
                    }}
                  >
                    {formatCount(r.closed_in_period)}
                  </td>
                  <td style={{ padding: "4.5px 5px", textAlign: "right" }}>
                    {formatCount(r.hold)}
                  </td>
                  <td style={{ padding: "4.5px 5px", textAlign: "right" }}>
                    {formatCount(r.assigned)}
                  </td>
                  <td style={{ padding: "4.5px 5px", textAlign: "right" }}>
                    {formatCount(r.awaiting_employee)}
                  </td>
                  <td style={{ padding: "4.5px 5px", textAlign: "right" }}>
                    {formatCount(r.close_request)}
                  </td>
                  <td
                    style={{
                      padding: "4.5px 5px",
                      textAlign: "right",
                      color: r.overdue > 0 ? "#e11d48" : "#64748b",
                      fontWeight: r.overdue > 0 ? 700 : 400,
                    }}
                  >
                    {formatCount(r.overdue)}
                  </td>
                  <td style={{ padding: "4.5px 5px", textAlign: "right" }}>
                    {formatCount(r.student_counts)}
                  </td>
                  <td style={{ padding: "4.5px 5px", textAlign: "right" }}>
                    {formatCount(r.trainer_counts)}
                  </td>
                </tr>
              ))
            )}

            {isLast && chunk.length > 0 && (
              <tr
                style={{
                  background: "#f1f5f9",
                  fontWeight: 800,
                  borderTop: "2px solid #cbd5e1",
                }}
              >
                <td style={{ padding: "5.5px 6px" }}>GRAND TOTAL</td>
                <td
                  style={{
                    padding: "5.5px 5px",
                    textAlign: "right",
                    color: "#4338ca",
                  }}
                >
                  {formatCount(totals.total_tickets_counts)}
                </td>
                <td
                  style={{
                    padding: "5.5px 5px",
                    textAlign: "right",
                    color: "#059669",
                  }}
                >
                  {formatCount(totals.closed_in_period)}
                </td>
                <td style={{ padding: "5.5px 5px", textAlign: "right" }}>
                  {formatCount(totals.hold)}
                </td>
                <td style={{ padding: "5.5px 5px", textAlign: "right" }}>
                  {formatCount(totals.assigned)}
                </td>
                <td style={{ padding: "5.5px 5px", textAlign: "right" }}>
                  {formatCount(totals.awaiting_employee)}
                </td>
                <td style={{ padding: "5.5px 5px", textAlign: "right" }}>
                  {formatCount(totals.close_request)}
                </td>
                <td
                  style={{
                    padding: "5.5px 5px",
                    textAlign: "right",
                    color: "#be123c",
                  }}
                >
                  {formatCount(totals.overdue)}
                </td>
                <td style={{ padding: "5.5px 5px", textAlign: "right" }}>
                  {formatCount(totals.student_counts)}
                </td>
                <td style={{ padding: "5.5px 5px", textAlign: "right" }}>
                  {formatCount(totals.trainer_counts)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>,
    );
  });

  // 2. Category Summary Page
  rawPages.push(
    <div key="category-summary-page">
      {renderPageHeader(
        "Ticket Categories Aggregated Breakdown",
        `Categories (${categoryList.length})`,
      )}

      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 9.5,
        }}
      >
        <thead>
          <tr style={{ background: "#4f46e5", color: "#ffffff" }}>
            <th style={{ padding: "6px 8px", textAlign: "center", width: 42 }}>
              #
            </th>
            <th style={{ padding: "6px 8px", textAlign: "left" }}>
              Category Name
            </th>
            <th style={{ padding: "6px 8px", textAlign: "right", width: 100 }}>
              Tickets Raised
            </th>
            <th style={{ padding: "6px 8px", textAlign: "right", width: 90 }}>
              Share (%)
            </th>
            <th style={{ padding: "6px 8px", textAlign: "left", width: 160 }}>
              Peak {isMonthWise ? "Month" : "Date"}
            </th>
          </tr>
        </thead>
        <tbody>
          {categoryList.length === 0 ? (
            <tr>
              <td
                colSpan={5}
                style={{ padding: 20, textAlign: "center", color: "#64748b" }}
              >
                No category data found
              </td>
            </tr>
          ) : (
            categoryList.map((cat, idx) => (
              <tr
                key={cat.key || idx}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "5.5px 8px", textAlign: "center" }}>
                  {idx + 1}
                </td>
                <td style={{ padding: "5.5px 8px", fontWeight: 600 }}>
                  {cat.category_name}
                </td>
                <td
                  style={{
                    padding: "5.5px 8px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "#4338ca",
                  }}
                >
                  {formatCount(cat.ticket_count)}
                </td>
                <td style={{ padding: "5.5px 8px", textAlign: "right" }}>
                  {cat.share_pct}%
                </td>
                <td style={{ padding: "5.5px 8px", color: "#475569" }}>
                  {cat.peak_label || "–"}
                </td>
              </tr>
            ))
          )}
          {categoryList.length > 0 && (
            <tr
              style={{
                background: "#eef2ff",
                fontWeight: 800,
                borderTop: "2px solid #c7d2fe",
              }}
            >
              <td />
              <td style={{ padding: "6px 8px" }}>
                ALL CATEGORIES ({categoryList.length})
              </td>
              <td
                style={{
                  padding: "6px 8px",
                  textAlign: "right",
                  color: "#4338ca",
                }}
              >
                {formatCount(
                  categoryList.reduce((s, c) => s + (c.ticket_count || 0), 0),
                )}
              </td>
              <td style={{ padding: "6px 8px", textAlign: "right" }}>100.0%</td>
              <td />
            </tr>
          )}
        </tbody>
      </table>
    </div>,
  );

  // 3. Horizontal Category x Date/Month Matrix Pages (chunks of up to 9 date columns)
  if (matrixDates.length > 0 && categoryList.length > 0) {
    const colChunkSize = 9;
    for (let cStart = 0; cStart < matrixDates.length; cStart += colChunkSize) {
      const dateSlice = matrixDates.slice(cStart, cStart + colChunkSize);
      const chunkNum = Math.floor(cStart / colChunkSize) + 1;
      const totalMatrixColPages = Math.ceil(matrixDates.length / colChunkSize);

      rawPages.push(
        <div key={`matrix-page-${chunkNum}`}>
          {renderPageHeader(
            `Category Matrix (${isMonthWise ? "Month-Wise" : "Date-Wise"} Columns)`,
            `Matrix ${chunkNum}/${totalMatrixColPages}`,
          )}

          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 8.5,
            }}
          >
            <thead>
              <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                <th style={{ padding: "5px 6px", textAlign: "left" }}>
                  Category
                </th>
                {dateSlice.map((d) => (
                  <th
                    key={d.key}
                    style={{
                      padding: "5px 4px",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {d.shortDate}
                  </th>
                ))}
                <th
                  style={{
                    padding: "5px 6px",
                    textAlign: "right",
                    background: "#1e293b",
                  }}
                >
                  TOTAL
                </th>
              </tr>
            </thead>
            <tbody>
              {categoryList.map((cat, idx) => (
                <tr
                  key={cat.key || idx}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <td style={{ padding: "4.5px 6px", fontWeight: 600 }}>
                    {cat.category_name}
                  </td>
                  {dateSlice.map((d) => {
                    const val = cat.dailyMap?.[d.key] || 0;
                    return (
                      <td
                        key={d.key}
                        style={{
                          padding: "4.5px 4px",
                          textAlign: "right",
                          color: val > 0 ? "#0f172a" : "#94a3b8",
                          fontWeight: val > 0 ? 600 : 400,
                        }}
                      >
                        {val > 0 ? formatCount(val) : "–"}
                      </td>
                    );
                  })}
                  <td
                    style={{
                      padding: "4.5px 6px",
                      textAlign: "right",
                      fontWeight: 700,
                      color: "#4338ca",
                      background: "#f8fafc",
                    }}
                  >
                    {formatCount(cat.ticket_count)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    }
  }

  return (
    <div>
      {rawPages.map((pageContent, pIdx) => (
        <div
          key={`tickets-pdf-page-${pIdx}`}
          className="accounts_pdf_page"
          style={PDF_PAGE_STYLE}
        >
          <div>{pageContent}</div>
          {renderFooter(pIdx + 1, rawPages.length)}
        </div>
      ))}
    </div>
  );
}

export default function TicketsDetailsReport({
  onBack,
  onSwitchTab,
  summaryStartAndEndDate = [],
}) {
  const [selectedDates, setSelectedDates] = useState(
    summaryStartAndEndDate && summaryStartAndEndDate.length === 2
      ? summaryStartAndEndDate
      : getThisMonthDateRange(),
  );
  const [dateType, setDateType] = useState("date"); // "date" | "month"
  const [selectedMonths, setSelectedMonths] = useState(() => getLast3Months());
  const isMonthWise = dateType === "month";

  const [isViewPending, startViewTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSubTab, setActiveSubTab] = useState("daily"); // "daily" | "categories"
  const [uiSubTab, setUiSubTab] = useState("daily");
  const [categoryViewMode, setCategoryViewMode] = useState("grouped"); // "grouped" | "datewise"
  const [uiCategoryViewMode, setUiCategoryViewMode] = useState("grouped");

  const [dailyPagination, setDailyPagination] = useState({
    page: 1,
    limit: 15,
  });
  const [categoryPagination, setCategoryPagination] = useState({
    page: 1,
    limit: 15,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [rawReports, setRawReports] = useState([]);

  const pdfTemplateRef = useRef(null);

  useEffect(() => {
    setDailyPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
    setCategoryPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
  }, [searchQuery, rawReports]);

  const fetchDetailsData = async (overrides = {}) => {
    const startDate =
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0];
    const endDate =
      overrides.endDate !== undefined ? overrides.endDate : selectedDates?.[1];
    const activeDateType =
      overrides.dateType !== undefined ? overrides.dateType : dateType;

    setIsLoading(true);
    const payload = {
      start_date: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
      end_date: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
      ...(activeDateType === "month" && { date_type: "month" }),
    };

    try {
      const response = await getTicketsDetailsReportsCounts(payload);
      const root = response?.data?.data || response?.data || {};
      const list =
        activeDateType === "month"
          ? root?.month_wise_reports || root?.date_wise_reports || []
          : root?.date_wise_reports || root?.month_wise_reports || [];
      setRawReports(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("getTicketsDetailsReportsCounts error:", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to fetch tickets detailed report";
      CommonMessage("error", errorMessage);
      setRawReports([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    const initDates =
      summaryStartAndEndDate && summaryStartAndEndDate.length === 2
        ? summaryStartAndEndDate
        : getThisMonthDateRange();
    setSelectedDates(initDates);
    fetchDetailsData({
      dateType: "date",
      startDate: initDates[0],
      endDate: initDates[1],
    });
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    const defaultDates = getThisMonthDateRange();
    setDateType("date");
    setSelectedMonths(getLast3Months());
    setSelectedDates(defaultDates);
    setSearchQuery("");
    setDailyPagination((prev) => ({ ...prev, page: 1 }));
    fetchDetailsData({
      dateType: "date",
      startDate: defaultDates[0],
      endDate: defaultDates[1],
    });
  };

  const handleDateTypeChange = (nextType) => {
    if (nextType === dateType) return;
    setDateType(nextType);
    setDailyPagination((prev) => ({ ...prev, page: 1 }));
    setCategoryPagination((prev) => ({ ...prev, page: 1 }));

    if (nextType === "month") {
      const defaultMonths = getLast3Months();
      const customDates = customizeStartDateAndEndDate(defaultMonths);
      setSelectedMonths(defaultMonths);
      setSelectedDates(customDates);
      fetchDetailsData({
        dateType: "month",
        startDate: customDates[0],
        endDate: customDates[1],
      });
    } else {
      const defaultDates = getThisMonthDateRange();
      setSelectedDates(defaultDates);
      fetchDetailsData({
        dateType: "date",
        startDate: defaultDates[0],
        endDate: defaultDates[1],
      });
    }
  };

  const handleSubTabChange = (nextTab) => {
    if (nextTab === uiSubTab && nextTab === activeSubTab) return;
    setUiSubTab(nextTab);
    startViewTransition(() => setActiveSubTab(nextTab));
  };

  const handleCategoryViewModeChange = (nextMode) => {
    if (nextMode === uiCategoryViewMode && nextMode === categoryViewMode) {
      return;
    }
    setUiCategoryViewMode(nextMode);
    startViewTransition(() => setCategoryViewMode(nextMode));
  };

  // Parse API date_wise_reports / month_wise_reports
  const parsedData = useMemo(() => {
    const dailySummary = [];
    const categoriesMap = {};

    let grandTotalTickets = 0;
    let grandClosedInPeriod = 0;
    let grandClosedCohort = 0;
    let grandHold = 0;
    let grandAssigned = 0;
    let grandAwaiting = 0;
    let grandCloseReq = 0;
    let grandOverdue = 0;
    let grandStudent = 0;
    let grandTrainer = 0;

    (rawReports || []).forEach((day, dayIdx) => {
      const periodMeta = getReportPeriodMeta(day, dayIdx);
      const periodKey = periodMeta.key;
      const statusRow =
        (Array.isArray(day?.statusCount)
          ? day.statusCount[0]
          : day?.statusCount) || {};
      const closedRow =
        (Array.isArray(day?.closed_ticket_counts)
          ? day.closed_ticket_counts[0]
          : day?.closed_ticket_counts) || {};
      const cats = Array.isArray(day?.categoryCount) ? day.categoryCount : [];

      const totalTickets = toSafeCount(statusRow.total_tickets_counts);
      const awaitingEmployee = toSafeCount(statusRow.awaiting_employee);
      const hold = toSafeCount(statusRow.hold);
      const closedCohort = toSafeCount(statusRow.closed);
      const overdue = toSafeCount(statusRow.overdue);
      const assigned = toSafeCount(statusRow.assigned);
      const closeRequest = toSafeCount(statusRow.close_request);
      const studentCounts = toSafeCount(statusRow.student_counts);
      const trainerCounts = toSafeCount(statusRow.trainer_counts);
      const closedInPeriod = toSafeCount(
        closedRow.total_tickets_counts ?? closedCohort,
      );

      grandTotalTickets += totalTickets;
      grandClosedInPeriod += closedInPeriod;
      grandClosedCohort += closedCohort;
      grandHold += hold;
      grandAssigned += assigned;
      grandAwaiting += awaitingEmployee;
      grandCloseReq += closeRequest;
      grandOverdue += overdue;
      grandStudent += studentCounts;
      grandTrainer += trainerCounts;

      const dayCats = cats
        .map((c) => {
          const catName = String(c.category_name || "Uncategorized")
            .replace(/\s+/g, " ")
            .trim();
          const catKey = String(c.category_id ?? catName);
          const count = toSafeCount(c.ticket_count);

          if (!categoriesMap[catKey]) {
            categoriesMap[catKey] = {
              key: catKey,
              category_id: c.category_id,
              category_name: catName,
              ticket_count: 0,
              peak_count: 0,
              peak_label: "",
              dailyMap: {},
            };
          }

          categoriesMap[catKey].ticket_count += count;
          categoriesMap[catKey].dailyMap[periodKey] =
            (categoriesMap[catKey].dailyMap[periodKey] || 0) + count;
          if (count > categoriesMap[catKey].peak_count) {
            categoriesMap[catKey].peak_count = count;
            categoriesMap[catKey].peak_label =
              `${periodMeta.shortDate} (${formatCount(count)})`;
          }

          return {
            key: catKey,
            category_id: c.category_id,
            category_name: catName,
            ticket_count: count,
          };
        })
        .sort((a, b) => b.ticket_count - a.ticket_count);

      dailySummary.push({
        key: periodKey,
        date: day?.date,
        month: day?.month,
        start_date: day?.start_date,
        end_date: day?.end_date,
        sortKey: periodMeta.sortKey,
        displayDate: periodMeta.displayDate,
        shortDate: periodMeta.shortDate,
        weekday: periodMeta.weekday,
        total_tickets_counts: totalTickets,
        closed_in_period: closedInPeriod,
        closed: closedCohort,
        hold,
        assigned,
        awaiting_employee: awaitingEmployee,
        close_request: closeRequest,
        overdue,
        student_counts: studentCounts,
        trainer_counts: trainerCounts,
        categories: dayCats,
      });
    });

    dailySummary.sort((a, b) =>
      String(b.sortKey || "").localeCompare(String(a.sortKey || "")),
    );

    const allCategories = Object.values(categoriesMap)
      .map((cat) => ({
        ...cat,
        share_pct:
          grandTotalTickets > 0
            ? ((cat.ticket_count / grandTotalTickets) * 100).toFixed(1)
            : "0.0",
      }))
      .sort((a, b) => b.ticket_count - a.ticket_count);

    const activeQueue =
      grandHold + grandAssigned + grandAwaiting + grandCloseReq;
    const periodDivisor = Math.max(1, dailySummary.length);
    const dailyAvg = (grandTotalTickets / periodDivisor).toFixed(1);
    const resolutionRate =
      grandTotalTickets > 0
        ? ((grandClosedCohort / grandTotalTickets) * 100).toFixed(1)
        : "0.0";
    const activeRate =
      grandTotalTickets > 0
        ? ((activeQueue / grandTotalTickets) * 100).toFixed(1)
        : "0.0";
    const overdueRate =
      grandTotalTickets > 0
        ? ((grandOverdue / grandTotalTickets) * 100).toFixed(1)
        : "0.0";

    return {
      dailySummary,
      allCategories,
      totals: {
        total_tickets_counts: grandTotalTickets,
        closed_in_period: grandClosedInPeriod,
        closed: grandClosedCohort,
        hold: grandHold,
        assigned: grandAssigned,
        awaiting_employee: grandAwaiting,
        close_request: grandCloseReq,
        overdue: grandOverdue,
        student_counts: grandStudent,
        trainer_counts: grandTrainer,
        active_queue: activeQueue,
        daily_avg: dailyAvg,
        resolution_rate: resolutionRate,
        active_rate: activeRate,
        overdue_rate: overdueRate,
      },
    };
  }, [rawReports]);

  const filteredDaily = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return parsedData.dailySummary;
    return parsedData.dailySummary.filter(
      (d) =>
        d.displayDate.toLowerCase().includes(q) ||
        d.weekday.toLowerCase().includes(q) ||
        String(d.date || "")
          .toLowerCase()
          .includes(q),
    );
  }, [parsedData.dailySummary, searchQuery]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return parsedData.allCategories;
    return parsedData.allCategories.filter((c) =>
      c.category_name.toLowerCase().includes(q),
    );
  }, [parsedData.allCategories, searchQuery]);

  const matrixDates = useMemo(
    () =>
      [...(parsedData.dailySummary || [])].sort((a, b) =>
        String(a.sortKey || "").localeCompare(String(b.sortKey || "")),
      ),
    [parsedData.dailySummary],
  );

  const maxCategoryCount = useMemo(
    () =>
      Math.max(
        1,
        ...(parsedData.allCategories.map((c) => c.ticket_count) || [1]),
      ),
    [parsedData.allCategories],
  );

  const dailyFooterSums = useMemo(
    () =>
      filteredDaily.reduce(
        (acc, r) => ({
          total_tickets_counts:
            acc.total_tickets_counts + (r.total_tickets_counts || 0),
          closed_in_period: acc.closed_in_period + (r.closed_in_period || 0),
          hold: acc.hold + (r.hold || 0),
          assigned: acc.assigned + (r.assigned || 0),
          awaiting_employee:
            acc.awaiting_employee + (r.awaiting_employee || 0),
          close_request: acc.close_request + (r.close_request || 0),
          overdue: acc.overdue + (r.overdue || 0),
          student_counts: acc.student_counts + (r.student_counts || 0),
          trainer_counts: acc.trainer_counts + (r.trainer_counts || 0),
        }),
        {
          total_tickets_counts: 0,
          closed_in_period: 0,
          hold: 0,
          assigned: 0,
          awaiting_employee: 0,
          close_request: 0,
          overdue: 0,
          student_counts: 0,
          trainer_counts: 0,
        },
      ),
    [filteredDaily],
  );

  // Table Columns
  const dailyColumns = useMemo(
    () => [
      {
        title: isMonthWise ? "Month" : "Date",
        key: "displayDate",
        dataIndex: "displayDate",
        fixed: "left",
        width: isMonthWise ? 215 : 155,
        sorter: (a, b) =>
          String(a.sortKey || "").localeCompare(String(b.sortKey || "")),
        render: (text, record) => (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
            {record.weekday && (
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
                {record.weekday}
              </span>
            )}
          </div>
        ),
      },
      {
        title: "TOTAL",
        key: "total_tickets_counts",
        dataIndex: "total_tickets_counts",
        align: "right",
        width: 95,
        sorter: (a, b) => a.total_tickets_counts - b.total_tickets_counts,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#4f46e5" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "CLOSED (PER)",
        key: "closed_in_period",
        dataIndex: "closed_in_period",
        align: "right",
        width: 115,
        sorter: (a, b) => a.closed_in_period - b.closed_in_period,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#059669" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "HOLD",
        key: "hold",
        dataIndex: "hold",
        align: "right",
        width: 85,
        sorter: (a, b) => a.hold - b.hold,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#d97706" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "ASSIGNED",
        key: "assigned",
        dataIndex: "assigned",
        align: "right",
        width: 95,
        sorter: (a, b) => a.assigned - b.assigned,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0284c7" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "AWAITING EMP",
        key: "awaiting_employee",
        dataIndex: "awaiting_employee",
        align: "right",
        width: 120,
        sorter: (a, b) => a.awaiting_employee - b.awaiting_employee,
        render: (val) => formatCount(val),
      },
      {
        title: "CLOSE REQ",
        key: "close_request",
        dataIndex: "close_request",
        align: "right",
        width: 105,
        sorter: (a, b) => a.close_request - b.close_request,
        render: (val) => formatCount(val),
      },
      {
        title: "OVERDUE",
        key: "overdue",
        dataIndex: "overdue",
        align: "right",
        width: 95,
        sorter: (a, b) => a.overdue - b.overdue,
        render: (val) => (
          <span
            style={{
              fontWeight: val > 0 ? 700 : 500,
              color: val > 0 ? "#e11d48" : "#64748b",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "STUDENT",
        key: "student_counts",
        dataIndex: "student_counts",
        align: "right",
        width: 95,
        sorter: (a, b) => a.student_counts - b.student_counts,
        render: (val) => formatCount(val),
      },
      {
        title: "TRAINER",
        key: "trainer_counts",
        dataIndex: "trainer_counts",
        align: "right",
        width: 95,
        sorter: (a, b) => a.trainer_counts - b.trainer_counts,
        render: (val) => formatCount(val),
      },
    ],
    [isMonthWise],
  );

  const categorySummaryColumns = useMemo(
    () => [
      {
        title: "#",
        key: "sno",
        width: 56,
        align: "center",
        render: (_t, _r, idx) =>
          (categoryPagination.page - 1) * categoryPagination.limit + idx + 1,
      },
      {
        title: "CATEGORY NAME",
        key: "category_name",
        dataIndex: "category_name",
        width: 240,
        sorter: (a, b) => a.category_name.localeCompare(b.category_name),
        render: (text) => (
          <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
        ),
      },
      {
        title: "TICKETS RAISED",
        key: "ticket_count",
        dataIndex: "ticket_count",
        align: "right",
        width: 140,
        sorter: (a, b) => a.ticket_count - b.ticket_count,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#4f46e5" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "SHARE (%)",
        key: "share_pct",
        dataIndex: "share_pct",
        align: "right",
        width: 105,
        render: (val) => (
          <span
            style={{
              background: "#f1f5f9",
              color: "#334155",
              fontWeight: 600,
              fontSize: "11px",
              padding: "2px 8px",
              borderRadius: 999,
            }}
          >
            {val}%
          </span>
        ),
      },
      {
        title: "VOLUME BAR",
        key: "volume_bar",
        width: 200,
        render: (_t, record) => {
          const pct = Math.min(
            100,
            maxCategoryCount > 0
              ? Math.round((record.ticket_count / maxCategoryCount) * 100)
              : 0,
          );
          return (
            <div
              style={{
                height: 6,
                background: "#f1f5f9",
                borderRadius: 999,
                overflow: "hidden",
                width: "100%",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${pct}%`,
                  background: "#e11d48",
                  borderRadius: 999,
                }}
              />
            </div>
          );
        },
      },
      {
        title: isMonthWise ? "PEAK MONTH" : "PEAK DATE",
        key: "peak_label",
        dataIndex: "peak_label",
        width: 170,
        render: (val) => (
          <span style={{ fontSize: "12px", color: "#475569" }}>
            {val || "–"}
          </span>
        ),
      },
    ],
    [categoryPagination, maxCategoryCount, isMonthWise],
  );

  const categoryMatrixColumns = useMemo(() => {
    const baseCols = [
      {
        title: "#",
        key: "sno",
        fixed: "left",
        width: 52,
        align: "center",
        render: (_t, _r, idx) =>
          (categoryPagination.page - 1) * categoryPagination.limit + idx + 1,
      },
      {
        title: "CATEGORY",
        key: "category_name",
        dataIndex: "category_name",
        fixed: "left",
        width: 220,
        sorter: (a, b) => a.category_name.localeCompare(b.category_name),
        render: (text) => (
          <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
        ),
      },
    ];

    const dateCols = matrixDates.map((d) => ({
      title: (
        <div style={{ textAlign: "right", lineHeight: 1.2 }}>
          <div style={{ fontWeight: 700, fontSize: "11px" }}>{d.shortDate}</div>
          {d.weekday && (
            <div style={{ fontSize: "10px", color: "#64748b" }}>
              {d.weekday}
            </div>
          )}
        </div>
      ),
      key: `mat-${d.key}`,
      align: "right",
      width: isMonthWise ? 120 : 95,
      render: (_t, record) => {
        const count = record.dailyMap?.[d.key] || 0;
        if (count <= 0) return EMPTY_MATRIX_CELL;
        return (
          <span style={{ fontWeight: 600, color: "#4f46e5" }}>
            {formatCount(count)}
          </span>
        );
      },
    }));

    const totalCol = {
      title: "TOTAL",
      key: "ticket_count",
      dataIndex: "ticket_count",
      fixed: "right",
      align: "right",
      width: 95,
      sorter: (a, b) => a.ticket_count - b.ticket_count,
      render: (val) => (
        <span style={{ fontWeight: 700, color: "#e11d48" }}>
          {formatCount(val)}
        </span>
      ),
    };

    return [...baseCols, ...dateCols, totalCol];
  }, [matrixDates, isMonthWise, categoryPagination]);

  const renderExpandIcon = ({ expanded, onExpand, record, hasChildren }) => {
    if (!hasChildren) return <span style={{ width: 18, display: "inline-block" }} />;
    return (
      <button
        type="button"
        onClick={(e) => onExpand(record, e)}
        style={{
          border: "1px solid #cbd5e1",
          background: expanded ? "#eef2ff" : "#ffffff",
          color: expanded ? "#4f46e5" : "#475569",
          width: 22,
          height: 22,
          borderRadius: 6,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          padding: 0,
        }}
        aria-label={expanded ? "Collapse row" : "Expand row"}
      >
        {expanded ? <FiChevronDown size={13} /> : <FiChevronRight size={13} />}
      </button>
    );
  };

  const renderDailyExpanded = (record) => {
    const activeCats = (record?.categories || []).filter(
      (c) => c.ticket_count > 0,
    );
    return (
      <div
        style={{
          padding: "10px 14px",
          background: "#f8fafc",
          borderRadius: 8,
          border: "1px solid #e2e8f0",
        }}
      >
        <div
          style={{
            fontSize: "11.5px",
            fontWeight: 700,
            color: "#334155",
            marginBottom: 8,
          }}
        >
          Category Breakdown for {record.displayDate}
        </div>
        {activeCats.length === 0 ? (
          <span style={{ fontSize: "12px", color: "#64748b" }}>
            No category tickets raised in this period.
          </span>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {activeCats.map((cat) => (
              <div
                key={cat.key}
                style={{
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  padding: "5px 10px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: "11.5px",
                }}
              >
                <span style={{ fontWeight: 600, color: "#1e293b" }}>
                  {cat.category_name}
                </span>
                <span
                  style={{
                    fontWeight: 700,
                    color: "#e11d48",
                    background: "#fff1f2",
                    padding: "1px 7px",
                    borderRadius: 999,
                  }}
                >
                  {formatCount(cat.ticket_count)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Excel & PDF Exports
  const handleExportExcel = () => {
    if (isLoading || parsedData.dailySummary.length === 0) {
      CommonMessage("warning", "No tickets report data available to export");
      return;
    }
    try {
      const wb = XLSX.utils.book_new();
      const sStr = selectedDates?.[0]
        ? moment(selectedDates[0]).format("DD MMM YYYY")
        : "";
      const eStr = selectedDates?.[1]
        ? moment(selectedDates[1]).format("DD MMM YYYY")
        : "";
      const totals = parsedData.totals;

      const overviewRows = [
        { Metric: "Report", Value: "Tickets Detailed Analytics Report" },
        { Metric: "Date Range", Value: `${sStr} to ${eStr}` },
        {
          Metric: "Granularity",
          Value: isMonthWise ? "Month-Wise" : "Date-Wise",
        },
        { Metric: "Total Tickets Raised", Value: totals.total_tickets_counts },
        { Metric: "Tickets Closed (Period)", Value: totals.closed_in_period },
        { Metric: "Tickets Closed (Cohort)", Value: totals.closed },
        { Metric: "Resolution Rate (%)", Value: `${totals.resolution_rate}%` },
        { Metric: "Active Open Queue", Value: totals.active_queue },
        { Metric: "Hold", Value: totals.hold },
        { Metric: "Assigned", Value: totals.assigned },
        { Metric: "Awaiting Employee", Value: totals.awaiting_employee },
        { Metric: "Close Request", Value: totals.close_request },
        { Metric: "Overdue", Value: totals.overdue },
        { Metric: "Student Raised", Value: totals.student_counts },
        { Metric: "Trainer Raised", Value: totals.trainer_counts },
      ];
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(overviewRows),
        "Overview KPIs",
      );

      const ledgerRows = parsedData.dailySummary.map((d) => ({
        ...(isMonthWise
          ? { Month: d.displayDate, Cycle: d.weekday }
          : { Date: d.displayDate, Day: d.weekday }),
        "Total Tickets": d.total_tickets_counts,
        "Closed (Period)": d.closed_in_period,
        "Closed (Cohort)": d.closed,
        Hold: d.hold,
        Assigned: d.assigned,
        "Awaiting Employee": d.awaiting_employee,
        "Close Request": d.close_request,
        Overdue: d.overdue,
        "Student Raised": d.student_counts,
        "Trainer Raised": d.trainer_counts,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(ledgerRows),
        isMonthWise ? "Month-Wise Ledger" : "Date-Wise Ledger",
      );

      const categorySummaryRows = parsedData.allCategories.map((c, idx) => ({
        "S.No": idx + 1,
        "Category Name": c.category_name,
        "Tickets Raised": c.ticket_count,
        "Share (%)": `${c.share_pct}%`,
        [isMonthWise ? "Peak Month" : "Peak Date"]: c.peak_label || "-",
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(categorySummaryRows),
        "Category Summary",
      );

      const matrixRows = parsedData.allCategories.map((cat, idx) => {
        const rowObj = {
          "S.No": idx + 1,
          "Category Name": cat.category_name,
          Total: cat.ticket_count,
        };
        matrixDates.forEach((d) => {
          const label =
            !isMonthWise && d.date
              ? moment(d.date).format("DD-MMM-YY")
              : d.displayDate;
          rowObj[label] = cat.dailyMap?.[d.key] || 0;
        });
        return rowObj;
      });
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(matrixRows),
        isMonthWise ? "Category Month-Wise" : "Category Date-Wise",
      );

      const sFile = selectedDates?.[0]
        ? moment(selectedDates[0]).format("DD-MMM-YYYY")
        : "Start";
      const eFile = selectedDates?.[1]
        ? moment(selectedDates[1]).format("DD-MMM-YYYY")
        : "End";
      XLSX.writeFile(
        wb,
        `Tickets ${isMonthWise ? "Month-Wise " : ""}Detailed Report ${sFile} to ${eFile}.xlsx`,
      );
      CommonMessage("success", "Excel report downloaded!");
    } catch (err) {
      console.error("Excel export error:", err);
      CommonMessage("error", "Failed to export Excel report");
    }
  };

  const handleExportPDF = async () => {
    if (isLoading) {
      CommonMessage("warning", "Please wait for data to finish loading");
      return;
    }
    const toastKey = "tickets-details-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Tickets Detailed PDF...",
        key: toastKey,
        duration: 0,
      });
      await new Promise((r) => setTimeout(r, 80));
      if (document.fonts) await document.fonts.ready;

      const sStr = selectedDates?.[0]
        ? moment(selectedDates[0]).format("DD-MMM-YYYY")
        : "Start";
      const eStr = selectedDates?.[1]
        ? moment(selectedDates[1]).format("DD-MMM-YYYY")
        : "End";

      await exportReportPagesToPdf({
        rootEl: pdfTemplateRef.current,
        filename: `Tickets ${isMonthWise ? "Month-Wise " : ""}Detailed Report ${sStr} to ${eStr}.pdf`,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Tickets Detailed PDF (${curr}/${total})...`,
              key: toastKey,
              duration: 0,
            });
          }
        },
      });
      message.destroy(toastKey);
      CommonMessage("success", "PDF downloaded successfully!");
    } catch (err) {
      message.destroy(toastKey);
      console.error("PDF export error:", err);
      CommonMessage("error", "Failed to generate PDF");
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
              Paginated HD executive audit PDF
            </span>
          </div>
        </div>
      ),
      onClick: handleExportPDF,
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
              Multi-sheet workbook (.xlsx)
            </span>
          </div>
        </div>
      ),
      onClick: handleExportExcel,
    },
  ];

  return (
    <div className="presales_report_wrapper">
      {/* 1. Header Bar */}
      <div className="presales_header_card" style={{ marginBottom: 14 }}>
        <div className="presales_header_left">
          {onBack && (
            <Tooltip placement="top" title="Back to Management Summary">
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
              Tickets Detailed Analytics
            </h1>
            <p className="presales_header_subtitle">
              Date-wise & month-wise support volume, status lifecycle, requester
              mix, and category distribution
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

      {/* 2. Top Tabs Bar (Summary | Detailed + Date-Wise | Month-Wise) */}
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
              onSwitchTab &&
              onSwitchTab("summary", {
                selectedDates,
              })
            }
          >
            <FiBarChart2 size={15} />
            <span>Summary</span>
          </button>
          <button
            type="button"
            className="accounts_main_tab_btn active"
            onClick={() => onSwitchTab && onSwitchTab("detailed")}
          >
            <FiFileText size={15} />
            <span>Detailed</span>
          </button>
        </div>

        <div className="postsales_datetype_box" style={{ width: "auto" }}>
          <div className="postsales_datetype_toggle">
            <button
              type="button"
              className={`postsales_toggle_btn ${dateType === "date" ? "active" : ""}`}
              onClick={() => handleDateTypeChange("date")}
            >
              Date-Wise
            </button>
            <button
              type="button"
              className={`postsales_toggle_btn ${dateType === "month" ? "active" : ""}`}
              onClick={() => handleDateTypeChange("month")}
            >
              Month-Wise
            </button>
          </div>
        </div>
      </div>

      {/* 3. Filter Row */}
      <Row gutter={[12, 8]} style={{ marginTop: "0px" }}>
        <Col span={24}>
          <Row gutter={[12, 8]} align="middle">
            <Col
              flex={isMonthWise ? "0 0 auto" : "1 1 240px"}
              style={isMonthWise ? undefined : { maxWidth: 290 }}
            >
              {isMonthWise ? (
                <CommonDoubleMonthPicker
                  label="Select Months"
                  value={selectedMonths}
                  onChange={(dates) => {
                    if (dates && dates.length === 2 && dates[0] && dates[1]) {
                      setSelectedMonths([
                        dates[0].format("YYYY-MM"),
                        dates[1].format("YYYY-MM"),
                      ]);
                      const customizeDate = customizeStartDateAndEndDate(dates);
                      setSelectedDates(customizeDate);
                      fetchDetailsData({
                        dateType: "month",
                        startDate: customizeDate[0],
                        endDate: customizeDate[1],
                      });
                    } else {
                      const fallbackMonths = getLast3Months();
                      const customizeDate =
                        customizeStartDateAndEndDate(fallbackMonths);
                      setSelectedMonths(fallbackMonths);
                      setSelectedDates(customizeDate);
                      fetchDetailsData({
                        dateType: "month",
                        startDate: customizeDate[0],
                        endDate: customizeDate[1],
                      });
                    }
                  }}
                />
              ) : (
                <CommonMuiCustomDatePicker
                  label="Filter by Date"
                  width="100%"
                  value={selectedDates}
                  onDateChange={(dates) => {
                    setSelectedDates(dates);
                    fetchDetailsData({
                      dateType: "date",
                      startDate: dates?.[0],
                      endDate: dates?.[1],
                    });
                  }}
                />
              )}
            </Col>
          </Row>
        </Col>
      </Row>

      <Divider className="customer_statusupdate_divider" />

      {/* 4. Main Content */}
      {isLoading ? (
        <TicketsDetailsSkeleton />
      ) : (
        <>
          {/* Executive KPI Cards */}
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_indigo">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Total Tickets Raised</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5" }}
                    >
                      {formatCount(parsedData.totals.total_tickets_counts)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <IoTicketOutline size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge">
                    <FiTrendingUp size={12} />
                    <span>
                      Avg: {parsedData.totals.daily_avg} /{" "}
                      {isMonthWise ? "mo" : "day"}
                    </span>
                  </span>
                  <span className="presales_stat_subtext">
                    {parsedData.dailySummary.length}{" "}
                    {isMonthWise ? "months" : "days"}
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_emerald">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Tickets Closed</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669" }}
                    >
                      {formatCount(parsedData.totals.closed_in_period)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiCheckCircle size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge">
                    <HiOutlineSparkles size={12} />
                    <span>{parsedData.totals.resolution_rate}% Resolved</span>
                  </span>
                  <span className="presales_stat_subtext">
                    cohort: {formatCount(parsedData.totals.closed)}
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_amber">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Active Open Queue</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#d97706" }}
                    >
                      {formatCount(parsedData.totals.active_queue)}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiClock size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge">
                    <FiClock size={12} />
                    <span>{parsedData.totals.active_rate}% Open</span>
                  </span>
                  <span className="presales_stat_subtext">
                    Hold: {formatCount(parsedData.totals.hold)} • Assg:{" "}
                    {formatCount(parsedData.totals.assigned)}
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_rose">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Overdue & Origin</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#e11d48" }}
                    >
                      {formatCount(parsedData.totals.overdue)}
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
                      {parsedData.totals.overdue > 0
                        ? `${parsedData.totals.overdue_rate}% SLA Breach`
                        : "SLA On Track"}
                    </span>
                  </span>
                  <span className="presales_stat_subtext">
                    Stu: {formatCount(parsedData.totals.student_counts)} • Tr:{" "}
                    {formatCount(parsedData.totals.trainer_counts)}
                  </span>
                </div>
              </div>
            </Col>
          </Row>

          {/* Subtabs & Data Tables */}
          <div
            className="accounts_details_table_card"
            style={{ marginTop: 22 }}
          >
            <div className="accounts_details_toolbar">
              <div className="accounts_details_subtabs">
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${
                    uiSubTab === "daily" ? "active" : ""
                  }`}
                  onClick={() => handleSubTabChange("daily")}
                >
                  <FiCalendar size={15} />
                  <span>
                    {isMonthWise ? "Month-Wise Ledger" : "Date-Wise Ledger"}
                  </span>
                  <span className="accounts_details_count_pill">
                    {filteredDaily.length}
                  </span>
                </button>
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${
                    uiSubTab === "categories" ? "active" : ""
                  }`}
                  onClick={() => handleSubTabChange("categories")}
                >
                  <FiTag size={15} />
                  <span>Category Breakdown</span>
                  <span className="accounts_details_count_pill">
                    {filteredCategories.length}
                  </span>
                </button>
              </div>

              <div className="accounts_details_toolbar_right">
                {uiSubTab === "categories" && (
                  <div
                    className="accounts_details_subtabs"
                    style={{ padding: 3 }}
                  >
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        uiCategoryViewMode === "grouped" ? "active" : ""
                      }`}
                      style={{ padding: "4px 12px", fontSize: "12px" }}
                      onClick={() => handleCategoryViewModeChange("grouped")}
                    >
                      Summary
                    </button>
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        uiCategoryViewMode === "datewise" ? "active" : ""
                      }`}
                      style={{ padding: "4px 12px", fontSize: "12px" }}
                      onClick={() => handleCategoryViewModeChange("datewise")}
                    >
                      {isMonthWise ? "Month-Wise" : "Date-Wise"}
                    </button>
                  </div>
                )}

                <Input
                  prefix={<FiSearch style={{ color: "#94a3b8" }} />}
                  placeholder={
                    uiSubTab === "daily"
                      ? isMonthWise
                        ? "Search month or cycle..."
                        : "Search date or day..."
                      : "Search category..."
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  allowClear
                  style={{
                    width: 225,
                    height: 34,
                    borderRadius: 8,
                    fontSize: 12.5,
                  }}
                />
              </div>
            </div>

            <div
              className={`accounts_table_stage ${isViewPending ? "is-pending" : ""}`}
            >
              {activeSubTab === "daily" && (
                <div key="tab-tkt-daily" className="accounts_table_fade_in">
                  <CommonTable
                    className="accounts_details_table"
                    rowKey="key"
                    checkBox="false"
                    floatingScrollOnPageScroll={true}
                    columns={dailyColumns}
                    dataSource={filteredDaily}
                    scroll={{
                      x: dailyColumns.reduce(
                        (total, col) => total + (col.width || 110),
                        48,
                      ),
                    }}
                    limit={dailyPagination.limit}
                    page_number={dailyPagination.page}
                    totalPageNumber={filteredDaily.length}
                    pageSizeOptions={["10", "15", "30", "50"]}
                    showTotal={(total) =>
                      `Showing ${total} ${isMonthWise ? "Months" : "Days"}`
                    }
                    onPaginationChange={({ page, limit }) =>
                      setDailyPagination({ page, limit })
                    }
                    expandable={{
                      expandedRowRender: renderDailyExpanded,
                      expandIcon: ({ expanded, onExpand, record }) =>
                        renderExpandIcon({
                          expanded,
                          onExpand,
                          record,
                          hasChildren: true,
                        }),
                    }}
                    summary={() => (
                      <Table.Summary>
                        <Table.Summary.Row>
                          <Table.Summary.Cell index={0} />
                          <Table.Summary.Cell index={1}>
                            GRAND TOTAL
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={2} align="right">
                            <span style={{ color: "#4f46e5", fontWeight: 700 }}>
                              {formatCount(
                                dailyFooterSums.total_tickets_counts,
                              )}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            <span style={{ color: "#059669", fontWeight: 700 }}>
                              {formatCount(dailyFooterSums.closed_in_period)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <span style={{ color: "#d97706", fontWeight: 700 }}>
                              {formatCount(dailyFooterSums.hold)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            <span style={{ color: "#0284c7", fontWeight: 700 }}>
                              {formatCount(dailyFooterSums.assigned)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            {formatCount(dailyFooterSums.awaiting_employee)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={7} align="right">
                            {formatCount(dailyFooterSums.close_request)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={8} align="right">
                            <span style={{ color: "#e11d48", fontWeight: 700 }}>
                              {formatCount(dailyFooterSums.overdue)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={9} align="right">
                            {formatCount(dailyFooterSums.student_counts)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={10} align="right">
                            {formatCount(dailyFooterSums.trainer_counts)}
                          </Table.Summary.Cell>
                        </Table.Summary.Row>
                      </Table.Summary>
                    )}
                  />
                </div>
              )}

              {activeSubTab === "categories" &&
                categoryViewMode === "grouped" && (
                  <div
                    key="tab-tkt-cat-grouped"
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={categorySummaryColumns}
                      dataSource={filteredCategories}
                      scroll={{ x: 900 }}
                      limit={categoryPagination.limit}
                      page_number={categoryPagination.page}
                      totalPageNumber={filteredCategories.length}
                      pageSizeOptions={["10", "15", "30", "50"]}
                      showTotal={(total) => `Showing ${total} Categories`}
                      onPaginationChange={({ page, limit }) =>
                        setCategoryPagination({ page, limit })
                      }
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={1}>
                              ALL CATEGORIES ({filteredCategories.length})
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={2} align="right">
                              <span
                                style={{ color: "#4f46e5", fontWeight: 700 }}
                              >
                                {formatCount(
                                  filteredCategories.reduce(
                                    (s, c) => s + (c.ticket_count || 0),
                                    0,
                                  ),
                                )}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={3} align="right">
                              100.0%
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={4} />
                            <Table.Summary.Cell index={5} />
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                )}

              {activeSubTab === "categories" &&
                categoryViewMode === "datewise" && (
                  <div
                    key="tab-tkt-cat-matrix"
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={categoryMatrixColumns}
                      dataSource={filteredCategories}
                      scroll={{
                        x: categoryMatrixColumns.reduce(
                          (total, col) => total + (col.width || 100),
                          48,
                        ),
                      }}
                      limit={categoryPagination.limit}
                      page_number={categoryPagination.page}
                      totalPageNumber={filteredCategories.length}
                      pageSizeOptions={["10", "15", "30", "50"]}
                      showTotal={(total) =>
                        `Showing ${total} Categories × ${matrixDates.length} ${isMonthWise ? "Months" : "Dates"}`
                      }
                      onPaginationChange={({ page, limit }) =>
                        setCategoryPagination({ page, limit })
                      }
                    />
                  </div>
                )}
            </div>
          </div>

          {/* Off-screen PDF export template */}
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
            <div ref={pdfTemplateRef}>
              <TicketsDetailsPdfExportTemplate
                parsedData={parsedData}
                selectedDates={selectedDates}
                isMonthWise={isMonthWise}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
