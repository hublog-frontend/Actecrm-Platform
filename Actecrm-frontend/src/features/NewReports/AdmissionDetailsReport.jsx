import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useTransition,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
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
import {
  FiArrowLeft,
  FiDownload,
  FiSearch,
  FiCalendar,
  FiTrendingUp,
  FiUsers,
  FiFileText,
  FiBarChart2,
  FiChevronRight,
  FiChevronDown,
  FiTable,
  FiLayers,
  FiCompass,
} from "react-icons/fi";
import {
  HiOutlineAcademicCap,
  HiOutlineBuildingOffice2,
  HiOutlineSparkles,
} from "react-icons/hi2";
import { TbTargetArrow } from "react-icons/tb";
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
} from "../Common/Validation";
import {
  getAdmissionsDetailsReportsCounts,
  getBranches,
  getUsersByTheirRole,
} from "../ApiService/action";
import moment from "moment";
import * as XLSX from "xlsx";
import { exportReportPagesToPdf } from "./pdfExportHelper";
import "./styles.css";

const formatCount = (val) => {
  const num = Math.round(Number(val) || 0);
  return num.toLocaleString("en-IN");
};

const EMPTY_MATRIX_CELL = <span style={{ color: "#cbd5e1" }}>–</span>;

// Groups chronologically ordered period entries into Sunday-to-Saturday calendar weeks (supporting partial start/end weeks).
const groupDatesSundayToSaturday = (datesList, fallbackChunkSize = 7) => {
  if (!Array.isArray(datesList) || datesList.length === 0) return [[]];
  const groups = [];
  let currentGroup = [];
  let currentWeekKey = null;

  datesList.forEach((d) => {
    const rawDate = d?.date || d?.key;
    const strictM = moment(rawDate, "YYYY-MM-DD", true);
    const parsed = strictM.isValid() ? strictM : moment(rawDate);

    if (!parsed.isValid()) {
      if (currentGroup.length >= fallbackChunkSize) {
        groups.push(currentGroup);
        currentGroup = [];
      }
      currentWeekKey = null;
      currentGroup.push(d);
      return;
    }

    const sundayKey = parsed
      .clone()
      .subtract(parsed.day(), "days")
      .format("YYYY-MM-DD");

    if (currentWeekKey !== null && sundayKey !== currentWeekKey) {
      groups.push(currentGroup);
      currentGroup = [];
    }
    currentWeekKey = sundayKey;
    currentGroup.push(d);
  });

  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }
  return groups.length > 0 ? groups : [[]];
};

const SOURCE_FIELDS = [
  { key: "direct", label: "Direct", color: "#059669" },
  { key: "website", label: "Website", color: "#0284c7" },
  { key: "reference", label: "Reference", color: "#7c3aed" },
  { key: "smo", label: "SMO", color: "#db2777" },
  { key: "call", label: "Call", color: "#ea580c" },
  { key: "live_chat", label: "Live Chat", color: "#4f46e5" },
];

const SUB_SOURCE_FIELDS = [
  { key: "ivr", label: "IVR", parent: "Call" },
  { key: "branch", label: "Branch", parent: "Call" },
  { key: "enquiry_form", label: "Enquiry Form", parent: "Website" },
  { key: "whatsapp_website", label: "WhatsApp Web", parent: "Website" },
  { key: "google_ads", label: "Google Ads", parent: "Website" },
  { key: "instant_form", label: "Instant Form", parent: "SMO" },
  { key: "call_sub", label: "Call Sub", altKey: "reference", parent: "SMO" },
  { key: "whatsapp_smo", label: "WhatsApp SMO", parent: "SMO" },
];

const toSafeCount = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num) : 0;
};

const formatFallbackSourceLabel = (rawKey) =>
  String(rawKey || "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();

const getSubSourceVal = (subSourcesObj, field) => {
  if (!subSourcesObj || typeof subSourcesObj !== "object") return 0;
  if (
    subSourcesObj[field.key] !== undefined &&
    subSourcesObj[field.key] !== null
  ) {
    return toSafeCount(subSourcesObj[field.key]);
  }
  if (
    field.altKey &&
    subSourcesObj[field.altKey] !== undefined &&
    subSourcesObj[field.altKey] !== null
  ) {
    return toSafeCount(subSourcesObj[field.altKey]);
  }
  return 0;
};

const matchesRegion = (reg, activeRegionId) => {
  if (!activeRegionId) return true;
  const regId = String(reg?.region_id ?? reg?.id ?? "").trim();
  const regName = String(reg?.region ?? reg?.region_name ?? "")
    .toLowerCase()
    .trim();
  const target = String(activeRegionId).toLowerCase().trim();
  if (regId && regId === String(activeRegionId).trim()) return true;
  if (regName && regName === target) return true;
  if (target === "3" || target === "hub")
    return regId === "3" || regName === "hub";
  if (target === "1" || target === "chennai")
    return regId === "1" || regName === "chennai";
  if (target === "2" || target === "bangalore")
    return regId === "2" || regName === "bangalore";
  return false;
};

const matchesBranch = (br, activeBranchId) => {
  if (!activeBranchId) return true;
  const brId = String(br?.branch_id ?? br?.id ?? "").trim();
  const brName = String(br?.branch_name ?? br?.name ?? "")
    .toLowerCase()
    .trim();
  const target = String(activeBranchId).toLowerCase().trim();
  return brId === String(activeBranchId).trim() || brName === target;
};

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

/**
 * Dedicated Skeleton Loader for Admissions Detailed Report
 */
function AdmissionDetailsSkeleton() {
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
      <div className="accounts_details_ledger_card" style={{ marginTop: 18 }}>
        <div style={{ padding: 20 }}>
          <Skeleton active paragraph={{ rows: 10 }} />
        </div>
      </div>
    </div>
  );
}

/**
 * Shared render helper for clean plain region text matching AccountsDetailsReport
 */
const renderRegionTag = (regionName) => (
  <p style={{ margin: 0 }}>{regionName}</p>
);

/**
 * Shared expand/collapse icon button matching AccountsDetailsReport
 */
const renderExpandIcon = ({
  expanded,
  onExpand,
  record,
  hasChildren = true,
}) =>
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

/**
 * Normalizes either a date-wise entry ({ date }) or a month-wise entry ({ month, year, start_date, end_date }).
 */
const getReportPeriodMeta = (day, idx) => {
  if (day?.month) {
    const rawMonth = String(day.month).trim();
    const rawYear = day.year ? String(day.year).trim() : "";
    const monthMoment = moment(
      `${rawMonth} ${rawYear}`.trim(),
      ["MMMM YYYY", "MMM YYYY", "MMMM", "MMM"],
      true,
    );
    const displayDate = rawYear ? `${rawMonth} ${rawYear}` : rawMonth;
    const shortDate = monthMoment.isValid()
      ? monthMoment.format("MMM YYYY")
      : `${rawMonth.slice(0, 3)}${rawYear ? ` ${rawYear}` : ""}`;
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
 * Shared Date-Wise / Month-Wise nested table columns for expanded Branch/User panels
 */
const getEntityDailyColumns = (isMonthWise = false) => [
  {
    title: isMonthWise ? "Month" : "Date",
    dataIndex: "displayDate",
    key: "displayDate",
    width: isMonthWise ? 210 : 150,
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
  {
    title: "Admissions",
    dataIndex: "admissions",
    key: "admissions",
    align: "right",
    width: 140,
    sorter: (a, b) => (a.admissions || 0) - (b.admissions || 0),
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
];

/**
 * Expanded row inside Lead Source & Sub-Source Summary view -> Date-Wise / Month-Wise Activity
 */
function SourceExpandedPanel({
  record,
  dailySummary = [],
  periodTotals = {},
  isMonthWise = false,
  isSubSourceView = false,
}) {
  const accentColor = isSubSourceView ? "#059669" : record?.color || "#4f46e5";
  const channelTotal = toSafeCount(record?.count);

  const rows = useMemo(
    () =>
      (dailySummary || []).map((d) => {
        const cnt = toSafeCount(record?.dailyMap?.[d.key]);
        const periodTotal = toSafeCount(periodTotals?.[d.key]);
        const pctOfChannel =
          channelTotal > 0 ? ((cnt / channelTotal) * 100).toFixed(1) : "0.0";
        const pctOfPeriod =
          periodTotal > 0 ? ((cnt / periodTotal) * 100).toFixed(1) : "0.0";
        return {
          key: d.key,
          displayDate: d.displayDate,
          weekday: d.weekday,
          count: cnt,
          pctOfChannel,
          periodTotal,
          pctOfPeriod,
        };
      }),
    [dailySummary, record, periodTotals, channelTotal],
  );

  const activePeriods = useMemo(
    () => rows.filter((r) => r.count > 0).length,
    [rows],
  );

  const expandedCols = useMemo(
    () => [
      {
        title: isMonthWise ? "Month" : "Date",
        dataIndex: "displayDate",
        key: "displayDate",
        width: 155,
        render: (val, r) => (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontWeight: 600, color: "#1e293b" }}>{val}</span>
            {!isMonthWise && r.weekday && (
              <span
                style={{
                  fontSize: "10px",
                  color: "#64748b",
                  background: "#f1f5f9",
                  padding: "1px 5px",
                  borderRadius: 4,
                }}
              >
                {r.weekday}
              </span>
            )}
          </div>
        ),
      },
      {
        title: `${record?.name || "Channel"} Admissions`,
        dataIndex: "count",
        key: "count",
        align: "right",
        sorter: (a, b) => a.count - b.count,
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? accentColor : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "% of Channel Total",
        dataIndex: "pctOfChannel",
        key: "pctOfChannel",
        align: "center",
        width: 145,
        render: (val, r) => (
          <span
            style={{
              fontWeight: 600,
              color: r.count > 0 ? "#475569" : "#94a3b8",
            }}
          >
            {val}%
          </span>
        ),
      },
      {
        title: `All ${isSubSourceView ? "Sub-Sources" : "Sources"} (${isMonthWise ? "Month" : "Day"})`,
        dataIndex: "periodTotal",
        key: "periodTotal",
        align: "right",
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#475569" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: isMonthWise ? "Month Share" : "Day Share",
        dataIndex: "pctOfPeriod",
        key: "pctOfPeriod",
        align: "center",
        width: 120,
        render: (val, r) => (
          <Tag
            style={{
              margin: 0,
              fontSize: "11px",
              fontWeight: 600,
              borderRadius: 6,
              color: r.count > 0 ? accentColor : "#94a3b8",
              background: r.count > 0 ? `${accentColor}12` : "#f8fafc",
              borderColor: r.count > 0 ? `${accentColor}30` : "#e2e8f0",
            }}
          >
            {val}%
          </Tag>
        ),
      },
    ],
    [isMonthWise, isSubSourceView, record?.name, accentColor],
  );

  return (
    <div
      style={{
        padding: "12px 16px 14px 36px",
        background: "#f8fafc",
        borderTop: "1px solid #eef2f6",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a" }}
          >
            {record?.name}
          </span>
          {isSubSourceView && record?.parent && (
            <Tag
              style={{
                margin: 0,
                fontSize: "10.5px",
                fontWeight: 600,
                borderRadius: 5,
                color: "#475569",
                background: "#ffffff",
                borderColor: "#cbd5e1",
              }}
            >
              {record.parent}
            </Tag>
          )}
          <span
            style={{
              fontSize: "11px",
              fontWeight: 600,
              color: accentColor,
              background: `${accentColor}14`,
              padding: "2px 8px",
              borderRadius: 999,
            }}
          >
            {isMonthWise ? "Month-Wise Activity" : "Date-Wise Activity"} (
            {activePeriods}/{rows.length} Active)
          </span>
        </div>
        <span style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
          Total:{" "}
          <span style={{ color: accentColor }}>
            {formatCount(channelTotal)}
          </span>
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
        columns={expandedCols}
        dataSource={rows}
        scroll={{ x: "max-content" }}
      />
    </div>
  );
}

/**
 * Expanded row inside Branch Breakdown (Summary view) -> Date-Wise Data | Users
 */
function BranchExpandedPanel({ branch, isMonthWise = false }) {
  const [innerTab, setInnerTab] = useState("daily");

  const dailyData = useMemo(() => {
    const list = branch?.dailyHistory || [];
    return list;
  }, [branch?.dailyHistory]);

  const usersData = branch?.usersList || [];
  const branchTotal = branch?.admissions || 0;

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
          {branch?.name} ({branch?.region_name})
        </span>
      </div>

      {innerTab === "daily" ? (
        <CommonTable
          className="accounts_details_table accounts_nested_table"
          rowKey={(r) => r.key || r.date}
          size="small"
          checkBox="false"
          sticky={false}
          tableLayout="auto"
          dataSource={dailyData}
          columns={getEntityDailyColumns(isMonthWise)}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50"],
            size: "small",
          }}
        />
      ) : (
        <CommonTable
          className="accounts_details_table accounts_nested_table"
          rowKey="id"
          size="small"
          checkBox="false"
          sticky={false}
          tableLayout="auto"
          dataSource={usersData}
          pagination={{ pageSize: 10, size: "small" }}
          columns={[
            {
              title: "User",
              key: "u",
              render: (_, u) => (
                <span style={{ fontWeight: 600 }}>
                  <span style={{ color: "#4f46e5", fontFamily: "monospace" }}>
                    {u.view_user_id}
                  </span>{" "}
                  - {u.user_name}
                </span>
              ),
            },
            {
              title: "Admissions",
              dataIndex: "admissions",
              key: "admissions",
              align: "right",
              sorter: (a, b) => a.admissions - b.admissions,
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
              title: "Branch Share %",
              dataIndex: "admissions",
              key: "share_pct",
              align: "right",
              render: (val) => {
                const pct =
                  branchTotal > 0
                    ? ((val / branchTotal) * 100).toFixed(1)
                    : "0.0";
                return (
                  <span style={{ fontWeight: 600, color: "#475569" }}>
                    {pct}%
                  </span>
                );
              },
            },
          ]}
        />
      )}
    </div>
  );
}

/**
 * Expanded row inside User Ledger (Summary view) -> Day-by-Day Admissions
 */
function UserExpandedPanel({ user, isMonthWise = false }) {
  const dailyData = useMemo(() => {
    const list = user?.dailyHistory || [];
    return list;
  }, [user?.dailyHistory]);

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
            {user?.view_user_id}
          </span>{" "}
          {user?.user_name} ({user?.branch_name})
        </div>

        <span style={{ fontSize: "11.5px", fontWeight: 600, color: "#64748b" }}>
          {dailyData.length} {isMonthWise ? "Months" : "Days"}
        </span>
      </div>

      <CommonTable
        className="accounts_details_table accounts_nested_table"
        rowKey={(r) => r.key || r.date}
        size="small"
        checkBox="false"
        sticky={false}
        tableLayout="auto"
        dataSource={dailyData}
        columns={getEntityDailyColumns(isMonthWise)}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ["10", "20", "50"],
          size: "small",
        }}
      />
    </div>
  );
}

/**
 * Portal-rendered floating hover card for Date-Wise Horizontal Matrix cells
 */
const MatrixHoverTooltip = forwardRef(function MatrixHoverTooltip(_, ref) {
  const [tip, setTip] = useState(null);

  useImperativeHandle(
    ref,
    () => ({
      show(payload, anchorEl) {
        if (!anchorEl || !payload) return;
        const rect = anchorEl.getBoundingClientRect();
        const cardWidth = 248;
        const estimatedHeight = payload.entityType === "branch" ? 190 : 156;
        const placeBelow = rect.top < estimatedHeight + 18;
        const centerX = rect.left + rect.width / 2;
        const left = Math.max(
          12,
          Math.min(window.innerWidth - cardWidth - 12, centerX - cardWidth / 2),
        );
        const arrowLeft = Math.max(
          16,
          Math.min(cardWidth - 16, centerX - left),
        );
        const top = placeBelow ? rect.bottom + 10 : rect.top - 10;

        setTip({
          ...payload,
          left,
          top,
          arrowLeft,
          placeBelow,
          cardWidth,
        });
      },
      hide() {
        setTip(null);
      },
    }),
    [],
  );

  useEffect(() => {
    if (!tip) return undefined;
    const handleScroll = () => setTip(null);
    window.addEventListener("scroll", handleScroll, {
      capture: true,
      passive: true,
    });
    return () =>
      window.removeEventListener("scroll", handleScroll, { capture: true });
  }, [Boolean(tip)]);

  if (!tip || typeof document === "undefined") return null;

  const {
    count,
    displayDate,
    weekday,
    entityType,
    entityName,
    entityBadge,
    subLabel,
    rangeTotal,
    topUsers,
  } = tip;

  return createPortal(
    <div
      style={{
        position: "fixed",
        left: tip.left,
        top: tip.top,
        width: tip.cardWidth,
        transform: tip.placeBelow ? "translateY(0)" : "translateY(-100%)",
        zIndex: 9999,
        pointerEvents: "none",
      }}
    >
      <div
        className="accounts_matrix_tooltip"
        style={{
          position: "relative",
          background: "#ffffff",
          borderRadius: 12,
          border: "1px solid #e2e8f0",
          boxShadow:
            "0 14px 34px rgba(15, 23, 42, 0.14), 0 4px 10px rgba(15, 23, 42, 0.06)",
          overflow: "hidden",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <div
          style={{
            background: "linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)",
            borderBottom: "1px solid #e2e8f0",
            padding: "9px 12px",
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
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                minWidth: 0,
              }}
            >
              {entityBadge && (
                <span
                  style={{
                    fontFamily: "monospace",
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#4338ca",
                    background: "#ffffff",
                    border: "1px solid #c7d2fe",
                    padding: "1px 5px",
                    borderRadius: 4,
                    flexShrink: 0,
                  }}
                >
                  {entityBadge}
                </span>
              )}
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#0f172a",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {entityName}
              </span>
            </div>

            {entityType === "branch" && subLabel && (
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "#4f46e5",
                  background: "#ffffff",
                  border: "1px solid #c7d2fe",
                  padding: "1px 6px",
                  borderRadius: 999,
                  flexShrink: 0,
                }}
              >
                {subLabel}
              </span>
            )}
          </div>

          <div
            style={{
              fontSize: "10.5px",
              color: "#64748b",
              marginTop: 2,
              fontWeight: 500,
            }}
          >
            {displayDate} · {weekday}
          </div>
        </div>

        <div style={{ padding: "8px 12px 10px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "12px",
              padding: "3px 0",
            }}
          >
            <span style={{ color: "#475569", fontWeight: 500 }}>
              Day Admissions
            </span>
            <span
              style={{
                fontWeight: 800,
                color: count > 0 ? "#059669" : "#94a3b8",
                fontSize: "13px",
              }}
            >
              {formatCount(count)}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "11px",
              padding: "3px 0 5px",
              borderBottom:
                Array.isArray(topUsers) && topUsers.length > 0
                  ? "1px dashed #e2e8f0"
                  : "none",
            }}
          >
            <span style={{ color: "#64748b" }}>Period Total</span>
            <span style={{ fontWeight: 700, color: "#0f172a" }}>
              {formatCount(rangeTotal)}
            </span>
          </div>

          {Array.isArray(topUsers) && topUsers.length > 0 && (
            <div style={{ marginTop: 6 }}>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                  marginBottom: 4,
                }}
              >
                Top Contributors
              </div>
              {topUsers.slice(0, 3).map((tu) => (
                <div
                  key={tu.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: "11px",
                    padding: "1.5px 0",
                  }}
                >
                  <span style={{ color: "#334155", fontWeight: 500 }}>
                    {tu.user_name}
                  </span>
                  <span style={{ fontWeight: 700, color: "#059669" }}>
                    {formatCount(tu.count)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: tip.arrowLeft - 6,
          ...(tip.placeBelow
            ? {
                top: -5,
                borderLeft: "6px solid transparent",
                borderRight: "6px solid transparent",
                borderBottom: "6px solid #f8fafc",
              }
            : {
                bottom: -5,
                borderLeft: "6px solid transparent",
                borderRight: "6px solid transparent",
                borderTop: "6px solid #ffffff",
              }),
          width: 0,
          height: 0,
        }}
      />
    </div>,
    document.body,
  );
});

export default function AdmissionDetailsReport({
  onBack,
  onSwitchTab,
  summaryStartAndEndDate = [],
  roleIds,
  initialModeOfTraining = null,
  initialRegionId = null,
  initialBranchId = null,
  initialSelectedUsers = [],
}) {
  const downlineUsers = useSelector((state) => state.downlineusers) || [];
  const regionOptions = useSelector((state) => state.globalregionslist) || [];
  const permissions = useSelector((state) => state.userpermissions) || [];
  const hasAllRegionsPermission = permissions.includes(
    "View Reports Across All Regions",
  );
  const roleRegionConfig = useMemo(() => getRoleBasedRegionConfig(), []);

  const [selectedDates, setSelectedDates] = useState(
    summaryStartAndEndDate && summaryStartAndEndDate.length === 2
      ? summaryStartAndEndDate
      : getThisMonthDateRange(),
  );
  const [dateType, setDateType] = useState("date");
  const [selectedMonths, setSelectedMonths] = useState(() => getLast3Months());
  const isMonthWise = dateType === "month";
  const [selectedModeOfTraining, setSelectedModeOfTraining] = useState(
    initialModeOfTraining || null,
  );
  const [selectedRegionId, setSelectedRegionId] = useState(
    roleRegionConfig.disabled ? roleRegionConfig.regionId : initialRegionId,
  );
  const [isRegionDisabled] = useState(roleRegionConfig.disabled);
  const [selectedBranchId, setSelectedBranchId] = useState(
    initialBranchId || null,
  );
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);
  const [counselorUsers, setCounselorUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(
    Array.isArray(initialSelectedUsers) ? initialSelectedUsers : [],
  );

  const selectedUserIdRef = useRef(selectedUserId);
  const prevSelectedUserIdRef = useRef(JSON.stringify(selectedUserId));
  const counselorUsersRef = useRef([]);
  const didInitFetchRef = useRef(false);
  const pdfTemplateRef = useRef(null);
  const matrixTooltipRef = useRef(null);

  const [isViewPending, startViewTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSubTab, setActiveSubTab] = useState("daily"); // "daily" | "branches" | "users"
  const [uiSubTab, setUiSubTab] = useState("daily");
  const [branchViewMode, setBranchViewMode] = useState("grouped"); // "grouped" | "datewise"
  const [uiBranchViewMode, setUiBranchViewMode] = useState("grouped");
  const [userViewMode, setUserViewMode] = useState("grouped"); // "grouped" | "datewise"
  const [uiUserViewMode, setUiUserViewMode] = useState("grouped");
  const [sourceBreakdownTab, setSourceBreakdownTab] = useState("sources"); // "sources" | "sub_sources"
  const [sourceViewMode, setSourceViewMode] = useState("datewise"); // "datewise" | "grouped"

  const handleSubTabChange = useCallback(
    (nextTab) => {
      if (nextTab === uiSubTab && nextTab === activeSubTab) return;
      matrixTooltipRef.current?.hide();
      setUiSubTab(nextTab);
      startViewTransition(() => {
        setActiveSubTab(nextTab);
      });
    },
    [uiSubTab, activeSubTab],
  );

  const handleViewModeChange = useCallback(
    (targetTab, nextMode) => {
      matrixTooltipRef.current?.hide();
      if (targetTab === "branches") {
        if (nextMode === uiBranchViewMode && nextMode === branchViewMode)
          return;
        setUiBranchViewMode(nextMode);
        startViewTransition(() => {
          setBranchViewMode(nextMode);
        });
      } else {
        if (nextMode === uiUserViewMode && nextMode === userViewMode) return;
        setUiUserViewMode(nextMode);
        startViewTransition(() => {
          setUserViewMode(nextMode);
        });
      }
    },
    [uiBranchViewMode, branchViewMode, uiUserViewMode, userViewMode],
  );

  const [dailyPagination, setDailyPagination] = useState({
    page: 1,
    limit: 15,
  });
  const [branchPagination, setBranchPagination] = useState({
    page: 1,
    limit: 15,
  });
  const [userPagination, setUserPagination] = useState({
    page: 1,
    limit: 20,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [rawDateWiseReports, setRawDateWiseReports] = useState([]);

  useEffect(() => {
    setDailyPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
    setBranchPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
    setUserPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
  }, [searchQuery, rawDateWiseReports]);

  useEffect(() => {
    selectedUserIdRef.current = selectedUserId;
  }, [selectedUserId]);

  const getBranchesData = async (regionId) => {
    if (!regionId) {
      setFilterBranchOptions([]);
      return;
    }
    try {
      const response = await getBranches({ region_id: regionId });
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
        }
      } else {
        setFilterBranchOptions([]);
      }
    } catch (error) {
      console.error("branches error", error);
      setFilterBranchOptions([]);
    }
  };

  const fetchDetailsData = async (overrides = {}) => {
    const startDate =
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0];
    const endDate =
      overrides.endDate !== undefined ? overrides.endDate : selectedDates?.[1];
    const modeOfClass =
      overrides.modeOfTraining !== undefined
        ? overrides.modeOfTraining
        : selectedModeOfTraining;
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const activeDropdownList =
      counselorUsersRef.current.length > 0
        ? counselorUsersRef.current
        : counselorUsers.length > 0
          ? counselorUsers
          : downlineUsers;
    const defaultUserIds = hasAllRegionsPermission
      ? []
      : activeDropdownList.map((su) => su.user_id);
    const activeSelected = selectedUserIdRef.current || [];
    const users =
      overrides.user_ids !== undefined
        ? Array.isArray(overrides.user_ids) && overrides.user_ids.length >= 1
          ? overrides.user_ids
          : defaultUserIds
        : activeSelected.length >= 1
          ? activeSelected
          : defaultUserIds;
    const activeDateType =
      overrides.dateType !== undefined ? overrides.dateType : dateType;

    setIsLoading(true);
    const payload = {
      start_date: startDate
        ? moment(startDate).format("YYYY-MM-DD")
        : undefined,
      end_date: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
      ...(activeDateType === "month" && { date_type: "month" }),
      ...(modeOfClass && { mode_of_class: modeOfClass }),
      ...(regionId && { region: regionId }),
      ...(branchId && { branch: branchId }),
      user_ids: Array.isArray(users) && users.length >= 1 ? users : [],
    };

    try {
      const response = await getAdmissionsDetailsReportsCounts(payload);
      const list =
        activeDateType === "month"
          ? response?.data?.data?.month_wise_reports ||
            response?.data?.month_wise_reports ||
            response?.data?.data?.date_wise_reports ||
            response?.data?.date_wise_reports ||
            []
          : response?.data?.data?.date_wise_reports ||
            response?.data?.date_wise_reports ||
            [];
      setRawDateWiseReports(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("getAdmissionsDetailsReportsCounts error:", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to fetch admissions details report";
      CommonMessage("error", errorMessage);
      setRawDateWiseReports([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const fetchUsersAndDetails = async (overrides = {}) => {
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const activeRoles = roleIds ? [roleIds.sale_role_id].filter(Boolean) : [];
    const payload = {
      ...(activeRoles.length > 0 && { roles: activeRoles }),
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      page: 1,
      limit: 1000,
    };

    setIsLoading(true);
    let activeList = [];
    try {
      const response = await getUsersByTheirRole(payload);
      const sale_users = response?.data?.data || [];
      const downlines = downlineUsers.filter((downline) =>
        sale_users.some((user) => user.user_id === downline.user_id),
      );
      activeList = hasAllRegionsPermission
        ? downlines.length > 0
          ? downlines
          : sale_users
        : downlines.length > 0
          ? downlines
          : downlineUsers;
    } catch (err) {
      console.error("get admissions users error", err);
      activeList = hasAllRegionsPermission ? [] : downlineUsers;
    }

    counselorUsersRef.current = activeList;
    setCounselorUsers(activeList);

    const defaultUserIds = hasAllRegionsPermission
      ? []
      : activeList.map((su) => su.user_id);
    const activeSelected = selectedUserIdRef.current || [];
    const resolvedUserIds =
      overrides.user_ids !== undefined
        ? Array.isArray(overrides.user_ids) && overrides.user_ids.length >= 1
          ? overrides.user_ids
          : defaultUserIds
        : activeSelected.length >= 1
          ? activeSelected
          : defaultUserIds;

    await fetchDetailsData({
      ...overrides,
      regionId,
      branchId,
      user_ids: resolvedUserIds,
    });
  };

  // Initial mount setup
  useEffect(() => {
    const initDates =
      summaryStartAndEndDate && summaryStartAndEndDate.length === 2
        ? summaryStartAndEndDate
        : getThisMonthDateRange();
    setSelectedDates(initDates);

    const initReg = roleRegionConfig.disabled
      ? roleRegionConfig.regionId
      : initialRegionId;
    if (initReg) {
      getBranchesData(initReg);
    }
    if (roleIds) {
      didInitFetchRef.current = true;
    }
    fetchUsersAndDetails({
      startDate: initDates[0],
      endDate: initDates[1],
      modeOfTraining: initialModeOfTraining || null,
      regionId: initReg,
      branchId: initialBranchId || null,
      user_ids: initialSelectedUsers || [],
    });
  }, []);

  useEffect(() => {
    if (roleIds) {
      if (!didInitFetchRef.current) {
        didInitFetchRef.current = true;
        fetchUsersAndDetails({
          regionId: selectedRegionId,
          branchId: selectedBranchId,
        });
      }
    }
  }, [roleIds]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    const defaultDates = getThisMonthDateRange();
    setDateType("date");
    setSelectedMonths(getLast3Months());
    setSelectedDates(defaultDates);
    const roleConfig = getRoleBasedRegionConfig();
    setSelectedRegionId(roleConfig.regionId);
    setSelectedBranchId(null);
    setSelectedModeOfTraining(null);
    setSearchQuery("");
    setDailyPagination((prev) => ({ ...prev, page: 1 }));
    prevSelectedUserIdRef.current = "[]";
    selectedUserIdRef.current = [];
    setSelectedUserId([]);

    if (roleConfig.regionId) {
      getBranchesData(roleConfig.regionId);
    } else {
      setFilterBranchOptions([]);
    }
    fetchUsersAndDetails({
      dateType: "date",
      startDate: defaultDates[0],
      endDate: defaultDates[1],
      modeOfTraining: null,
      regionId: roleConfig.regionId,
      branchId: null,
      user_ids: [],
    });
  };

  const handleDateTypeChange = (nextType) => {
    if (nextType === dateType) return;
    matrixTooltipRef.current?.hide();
    setDateType(nextType);
    setDailyPagination((prev) => ({ ...prev, page: 1 }));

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

  const handleSelectUser = (e) => {
    const val = e.target.value;
    selectedUserIdRef.current = val;
    setSelectedUserId(val);
    if (
      Array.isArray(val) &&
      val.length === 0 &&
      prevSelectedUserIdRef.current !== "[]"
    ) {
      prevSelectedUserIdRef.current = "[]";
      fetchDetailsData({ user_ids: [] });
    }
  };

  const handleSelectUserBlur = () => {
    const val = selectedUserIdRef.current;
    if (JSON.stringify(val) !== prevSelectedUserIdRef.current) {
      prevSelectedUserIdRef.current = JSON.stringify(val);
      fetchDetailsData({ user_ids: val.length >= 1 ? val : [] });
    }
  };

  // ---------------------------------------------------------------------------
  // Parse API date_wise_reports with Region/Branch/User awareness
  // ---------------------------------------------------------------------------
  const parsedData = useMemo(() => {
    const dailySummary = [];
    const branchesMap = {};
    const usersMap = {};

    let grandAdmissions = 0;
    let grandOnlineMode = 0;
    let grandClassroomMode = 0;
    let grandAllLeads = 0;

    const grandSources = {
      direct: 0,
      website: 0,
      reference: 0,
      smo: 0,
      call: 0,
      live_chat: 0,
    };
    const grandSubSources = {
      branch: 0,
      instant_form: 0,
      call_sub: 0,
      whatsapp_smo: 0,
      enquiry_form: 0,
      ivr: 0,
      whatsapp_website: 0,
      google_ads: 0,
    };

    const hasUserFilter =
      Array.isArray(selectedUserId) && selectedUserId.length > 0;
    const hasRegionFilter = Boolean(selectedRegionId);
    const hasBranchFilter = Boolean(selectedBranchId);

    (rawDateWiseReports || []).forEach((day, dayIdx) => {
      const periodMeta = getReportPeriodMeta(day, dayIdx);
      const periodKey = periodMeta.key;
      const dateStr = periodMeta.sortKey;
      const displayDate = periodMeta.displayDate;
      const shortDate = periodMeta.shortDate;
      const weekday = periodMeta.weekday;

      const rawRegions = Array.isArray(day?.region_branches_usersCounts)
        ? day.region_branches_usersCounts
        : [];

      let dayRegionSum = 0;
      const dayRegionsList = [];
      const dayBranchesList = [];
      const dayUsersList = [];

      rawRegions.forEach((reg) => {
        if (!matchesRegion(reg, selectedRegionId)) return;
        const regName = reg.region || "Other";
        const regId = reg.region_id ?? regName;

        let regBranchSum = 0;
        const regBranchesForDay = [];

        (reg.branches || []).forEach((br) => {
          if (!matchesBranch(br, selectedBranchId)) return;
          const bId = br.branch_id ?? br.branch_name;
          const bKey = String(bId);
          const bName = br.branch_name || "Unknown Branch";

          let brUserSum = 0;
          const filteredUsersForBranchDay = [];

          (br.users || []).forEach((u) => {
            const uId = String(u.user_id || u.view_user_id || "");
            if (
              hasUserFilter &&
              !selectedUserId.includes(u.user_id) &&
              !selectedUserId.includes(uId)
            ) {
              return;
            }
            const uCount = Math.round(Number(u.customer_count || 0));
            brUserSum += uCount;

            filteredUsersForBranchDay.push({
              id: uId || u.user_name,
              view_user_id: u.view_user_id || uId,
              user_name: u.user_name || "Unknown User",
              branch_name: bName,
              region_name: regName,
              count: uCount,
            });

            if (!usersMap[uId]) {
              usersMap[uId] = {
                key: uId || u.user_name,
                id: uId || u.user_name,
                view_user_id: u.view_user_id || uId,
                user_name: u.user_name || "Unknown User",
                branch_id: bId,
                branch_name: bName,
                region_id: regId,
                region_name: regName,
                admissions: 0,
                dailyMap: {},
                dailyHistory: [],
              };
            }

            usersMap[uId].admissions += uCount;

            if (!usersMap[uId].dailyMap[periodKey]) {
              usersMap[uId].dailyMap[periodKey] = {
                key: `${uId}-${periodKey}`,
                date: dateStr,
                displayDate,
                shortDate,
                weekday,
                admissions: 0,
              };
            }
            usersMap[uId].dailyMap[periodKey].admissions += uCount;

            dayUsersList.push({
              id: `${periodKey}-${uId}`,
              view_user_id: u.view_user_id || uId,
              user_name: u.user_name || "Unknown User",
              branch_name: bName,
              region_name: regName,
              admissions: uCount,
            });
          });

          const brRaw = Math.round(Number(br.total_count || 0));
          const brCount = hasUserFilter
            ? brUserSum
            : brRaw > 0
              ? brRaw
              : brUserSum;
          regBranchSum += brCount;

          if (!branchesMap[bKey]) {
            branchesMap[bKey] = {
              key: bKey,
              id: bId,
              name: bName,
              region_id: regId,
              region_name: regName,
              admissions: 0,
              dailyMap: {},
              usersMap: {},
            };
          }

          branchesMap[bKey].admissions += brCount;

          if (!branchesMap[bKey].dailyMap[periodKey]) {
            branchesMap[bKey].dailyMap[periodKey] = {
              key: `${bKey}-${periodKey}`,
              date: dateStr,
              displayDate,
              shortDate,
              weekday,
              admissions: 0,
              topUsers: [],
            };
          }
          branchesMap[bKey].dailyMap[periodKey].admissions += brCount;

          filteredUsersForBranchDay.forEach((fu) => {
            const existingDayUser = branchesMap[bKey].dailyMap[
              periodKey
            ].topUsers.find((tu) => tu.id === fu.id);
            if (existingDayUser) {
              existingDayUser.count += fu.count;
            } else if (fu.count > 0) {
              branchesMap[bKey].dailyMap[periodKey].topUsers.push({ ...fu });
            }

            if (!branchesMap[bKey].usersMap[fu.id]) {
              branchesMap[bKey].usersMap[fu.id] = {
                id: fu.id,
                view_user_id: fu.view_user_id,
                user_name: fu.user_name,
                admissions: 0,
              };
            }
            branchesMap[bKey].usersMap[fu.id].admissions += fu.count;
          });

          branchesMap[bKey].dailyMap[periodKey].topUsers.sort(
            (a, b) => b.count - a.count,
          );

          dayBranchesList.push({
            id: bKey,
            name: bName,
            region_name: regName,
            admissions: brCount,
            userCount: filteredUsersForBranchDay.length,
          });

          regBranchesForDay.push({
            branch_id: bId,
            branch_name: bName,
            admissions: brCount,
            users: filteredUsersForBranchDay.filter((fu) => fu.count > 0),
          });
        });

        const regRaw = Math.round(Number(reg.total_count || 0));
        const regCount =
          hasBranchFilter || hasUserFilter
            ? regBranchSum
            : regRaw > 0
              ? regRaw
              : regBranchSum;
        dayRegionSum += regCount;

        dayRegionsList.push({
          region_id: regId,
          region: regName,
          admissions: regCount,
          branches: regBranchesForDay,
        });
      });

      const rawAdmTotal = Math.round(Number(day?.admission?.total_count || 0));
      const dayAdmissions =
        hasRegionFilter || hasBranchFilter || hasUserFilter
          ? dayRegionSum
          : dayRegionSum > 0
            ? dayRegionSum
            : rawAdmTotal;

      const dayOnline = Math.round(Number(day?.admission?.online_mode || 0));
      const dayClassroom = Math.round(
        Number(day?.admission?.classroom_mode || 0),
      );
      const dayLeads = Math.round(Number(day?.leadsCount?.all_leads || 0));

      const daySources = {};
      SOURCE_FIELDS.forEach((sf) => {
        const val = toSafeCount(day?.sources?.[sf.key]);
        daySources[sf.key] = val;
        grandSources[sf.key] += val;
      });
      if (day?.sources && typeof day.sources === "object") {
        Object.keys(day.sources).forEach((k) => {
          if (daySources[k] === undefined) {
            const extraVal = toSafeCount(day.sources[k]);
            daySources[k] = extraVal;
            grandSources[k] = (grandSources[k] || 0) + extraVal;
          }
        });
      }

      const daySubSources = {};
      SUB_SOURCE_FIELDS.forEach((ssf) => {
        const val = getSubSourceVal(day?.sub_sources, ssf);
        daySubSources[ssf.key] = val;
        grandSubSources[ssf.key] += val;
      });
      if (day?.sub_sources && typeof day.sub_sources === "object") {
        const knownSubKeys = new Set(SUB_SOURCE_FIELDS.map((s) => s.key));
        const usedAltKeys = new Set(
          SUB_SOURCE_FIELDS.filter(
            (s) => s.altKey && day.sub_sources[s.key] === undefined,
          ).map((s) => s.altKey),
        );
        Object.keys(day.sub_sources).forEach((k) => {
          if (!knownSubKeys.has(k) && !usedAltKeys.has(k)) {
            const extraVal = toSafeCount(day.sub_sources[k]);
            daySubSources[k] = extraVal;
            grandSubSources[k] = (grandSubSources[k] || 0) + extraVal;
          }
        });
      }

      grandAdmissions += dayAdmissions;
      grandOnlineMode += dayOnline;
      grandClassroomMode += dayClassroom;
      grandAllLeads += dayLeads;

      const convPct =
        dayLeads > 0 ? ((dayAdmissions / dayLeads) * 100).toFixed(1) : "0.0";

      dayBranchesList.sort((a, b) => b.admissions - a.admissions);
      dayUsersList.sort((a, b) => b.admissions - a.admissions);

      dailySummary.push({
        key: periodKey,
        date: dateStr,
        displayDate,
        shortDate,
        weekday,
        admissions: dayAdmissions,
        online_mode: dayOnline,
        classroom_mode: dayClassroom,
        all_leads: dayLeads,
        conversion_pct: convPct,
        ...daySources,
        sub_sources: daySubSources,
        regions: dayRegionsList,
        dayBranches: dayBranchesList,
        dayUsers: dayUsersList,
      });
    });

    const allBranches = Object.values(branchesMap)
      .map((b) => ({
        ...b,
        dailyHistory: Object.values(b.dailyMap).sort((a, b2) =>
          String(a.date || "").localeCompare(String(b2.date || "")),
        ),
        usersList: Object.values(b.usersMap).sort(
          (a, b2) => b2.admissions - a.admissions,
        ),
      }))
      .sort((a, b) => b.admissions - a.admissions);

    const allUsers = Object.values(usersMap)
      .map((u) => ({
        ...u,
        dailyHistory: Object.values(u.dailyMap).sort((a, b) =>
          String(a.date || "").localeCompare(String(b.date || "")),
        ),
      }))
      .sort((a, b) => b.admissions - a.admissions);

    const daysCount = dailySummary.length;
    const dailyAvg =
      daysCount > 0 ? (grandAdmissions / daysCount).toFixed(1) : "0.0";
    const classroomAvg =
      daysCount > 0 ? (grandClassroomMode / daysCount).toFixed(1) : "0.0";
    const onlineAvg =
      daysCount > 0 ? (grandOnlineMode / daysCount).toFixed(1) : "0.0";
    const modeDenominator =
      grandClassroomMode + grandOnlineMode > 0
        ? grandClassroomMode + grandOnlineMode
        : grandAdmissions;
    const classroomShare =
      modeDenominator > 0
        ? ((grandClassroomMode / modeDenominator) * 100).toFixed(1)
        : "0.0";
    const onlineShare =
      modeDenominator > 0
        ? ((grandOnlineMode / modeDenominator) * 100).toFixed(1)
        : "0.0";
    const conversionRate =
      grandAllLeads > 0
        ? ((grandAdmissions / grandAllLeads) * 100).toFixed(1)
        : "0.0";

    const knownSourceKeys = new Set(SOURCE_FIELDS.map((s) => s.key));
    const extraSources = Object.keys(grandSources)
      .filter((k) => !knownSourceKeys.has(k))
      .map((k) => ({
        key: k,
        label: formatFallbackSourceLabel(k),
        color: "#6366f1",
      }));
    const rawLeadSources = [...SOURCE_FIELDS, ...extraSources].map((cfg) => {
      const dailyMap = {};
      dailySummary.forEach((d) => {
        dailyMap[d.key] = toSafeCount(d[cfg.key]);
      });
      return {
        key: cfg.key,
        name: cfg.label,
        color: cfg.color || "#4f46e5",
        count: toSafeCount(grandSources[cfg.key]),
        dailyMap,
      };
    });
    const totalLeadSourcesCount = rawLeadSources.reduce(
      (sum, s) => sum + s.count,
      0,
    );
    const leadSources = rawLeadSources
      .map((item) => ({
        ...item,
        share:
          totalLeadSourcesCount > 0
            ? Number(((item.count / totalLeadSourcesCount) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.count - a.count);
    const activeLeadSourcesCount = leadSources.filter(
      (s) => s.count > 0,
    ).length;

    const knownSubSourceKeys = new Set(SUB_SOURCE_FIELDS.map((s) => s.key));
    const extraSubSources = Object.keys(grandSubSources)
      .filter((k) => !knownSubSourceKeys.has(k))
      .map((k) => ({
        key: k,
        label: formatFallbackSourceLabel(k),
        parent: "Other",
      }));
    const rawLeadSubSources = [...SUB_SOURCE_FIELDS, ...extraSubSources].map(
      (cfg) => {
        const dailyMap = {};
        dailySummary.forEach((d) => {
          dailyMap[d.key] = toSafeCount(d.sub_sources?.[cfg.key]);
        });
        return {
          key: cfg.key,
          name: cfg.label,
          parent: cfg.parent || "General",
          count: toSafeCount(grandSubSources[cfg.key]),
          dailyMap,
        };
      },
    );
    const totalLeadSubSourcesCount = rawLeadSubSources.reduce(
      (sum, b) => sum + b.count,
      0,
    );
    const leadSubSources = rawLeadSubSources
      .map((item) => ({
        ...item,
        share:
          totalLeadSubSourcesCount > 0
            ? Number(((item.count / totalLeadSubSourcesCount) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.count - a.count);
    const activeLeadSubSourcesCount = leadSubSources.filter(
      (s) => s.count > 0,
    ).length;

    const buildPeriodTotalsMap = (items) => {
      const map = {};
      dailySummary.forEach((d) => {
        map[d.key] = items.reduce(
          (sum, item) => sum + (item.dailyMap?.[d.key] || 0),
          0,
        );
      });
      return map;
    };
    const leadSourcePeriodTotals = buildPeriodTotalsMap(leadSources);
    const leadSubSourcePeriodTotals = buildPeriodTotalsMap(leadSubSources);

    return {
      dailySummary,
      allBranches,
      allUsers,
      leadSources,
      totalLeadSourcesCount,
      activeLeadSourcesCount,
      leadSubSources,
      totalLeadSubSourcesCount,
      activeLeadSubSourcesCount,
      leadSourcePeriodTotals,
      leadSubSourcePeriodTotals,
      totals: {
        daysCount,
        total_admissions: grandAdmissions,
        online_mode: grandOnlineMode,
        classroom_mode: grandClassroomMode,
        all_leads: grandAllLeads,
        daily_avg: dailyAvg,
        classroom_avg: classroomAvg,
        online_avg: onlineAvg,
        classroom_share: classroomShare,
        online_share: onlineShare,
        conversion_rate: conversionRate,
        sources: grandSources,
        sub_sources: grandSubSources,
      },
    };
  }, [rawDateWiseReports, selectedRegionId, selectedBranchId, selectedUserId]);

  // Search filtering per tab
  const q = searchQuery.trim().toLowerCase();

  const filteredDaily = useMemo(() => {
    if (!q) return parsedData.dailySummary;
    return parsedData.dailySummary.filter(
      (d) =>
        d.displayDate.toLowerCase().includes(q) ||
        d.weekday.toLowerCase().includes(q) ||
        d.date.toLowerCase().includes(q),
    );
  }, [parsedData.dailySummary, q]);

  const filteredBranches = useMemo(() => {
    if (!q) return parsedData.allBranches;
    return parsedData.allBranches.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.region_name.toLowerCase().includes(q),
    );
  }, [parsedData.allBranches, q]);

  const filteredUsers = useMemo(() => {
    if (!q) return parsedData.allUsers;
    return parsedData.allUsers.filter(
      (u) =>
        u.user_name.toLowerCase().includes(q) ||
        u.view_user_id.toLowerCase().includes(q) ||
        u.branch_name.toLowerCase().includes(q) ||
        u.region_name.toLowerCase().includes(q),
    );
  }, [parsedData.allUsers, q]);

  // Precomputed Daily Footer Sums
  const dailyFooterSums = useMemo(() => {
    const out = {
      admissions: 0,
      classroom_mode: 0,
      online_mode: 0,
      all_leads: 0,
      direct: 0,
      website: 0,
      reference: 0,
      smo: 0,
      call: 0,
      live_chat: 0,
    };
    filteredDaily.forEach((d) => {
      out.admissions += d.admissions || 0;
      out.classroom_mode += d.classroom_mode || 0;
      out.online_mode += d.online_mode || 0;
      out.all_leads += d.all_leads || 0;
      SOURCE_FIELDS.forEach((sf) => {
        out[sf.key] += d[sf.key] || 0;
      });
    });
    out.conversion_pct =
      out.all_leads > 0
        ? ((out.admissions / out.all_leads) * 100).toFixed(1)
        : "0.0";
    return out;
  }, [filteredDaily]);

  // Matrix Dates / Months (oldest -> newest)
  const matrixDates = useMemo(() => {
    return (parsedData.dailySummary || []).map((d) => ({
      key: d.key || d.date,
      date: d.date,
      displayDate: d.displayDate,
      weekday: d.weekday,
      shortDate: d.shortDate || d.displayDate,
      shortDay: d.weekday ? d.weekday.slice(0, 3) : "",
    }));
  }, [parsedData.dailySummary]);

  const branchMatrixTotals = useMemo(() => {
    const perDate = {};
    let grandTotal = 0;
    matrixDates.forEach((d) => {
      perDate[d.key] = 0;
    });
    filteredBranches.forEach((b) => {
      grandTotal += b.admissions || 0;
      matrixDates.forEach((d) => {
        perDate[d.key] += b.dailyMap?.[d.key]?.admissions || 0;
      });
    });
    return { perDate, grandTotal };
  }, [filteredBranches, matrixDates]);

  const userMatrixTotals = useMemo(() => {
    const perDate = {};
    let grandTotal = 0;
    matrixDates.forEach((d) => {
      perDate[d.key] = 0;
    });
    filteredUsers.forEach((u) => {
      grandTotal += u.admissions || 0;
      matrixDates.forEach((d) => {
        perDate[d.key] += u.dailyMap?.[d.key]?.admissions || 0;
      });
    });
    return { perDate, grandTotal };
  }, [filteredUsers, matrixDates]);

  // ---------------------------------------------------------------------------
  // AntD Columns Definitions
  // ---------------------------------------------------------------------------
  const dailyColumns = useMemo(
    () => [
      {
        title: isMonthWise ? "Month" : "Date",
        dataIndex: "displayDate",
        key: "displayDate",
        fixed: "left",
        width: isMonthWise ? 215 : 150,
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
      {
        title: "Admissions",
        dataIndex: "admissions",
        key: "admissions",
        align: "right",
        width: 120,
        sorter: (a, b) => a.admissions - b.admissions,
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
        title: "Classroom",
        dataIndex: "classroom_mode",
        key: "classroom_mode",
        align: "right",
        width: 120,
        sorter: (a, b) => a.classroom_mode - b.classroom_mode,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#059669" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Online",
        dataIndex: "online_mode",
        key: "online_mode",
        align: "right",
        width: 100,
        sorter: (a, b) => a.online_mode - b.online_mode,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0284c7" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Leads",
        dataIndex: "all_leads",
        key: "all_leads",
        align: "right",
        width: 100,
        sorter: (a, b) => a.all_leads - b.all_leads,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#7c3aed" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Conv. %",
        dataIndex: "conversion_pct",
        key: "conversion_pct",
        align: "right",
        width: 95,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#475569" }}>{val}%</span>
        ),
      },
      ...SOURCE_FIELDS.map((sf) => ({
        title: sf.label,
        dataIndex: sf.key,
        key: sf.key,
        align: "right",
        width: 110,
        sorter: (a, b) => (a[sf.key] || 0) - (b[sf.key] || 0),
        render: (val) => (
          <span
            style={{
              fontWeight: val > 0 ? 600 : 400,
              color: val > 0 ? sf.color : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      })),
    ],
    [isMonthWise],
  );

  const branchSummaryColumns = useMemo(
    () => [
      {
        title: "#",
        key: "idx",
        width: 52,
        align: "center",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(branchPagination.page - 1) * branchPagination.limit + idx + 1}
          </span>
        ),
      },
      {
        title: "Branch",
        dataIndex: "name",
        key: "name",
        width: 175,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0f172a" }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region_name",
        key: "region_name",
        width: 120,
        render: (val) => renderRegionTag(val),
      },
      {
        title: "Users",
        dataIndex: "usersList",
        key: "usersCount",
        align: "center",
        width: 100,
        render: (list) => (
          <span style={{ fontWeight: 600, color: "#334155" }}>
            {Array.isArray(list) ? list.length : 0}
          </span>
        ),
      },
      {
        title: "Admissions",
        dataIndex: "admissions",
        key: "admissions",
        align: "right",
        width: 130,
        sorter: (a, b) => a.admissions - b.admissions,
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
        title: "Share %",
        dataIndex: "admissions",
        key: "share_pct",
        align: "right",
        fixed: "right",
        width: 170,
        render: (val) => {
          const pct =
            parsedData.totals.total_admissions > 0
              ? ((val / parsedData.totals.total_admissions) * 100).toFixed(1)
              : "0.0";
          return (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 8,
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 6,
                  borderRadius: 99,
                  background: "#e2e8f0",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, Number(pct))}%`,
                    height: "100%",
                    background: "#4f46e5",
                    borderRadius: 99,
                  }}
                />
              </div>
              <span style={{ fontWeight: 700, color: "#334155", minWidth: 42 }}>
                {pct}%
              </span>
            </div>
          );
        },
      },
    ],
    [
      parsedData.totals.total_admissions,
      branchPagination.page,
      branchPagination.limit,
    ],
  );

  const branchHorizontalColumns = useMemo(() => {
    const fixedLeft = [
      {
        title: "#",
        key: "idx",
        width: 48,
        align: "center",
        fixed: "left",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(branchPagination.page - 1) * branchPagination.limit + idx + 1}
          </span>
        ),
      },
      {
        title: "Branch",
        dataIndex: "name",
        key: "name",
        fixed: "left",
        width: 150,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0f172a" }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region_name",
        key: "region_name",
        fixed: "left",
        width: 105,
        render: (val) => renderRegionTag(val),
      },
    ];

    const dateCols = matrixDates.map((d) => ({
      title: (
        <div style={{ textAlign: "center", lineHeight: 1.2 }}>
          <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "11px" }}>
            {d.shortDate}
          </div>
          <div
            style={{
              fontSize: "9.5px",
              fontWeight: 500,
              color: "#64748b",
              textTransform: "none",
            }}
          >
            {d.weekday}
          </div>
        </div>
      ),
      key: `br-date-${d.key}`,
      align: "right",
      width: 112,
      sorter: (a, b) =>
        (a.dailyMap?.[d.key]?.admissions || 0) -
        (b.dailyMap?.[d.key]?.admissions || 0),
      render: (_, row) => {
        const dayCell = row.dailyMap?.[d.key];
        const count = dayCell?.admissions || 0;
        if (!count) return EMPTY_MATRIX_CELL;
        return (
          <div
            className="accounts_matrix_cell"
            onMouseEnter={(e) =>
              matrixTooltipRef.current?.show(
                {
                  count,
                  displayDate: d.displayDate,
                  weekday: d.weekday,
                  entityType: "branch",
                  entityName: row.name,
                  subLabel: row.region_name,
                  rangeTotal: row.admissions,
                  topUsers: dayCell?.topUsers || [],
                },
                e.currentTarget,
              )
            }
            onMouseLeave={() => matrixTooltipRef.current?.hide()}
          >
            <div style={{ fontWeight: 700, color: "#4f46e5" }}>
              {formatCount(count)}
            </div>
          </div>
        );
      },
    }));

    const fixedRight = {
      title: "Total",
      dataIndex: "admissions",
      key: "total",
      fixed: "right",
      align: "right",
      width: 128,
      sorter: (a, b) => a.admissions - b.admissions,
      render: (val) => (
        <span style={{ fontWeight: 800, color: "#4f46e5" }}>
          {formatCount(val)}
        </span>
      ),
    };

    return [...fixedLeft, ...dateCols, fixedRight];
  }, [matrixDates, branchPagination.page, branchPagination.limit]);

  const userSummaryColumns = useMemo(
    () => [
      {
        title: "#",
        key: "idx",
        width: 52,
        align: "center",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(userPagination.page - 1) * userPagination.limit + idx + 1}
          </span>
        ),
      },
      {
        title: "User",
        key: "user",
        width: 225,
        render: (_, r) => (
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
              {r.view_user_id}
            </span>
            <span style={{ fontWeight: 600, color: "#0f172a" }}>
              {r.user_name}
            </span>
          </div>
        ),
      },
      {
        title: "Branch",
        dataIndex: "branch_name",
        key: "branch_name",
        width: 150,
        render: (val) => (
          <span style={{ color: "#334155", fontWeight: 500 }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region_name",
        key: "region_name",
        width: 115,
        render: (val) => renderRegionTag(val),
      },
      {
        title: "Admissions",
        dataIndex: "admissions",
        key: "admissions",
        align: "right",
        width: 130,
        sorter: (a, b) => a.admissions - b.admissions,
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
        title: "Share %",
        dataIndex: "admissions",
        key: "share_pct",
        align: "right",
        fixed: "right",
        width: 170,
        render: (val) => {
          const pct =
            parsedData.totals.total_admissions > 0
              ? ((val / parsedData.totals.total_admissions) * 100).toFixed(1)
              : "0.0";
          return (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 8,
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 6,
                  borderRadius: 99,
                  background: "#e2e8f0",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, Number(pct))}%`,
                    height: "100%",
                    background: "#4f46e5",
                    borderRadius: 99,
                  }}
                />
              </div>
              <span style={{ fontWeight: 700, color: "#334155", minWidth: 42 }}>
                {pct}%
              </span>
            </div>
          );
        },
      },
    ],
    [
      parsedData.totals.total_admissions,
      userPagination.page,
      userPagination.limit,
    ],
  );

  const userHorizontalColumns = useMemo(() => {
    const fixedLeft = [
      {
        title: "#",
        key: "idx",
        width: 48,
        align: "center",
        fixed: "left",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(userPagination.page - 1) * userPagination.limit + idx + 1}
          </span>
        ),
      },
      {
        title: "User",
        key: "user",
        fixed: "left",
        width: 195,
        render: (_, r) => (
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
              {r.view_user_id}
            </span>
            <span
              style={{
                fontWeight: 600,
                color: "#0f172a",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {r.user_name}
            </span>
          </div>
        ),
      },
      {
        title: "Branch",
        dataIndex: "branch_name",
        key: "branch_name",
        fixed: "left",
        width: 130,
        render: (val) => (
          <span style={{ fontWeight: 500, color: "#334155" }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region_name",
        key: "region_name",
        fixed: "left",
        width: 100,
        render: (val) => renderRegionTag(val),
      },
    ];

    const dateCols = matrixDates.map((d) => ({
      title: (
        <div style={{ textAlign: "center", lineHeight: 1.2 }}>
          <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "11px" }}>
            {d.shortDate}
          </div>
          <div
            style={{
              fontSize: "9.5px",
              fontWeight: 500,
              color: "#64748b",
              textTransform: "none",
            }}
          >
            {d.weekday}
          </div>
        </div>
      ),
      key: `usr-date-${d.key}`,
      align: "right",
      width: 112,
      sorter: (a, b) =>
        (a.dailyMap?.[d.key]?.admissions || 0) -
        (b.dailyMap?.[d.key]?.admissions || 0),
      render: (_, row) => {
        const count = row.dailyMap?.[d.key]?.admissions || 0;
        if (!count) return EMPTY_MATRIX_CELL;
        return (
          <div
            className="accounts_matrix_cell"
            onMouseEnter={(e) =>
              matrixTooltipRef.current?.show(
                {
                  count,
                  displayDate: d.displayDate,
                  weekday: d.weekday,
                  entityType: "user",
                  entityName: row.user_name,
                  entityBadge: row.view_user_id,
                  subLabel: row.branch_name,
                  rangeTotal: row.admissions,
                },
                e.currentTarget,
              )
            }
            onMouseLeave={() => matrixTooltipRef.current?.hide()}
          >
            <div style={{ fontWeight: 700, color: "#4f46e5" }}>
              {formatCount(count)}
            </div>
          </div>
        );
      },
    }));

    const fixedRight = {
      title: "Total",
      dataIndex: "admissions",
      key: "total",
      fixed: "right",
      align: "right",
      width: 128,
      sorter: (a, b) => a.admissions - b.admissions,
      render: (val) => (
        <span style={{ fontWeight: 800, color: "#4f46e5" }}>
          {formatCount(val)}
        </span>
      ),
    };

    return [...fixedLeft, ...dateCols, fixedRight];
  }, [matrixDates, userPagination.page, userPagination.limit]);

  // ---------------------------------------------------------------------------
  // Exports: Excel & Paginated PDF
  // ---------------------------------------------------------------------------
  const handleExportExcel = () => {
    if (isLoading || parsedData.dailySummary.length === 0) {
      CommonMessage("warning", "No admissions data available to export");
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

      const overviewRows = [
        { Metric: "Report", Value: "Admissions Detailed Report" },
        { Metric: "Date Range", Value: `${sStr} to ${eStr}` },
        {
          Metric: "Mode Filter",
          Value: selectedModeOfTraining || "All Modes",
        },
        {
          Metric: "Total Admissions",
          Value: parsedData.totals.total_admissions,
        },
        { Metric: "Classroom Mode", Value: parsedData.totals.classroom_mode },
        { Metric: "Online Mode", Value: parsedData.totals.online_mode },
        { Metric: "Total Qualified Leads", Value: parsedData.totals.all_leads },
        {
          Metric: "Conversion Rate %",
          Value: `${parsedData.totals.conversion_rate}%`,
        },
        {
          Metric: isMonthWise
            ? "Monthly Avg Admissions"
            : "Daily Avg Admissions",
          Value: parsedData.totals.daily_avg,
        },
        ...SOURCE_FIELDS.map((sf) => ({
          Metric: `Source - ${sf.label}`,
          Value: parsedData.totals.sources[sf.key] || 0,
        })),
        ...SUB_SOURCE_FIELDS.map((ssf) => ({
          Metric: `Sub-Source - ${ssf.label}`,
          Value: parsedData.totals.sub_sources[ssf.key] || 0,
        })),
      ];
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(overviewRows),
        "Overview KPIs",
      );

      const dailyRows = parsedData.dailySummary.map((d) => {
        const row = {
          ...(isMonthWise
            ? { Month: d.displayDate, Cycle: d.weekday }
            : { Date: d.displayDate, Day: d.weekday }),
          Admissions: d.admissions,
          Classroom: d.classroom_mode,
          Online: d.online_mode,
          Leads: d.all_leads,
          "Conv %": `${d.conversion_pct}%`,
        };
        SOURCE_FIELDS.forEach((sf) => {
          row[sf.label] = d[sf.key] || 0;
        });
        SUB_SOURCE_FIELDS.forEach((ssf) => {
          row[ssf.label] = d.sub_sources?.[ssf.key] || 0;
        });
        return row;
      });
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(dailyRows),
        isMonthWise ? "Month-Wise Ledger" : "Date-Wise Ledger",
      );

      const branchSummaryRows = parsedData.allBranches.map((b) => ({
        Branch: b.name,
        Region: b.region_name,
        Users: b.usersList.length,
        Admissions: b.admissions,
        "Share %":
          parsedData.totals.total_admissions > 0
            ? `${((b.admissions / parsedData.totals.total_admissions) * 100).toFixed(1)}%`
            : "0.0%",
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(branchSummaryRows),
        "Branch Summary",
      );

      const branchMatrixRows = parsedData.allBranches.map((b) => {
        const r = { Branch: b.name, Region: b.region_name };
        matrixDates.forEach((d) => {
          r[d.displayDate] = b.dailyMap?.[d.key]?.admissions || 0;
        });
        r.Total = b.admissions;
        return r;
      });
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(branchMatrixRows),
        isMonthWise ? "Branch Month-Wise" : "Branch Date-Wise",
      );

      const userSummaryRows = parsedData.allUsers.map((u) => ({
        "User ID": u.view_user_id,
        "User Name": u.user_name,
        Branch: u.branch_name,
        Region: u.region_name,
        Admissions: u.admissions,
        "Share %":
          parsedData.totals.total_admissions > 0
            ? `${((u.admissions / parsedData.totals.total_admissions) * 100).toFixed(1)}%`
            : "0.0%",
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(userSummaryRows),
        "User Summary",
      );

      const userMatrixRows = parsedData.allUsers.map((u) => {
        const r = {
          "User ID": u.view_user_id,
          "User Name": u.user_name,
          Branch: u.branch_name,
          Region: u.region_name,
        };
        matrixDates.forEach((d) => {
          r[d.displayDate] = u.dailyMap?.[d.key]?.admissions || 0;
        });
        r.Total = u.admissions;
        return r;
      });
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(userMatrixRows),
        isMonthWise ? "User Month-Wise" : "User Date-Wise",
      );

      const leadSourceSheetRows = (parsedData.leadSources || []).map(
        (s, idx) => {
          const rowObj = {
            "S.No": idx + 1,
            "Lead Source": s.name,
            "Share (%)": `${s.share}%`,
            Total: s.count,
          };
          (parsedData.dailySummary || []).forEach((d) => {
            const strictDate = moment(d.date, "YYYY-MM-DD", true);
            const colLabel =
              d.excelCol ||
              (strictDate.isValid()
                ? strictDate.format("DD-MMM-YY")
                : d.displayDate);
            rowObj[colLabel] = s.dailyMap?.[d.key] || 0;
          });
          return rowObj;
        },
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(leadSourceSheetRows),
        isMonthWise ? "Lead Sources Month-Wise" : "Lead Sources Date-Wise",
      );

      const leadSubSourceSheetRows = (parsedData.leadSubSources || []).map(
        (sub, idx) => {
          const rowObj = {
            "S.No": idx + 1,
            "Sub-Source": sub.name,
            Channel: sub.parent,
            "Share (%)": `${sub.share}%`,
            Total: sub.count,
          };
          (parsedData.dailySummary || []).forEach((d) => {
            const strictDate = moment(d.date, "YYYY-MM-DD", true);
            const colLabel =
              d.excelCol ||
              (strictDate.isValid()
                ? strictDate.format("DD-MMM-YY")
                : d.displayDate);
            rowObj[colLabel] = sub.dailyMap?.[d.key] || 0;
          });
          return rowObj;
        },
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(leadSubSourceSheetRows),
        isMonthWise
          ? "Lead Sub-Sources Month-Wise"
          : "Lead Sub-Sources Date-Wise",
      );

      const sFile = selectedDates?.[0]
        ? moment(selectedDates[0]).format("DD-MMM-YYYY")
        : "Start";
      const eFile = selectedDates?.[1]
        ? moment(selectedDates[1]).format("DD-MMM-YYYY")
        : "End";
      XLSX.writeFile(
        wb,
        `Admissions ${isMonthWise ? "Month-Wise " : ""}Detailed Report ${sFile} to ${eFile}.xlsx`,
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
    const toastKey = "admissions-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Admissions Detailed PDF...",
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
        filename: `Admissions Detailed Report ${sStr} to ${eStr}.pdf`,
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Admissions Detailed PDF (${curr}/${total})...`,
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
              Paginated detailed ledger report
            </span>
          </div>
        </div>
      ),
      onClick: handleExportPDF,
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
            <span className="presales_export_title">Download as Excel</span>
            <span className="presales_export_desc">
              {isMonthWise ? "Month-wise" : "Date-wise"}, Branch & User sheets
            </span>
          </div>
        </div>
      ),
      onClick: handleExportExcel,
    },
  ];

  // Expandable row for Date-Wise Ledger (matches AccountsDetailsReport Regional & Branch Activity cards)
  const renderDailyExpanded = (record) => (
    <div
      style={{
        padding: "12px 16px",
        background: "#f8fafc",
        borderRadius: 10,
        border: "1px dashed #cbd5e1",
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
            fontSize: "12px",
            fontWeight: 700,
            color: "#1e293b",
          }}
        >
          Regional & Branch Activity — {record.displayDate}
          {record.weekday ? ` (${record.weekday})` : ""}
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontSize: "11px",
              fontWeight: 600,
              color: "#64748b",
            }}
          >
            Sub-Sources:
          </span>
          {SUB_SOURCE_FIELDS.map((ssf) => {
            const val = record.sub_sources?.[ssf.key] || 0;
            return (
              <Tag
                key={ssf.key}
                color={val > 0 ? "geekblue" : "default"}
                style={{ margin: 0, fontSize: "10.5px", fontWeight: 600 }}
              >
                {ssf.label}: {formatCount(val)}
              </Tag>
            );
          })}
        </div>
      </div>

      <Row gutter={[12, 12]}>
        {(record.regions || []).map((reg, rIdx) => (
          <Col xs={24} sm={12} lg={8} key={reg.region_id || rIdx}>
            <div
              style={{
                background: "#ffffff",
                borderRadius: 8,
                border: "1px solid #e2e8f0",
                padding: "10px 12px",
                height: "100%",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingBottom: 6,
                  marginBottom: 6,
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <strong
                  style={{
                    fontSize: "12.5px",
                    color: "#0f172a",
                  }}
                >
                  {reg.region}
                </strong>
                <span
                  style={{
                    fontSize: 13,
                    color: "#4f46e5",
                    fontWeight: 700,
                  }}
                >
                  Admissions: {formatCount(reg.admissions)}
                </span>
              </div>

              {(reg.branches || []).map((br, bIdx) => (
                <div key={br.branch_id || bIdx} style={{ marginBottom: 6 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "11.5px",
                      color: "#334155",
                      fontWeight: 600,
                    }}
                  >
                    <span>{br.branch_name}</span>
                    <span
                      style={{
                        color: br.admissions > 0 ? "#4f46e5" : "#64748b",
                      }}
                    >
                      {formatCount(br.admissions)}
                    </span>
                  </div>

                  {(br.users || []).length > 0 && (
                    <div
                      style={{
                        paddingLeft: 10,
                        marginTop: 2,
                      }}
                    >
                      {br.users.map((u, uIdx) => (
                        <div
                          key={u.id || uIdx}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "10.5px",
                            color: "#64748b",
                            marginBottom: "6px",
                          }}
                        >
                          <span>
                            {u.view_user_id} - {u.user_name}
                          </span>
                          <span style={{ fontWeight: 600, color: "#4f46e5" }}>
                            {formatCount(u.count)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Col>
        ))}
      </Row>
    </div>
  );

  return (
    <div className="presales_report_wrapper">
      {/* 1. Header Bar */}
      <div className="presales_header_card" style={{ marginBottom: 14 }}>
        <div className="presales_header_left">
          {onBack && (
            <Tooltip placement="top" title="Back to Reports">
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
              {isMonthWise ? "Month-wise" : "Date-wise"} enrollment ledger,
              branch breakdown, and user performance analytics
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
                  <RedoOutlined spin style={{ color: "#10b981" }} />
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

      {/* 2. Top-Level Tabs: Summary | Detailed + Date Type Filter */}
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
                selectedModeOfTraining,
                selectedRegionId,
                selectedBranchId,
                selectedUserId: selectedUserIdRef.current || selectedUserId,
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

      {/* 3. Filters Row */}
      {(() => {
        const canFilterRegion = permissions.includes("Region-Wise Filtering");
        const canFilterBranch = permissions.includes("Branch-Wise Filtering");
        const canFilterUser = downlineUsers.length >= 2;
        return (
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
                        if (
                          dates &&
                          dates.length === 2 &&
                          dates[0] &&
                          dates[1]
                        ) {
                          setSelectedMonths([
                            dates[0].format("YYYY-MM"),
                            dates[1].format("YYYY-MM"),
                          ]);
                          const customizeDate =
                            customizeStartDateAndEndDate(dates);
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
                      label="Filter by Joining Date"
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
                      const val = e.target.value;
                      setSelectedModeOfTraining(val);
                      fetchDetailsData({ modeOfTraining: val });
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
                      onChange={(e) => {
                        const value = e.target.value;
                        setSelectedRegionId(value);
                        setSelectedBranchId(null);
                        prevSelectedUserIdRef.current = "[]";
                        selectedUserIdRef.current = [];
                        setSelectedUserId([]);
                        if (value) {
                          getBranchesData(value);
                        } else {
                          setFilterBranchOptions([]);
                        }
                        fetchUsersAndDetails({
                          regionId: value,
                          branchId: null,
                          user_ids: [],
                        });
                      }}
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
                      onChange={(e) => {
                        const value = e.target.value;
                        setSelectedBranchId(value);
                        prevSelectedUserIdRef.current = "[]";
                        selectedUserIdRef.current = [];
                        setSelectedUserId([]);
                        fetchUsersAndDetails({
                          regionId: selectedRegionId,
                          branchId: value,
                          user_ids: [],
                        });
                      }}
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

      {/* 4. Main Content */}
      {isLoading ? (
        <AdmissionDetailsSkeleton />
      ) : (
        <>
          {/* 4 KPI Cards */}
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Total Admissions</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.total_admissions)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#ecfdf5", color: "#059669" }}
                  >
                    <HiOutlineAcademicCap size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#ecfdf5",
                      color: "#047857",
                      border: "1px solid #a7f3d0",
                    }}
                  >
                    {isMonthWise ? "Monthly Avg" : "Daily Avg"}:{" "}
                    {parsedData.totals.daily_avg} ({parsedData.totals.daysCount}{" "}
                    {isMonthWise ? "months" : "days"})
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Classroom Mode</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.classroom_mode)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#eef2ff", color: "#4f46e5" }}
                  >
                    <HiOutlineBuildingOffice2 size={20} />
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
                    {parsedData.totals.classroom_share}% Share • Avg{" "}
                    {parsedData.totals.classroom_avg}/
                    {isMonthWise ? "month" : "day"}
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Online Mode</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#0284c7", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.online_mode)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#e0f2fe", color: "#0284c7" }}
                  >
                    <FiTrendingUp size={19} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#e0f2fe",
                      color: "#0369a1",
                      border: "1px solid #bae6fd",
                    }}
                  >
                    {parsedData.totals.online_share}% Share • Avg{" "}
                    {parsedData.totals.online_avg}/
                    {isMonthWise ? "month" : "day"}
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Total Qualified Leads</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#7c3aed", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.all_leads)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#f5f3ff", color: "#7c3aed" }}
                  >
                    <TbTargetArrow size={19} />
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
                    {parsedData.totals.conversion_rate}% Net Conversion
                  </span>
                </div>
              </div>
            </Col>
          </Row>

          {/* Interactive Ledger Card */}
          <div className="accounts_details_ledger_card">
            <div
              className="accounts_details_toolbar"
              style={{ justifyContent: "start" }}
            >
              <div className="accounts_details_subtabs">
                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${uiSubTab === "daily" ? "active" : ""}`}
                  onClick={() => handleSubTabChange("daily")}
                >
                  <FiCalendar size={14} />
                  <span>
                    {isMonthWise ? "Month-Wise Ledger" : "Date-Wise Ledger"}
                  </span>
                  <span className="accounts_details_count_pill">
                    {filteredDaily.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${uiSubTab === "branches" ? "active" : ""}`}
                  onClick={() => handleSubTabChange("branches")}
                >
                  <HiOutlineBuildingOffice2 size={15} />
                  <span>Branch Breakdown</span>
                  <span className="accounts_details_count_pill">
                    {filteredBranches.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${uiSubTab === "users" ? "active" : ""}`}
                  onClick={() => handleSubTabChange("users")}
                >
                  <FiUsers size={14} />
                  <span>User Ledger</span>
                  <span className="accounts_details_count_pill">
                    {filteredUsers.length}
                  </span>
                </button>
              </div>

              <div className="accounts_details_toolbar_right">
                {(uiSubTab === "branches" || uiSubTab === "users") && (
                  <div
                    className="accounts_details_subtabs"
                    style={{ padding: 3 }}
                  >
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        (uiSubTab === "branches"
                          ? uiBranchViewMode
                          : uiUserViewMode) === "grouped"
                          ? "active"
                          : ""
                      }`}
                      style={{ padding: "4px 12px", fontSize: "12px" }}
                      onClick={() => handleViewModeChange(uiSubTab, "grouped")}
                    >
                      Summary
                    </button>
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        (uiSubTab === "branches"
                          ? uiBranchViewMode
                          : uiUserViewMode) === "datewise"
                          ? "active"
                          : ""
                      }`}
                      style={{ padding: "4px 12px", fontSize: "12px" }}
                      onClick={() => handleViewModeChange(uiSubTab, "datewise")}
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
                      : uiSubTab === "branches"
                        ? "Search branch or region..."
                        : "Search user, ID or branch..."
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  allowClear
                  style={{
                    width: 250,
                    height: 34,
                    borderRadius: 8,
                    fontSize: 12.5,
                  }}
                />
              </div>
            </div>

            {((uiSubTab === "branches" && uiBranchViewMode === "datewise") ||
              (uiSubTab === "users" && uiUserViewMode === "datewise")) && (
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
                  <span
                    style={{
                      padding: "4px 11px",
                      borderRadius: 999,
                      border: "1px solid #4f46e5",
                      background: "rgba(79, 70, 229, 0.08)",
                      color: "#4f46e5",
                      fontSize: "11.5px",
                      fontWeight: 700,
                    }}
                  >
                    Admissions Count
                  </span>
                </div>
                <span
                  style={{
                    fontSize: "11.5px",
                    color: "#64748b",
                    fontWeight: 500,
                  }}
                >
                  {matrixDates.length} horizontal{" "}
                  {isMonthWise ? "month" : "date"} columns (hover any count for
                  full breakdown)
                </span>
              </div>
            )}

            {/* Table Stage */}
            <div
              className={`accounts_table_stage ${isViewPending ? "is-pending" : ""}`}
            >
              {activeSubTab === "daily" && (
                <div key="tab-daily" className="accounts_table_fade_in">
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
                          hasChildren:
                            record.regions && record.regions.length > 0,
                        }),
                      rowExpandable: (record) =>
                        record.regions && record.regions.length > 0,
                    }}
                    summary={() => (
                      <Table.Summary>
                        <Table.Summary.Row>
                          <Table.Summary.Cell index={0} />
                          <Table.Summary.Cell index={1}>
                            GRAND TOTAL
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={2} align="right">
                            <span style={{ color: "#4f46e5" }}>
                              {formatCount(dailyFooterSums.admissions)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            <span style={{ color: "#059669" }}>
                              {formatCount(dailyFooterSums.classroom_mode)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <span style={{ color: "#0284c7" }}>
                              {formatCount(dailyFooterSums.online_mode)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            <span style={{ color: "#7c3aed" }}>
                              {formatCount(dailyFooterSums.all_leads)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            {dailyFooterSums.conversion_pct}%
                          </Table.Summary.Cell>
                          {SOURCE_FIELDS.map((sf, idx) => (
                            <Table.Summary.Cell
                              key={`sum-${sf.key}`}
                              index={7 + idx}
                              align="right"
                            >
                              <span style={{ color: sf.color }}>
                                {formatCount(dailyFooterSums[sf.key])}
                              </span>
                            </Table.Summary.Cell>
                          ))}
                        </Table.Summary.Row>
                      </Table.Summary>
                    )}
                  />
                </div>
              )}

              {activeSubTab === "branches" &&
                (branchViewMode === "grouped" ? (
                  <div key="tab-br-grouped" className="accounts_table_fade_in">
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={branchSummaryColumns}
                      dataSource={filteredBranches}
                      scroll={{
                        x: branchSummaryColumns.reduce(
                          (total, col) => total + (col.width || 120),
                          48,
                        ),
                      }}
                      limit={branchPagination.limit}
                      page_number={branchPagination.page}
                      totalPageNumber={filteredBranches.length}
                      pageSizeOptions={["10", "15", "30", "50"]}
                      showTotal={(total) => `Showing ${total} Branches`}
                      onPaginationChange={({ page, limit }) =>
                        setBranchPagination({ page, limit })
                      }
                      expandable={{
                        expandedRowRender: (record) => (
                          <BranchExpandedPanel
                            branch={record}
                            isMonthWise={isMonthWise}
                          />
                        ),
                        expandIcon: ({ expanded, onExpand, record }) =>
                          renderExpandIcon({
                            expanded,
                            onExpand,
                            record,
                            hasChildren:
                              record.dailyHistory?.length > 0 ||
                              record.usersList?.length > 0,
                          }),
                      }}
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} />
                            <Table.Summary.Cell index={1} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={2} colSpan={2}>
                              ALL BRANCHES ({filteredBranches.length})
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={4} align="center">
                              {filteredBranches.reduce(
                                (s, b) => s + (b.usersList?.length || 0),
                                0,
                              )}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={5} align="right">
                              <span style={{ color: "#4f46e5" }}>
                                {formatCount(
                                  filteredBranches.reduce(
                                    (s, b) => s + (b.admissions || 0),
                                    0,
                                  ),
                                )}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={6} align="right">
                              100.0%
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ) : (
                  <div key="tab-br-datewise" className="accounts_table_fade_in">
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={branchHorizontalColumns}
                      dataSource={filteredBranches}
                      scroll={{
                        x: branchHorizontalColumns.reduce(
                          (total, col) => total + (col.width || 112),
                          0,
                        ),
                      }}
                      limit={branchPagination.limit}
                      page_number={branchPagination.page}
                      totalPageNumber={filteredBranches.length}
                      pageSizeOptions={["10", "15", "30", "50"]}
                      showTotal={(total) =>
                        `Showing ${total} Branches × ${matrixDates.length} ${isMonthWise ? "Months" : "Dates"}`
                      }
                      onPaginationChange={({ page, limit }) =>
                        setBranchPagination({ page, limit })
                      }
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={1} colSpan={2}>
                              ALL BRANCHES ({filteredBranches.length})
                            </Table.Summary.Cell>
                            {matrixDates.map((d, dIdx) => {
                              const colSum =
                                branchMatrixTotals.perDate[d.key] || 0;
                              return (
                                <Table.Summary.Cell
                                  key={`br-sum-${d.key}`}
                                  index={3 + dIdx}
                                  align="right"
                                >
                                  <span
                                    style={{
                                      color: colSum > 0 ? "#4f46e5" : "#94a3b8",
                                    }}
                                  >
                                    {colSum > 0 ? formatCount(colSum) : "–"}
                                  </span>
                                </Table.Summary.Cell>
                              );
                            })}
                            <Table.Summary.Cell
                              index={3 + matrixDates.length}
                              align="right"
                            >
                              <span style={{ color: "#4f46e5" }}>
                                {formatCount(branchMatrixTotals.grandTotal)}
                              </span>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ))}

              {activeSubTab === "users" &&
                (userViewMode === "grouped" ? (
                  <div key="tab-usr-grouped" className="accounts_table_fade_in">
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={userSummaryColumns}
                      dataSource={filteredUsers}
                      scroll={{
                        x: userSummaryColumns.reduce(
                          (total, col) => total + (col.width || 120),
                          48,
                        ),
                      }}
                      limit={userPagination.limit}
                      page_number={userPagination.page}
                      totalPageNumber={filteredUsers.length}
                      pageSizeOptions={["10", "20", "50", "100"]}
                      showTotal={(total) => `Showing ${total} Users`}
                      onPaginationChange={({ page, limit }) =>
                        setUserPagination({ page, limit })
                      }
                      expandable={{
                        expandedRowRender: (record) => (
                          <UserExpandedPanel
                            user={record}
                            isMonthWise={isMonthWise}
                          />
                        ),
                        expandIcon: ({ expanded, onExpand, record }) =>
                          renderExpandIcon({
                            expanded,
                            onExpand,
                            record,
                            hasChildren: record.dailyHistory?.length > 0,
                          }),
                      }}
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} />
                            <Table.Summary.Cell index={1} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={2} colSpan={3}>
                              ALL USERS ({filteredUsers.length})
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={5} align="right">
                              <span style={{ color: "#4f46e5" }}>
                                {formatCount(
                                  filteredUsers.reduce(
                                    (s, u) => s + (u.admissions || 0),
                                    0,
                                  ),
                                )}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={6} align="right">
                              100.0%
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ) : (
                  <div
                    key="tab-usr-datewise"
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={userHorizontalColumns}
                      dataSource={filteredUsers}
                      scroll={{
                        x: userHorizontalColumns.reduce(
                          (total, col) => total + (col.width || 112),
                          0,
                        ),
                      }}
                      limit={userPagination.limit}
                      page_number={userPagination.page}
                      totalPageNumber={filteredUsers.length}
                      pageSizeOptions={["10", "20", "50", "100"]}
                      showTotal={(total) =>
                        `Showing ${total} Users × ${matrixDates.length} ${isMonthWise ? "Months" : "Dates"}`
                      }
                      onPaginationChange={({ page, limit }) =>
                        setUserPagination({ page, limit })
                      }
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={1} colSpan={3}>
                              ALL USERS ({filteredUsers.length})
                            </Table.Summary.Cell>
                            {matrixDates.map((d, dIdx) => {
                              const colSum =
                                userMatrixTotals.perDate[d.key] || 0;
                              return (
                                <Table.Summary.Cell
                                  key={`usr-sum-${d.key}`}
                                  index={4 + dIdx}
                                  align="right"
                                >
                                  <span
                                    style={{
                                      color: colSum > 0 ? "#4f46e5" : "#94a3b8",
                                    }}
                                  >
                                    {colSum > 0 ? formatCount(colSum) : "–"}
                                  </span>
                                </Table.Summary.Cell>
                              );
                            })}
                            <Table.Summary.Cell
                              index={4 + matrixDates.length}
                              align="right"
                            >
                              <span style={{ color: "#4f46e5" }}>
                                {formatCount(userMatrixTotals.grandTotal)}
                              </span>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ))}
            </div>
          </div>

          {/* 4.2 Lead Source & Sub-Source Attribution Breakdown */}
          <div className="presales_section_header" style={{ marginTop: 22 }}>
            <h2 className="presales_section_title">
              <FiLayers style={{ color: "#6366f1" }} size={17} /> Lead Source &
              Sub-Source Breakdown —{" "}
              {sourceViewMode === "grouped"
                ? "Summary"
                : isMonthWise
                  ? "Month-Wise"
                  : "Date-Wise"}
            </h2>
            <span className="presales_section_title_badge">
              Source & Sub-Source Attribution Analytics
            </span>
          </div>

          {(() => {
            const buildSourceHorizontalColumns = (isSubView) => {
              const datesList = parsedData.dailySummary || [];
              const fixedLeft = [
                {
                  title: "#",
                  key: "idx",
                  width: 48,
                  align: "center",
                  fixed: "left",
                  render: (_, __, idx) => (
                    <span style={{ fontWeight: 600, color: "#64748b" }}>
                      {idx + 1}
                    </span>
                  ),
                },
                {
                  title: isSubView ? "Sub-Source" : "Lead Source",
                  dataIndex: "name",
                  key: "name",
                  width: 170,
                  fixed: "left",
                  render: (text, record) => (
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      {!isSubView && (
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            backgroundColor: record.color || "#4f46e5",
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span style={{ fontWeight: 700, color: "#0f172a" }}>
                        {text}
                      </span>
                    </div>
                  ),
                },
              ];

              if (isSubView) {
                fixedLeft.push({
                  title: "Channel",
                  dataIndex: "parent",
                  key: "parent",
                  width: 96,
                  fixed: "left",
                  render: (val) => (
                    <Tag
                      style={{
                        margin: 0,
                        fontSize: "10.5px",
                        fontWeight: 600,
                        borderRadius: 6,
                        color: "#475569",
                        background: "#f8fafc",
                        borderColor: "#e2e8f0",
                      }}
                    >
                      {val}
                    </Tag>
                  ),
                });
              }

              fixedLeft.push({
                title: "Share",
                dataIndex: "share",
                key: "share",
                width: 82,
                align: "center",
                fixed: "left",
                render: (val, record) => (
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      color:
                        record.count > 0
                          ? isSubView
                            ? "#059669"
                            : record.color || "#4f46e5"
                          : "#94a3b8",
                      background:
                        record.count > 0
                          ? isSubView
                            ? "#ecfdf5"
                            : "#eef2ff"
                          : "#f8fafc",
                      padding: "2px 7px",
                      borderRadius: 999,
                    }}
                  >
                    {val}%
                  </span>
                ),
              });

              const dateCols = datesList.map((d) => ({
                title: (
                  <div style={{ textAlign: "right", lineHeight: 1.2 }}>
                    <div style={{ fontWeight: 700, fontSize: "11.5px" }}>
                      {d.shortDate || d.displayDate}
                    </div>
                    {d.weekday && (
                      <div
                        style={{
                          fontSize: "9.5px",
                          fontWeight: 500,
                          color: "#64748b",
                        }}
                      >
                        {d.weekday}
                      </div>
                    )}
                  </div>
                ),
                key: `src-dt-${d.key}`,
                width: 112,
                align: "right",
                render: (_, record) => {
                  const val = record.dailyMap?.[d.key] || 0;
                  if (val === 0) return EMPTY_MATRIX_CELL;
                  return (
                    <span
                      style={{
                        fontWeight: 700,
                        color: isSubView
                          ? "#059669"
                          : record.color || "#4f46e5",
                      }}
                    >
                      {formatCount(val)}
                    </span>
                  );
                },
              }));

              return [
                ...fixedLeft,
                ...dateCols,
                {
                  title: "TOTAL",
                  dataIndex: "count",
                  key: "total",
                  width: 120,
                  align: "right",
                  fixed: "right",
                  sorter: (a, b) => (a.count || 0) - (b.count || 0),
                  render: (val, record) => (
                    <span
                      style={{
                        fontWeight: 800,
                        color:
                          val > 0
                            ? isSubView
                              ? "#059669"
                              : record.color || "#4f46e5"
                            : "#94a3b8",
                      }}
                    >
                      {formatCount(val)}
                    </span>
                  ),
                },
              ];
            };

            const buildSourceSummaryRows = (records, dailySummary) => {
              const datesList = dailySummary || [];
              const totalPeriods = datesList.length;
              return (records || []).map((rec) => {
                let activePeriods = 0;
                let peakCount = 0;
                let peakLabel = "—";
                datesList.forEach((d) => {
                  const val = toSafeCount(rec.dailyMap?.[d.key]);
                  if (val > 0) {
                    activePeriods += 1;
                    if (val > peakCount) {
                      peakCount = val;
                      peakLabel = d.shortDate || d.displayDate || "—";
                    }
                  }
                });
                const cnt = toSafeCount(rec.count);
                return {
                  ...rec,
                  activePeriods,
                  totalPeriods,
                  avgCount: totalPeriods > 0 ? cnt / totalPeriods : 0,
                  peakCount,
                  peakLabel,
                };
              });
            };

            const buildSourceSummaryColumns = (isSubView) => {
              const cols = [
                {
                  title: "#",
                  key: "idx",
                  width: 52,
                  align: "center",
                  fixed: "left",
                  render: (_, __, idx) => (
                    <span style={{ fontWeight: 600, color: "#64748b" }}>
                      {idx + 1}
                    </span>
                  ),
                },
                {
                  title: isSubView ? "Sub-Source" : "Lead Source",
                  dataIndex: "name",
                  key: "name",
                  width: 210,
                  fixed: "left",
                  render: (text, record) => (
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      {!isSubView && (
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            backgroundColor: record.color || "#4f46e5",
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span style={{ fontWeight: 700, color: "#0f172a" }}>
                        {text}
                      </span>
                    </div>
                  ),
                },
              ];

              if (isSubView) {
                cols.push({
                  title: "Channel",
                  dataIndex: "parent",
                  key: "parent",
                  width: 120,
                  render: (val) => (
                    <Tag
                      style={{
                        margin: 0,
                        fontSize: "10.5px",
                        fontWeight: 600,
                        borderRadius: 6,
                        color: "#475569",
                        background: "#f8fafc",
                        borderColor: "#e2e8f0",
                      }}
                    >
                      {val}
                    </Tag>
                  ),
                });
              }

              cols.push(
                {
                  title: "Share",
                  dataIndex: "share",
                  key: "share",
                  width: 110,
                  align: "center",
                  sorter: (a, b) => (a.count || 0) - (b.count || 0),
                  render: (val, record) => {
                    const accent = isSubView
                      ? "#059669"
                      : record.color || "#4f46e5";
                    return (
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          color: record.count > 0 ? accent : "#94a3b8",
                          background:
                            record.count > 0 ? `${accent}14` : "#f8fafc",
                          padding: "2px 8px",
                          borderRadius: 999,
                        }}
                      >
                        {val}%
                      </span>
                    );
                  },
                },
                {
                  title: isMonthWise ? "Active Months" : "Active Days",
                  dataIndex: "activePeriods",
                  key: "activePeriods",
                  width: 130,
                  align: "center",
                  sorter: (a, b) =>
                    (a.activePeriods || 0) - (b.activePeriods || 0),
                  render: (val, record) => (
                    <span
                      style={{
                        fontWeight: 600,
                        color: val > 0 ? "#334155" : "#94a3b8",
                      }}
                    >
                      {val} / {record.totalPeriods}
                    </span>
                  ),
                },
                {
                  title: isMonthWise ? "Monthly Avg" : "Daily Avg",
                  dataIndex: "avgCount",
                  key: "avgCount",
                  width: 140,
                  align: "right",
                  sorter: (a, b) => (a.avgCount || 0) - (b.avgCount || 0),
                  render: (val) => (
                    <span
                      style={{
                        fontWeight: 600,
                        color: val > 0 ? "#475569" : "#94a3b8",
                      }}
                    >
                      {Number(val || 0).toFixed(1)}
                    </span>
                  ),
                },
                {
                  title: isMonthWise ? "Peak Month" : "Peak Day",
                  dataIndex: "peakCount",
                  key: "peakCount",
                  width: 165,
                  align: "right",
                  sorter: (a, b) => (a.peakCount || 0) - (b.peakCount || 0),
                  render: (val, record) =>
                    val > 0 ? (
                      <div>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>
                          {formatCount(val)}
                        </div>
                        <div
                          style={{
                            fontSize: "10.5px",
                            color: "#64748b",
                            fontWeight: 500,
                          }}
                        >
                          {record.peakLabel}
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: "#94a3b8" }}>0</span>
                    ),
                },
                {
                  title: "TOTAL",
                  dataIndex: "count",
                  key: "total",
                  width: 145,
                  align: "right",
                  fixed: "right",
                  sorter: (a, b) => (a.count || 0) - (b.count || 0),
                  render: (val, record) => (
                    <span
                      style={{
                        fontWeight: 800,
                        color:
                          val > 0
                            ? isSubView
                              ? "#059669"
                              : record.color || "#4f46e5"
                            : "#94a3b8",
                      }}
                    >
                      {formatCount(val)}
                    </span>
                  ),
                },
              );

              return cols;
            };

            const isSubSourceActive = sourceBreakdownTab === "sub_sources";
            const activeRecords = isSubSourceActive
              ? parsedData.leadSubSources
              : parsedData.leadSources;
            const activeSummaryRows = buildSourceSummaryRows(
              activeRecords,
              parsedData.dailySummary,
            );
            const activeGrandTotal = isSubSourceActive
              ? parsedData.totalLeadSubSourcesCount
              : parsedData.totalLeadSourcesCount;
            const activePeriodTotals = isSubSourceActive
              ? parsedData.leadSubSourcePeriodTotals
              : parsedData.leadSourcePeriodTotals;
            const horizontalCols =
              buildSourceHorizontalColumns(isSubSourceActive);
            const summaryCols = buildSourceSummaryColumns(isSubSourceActive);
            const leftFixedColSpan = isSubSourceActive ? 4 : 3;
            const datesCount = (parsedData.dailySummary || []).length;
            let overallPeakCnt = 0;
            let overallPeakLabel = "—";
            (parsedData.dailySummary || []).forEach((d) => {
              const pVal = toSafeCount(activePeriodTotals?.[d.key]);
              if (pVal > overallPeakCnt) {
                overallPeakCnt = pVal;
                overallPeakLabel = d.shortDate || d.displayDate || "—";
              }
            });

            return (
              <div className="accounts_details_ledger_card">
                <div
                  className="accounts_details_toolbar"
                  style={{ justifyContent: "space-between" }}
                >
                  <div className="accounts_details_subtabs">
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${sourceBreakdownTab === "sources" ? "active" : ""}`}
                      onClick={() => setSourceBreakdownTab("sources")}
                    >
                      <FiCompass size={14} />
                      <span>Lead Sources</span>
                      <span className="accounts_details_count_pill">
                        {parsedData.activeLeadSourcesCount} /{" "}
                        {parsedData.leadSources.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${sourceBreakdownTab === "sub_sources" ? "active" : ""}`}
                      onClick={() => setSourceBreakdownTab("sub_sources")}
                    >
                      <FiLayers size={14} />
                      <span>Lead Sub-Sources</span>
                      <span className="accounts_details_count_pill">
                        {parsedData.activeLeadSubSourcesCount} /{" "}
                        {parsedData.leadSubSources.length}
                      </span>
                    </button>
                  </div>

                  <div className="accounts_details_toolbar_right">
                    <div
                      className="accounts_details_subtabs"
                      style={{ padding: 3 }}
                    >
                      <button
                        type="button"
                        className={`accounts_details_subtab_btn ${sourceViewMode === "grouped" ? "active" : ""}`}
                        style={{ padding: "4px 12px", fontSize: "12px" }}
                        onClick={() => setSourceViewMode("grouped")}
                      >
                        Summary
                      </button>
                      <button
                        type="button"
                        className={`accounts_details_subtab_btn ${sourceViewMode === "datewise" ? "active" : ""}`}
                        style={{ padding: "4px 12px", fontSize: "12px" }}
                        onClick={() => setSourceViewMode("datewise")}
                      >
                        {isMonthWise ? "Month-Wise" : "Date-Wise"}
                      </button>
                    </div>
                  </div>
                </div>

                {sourceViewMode === "datewise" ? (
                  <CommonTable
                    className="accounts_details_table"
                    rowKey="key"
                    checkBox="false"
                    disableLocalPagination={true}
                    floatingScrollOnPageScroll={true}
                    columns={horizontalCols}
                    dataSource={activeRecords}
                    scroll={{
                      x: horizontalCols.reduce(
                        (total, col) => total + (col.width || 112),
                        0,
                      ),
                    }}
                    summary={() => (
                      <Table.Summary>
                        <Table.Summary.Row>
                          <Table.Summary.Cell
                            index={0}
                            colSpan={leftFixedColSpan}
                          >
                            GRAND TOTAL ({activeRecords.length}{" "}
                            {isSubSourceActive ? "Sub-Sources" : "Sources"})
                          </Table.Summary.Cell>
                          {(parsedData.dailySummary || []).map((d, dIdx) => {
                            const colSum = activePeriodTotals?.[d.key] || 0;
                            return (
                              <Table.Summary.Cell
                                key={`src-tot-${d.key}`}
                                index={leftFixedColSpan + dIdx}
                                align="right"
                              >
                                <span
                                  style={{
                                    color:
                                      colSum > 0
                                        ? isSubSourceActive
                                          ? "#059669"
                                          : "#4f46e5"
                                        : "#94a3b8",
                                  }}
                                >
                                  {colSum > 0 ? formatCount(colSum) : "–"}
                                </span>
                              </Table.Summary.Cell>
                            );
                          })}
                          <Table.Summary.Cell
                            index={
                              leftFixedColSpan +
                              (parsedData.dailySummary || []).length
                            }
                            align="right"
                          >
                            <span
                              style={{
                                fontWeight: 800,
                                color: isSubSourceActive
                                  ? "#059669"
                                  : "#4f46e5",
                              }}
                            >
                              {formatCount(activeGrandTotal)}
                            </span>
                          </Table.Summary.Cell>
                        </Table.Summary.Row>
                      </Table.Summary>
                    )}
                  />
                ) : (
                  <div
                    key={`src-summary-${sourceBreakdownTab}`}
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      disableLocalPagination={true}
                      floatingScrollOnPageScroll={true}
                      columns={summaryCols}
                      dataSource={activeSummaryRows}
                      scroll={{
                        x: summaryCols.reduce(
                          (total, col) => total + (col.width || 130),
                          0,
                        ),
                      }}
                      expandable={{
                        columnWidth: 42,
                        rowExpandable: () => datesCount > 0,
                        expandIcon: ({ expanded, onExpand, record }) =>
                          datesCount > 0 ? (
                            <button
                              type="button"
                              onClick={(e) => onExpand(record, e)}
                              aria-label={
                                expanded ? "Collapse row" : "Expand row"
                              }
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: 6,
                                border: "1px solid #cbd5e1",
                                background: expanded ? "#eef2ff" : "#ffffff",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                color: expanded ? "#4f46e5" : "#475569",
                                padding: 0,
                              }}
                            >
                              {expanded ? (
                                <FiChevronDown size={13} />
                              ) : (
                                <FiChevronRight size={13} />
                              )}
                            </button>
                          ) : null,
                        expandedRowRender: (record) => (
                          <SourceExpandedPanel
                            record={record}
                            dailySummary={parsedData.dailySummary}
                            periodTotals={activePeriodTotals}
                            isMonthWise={isMonthWise}
                            isSubSourceView={isSubSourceActive}
                          />
                        ),
                      }}
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} />
                            <Table.Summary.Cell index={1} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={2}
                              colSpan={isSubSourceActive ? 2 : 1}
                            >
                              ALL{" "}
                              {isSubSourceActive ? "SUB-SOURCES" : "SOURCES"} (
                              {activeSummaryRows.length})
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isSubSourceActive ? 4 : 3}
                              align="center"
                            >
                              {activeGrandTotal > 0 ? "100.0%" : "0.0%"}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isSubSourceActive ? 5 : 4}
                              align="center"
                            >
                              {datesCount} {isMonthWise ? "Months" : "Days"}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isSubSourceActive ? 6 : 5}
                              align="right"
                            >
                              {(datesCount > 0
                                ? activeGrandTotal / datesCount
                                : 0
                              ).toFixed(1)}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isSubSourceActive ? 7 : 6}
                              align="right"
                            >
                              {overallPeakCnt > 0 ? (
                                <div>
                                  <div style={{ fontWeight: 700 }}>
                                    {formatCount(overallPeakCnt)}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "10px",
                                      color: "#64748b",
                                      fontWeight: 500,
                                    }}
                                  >
                                    {overallPeakLabel}
                                  </div>
                                </div>
                              ) : (
                                "0"
                              )}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isSubSourceActive ? 8 : 7}
                              align="right"
                            >
                              <span
                                style={{
                                  fontWeight: 800,
                                  color: isSubSourceActive
                                    ? "#059669"
                                    : "#4f46e5",
                                }}
                              >
                                {formatCount(activeGrandTotal)}
                              </span>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                )}
              </div>
            );
          })()}
          <MatrixHoverTooltip ref={matrixTooltipRef} />
        </>
      )}

      {/* 5. Off-Screen Tabular PDF Export Pages */}
      <div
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
        {isExporting &&
          (() => {
            const PDF_PAGE_STYLE = {
              width: 800,
              height: 1130,
              padding: "32px 36px",
              background: "#ffffff",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            };

            const sDateStr = selectedDates?.[0]
              ? moment(selectedDates[0]).format("DD MMM YYYY")
              : "";
            const eDateStr = selectedDates?.[1]
              ? moment(selectedDates[1]).format("DD MMM YYYY")
              : "";
            const pdfDateRange =
              sDateStr && eDateStr ? `${sDateStr} - ${eDateStr}` : "";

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
                    String(r?.id ?? r?.region_id ?? "").trim() ===
                      activeRegionVal ||
                    String(r?.name ?? r?.region_name ?? "")
                      .toLowerCase()
                      .trim() === activeRegionVal.toLowerCase(),
                )
              : null;
            const pdfRegionLabel = activeRegionVal
              ? matchedRegionObj?.name ||
                matchedRegionObj?.region_name ||
                (parsedData.allBranches || []).find(
                  (b) =>
                    String(b?.region_id ?? b?.regionId ?? "").trim() ===
                    activeRegionVal,
                )?.region_name ||
                "All"
              : "All";
            const matchedBranchObj = activeBranchVal
              ? (filterBranchOptions || []).find(
                  (b) =>
                    String(b?.id ?? b?.branch_id ?? "").trim() ===
                      activeBranchVal ||
                    String(b?.name ?? b?.branch_name ?? "")
                      .toLowerCase()
                      .trim() === activeBranchVal.toLowerCase(),
                )
              : null;
            const pdfBranchLabel = activeBranchVal
              ? matchedBranchObj?.name ||
                matchedBranchObj?.branch_name ||
                (parsedData.allBranches || []).find(
                  (b) =>
                    String(b?.branch_id ?? b?.id ?? "").trim() ===
                    activeBranchVal,
                )?.branch_name ||
                "All"
              : "All";

            const chunkArray = (arr, size) => {
              const out = [];
              for (let i = 0; i < arr.length; i += size) {
                out.push(arr.slice(i, i + size));
              }
              return out.length > 0 ? out : [[]];
            };

            const renderPdfSectionHeader = (
              title,
              subtitle,
              accent = "#4f46e5",
            ) => (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: `2px solid ${accent}`,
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
                        color: accent === "#0f172a" ? "#0f172a" : "#1e1b4b",
                      }}
                    >
                      {title}
                    </h2>
                    {subtitle && (
                      <div
                        style={{
                          fontSize: 9.5,
                          color: "#64748b",
                          marginTop: 1,
                        }}
                      >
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
                    {pdfDateRange}
                  </div>
                  <div style={{ marginTop: "2px" }}>
                    Mode: {selectedModeOfTraining || "All Modes"}
                  </div>
                  <div
                    style={{
                      fontSize: 10,
                      color: "#64748b",
                      marginTop: "2px",
                    }}
                  >
                    Region: {pdfRegionLabel} &bull; Branch: {pdfBranchLabel}
                  </div>
                </div>
              </div>
            );

            const pdfPages = [];

            // SECTION 1: Overview KPIs + Date-Wise Ledger
            const dailyList = parsedData.dailySummary || [];
            const dailyFirstLimit = 30;
            const dailyContLimit = 40;
            const dailyChunks = [];
            if (dailyList.length <= dailyFirstLimit) {
              dailyChunks.push(dailyList);
            } else {
              dailyChunks.push(dailyList.slice(0, dailyFirstLimit));
              for (
                let i = dailyFirstLimit;
                i < dailyList.length;
                i += dailyContLimit
              ) {
                dailyChunks.push(dailyList.slice(i, i + dailyContLimit));
              }
            }

            dailyChunks.forEach((dChunk, dIdx) => {
              const isFirst = dIdx === 0;
              const isLast = dIdx === dailyChunks.length - 1;
              pdfPages.push(
                <div
                  key={`pdf-daily-${dIdx}`}
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {isFirst ? (
                      <>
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
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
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
                                ADMISSIONS DETAILED REPORT
                              </h2>
                              <div
                                style={{
                                  fontSize: 10.5,
                                  color: "#64748b",
                                  marginTop: 1,
                                }}
                              >
                                {isMonthWise
                                  ? "Month-Wise Admissions Audit Ledger"
                                  : "Date-Wise Admissions Audit Ledger"}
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
                              {pdfDateRange}
                            </div>
                            <div style={{ marginTop: "2px" }}>
                              Mode: {selectedModeOfTraining || "All Modes"}
                            </div>
                            <div
                              style={{
                                fontSize: 10,
                                color: "#64748b",
                                marginTop: "2px",
                              }}
                            >
                              Region: {pdfRegionLabel} &bull; Branch:{" "}
                              {pdfBranchLabel}
                            </div>
                          </div>
                        </div>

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
                              val: formatCount(
                                parsedData.totals.total_admissions,
                              ),
                              sub: `${isMonthWise ? "Monthly Avg" : "Daily Avg"}: ${parsedData.totals.daily_avg}`,
                              color: "#059669",
                              bg: "#ecfdf5",
                            },
                            {
                              label: "CLASSROOM MODE",
                              val: formatCount(
                                parsedData.totals.classroom_mode,
                              ),
                              sub: `${parsedData.totals.classroom_share}% Share`,
                              color: "#4f46e5",
                              bg: "#f5f3ff",
                            },
                            {
                              label: "ONLINE MODE",
                              val: formatCount(parsedData.totals.online_mode),
                              sub: `${parsedData.totals.online_share}% Share`,
                              color: "#0284c7",
                              bg: "#e0f2fe",
                            },
                            {
                              label: "QUALIFIED LEADS",
                              val: formatCount(parsedData.totals.all_leads),
                              sub: `${parsedData.totals.conversion_rate}% Conv.`,
                              color: "#7c3aed",
                              bg: "#f5f3ff",
                            },
                          ].map((c) => (
                            <div
                              key={c.label}
                              style={{
                                background: c.bg,
                                border: "1px solid #e2e8f0",
                                borderRadius: 6,
                                padding: "7px 9px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: 7.5,
                                  fontWeight: 700,
                                  color: "#475569",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {c.label}
                              </div>
                              <div
                                style={{
                                  fontSize: 12.5,
                                  fontWeight: 800,
                                  color: c.color,
                                  marginTop: 2,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {c.val}
                              </div>
                              <div style={{ fontSize: 8, color: "#64748b" }}>
                                {c.sub}
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      renderPdfSectionHeader(
                        `${isMonthWise ? "MONTH-WISE" : "DATE-WISE"} ADMISSIONS LEDGER (${dIdx + 1}/${dailyChunks.length})`,
                        `${dailyList.length} ${isMonthWise ? "Months" : "Days"} Breakdown — Continued`,
                        "#4f46e5",
                      )
                    )}

                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 8.5,
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#1e1b4b", color: "#ffffff" }}>
                          <th style={{ padding: "5px 4px", textAlign: "left" }}>
                            {isMonthWise ? "Month" : "Date"}
                          </th>
                          <th style={{ padding: "5px 4px", textAlign: "left" }}>
                            {isMonthWise ? "Cycle" : "Day"}
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Adm.
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Class
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Online
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Leads
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Conv%
                          </th>
                          {SOURCE_FIELDS.map((sf) => (
                            <th
                              key={sf.key}
                              style={{ padding: "5px 4px", textAlign: "right" }}
                            >
                              {sf.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {dChunk.map((d, idx) => (
                          <tr
                            key={d.key || d.date || idx}
                            style={{
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            <td style={{ padding: "4px", fontWeight: 700 }}>
                              {d.displayDate}
                            </td>
                            <td style={{ padding: "4px", color: "#475569" }}>
                              {isMonthWise ? d.weekday : d.weekday.slice(0, 3)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                fontWeight: 800,
                                color: "#059669",
                              }}
                            >
                              {formatCount(d.admissions)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(d.classroom_mode)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatCount(d.online_mode)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#7c3aed",
                              }}
                            >
                              {formatCount(d.all_leads)}
                            </td>
                            <td style={{ padding: "4px", textAlign: "right" }}>
                              {d.conversion_pct}%
                            </td>
                            {SOURCE_FIELDS.map((sf) => (
                              <td
                                key={sf.key}
                                style={{ padding: "4px", textAlign: "right" }}
                              >
                                {formatCount(d[sf.key] || 0)}
                              </td>
                            ))}
                          </tr>
                        ))}

                        {isLast && (
                          <tr
                            style={{
                              background: "#f5f3ff",
                              borderTop: "2px solid #4f46e5",
                              fontWeight: 800,
                            }}
                          >
                            <td
                              colSpan={2}
                              style={{ padding: "5px 4px", color: "#1e1b4b" }}
                            >
                              GRAND TOTAL
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(parsedData.totals.total_admissions)}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(parsedData.totals.classroom_mode)}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatCount(parsedData.totals.online_mode)}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#7c3aed",
                              }}
                            >
                              {formatCount(parsedData.totals.all_leads)}
                            </td>
                            <td
                              style={{ padding: "5px 4px", textAlign: "right" }}
                            >
                              {parsedData.totals.conversion_rate}%
                            </td>
                            {SOURCE_FIELDS.map((sf) => (
                              <td
                                key={sf.key}
                                style={{
                                  padding: "5px 4px",
                                  textAlign: "right",
                                }}
                              >
                                {formatCount(
                                  parsedData.totals.sources[sf.key] || 0,
                                )}
                              </td>
                            ))}
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // SECTION 2: Branch Performance Breakdown — Summary
            const branchList = parsedData.allBranches || [];
            const branchChunks = chunkArray(branchList, 36);
            branchChunks.forEach((bChunk, bIdx) => {
              const isLastBranchChunk = bIdx === branchChunks.length - 1;
              pdfPages.push(
                <div
                  key={`pdf-branch-sum-${bIdx}`}
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {renderPdfSectionHeader(
                      `BRANCH PERFORMANCE BREAKDOWN — SUMMARY${
                        branchChunks.length > 1
                          ? ` (${bIdx + 1}/${branchChunks.length})`
                          : ""
                      }`,
                      `${branchList.length} Branches Consolidated Totals`,
                      "#4f46e5",
                    )}
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 9.5,
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#4338ca", color: "#ffffff" }}>
                          <th style={{ padding: "6px", textAlign: "left" }}>
                            Branch
                          </th>
                          <th style={{ padding: "6px", textAlign: "center" }}>
                            Region
                          </th>
                          <th style={{ padding: "6px", textAlign: "center" }}>
                            Users
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Admissions
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Share %
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {bChunk.map((b, idx) => {
                          const pct =
                            parsedData.totals.total_admissions > 0
                              ? (
                                  (b.admissions /
                                    parsedData.totals.total_admissions) *
                                  100
                                ).toFixed(1)
                              : "0.0";
                          return (
                            <tr
                              key={b.id || idx}
                              style={{
                                background:
                                  idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                borderBottom: "1px solid #e2e8f0",
                              }}
                            >
                              <td
                                style={{ padding: "5px 6px", fontWeight: 700 }}
                              >
                                {b.name}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "center",
                                }}
                              >
                                {b.region_name}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "center",
                                }}
                              >
                                {b.usersList?.length || 0}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#059669",
                                  fontWeight: 700,
                                }}
                              >
                                {formatCount(b.admissions)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                }}
                              >
                                {pct}%
                              </td>
                            </tr>
                          );
                        })}

                        {isLastBranchChunk && (
                          <tr
                            style={{
                              background: "#f5f3ff",
                              borderTop: "2px solid #4f46e5",
                              fontWeight: 800,
                            }}
                          >
                            <td
                              colSpan={2}
                              style={{ padding: "6px", color: "#1e1b4b" }}
                            >
                              GRAND TOTAL ({branchList.length} Branches)
                            </td>
                            <td style={{ padding: "6px", textAlign: "center" }}>
                              {branchList.reduce(
                                (s, b) => s + (b.usersList?.length || 0),
                                0,
                              )}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(parsedData.totals.total_admissions)}
                            </td>
                            <td style={{ padding: "6px", textAlign: "right" }}>
                              100.0%
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            const dateBlocks = isMonthWise
              ? chunkArray(matrixDates, 7)
              : groupDatesSundayToSaturday(matrixDates, 7);

            const appendPackedAdmissionMatrixPages = ({
              sectionKey,
              sectionTitle,
              accent,
              headerBg,
              records,
              maxRowsPerChunk,
              leftCols,
              dateColWidth,
              totalColWidth,
            }) => {
              const rowChunks = chunkArray(records, maxRowsPerChunk);
              const MAX_PAGE_BLOCKS_HEIGHT = 880;
              const blocks = [];

              dateBlocks.forEach((dBlock, dBlockIdx) => {
                const firstLabel =
                  dBlock[0]?.shortDate || dBlock[0]?.displayDate || "";
                const lastLabel =
                  dBlock[dBlock.length - 1]?.shortDate ||
                  dBlock[dBlock.length - 1]?.displayDate ||
                  firstLabel;
                const dRangeLabel =
                  dBlock.length > 0
                    ? `${firstLabel}${dBlock.length > 1 ? ` to ${lastLabel}` : ""}`
                    : "";

                rowChunks.forEach((rChunk, rChunkIdx) => {
                  const isLastRowChunk = rChunkIdx === rowChunks.length - 1;
                  const estHeight =
                    56 + rChunk.length * 19 + (isLastRowChunk ? 21 : 0);

                  blocks.push({
                    key: `${sectionKey}-${dBlockIdx}-${rChunkIdx}`,
                    startLabel: firstLabel,
                    endLabel: lastLabel,
                    estHeight,
                    element: (
                      <div
                        key={`blk-${sectionKey}-${dBlockIdx}-${rChunkIdx}`}
                        style={{ marginBottom: 10 }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            padding: "3.5px 8px",
                            marginBottom: 4,
                            borderRadius: 4,
                            background: `${accent}12`,
                            borderLeft: `3px solid ${accent}`,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 9,
                              fontWeight: 800,
                              color: accent,
                            }}
                          >
                            {isMonthWise ? "MONTH GROUP" : "WEEK"}{" "}
                            {dBlockIdx + 1}/{dateBlocks.length}
                            {rowChunks.length > 1
                              ? ` (${rChunkIdx + 1}/${rowChunks.length})`
                              : ""}
                          </span>
                          <span
                            style={{
                              fontSize: 8.5,
                              fontWeight: 600,
                              color: "#475569",
                            }}
                          >
                            {dRangeLabel}
                          </span>
                        </div>

                        <table
                          style={{
                            width: "100%",
                            borderCollapse: "collapse",
                            fontSize: 8.5,
                            tableLayout: "fixed",
                          }}
                        >
                          <thead>
                            <tr
                              style={{ background: headerBg, color: "#ffffff" }}
                            >
                              {leftCols.map((col) => (
                                <th
                                  key={`th-${col.key}`}
                                  style={{
                                    padding: "4px 4px",
                                    textAlign: col.align || "left",
                                    width: col.width,
                                  }}
                                >
                                  {col.label}
                                </th>
                              ))}
                              {dBlock.map((d) => (
                                <th
                                  key={`th-${d.key}`}
                                  style={{
                                    padding: "3.5px 3px",
                                    textAlign: "right",
                                    width: dateColWidth,
                                    lineHeight: 1.15,
                                  }}
                                >
                                  <div>{d.shortDate || d.displayDate}</div>
                                  {d.weekday && (
                                    <div
                                      style={{
                                        fontSize: 7,
                                        fontWeight: 500,
                                        opacity: 0.85,
                                      }}
                                    >
                                      {d.weekday}
                                    </div>
                                  )}
                                </th>
                              ))}
                              <th
                                style={{
                                  padding: "4px 4px",
                                  textAlign: "right",
                                  width: totalColWidth,
                                }}
                              >
                                Total
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {rChunk.map((rec, idx) => {
                              const rowBlockTotal = dBlock.reduce(
                                (s, d) =>
                                  s + (rec.dailyMap?.[d.key]?.admissions || 0),
                                0,
                              );
                              return (
                                <tr
                                  key={`tr-${rec.id || idx}`}
                                  style={{
                                    background:
                                      idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                    borderBottom: "1px solid #e2e8f0",
                                  }}
                                >
                                  {leftCols.map((col) => (
                                    <td
                                      key={`td-${col.key}`}
                                      style={{
                                        padding: "4px 4px",
                                        textAlign: col.align || "left",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                        ...col.cellStyle,
                                      }}
                                    >
                                      {col.render(rec)}
                                    </td>
                                  ))}
                                  {dBlock.map((d) => {
                                    const val =
                                      rec.dailyMap?.[d.key]?.admissions || 0;
                                    return (
                                      <td
                                        key={`td-${rec.id}-${d.key}`}
                                        style={{
                                          padding: "4px 3px",
                                          textAlign: "right",
                                          whiteSpace: "nowrap",
                                          color:
                                            val > 0 ? "#059669" : "#94a3b8",
                                          fontWeight: val > 0 ? 700 : 400,
                                        }}
                                      >
                                        {val > 0 ? formatCount(val) : "–"}
                                      </td>
                                    );
                                  })}
                                  <td
                                    style={{
                                      padding: "4px 4px",
                                      textAlign: "right",
                                      whiteSpace: "nowrap",
                                      fontWeight: 800,
                                      color:
                                        rowBlockTotal > 0
                                          ? "#047857"
                                          : "#94a3b8",
                                    }}
                                  >
                                    {rowBlockTotal > 0
                                      ? formatCount(rowBlockTotal)
                                      : "–"}
                                  </td>
                                </tr>
                              );
                            })}

                            {isLastRowChunk && (
                              <tr
                                style={{
                                  background: "#ecfdf5",
                                  borderTop: "1.5px solid #059669",
                                  fontWeight: 800,
                                }}
                              >
                                <td
                                  colSpan={leftCols.length}
                                  style={{
                                    padding: "4.5px 4px",
                                    color: "#064e3b",
                                  }}
                                >
                                  GRAND TOTAL
                                </td>
                                {dBlock.map((d) => {
                                  const sumVal = records.reduce(
                                    (s, item) =>
                                      s +
                                      (item.dailyMap?.[d.key]?.admissions || 0),
                                    0,
                                  );
                                  return (
                                    <td
                                      key={`tot-${d.key}`}
                                      style={{
                                        padding: "4.5px 3px",
                                        textAlign: "right",
                                        whiteSpace: "nowrap",
                                        color:
                                          sumVal > 0 ? "#059669" : "#94a3b8",
                                      }}
                                    >
                                      {sumVal > 0 ? formatCount(sumVal) : "–"}
                                    </td>
                                  );
                                })}
                                {(() => {
                                  const blockGrandTotal = records.reduce(
                                    (s, item) =>
                                      s +
                                      dBlock.reduce(
                                        (ds, d) =>
                                          ds +
                                          (item.dailyMap?.[d.key]?.admissions ||
                                            0),
                                        0,
                                      ),
                                    0,
                                  );
                                  return (
                                    <td
                                      style={{
                                        padding: "4.5px 4px",
                                        textAlign: "right",
                                        whiteSpace: "nowrap",
                                        color:
                                          blockGrandTotal > 0
                                            ? "#047857"
                                            : "#94a3b8",
                                      }}
                                    >
                                      {blockGrandTotal > 0
                                        ? formatCount(blockGrandTotal)
                                        : "–"}
                                    </td>
                                  );
                                })()}
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    ),
                  });
                });
              });

              const packedPages = [];
              let currentBlocks = [];
              let usedHeight = 0;

              blocks.forEach((blk) => {
                if (
                  currentBlocks.length > 0 &&
                  usedHeight + blk.estHeight > MAX_PAGE_BLOCKS_HEIGHT
                ) {
                  packedPages.push(currentBlocks);
                  currentBlocks = [];
                  usedHeight = 0;
                }
                currentBlocks.push(blk);
                usedHeight += blk.estHeight;
              });
              if (currentBlocks.length > 0) {
                packedPages.push(currentBlocks);
              }

              packedPages.forEach((pageBlocks, pageIdx) => {
                const pStart = pageBlocks[0]?.startLabel || "";
                const pEnd =
                  pageBlocks[pageBlocks.length - 1]?.endLabel || pStart;
                const pageRange =
                  pStart && pEnd && pStart !== pEnd
                    ? `${pStart} to ${pEnd}`
                    : pStart;

                pdfPages.push(
                  <div
                    key={`pdf-${sectionKey}-${pageIdx}`}
                    className="accounts_pdf_page"
                    style={PDF_PAGE_STYLE}
                  >
                    <div>
                      {renderPdfSectionHeader(
                        `${sectionTitle}${
                          packedPages.length > 1
                            ? ` • (${pageIdx + 1}/${packedPages.length})`
                            : ""
                        }`,
                        `${isMonthWise ? "Monthly" : "Weekly (Sun–Sat)"} Admissions Breakdown${pageRange ? ` (${pageRange})` : ""}`,
                        accent,
                      )}
                      {pageBlocks.map((b) => b.element)}
                    </div>
                  </div>,
                );
              });
            };

            // SECTION 3: Branch Date-Wise / Month-Wise Matrix
            appendPackedAdmissionMatrixPages({
              sectionKey: "br-dw",
              sectionTitle: `BRANCH BREAKDOWN — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              accent: "#4f46e5",
              headerBg: "#4338ca",
              records: branchList,
              maxRowsPerChunk: 34,
              dateColWidth: "66px",
              totalColWidth: "74px",
              leftCols: [
                {
                  key: "branch",
                  label: "Branch",
                  width: "120px",
                  cellStyle: { fontWeight: 700 },
                  render: (b) => b.name,
                },
                {
                  key: "region",
                  label: "Region",
                  width: "70px",
                  cellStyle: { color: "#475569" },
                  render: (b) => b.region_name,
                },
              ],
            });

            // SECTION 4: USER PERFORMANCE LEDGER — SUMMARY
            const usersList = parsedData.allUsers || [];
            const userSummaryChunks = chunkArray(usersList, 38);
            userSummaryChunks.forEach((uChunk, uIdx) => {
              const isLastUserChunk = uIdx === userSummaryChunks.length - 1;
              pdfPages.push(
                <div
                  key={`pdf-usr-sum-${uIdx}`}
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {renderPdfSectionHeader(
                      `USER PERFORMANCE LEDGER — SUMMARY${
                        userSummaryChunks.length > 1
                          ? ` (${uIdx + 1}/${userSummaryChunks.length})`
                          : ""
                      }`,
                      `${usersList.length} Users Consolidated Totals`,
                      "#0f172a",
                    )}
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 9,
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                          <th style={{ padding: "6px 5px", textAlign: "left" }}>
                            ID
                          </th>
                          <th style={{ padding: "6px 5px", textAlign: "left" }}>
                            User Name
                          </th>
                          <th style={{ padding: "6px 5px", textAlign: "left" }}>
                            Branch
                          </th>
                          <th style={{ padding: "6px 5px", textAlign: "left" }}>
                            Region
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "right" }}
                          >
                            Admissions
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "right" }}
                          >
                            Share %
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {uChunk.map((u, idx) => {
                          const pct =
                            parsedData.totals.total_admissions > 0
                              ? (
                                  (u.admissions /
                                    parsedData.totals.total_admissions) *
                                  100
                                ).toFixed(1)
                              : "0.0";
                          return (
                            <tr
                              key={u.id || idx}
                              style={{
                                background:
                                  idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                borderBottom: "1px solid #e2e8f0",
                              }}
                            >
                              <td
                                style={{
                                  padding: "4px 5px",
                                  fontWeight: 700,
                                  color: "#059669",
                                }}
                              >
                                {u.view_user_id}
                              </td>
                              <td
                                style={{ padding: "4px 5px", fontWeight: 600 }}
                              >
                                {u.user_name}
                              </td>
                              <td
                                style={{ padding: "4px 5px", color: "#475569" }}
                              >
                                {u.branch_name}
                              </td>
                              <td
                                style={{ padding: "4px 5px", color: "#475569" }}
                              >
                                {u.region_name}
                              </td>
                              <td
                                style={{
                                  padding: "4px 5px",
                                  textAlign: "right",
                                  color: "#059669",
                                  fontWeight: 700,
                                }}
                              >
                                {formatCount(u.admissions)}
                              </td>
                              <td
                                style={{
                                  padding: "4px 5px",
                                  textAlign: "right",
                                }}
                              >
                                {pct}%
                              </td>
                            </tr>
                          );
                        })}

                        {isLastUserChunk && (
                          <tr
                            style={{
                              background: "#ecfdf5",
                              borderTop: "2px solid #059669",
                              fontWeight: 800,
                            }}
                          >
                            <td
                              colSpan={4}
                              style={{ padding: "6px 5px", color: "#064e3b" }}
                            >
                              GRAND TOTAL ({usersList.length} Users)
                            </td>
                            <td
                              style={{
                                padding: "6px 5px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(
                                usersList.reduce(
                                  (s, u) => s + (u.admissions || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td
                              style={{ padding: "6px 5px", textAlign: "right" }}
                            >
                              100.0%
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // SECTION 5: USER PERFORMANCE LEDGER — DATE-WISE / MONTH-WISE
            appendPackedAdmissionMatrixPages({
              sectionKey: "usr-dw",
              sectionTitle: `USER PERFORMANCE LEDGER — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              accent: "#0f172a",
              headerBg: "#0f172a",
              records: usersList,
              maxRowsPerChunk: 34,
              dateColWidth: "60px",
              totalColWidth: "66px",
              leftCols: [
                {
                  key: "id",
                  label: "ID",
                  width: "54px",
                  cellStyle: { fontWeight: 700, color: "#059669" },
                  render: (u) => u.view_user_id,
                },
                {
                  key: "name",
                  label: "User Name",
                  width: "108px",
                  cellStyle: { fontWeight: 600 },
                  render: (u) => u.user_name,
                },
                {
                  key: "branch",
                  label: "Branch",
                  width: "80px",
                  cellStyle: { color: "#475569" },
                  render: (u) => u.branch_name,
                },
              ],
            });

            // -----------------------------------------------------------------
            // SECTION 6: Lead Sources & Sub-Sources — Summary + Date-Wise Matrix
            // (Matches AccountsDetailsReport Payment Modes & Banks format)
            // -----------------------------------------------------------------
            const appendSourceMatrixPdfPages = ({
              sectionKey,
              sectionTitle,
              accent,
              blockLabel,
              records,
              periodTotalsMap,
              leftCols,
              dateColWidth,
              totalColWidth,
            }) => {
              const datesList = parsedData.dailySummary || [];
              const dateBlocks = isMonthWise
                ? chunkArray(datesList, 7)
                : groupDatesSundayToSaturday(datesList, 7);
              const MAX_PAGE_BLOCKS_HEIGHT = 880;
              const perRowH = 19;
              const totalRowH = 21;
              const metricBlocks = [];

              dateBlocks.forEach((dBlock, dBlockIdx) => {
                const firstLabel =
                  dBlock[0]?.shortDate || dBlock[0]?.displayDate || "";
                const lastLabel =
                  dBlock[dBlock.length - 1]?.shortDate ||
                  dBlock[dBlock.length - 1]?.displayDate ||
                  firstLabel;
                const dRangeLabel =
                  dBlock.length > 0
                    ? `${firstLabel}${dBlock.length > 1 ? ` to ${lastLabel}` : ""}`
                    : "";
                const estHeight =
                  56 + Math.max(1, records.length) * perRowH + totalRowH;
                const blockTotalCnt = dBlock.reduce(
                  (s, d) => s + toSafeCount(periodTotalsMap?.[d.key]),
                  0,
                );

                metricBlocks.push({
                  key: `${sectionKey}-${dBlockIdx}`,
                  startLabel: firstLabel,
                  endLabel: lastLabel,
                  estHeight,
                  element: (
                    <div
                      key={`blk-${sectionKey}-${dBlockIdx}`}
                      style={{ marginBottom: 12 }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "3.5px 8px",
                          marginBottom: 4,
                          borderRadius: 4,
                          background: `${accent}12`,
                          borderLeft: `3px solid ${accent}`,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 9,
                            fontWeight: 800,
                            color: accent,
                            letterSpacing: "0.02em",
                          }}
                        >
                          {blockLabel}
                          {dateBlocks.length > 1
                            ? ` • ${isMonthWise ? "Group" : "Week"} ${dBlockIdx + 1}/${dateBlocks.length}`
                            : ""}
                        </span>
                        <span
                          style={{
                            fontSize: 8.5,
                            fontWeight: 600,
                            color: "#475569",
                          }}
                        >
                          {dRangeLabel}
                        </span>
                      </div>

                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 8.5,
                          tableLayout: "fixed",
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              background: accent,
                              color: "#ffffff",
                            }}
                          >
                            {leftCols.map((col) => (
                              <th
                                key={`th-${col.key}`}
                                style={{
                                  padding: "4px 4px",
                                  textAlign: col.align || "left",
                                  width: col.width,
                                }}
                              >
                                {col.label}
                              </th>
                            ))}
                            {dBlock.map((d) => (
                              <th
                                key={`th-${sectionKey}-${d.key}`}
                                style={{
                                  padding: "3.5px 3px",
                                  textAlign: "right",
                                  width: dateColWidth,
                                  lineHeight: 1.15,
                                }}
                              >
                                <div>{d.shortDate || d.displayDate}</div>
                                {d.weekday && (
                                  <div
                                    style={{
                                      fontSize: 7,
                                      fontWeight: 500,
                                      opacity: 0.85,
                                    }}
                                  >
                                    {d.weekday}
                                  </div>
                                )}
                              </th>
                            ))}
                            <th
                              style={{
                                padding: "4px 4px",
                                textAlign: "right",
                                width: totalColWidth,
                              }}
                            >
                              Total
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.length === 0 ? (
                            <tr>
                              <td
                                colSpan={leftCols.length + dBlock.length + 1}
                                style={{
                                  padding: "10px 6px",
                                  textAlign: "center",
                                  color: "#94a3b8",
                                }}
                              >
                                No records available
                              </td>
                            </tr>
                          ) : (
                            records.map((rec, idx) => {
                              const rowBlockTotal = dBlock.reduce(
                                (s, d) =>
                                  s + toSafeCount(rec.dailyMap?.[d.key]),
                                0,
                              );
                              return (
                                <tr
                                  key={`tr-${sectionKey}-${rec.key || idx}`}
                                  style={{
                                    background:
                                      idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                    borderBottom: "1px solid #e2e8f0",
                                  }}
                                >
                                  {leftCols.map((col) => (
                                    <td
                                      key={`td-${col.key}`}
                                      style={{
                                        padding: "4px 4px",
                                        textAlign: col.align || "left",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                        ...col.cellStyle,
                                      }}
                                    >
                                      {col.render(rec)}
                                    </td>
                                  ))}
                                  {dBlock.map((d) => {
                                    const val = toSafeCount(
                                      rec.dailyMap?.[d.key],
                                    );
                                    return (
                                      <td
                                        key={`td-${sectionKey}-${rec.key}-${d.key}`}
                                        style={{
                                          padding: "4px 3px",
                                          textAlign: "right",
                                          whiteSpace: "nowrap",
                                          color: val > 0 ? accent : "#94a3b8",
                                          fontWeight: val > 0 ? 700 : 400,
                                        }}
                                      >
                                        {val > 0 ? formatCount(val) : "–"}
                                      </td>
                                    );
                                  })}
                                  <td
                                    style={{
                                      padding: "4px 4px",
                                      textAlign: "right",
                                      whiteSpace: "nowrap",
                                      fontWeight: 800,
                                      color:
                                        rowBlockTotal > 0 ? accent : "#94a3b8",
                                    }}
                                  >
                                    {rowBlockTotal > 0
                                      ? formatCount(rowBlockTotal)
                                      : "–"}
                                  </td>
                                </tr>
                              );
                            })
                          )}

                          <tr
                            style={{
                              background: "#f5f3ff",
                              borderTop: `1.5px solid ${accent}`,
                              fontWeight: 800,
                            }}
                          >
                            <td
                              colSpan={leftCols.length}
                              style={{
                                padding: "4.5px 4px",
                                color: "#1e1b4b",
                              }}
                            >
                              GRAND TOTAL
                            </td>
                            {dBlock.map((d) => {
                              const sumVal = toSafeCount(
                                periodTotalsMap?.[d.key],
                              );
                              return (
                                <td
                                  key={`tot-${sectionKey}-${d.key}`}
                                  style={{
                                    padding: "4.5px 3px",
                                    textAlign: "right",
                                    whiteSpace: "nowrap",
                                    color: sumVal > 0 ? accent : "#94a3b8",
                                  }}
                                >
                                  {sumVal > 0 ? formatCount(sumVal) : "–"}
                                </td>
                              );
                            })}
                            <td
                              style={{
                                padding: "4.5px 4px",
                                textAlign: "right",
                                whiteSpace: "nowrap",
                                color: blockTotalCnt > 0 ? accent : "#94a3b8",
                              }}
                            >
                              {blockTotalCnt > 0
                                ? formatCount(blockTotalCnt)
                                : "–"}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  ),
                });
              });

              const packedPages = [];
              let currentBlocks = [];
              let currentHeight = 0;

              metricBlocks.forEach((blk) => {
                if (
                  currentBlocks.length > 0 &&
                  currentHeight + blk.estHeight > MAX_PAGE_BLOCKS_HEIGHT
                ) {
                  packedPages.push(currentBlocks);
                  currentBlocks = [blk];
                  currentHeight = blk.estHeight;
                } else {
                  currentBlocks.push(blk);
                  currentHeight += blk.estHeight;
                }
              });
              if (currentBlocks.length > 0) {
                packedPages.push(currentBlocks);
              }
              if (packedPages.length === 0) {
                packedPages.push([]);
              }

              packedPages.forEach((pageBlocks, pageIdx) => {
                const pageStart = pageBlocks[0]?.startLabel || "";
                const pageEnd =
                  pageBlocks[pageBlocks.length - 1]?.endLabel || pageStart;
                const pageRange = pageStart
                  ? pageEnd && pageEnd !== pageStart
                    ? `${pageStart} to ${pageEnd}`
                    : pageStart
                  : "";

                pdfPages.push(
                  <div
                    key={`pdf-${sectionKey}-p${pageIdx}`}
                    className="accounts_pdf_page"
                    style={PDF_PAGE_STYLE}
                  >
                    <div>
                      {renderPdfSectionHeader(
                        `${sectionTitle}${
                          packedPages.length > 1
                            ? ` • (${pageIdx + 1}/${packedPages.length})`
                            : ""
                        }`,
                        `${isMonthWise ? "Monthly" : "Weekly (Sun–Sat)"} Breakdown${pageRange ? ` (${pageRange})` : ""}`,
                        accent,
                      )}
                      {pageBlocks.map((b) => b.element)}
                    </div>
                  </div>,
                );
              });
            };

            const buildPdfSourceSummaryBlock = ({
              title,
              accent,
              isSubView,
              records,
              grandTotal,
              periodTotalsMap,
            }) => {
              const datesList = parsedData.dailySummary || [];
              const datesLen = datesList.length;
              let overallPeakVal = 0;
              let overallPeakDate = "—";
              datesList.forEach((d) => {
                const pv = toSafeCount(periodTotalsMap?.[d.key]);
                if (pv > overallPeakVal) {
                  overallPeakVal = pv;
                  overallPeakDate = d.shortDate || d.displayDate || "—";
                }
              });

              return (
                <div style={{ marginBottom: 14 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "4px 8px",
                      marginBottom: 4,
                      borderRadius: 4,
                      background: `${accent}12`,
                      borderLeft: `3px solid ${accent}`,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 800,
                        color: accent,
                        letterSpacing: "0.02em",
                      }}
                    >
                      {title}
                    </span>
                    <span
                      style={{
                        fontSize: 8.5,
                        fontWeight: 700,
                        color: "#334155",
                      }}
                    >
                      {(records || []).length}{" "}
                      {isSubView ? "Sub-Sources" : "Sources"} •{" "}
                      {formatCount(grandTotal)}
                    </span>
                  </div>

                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: 8.5,
                      tableLayout: "fixed",
                    }}
                  >
                    <thead>
                      <tr style={{ background: accent, color: "#ffffff" }}>
                        <th
                          style={{
                            padding: "4px 4px",
                            textAlign: "center",
                            width: "28px",
                          }}
                        >
                          #
                        </th>
                        <th
                          style={{
                            padding: "4px 5px",
                            textAlign: "left",
                            width: isSubView ? "148px" : "180px",
                          }}
                        >
                          {isSubView ? "Sub-Source" : "Lead Source"}
                        </th>
                        {isSubView && (
                          <th
                            style={{
                              padding: "4px 4px",
                              textAlign: "left",
                              width: "76px",
                            }}
                          >
                            Channel
                          </th>
                        )}
                        <th
                          style={{
                            padding: "4px 4px",
                            textAlign: "center",
                            width: "54px",
                          }}
                        >
                          Share
                        </th>
                        <th
                          style={{
                            padding: "4px 4px",
                            textAlign: "center",
                            width: "74px",
                          }}
                        >
                          {isMonthWise ? "Active Mos" : "Active Days"}
                        </th>
                        <th
                          style={{
                            padding: "4px 5px",
                            textAlign: "right",
                            width: "84px",
                          }}
                        >
                          {isMonthWise ? "Monthly Avg" : "Daily Avg"}
                        </th>
                        <th
                          style={{
                            padding: "4px 5px",
                            textAlign: "right",
                            width: "102px",
                          }}
                        >
                          {isMonthWise ? "Peak Month" : "Peak Day"}
                        </th>
                        <th
                          style={{
                            padding: "4px 5px",
                            textAlign: "right",
                            width: "86px",
                          }}
                        >
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(records || []).length === 0 ? (
                        <tr>
                          <td
                            colSpan={isSubView ? 8 : 7}
                            style={{
                              padding: "10px 6px",
                              textAlign: "center",
                              color: "#94a3b8",
                            }}
                          >
                            No records available
                          </td>
                        </tr>
                      ) : (
                        (records || []).map((rec, idx) => {
                          let activeCount = 0;
                          let peakCnt = 0;
                          let peakLbl = "—";
                          datesList.forEach((d) => {
                            const v = toSafeCount(rec.dailyMap?.[d.key]);
                            if (v > 0) {
                              activeCount += 1;
                              if (v > peakCnt) {
                                peakCnt = v;
                                peakLbl = d.shortDate || d.displayDate || "—";
                              }
                            }
                          });
                          const cnt = toSafeCount(rec.count);
                          const avgCnt = datesLen > 0 ? cnt / datesLen : 0;

                          return (
                            <tr
                              key={`pdf-src-sum-${title}-${rec.key || idx}`}
                              style={{
                                background:
                                  idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                borderBottom: "1px solid #e2e8f0",
                              }}
                            >
                              <td
                                style={{
                                  padding: "3.5px 4px",
                                  textAlign: "center",
                                  color: "#64748b",
                                  fontWeight: 600,
                                }}
                              >
                                {idx + 1}
                              </td>
                              <td
                                style={{
                                  padding: "3.5px 5px",
                                  fontWeight: 700,
                                  color: "#0f172a",
                                }}
                              >
                                {rec.name}
                              </td>
                              {isSubView && (
                                <td
                                  style={{
                                    padding: "3.5px 4px",
                                    color: "#475569",
                                    fontWeight: 600,
                                  }}
                                >
                                  {rec.parent}
                                </td>
                              )}
                              <td
                                style={{
                                  padding: "3.5px 4px",
                                  textAlign: "center",
                                  color: cnt > 0 ? accent : "#94a3b8",
                                  fontWeight: 700,
                                }}
                              >
                                {rec.share}%
                              </td>
                              <td
                                style={{
                                  padding: "3.5px 4px",
                                  textAlign: "center",
                                  color:
                                    activeCount > 0 ? "#334155" : "#94a3b8",
                                }}
                              >
                                {activeCount} / {datesLen}
                              </td>
                              <td
                                style={{
                                  padding: "3.5px 5px",
                                  textAlign: "right",
                                  color: avgCnt > 0 ? "#475569" : "#94a3b8",
                                }}
                              >
                                {avgCnt > 0 ? avgCnt.toFixed(1) : "–"}
                              </td>
                              <td
                                style={{
                                  padding: "3.5px 5px",
                                  textAlign: "right",
                                  color: peakCnt > 0 ? "#0f172a" : "#94a3b8",
                                }}
                              >
                                {peakCnt > 0
                                  ? `${formatCount(peakCnt)} (${peakLbl})`
                                  : "–"}
                              </td>
                              <td
                                style={{
                                  padding: "3.5px 5px",
                                  textAlign: "right",
                                  fontWeight: 800,
                                  color: cnt > 0 ? accent : "#94a3b8",
                                }}
                              >
                                {cnt > 0 ? formatCount(cnt) : "–"}
                              </td>
                            </tr>
                          );
                        })
                      )}
                      <tr
                        style={{
                          background: "#f1f5f9",
                          borderTop: `1.5px solid ${accent}`,
                          fontWeight: 800,
                        }}
                      >
                        <td
                          style={{
                            padding: "4px 4px",
                            textAlign: "center",
                            color: "#334155",
                          }}
                        >
                          Σ
                        </td>
                        <td
                          colSpan={isSubView ? 2 : 1}
                          style={{ padding: "4px 5px", color: "#0f172a" }}
                        >
                          ALL {isSubView ? "SUB-SOURCES" : "SOURCES"} (
                          {(records || []).length})
                        </td>
                        <td
                          style={{
                            padding: "4px 4px",
                            textAlign: "center",
                            color: "#334155",
                          }}
                        >
                          {grandTotal > 0 ? "100.0%" : "0.0%"}
                        </td>
                        <td
                          style={{
                            padding: "4px 4px",
                            textAlign: "center",
                            color: "#334155",
                          }}
                        >
                          {datesLen} {isMonthWise ? "Mos" : "Days"}
                        </td>
                        <td
                          style={{
                            padding: "4px 5px",
                            textAlign: "right",
                            color: "#334155",
                          }}
                        >
                          {datesLen > 0 && grandTotal > 0
                            ? (grandTotal / datesLen).toFixed(1)
                            : "–"}
                        </td>
                        <td
                          style={{
                            padding: "4px 5px",
                            textAlign: "right",
                            color: "#0f172a",
                          }}
                        >
                          {overallPeakVal > 0
                            ? `${formatCount(overallPeakVal)} (${overallPeakDate})`
                            : "–"}
                        </td>
                        <td
                          style={{
                            padding: "4px 5px",
                            textAlign: "right",
                            color: accent,
                          }}
                        >
                          {grandTotal > 0 ? formatCount(grandTotal) : "–"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            };

            pdfPages.push(
              <div
                key="pdf-sources-summary"
                className="accounts_pdf_page"
                style={PDF_PAGE_STYLE}
              >
                <div>
                  {renderPdfSectionHeader(
                    "LEAD SOURCES & SUB-SOURCES — SUMMARY",
                    "Overall Attribution Summary, Share, Averages & Peak Activity",
                    "#4f46e5",
                  )}
                  {buildPdfSourceSummaryBlock({
                    title: "LEAD SOURCES SUMMARY",
                    accent: "#4f46e5",
                    isSubView: false,
                    records: parsedData.leadSources || [],
                    grandTotal: parsedData.totalLeadSourcesCount || 0,
                    periodTotalsMap: parsedData.leadSourcePeriodTotals || {},
                  })}
                  {buildPdfSourceSummaryBlock({
                    title: "LEAD SUB-SOURCES SUMMARY",
                    accent: "#059669",
                    isSubView: true,
                    records: parsedData.leadSubSources || [],
                    grandTotal: parsedData.totalLeadSubSourcesCount || 0,
                    periodTotalsMap: parsedData.leadSubSourcePeriodTotals || {},
                  })}
                </div>
              </div>,
            );

            appendSourceMatrixPdfPages({
              sectionKey: "lead-sources-dw",
              sectionTitle: `LEAD SOURCES — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              accent: "#4f46e5",
              blockLabel: "LEAD SOURCES",
              records: parsedData.leadSources || [],
              periodTotalsMap: parsedData.leadSourcePeriodTotals || {},
              dateColWidth: "66px",
              totalColWidth: "74px",
              leftCols: [
                {
                  key: "name",
                  label: "Lead Source",
                  width: "120px",
                  cellStyle: { fontWeight: 700, color: "#0f172a" },
                  render: (s) => s.name,
                },
                {
                  key: "share",
                  label: "Share",
                  width: "44px",
                  align: "center",
                  cellStyle: { color: "#475569" },
                  render: (s) => `${s.share}%`,
                },
              ],
            });

            appendSourceMatrixPdfPages({
              sectionKey: "lead-sub-sources-dw",
              sectionTitle: `LEAD SUB-SOURCES — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              accent: "#059669",
              blockLabel: "LEAD SUB-SOURCES",
              records: parsedData.leadSubSources || [],
              periodTotalsMap: parsedData.leadSubSourcePeriodTotals || {},
              dateColWidth: "62px",
              totalColWidth: "72px",
              leftCols: [
                {
                  key: "name",
                  label: "Sub-Source",
                  width: "112px",
                  cellStyle: { fontWeight: 700, color: "#0f172a" },
                  render: (sub) => sub.name,
                },
                {
                  key: "parent",
                  label: "Channel",
                  width: "56px",
                  cellStyle: { color: "#475569" },
                  render: (sub) => sub.parent,
                },
                {
                  key: "share",
                  label: "Share",
                  width: "42px",
                  align: "center",
                  cellStyle: { color: "#475569" },
                  render: (sub) => `${sub.share}%`,
                },
              ],
            });

            const totalPages = pdfPages.length;
            return (
              <div ref={pdfTemplateRef}>
                {pdfPages.map((pageEl, idx) =>
                  React.cloneElement(
                    pageEl,
                    {},
                    pageEl.props.children,
                    <div
                      style={{
                        borderTop: "1px solid #e2e8f0",
                        paddingTop: 6,
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 9,
                        color: "#94a3b8",
                      }}
                    >
                      <span>ACTE CRM Admissions Detailed Report</span>
                      <span>
                        Page {idx + 1} of {totalPages}
                      </span>
                    </div>,
                  ),
                )}
              </div>
            );
          })()}
      </div>
    </div>
  );
}
