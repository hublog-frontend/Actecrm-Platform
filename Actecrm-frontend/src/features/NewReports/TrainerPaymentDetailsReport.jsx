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
  FiUsers,
  FiFileText,
  FiBarChart2,
  FiChevronRight,
  FiChevronDown,
  FiTable,
  FiLayers,
  FiCheckCircle,
  FiClock,
} from "react-icons/fi";
import { FaMoneyBillWave } from "react-icons/fa";
import { HiOutlineAcademicCap, HiOutlineBookOpen } from "react-icons/hi2";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonDoubleMonthPicker from "../Common/CommonDoubleMonthPicker";
import CommonSelectField from "../Common/CommonSelectField";
import CommonTable from "../Common/CommonTable";
import { CommonMessage } from "../Common/CommonMessage";
import {
  customizeStartDateAndEndDate,
  getThisMonthDateRange,
  getLast3Months,
} from "../Common/Validation";
import {
  getBranches,
  getTrainerPaymentsDetailsReportsCounts,
} from "../ApiService/action";
import moment from "moment";
import * as XLSX from "xlsx";
import { exportReportPagesToPdf } from "./pdfExportHelper";
import "./styles.css";

const formatINR = (val) => {
  const num = Math.round(Number(val) || 0);
  return `₹${num.toLocaleString("en-IN")}`;
};

const formatCount = (val) => {
  const num = Math.round(Number(val) || 0);
  return num.toLocaleString("en-IN");
};

const toSafeAmount = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num) : 0;
};

const toSafeCount = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num) : 0;
};

const EMPTY_MATRIX_CELL = <span style={{ color: "#cbd5e1" }}>–</span>;

const PAYOUT_STAGE_FIELDS = [
  {
    key: "paid",
    amountKey: "paid_amount",
    countKey: "paid_count",
    name: "Disbursed (Paid)",
    color: "#059669",
  },
  {
    key: "awaiting_finance",
    amountKey: "awaiting_finance_amount",
    countKey: "awaiting_finance_count",
    name: "Ready to Pay (Finance)",
    color: "#0284c7",
  },
  {
    key: "requested",
    amountKey: "requested_amount",
    countKey: "requested_count",
    name: "Unapproved Claims",
    color: "#ea580c",
  },
  {
    key: "link_sent",
    amountKey: "link_sent_amount",
    countKey: "link_sent_count",
    name: "Unclaimed Links Sent",
    color: "#7c3aed",
  },
];

const COMMERCIAL_MODE_FIELDS = [
  {
    key: "pay_per_head",
    amountKey: "pay_per_head_amount",
    countKey: "pay_per_head_count",
    name: "Pay Per Head (PPH)",
    parent: "Model",
    color: "#4f46e5",
  },
  {
    key: "batch",
    amountKey: "batch_amount",
    countKey: "batch_count",
    name: "Batch Model",
    parent: "Model",
    color: "#7c3aed",
  },
  {
    key: "classroom",
    amountKey: "classroom_total_amount",
    countKey: "classroom_customer_count",
    name: "Classroom Training",
    parent: "Delivery",
    color: "#d97706",
  },
  {
    key: "online",
    amountKey: "online_total_amount",
    countKey: "online_customer_count",
    name: "Online Training",
    parent: "Delivery",
    color: "#0284c7",
  },
];

// Groups chronologically ordered period entries into Sunday-to-Saturday calendar weeks.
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

function TrainerDetailsSkeleton() {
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
 * Expanded panel inside Course Summary -> Date-Wise / Month-Wise activity
 */
function CourseExpandedPanel({
  course,
  dailySummary = [],
  totalCoursePayments = 0,
  isMonthWise = false,
}) {
  const rows = useMemo(
    () =>
      (dailySummary || []).map((d) => {
        const cell = course?.dailyMap?.[d.key] || {};
        const payments = toSafeCount(cell.payment_count);
        const students = toSafeCount(cell.customer_count);
        const sharePct =
          course?.payment_count > 0
            ? ((payments / course.payment_count) * 100).toFixed(1)
            : "0.0";
        return {
          key: d.key,
          displayDate: d.displayDate,
          weekday: d.weekday,
          payment_count: payments,
          customer_count: students,
          sharePct,
        };
      }),
    [dailySummary, course],
  );

  const activePeriods = useMemo(
    () => rows.filter((r) => r.payment_count > 0).length,
    [rows],
  );

  const courseShare =
    totalCoursePayments > 0
      ? ((course.payment_count / totalCoursePayments) * 100).toFixed(1)
      : "0.0";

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
            {course?.course_name}
          </span>
          <span
            style={{
              fontSize: "11px",
              fontWeight: 600,
              color: "#4f46e5",
              background: "#eef2ff",
              padding: "2px 8px",
              borderRadius: 999,
            }}
          >
            {isMonthWise ? "Month-Wise Activity" : "Date-Wise Activity"} (
            {activePeriods}/{rows.length} Active)
          </span>
        </div>
        <span style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
          Total: {formatCount(course?.payment_count)} Payments ({courseShare}%
          Share)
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
        dataSource={rows}
        columns={[
          {
            title: isMonthWise ? "Month" : "Date",
            dataIndex: "displayDate",
            key: "displayDate",
            width: 170,
            render: (val, r) => (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontWeight: 600, color: "#0f172a" }}>{val}</span>
                {r.weekday && (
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
            title: "Payments",
            dataIndex: "payment_count",
            key: "payment_count",
            align: "right",
            sorter: (a, b) => a.payment_count - b.payment_count,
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
            title: "Students Trained",
            dataIndex: "customer_count",
            key: "customer_count",
            align: "right",
            sorter: (a, b) => a.customer_count - b.customer_count,
            render: (val) => (
              <span
                style={{
                  fontWeight: 600,
                  color: val > 0 ? "#059669" : "#94a3b8",
                }}
              >
                {formatCount(val)}
              </span>
            ),
          },
          {
            title: "% of Course Payments",
            dataIndex: "sharePct",
            key: "sharePct",
            align: "center",
            render: (val, r) => (
              <Tag
                style={{
                  margin: 0,
                  fontSize: "11px",
                  fontWeight: 600,
                  borderRadius: 6,
                  color: r.payment_count > 0 ? "#4f46e5" : "#94a3b8",
                  background: r.payment_count > 0 ? "#eef2ff" : "#f8fafc",
                  borderColor: r.payment_count > 0 ? "#c7d2fe" : "#e2e8f0",
                }}
              >
                {val}%
              </Tag>
            ),
          },
        ]}
        scroll={{ x: "max-content" }}
      />
    </div>
  );
}

/**
 * Expanded panel inside Payout Stages / Modes Summary -> Date-Wise / Month-Wise Activity
 */
function BreakdownExpandedPanel({
  record,
  dailySummary = [],
  periodTotals = {},
  isMonthWise = false,
}) {
  const accentColor = record?.color || "#4f46e5";
  const channelTotal = toSafeAmount(record?.amount);

  const rows = useMemo(
    () =>
      (dailySummary || []).map((d) => {
        const cell = record?.dailyMap?.[d.key] || {};
        const amount = toSafeAmount(cell.amount);
        const count = toSafeCount(cell.count);
        const periodTotal = toSafeAmount(periodTotals?.[d.key]);
        const pctOfChannel =
          channelTotal > 0 ? ((amount / channelTotal) * 100).toFixed(1) : "0.0";
        const pctOfPeriod =
          periodTotal > 0 ? ((amount / periodTotal) * 100).toFixed(1) : "0.0";
        return {
          key: d.key,
          displayDate: d.displayDate,
          weekday: d.weekday,
          amount,
          count,
          pctOfChannel,
          periodTotal,
          pctOfPeriod,
        };
      }),
    [dailySummary, record, periodTotals, channelTotal],
  );

  const activePeriods = useMemo(
    () => rows.filter((r) => r.amount > 0).length,
    [rows],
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
          {record?.parent && (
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
          <span style={{ color: accentColor }}>{formatINR(channelTotal)}</span>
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
        dataSource={rows}
        columns={[
          {
            title: isMonthWise ? "Month" : "Date",
            dataIndex: "displayDate",
            key: "displayDate",
            width: 165,
            render: (val, r) => (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontWeight: 600, color: "#1e293b" }}>{val}</span>
                {r.weekday && (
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
            title: "Amount",
            dataIndex: "amount",
            key: "amount",
            align: "right",
            sorter: (a, b) => a.amount - b.amount,
            render: (val) => (
              <span
                style={{
                  fontWeight: 700,
                  color: val > 0 ? accentColor : "#94a3b8",
                }}
              >
                {formatINR(val)}
              </span>
            ),
          },
          {
            title: "Count",
            dataIndex: "count",
            key: "count",
            align: "center",
            sorter: (a, b) => a.count - b.count,
            render: (val) => (
              <span
                style={{
                  fontWeight: 600,
                  color: val > 0 ? "#334155" : "#94a3b8",
                }}
              >
                {formatCount(val)}
              </span>
            ),
          },
          {
            title: "% of Category Total",
            dataIndex: "pctOfChannel",
            key: "pctOfChannel",
            align: "center",
            render: (val, r) => (
              <span
                style={{
                  fontWeight: 600,
                  color: r.amount > 0 ? "#475569" : "#94a3b8",
                }}
              >
                {val}%
              </span>
            ),
          },
          {
            title: isMonthWise ? "Month Share" : "Day Share",
            dataIndex: "pctOfPeriod",
            key: "pctOfPeriod",
            align: "center",
            render: (val, r) => (
              <Tag
                style={{
                  margin: 0,
                  fontSize: "11px",
                  fontWeight: 600,
                  borderRadius: 6,
                  color: r.amount > 0 ? accentColor : "#94a3b8",
                  background: r.amount > 0 ? `${accentColor}12` : "#f8fafc",
                  borderColor: r.amount > 0 ? `${accentColor}30` : "#e2e8f0",
                }}
              >
                {val}%
              </Tag>
            ),
          },
        ]}
        scroll={{ x: "max-content" }}
      />
    </div>
  );
}

/**
 * Portal-rendered floating hover card for Matrix cells
 */
const MatrixHoverTooltip = forwardRef(function MatrixHoverTooltip(_, ref) {
  const [tip, setTip] = useState(null);

  useImperativeHandle(
    ref,
    () => ({
      show(payload, anchorEl) {
        if (!anchorEl || !payload) return;
        const rect = anchorEl.getBoundingClientRect();
        const cardWidth = 236;
        const estimatedHeight = 148;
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
              fontSize: "12px",
              fontWeight: 700,
              color: "#0f172a",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {tip.entityName}
          </div>
          <div
            style={{
              fontSize: "10.5px",
              color: "#64748b",
              marginTop: 2,
              fontWeight: 500,
            }}
          >
            {tip.displayDate}
            {tip.weekday ? ` · ${tip.weekday}` : ""}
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
              {tip.metricLabel || "Payments"}
            </span>
            <span
              style={{ fontWeight: 800, color: "#4f46e5", fontSize: "13px" }}
            >
              {tip.primaryDisplay}
            </span>
          </div>
          {tip.secondaryLabel && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "11px",
                padding: "2px 0",
              }}
            >
              <span style={{ color: "#64748b" }}>{tip.secondaryLabel}</span>
              <span style={{ fontWeight: 700, color: "#059669" }}>
                {tip.secondaryDisplay}
              </span>
            </div>
          )}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "11px",
              padding: "3px 0 0",
              marginTop: 4,
              borderTop: "1px dashed #e2e8f0",
            }}
          >
            <span style={{ color: "#64748b" }}>Period Total</span>
            <span style={{ fontWeight: 700, color: "#0f172a" }}>
              {tip.rangeTotalDisplay}
            </span>
          </div>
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

export default function TrainerPaymentDetailsReport({
  onBack,
  onSwitchTab,
  summaryStartAndEndDate = [],
  initialRegionId = null,
  initialBranchId = null,
}) {
  const regionOptions = useSelector((state) => state.globalregionslist) || [];
  const roleRegionConfig = useMemo(() => getRoleBasedRegionConfig(), []);

  const [selectedDates, setSelectedDates] = useState(
    summaryStartAndEndDate && summaryStartAndEndDate.length === 2
      ? summaryStartAndEndDate
      : getThisMonthDateRange(),
  );
  const [dateType, setDateType] = useState("date"); // "date" | "month"
  const [selectedMonths, setSelectedMonths] = useState(() => getLast3Months());
  const isMonthWise = dateType === "month";

  const [selectedRegionId, setSelectedRegionId] = useState(
    roleRegionConfig.disabled ? roleRegionConfig.regionId : initialRegionId,
  );
  const [isRegionDisabled] = useState(roleRegionConfig.disabled);
  const [selectedBranchId, setSelectedBranchId] = useState(
    initialBranchId || null,
  );
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);

  const pdfTemplateRef = useRef(null);
  const matrixTooltipRef = useRef(null);

  const [isViewPending, startViewTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSubTab, setActiveSubTab] = useState("daily"); // "daily" | "courses" | "trainers"
  const [uiSubTab, setUiSubTab] = useState("daily");
  const [courseViewMode, setCourseViewMode] = useState("grouped"); // "grouped" | "datewise"
  const [uiCourseViewMode, setUiCourseViewMode] = useState("grouped");
  const [trainerViewMode, setTrainerViewMode] = useState("grouped");
  const [uiTrainerViewMode, setUiTrainerViewMode] = useState("grouped");
  const [pipelineTab, setPipelineTab] = useState("stages"); // "stages" | "modes"
  const [pipelineViewMode, setPipelineViewMode] = useState("datewise"); // "datewise" | "grouped"

  const [dailyPagination, setDailyPagination] = useState({
    page: 1,
    limit: 15,
  });
  const [coursePagination, setCoursePagination] = useState({
    page: 1,
    limit: 15,
  });
  const [trainerPagination, setTrainerPagination] = useState({
    page: 1,
    limit: 15,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [rawOverallReport, setRawOverallReport] = useState({});
  const [rawDateWiseReports, setRawDateWiseReports] = useState([]);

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
      if (targetTab === "courses") {
        if (nextMode === uiCourseViewMode && nextMode === courseViewMode)
          return;
        setUiCourseViewMode(nextMode);
        startViewTransition(() => {
          setCourseViewMode(nextMode);
        });
      } else {
        if (nextMode === uiTrainerViewMode && nextMode === trainerViewMode)
          return;
        setUiTrainerViewMode(nextMode);
        startViewTransition(() => {
          setTrainerViewMode(nextMode);
        });
      }
    },
    [uiCourseViewMode, courseViewMode, uiTrainerViewMode, trainerViewMode],
  );

  useEffect(() => {
    setDailyPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
    setCoursePagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
    setTrainerPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
  }, [searchQuery, rawDateWiseReports]);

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
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const activeDateType =
      overrides.dateType !== undefined ? overrides.dateType : dateType;

    setIsLoading(true);
    const payload = {
      type: "RaiseDate",
      start_date: startDate
        ? moment(startDate).format("YYYY-MM-DD")
        : undefined,
      end_date: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
      date_type: activeDateType === "month" ? "month" : "day",
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
    };

    try {
      const response = await getTrainerPaymentsDetailsReportsCounts(payload);
      const dataRoot = response?.data?.data || response?.data || {};
      const overall = dataRoot?.overall_report || {};
      const list =
        activeDateType === "month"
          ? dataRoot?.month_wise_reports || dataRoot?.date_wise_reports || []
          : dataRoot?.date_wise_reports || [];

      setRawOverallReport(
        overall && typeof overall === "object" ? overall : {},
      );
      setRawDateWiseReports(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("getTrainerPaymentsDetailsReportsCounts error:", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to fetch trainer payments detailed report";
      CommonMessage("error", errorMessage);
      setRawOverallReport({});
      setRawDateWiseReports([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  // Initial mount fetch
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
    fetchDetailsData({
      dateType: "date",
      startDate: initDates[0],
      endDate: initDates[1],
      regionId: initReg,
      branchId: initialBranchId || null,
    });
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    const defaultDates = getThisMonthDateRange();
    setDateType("date");
    setSelectedMonths(getLast3Months());
    setSelectedDates(defaultDates);
    const roleConfig = getRoleBasedRegionConfig();
    setSelectedRegionId(roleConfig.regionId);
    setSelectedBranchId(null);
    setSearchQuery("");
    setDailyPagination((prev) => ({ ...prev, page: 1 }));
    setCoursePagination((prev) => ({ ...prev, page: 1 }));
    setTrainerPagination((prev) => ({ ...prev, page: 1 }));

    if (roleConfig.regionId) {
      getBranchesData(roleConfig.regionId);
    } else {
      setFilterBranchOptions([]);
    }
    fetchDetailsData({
      dateType: "date",
      startDate: defaultDates[0],
      endDate: defaultDates[1],
      regionId: roleConfig.regionId,
      branchId: null,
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

  // ---------------------------------------------------------------------------
  // Parse API response into normalized ledgers, course matrix & pipeline splits
  // ---------------------------------------------------------------------------
  const parsedData = useMemo(() => {
    const dailySummary = [];
    const coursesMap = {};
    const trainersMap = {};

    const sumTotals = {
      total_master_amount: 0,
      total_master_count: 0,
      link_sent_count: 0,
      link_sent_amount: 0,
      requested_count: 0,
      requested_amount: 0,
      awaiting_finance_count: 0,
      awaiting_finance_amount: 0,
      paid_count: 0,
      paid_amount: 0,
      balance_count: 0,
      balance_amount: 0,
      batch_count: 0,
      batch_amount: 0,
      pay_per_head_count: 0,
      pay_per_head_amount: 0,
      links_dispatched_count: 0,
      links_dispatched_amount: 0,
      claim_submitted_count: 0,
      claim_submitted_amount: 0,
      paid_total_trainer_count: 0,
      not_paid_total_trainer_count: 0,
      paid_total_customer_count: 0,
      not_paid_total_customer_count: 0,
      customer_paid_count: 0,
      trainer_paid_count: 0,
      by_paid_amount: 0,
      online_customer_count: 0,
      online_total_amount: 0,
      classroom_customer_count: 0,
      classroom_total_amount: 0,
    };

    (rawDateWiseReports || []).forEach((day, dayIdx) => {
      const periodMeta = getReportPeriodMeta(day, dayIdx);
      const periodKey = periodMeta.key;

      const row = {
        key: periodKey,
        date: periodMeta.sortKey,
        displayDate: periodMeta.displayDate,
        shortDate: periodMeta.shortDate,
        weekday: periodMeta.weekday,
        total_master_amount: toSafeAmount(day?.total_master_amount),
        total_master_count: toSafeCount(day?.total_master_count),
        link_sent_count: toSafeCount(day?.link_sent_count),
        link_sent_amount: toSafeAmount(day?.link_sent_amount),
        requested_count: toSafeCount(day?.requested_count),
        requested_amount: toSafeAmount(day?.requested_amount),
        awaiting_finance_count: toSafeCount(day?.awaiting_finance_count),
        awaiting_finance_amount: toSafeAmount(day?.awaiting_finance_amount),
        paid_count: toSafeCount(day?.paid_count),
        paid_amount: toSafeAmount(day?.paid_amount),
        balance_count: toSafeCount(day?.balance_count),
        balance_amount: toSafeAmount(day?.balance_amount),
        batch_count: toSafeCount(day?.batch_count),
        batch_amount: toSafeAmount(day?.batch_amount),
        pay_per_head_count: toSafeCount(day?.pay_per_head_count),
        pay_per_head_amount: toSafeAmount(day?.pay_per_head_amount),
        links_dispatched_count: toSafeCount(day?.links_dispatched_count),
        links_dispatched_amount: toSafeAmount(day?.links_dispatched_amount),
        claim_submitted_count: toSafeCount(day?.claim_submitted_count),
        claim_submitted_amount: toSafeAmount(day?.claim_submitted_amount),
        paid_total_trainer_count: toSafeCount(day?.paid_total_trainer_count),
        not_paid_total_trainer_count: toSafeCount(
          day?.not_paid_total_trainer_count,
        ),
        paid_total_customer_count: toSafeCount(day?.paid_total_customer_count),
        not_paid_total_customer_count: toSafeCount(
          day?.not_paid_total_customer_count,
        ),
        customer_paid_count: toSafeCount(day?.customer_paid_count),
        trainer_paid_count: toSafeCount(day?.trainer_paid_count),
        by_paid_amount: toSafeAmount(day?.by_paid_amount),
        online_customer_count: toSafeCount(day?.online_customer_count),
        online_total_amount: toSafeAmount(day?.online_total_amount),
        classroom_customer_count: toSafeCount(day?.classroom_customer_count),
        classroom_total_amount: toSafeAmount(day?.classroom_total_amount),
        class_mode_percentage: Number(day?.class_mode_percentage) || 0,
        class_mode_avgDays: Number(day?.class_mode_avgDays) || 0,
        courseResult: Array.isArray(day?.courseResult) ? day.courseResult : [],
        companies_top_10_courses: Array.isArray(day?.companies_top_10_courses)
          ? day.companies_top_10_courses
          : [],
        top_10_trainers: Array.isArray(day?.top_10_trainers)
          ? day.top_10_trainers
          : [],
      };

      Object.keys(sumTotals).forEach((k) => {
        sumTotals[k] += row[k] || 0;
      });

      const dayCourses =
        row.courseResult.length > 0
          ? row.courseResult
          : row.companies_top_10_courses;
      dayCourses.forEach((c) => {
        const cKey = String(c.course_id || c.course_name || "");
        if (!cKey) return;
        if (!coursesMap[cKey]) {
          coursesMap[cKey] = {
            key: cKey,
            course_id: c.course_id || cKey,
            course_name: c.course_name || "Unknown Course",
            payment_count: 0,
            customer_count: 0,
            dailyMap: {},
          };
        }
        const pCnt = toSafeCount(c.payment_count);
        const sCnt = toSafeCount(c.customer_count);
        coursesMap[cKey].payment_count += pCnt;
        coursesMap[cKey].customer_count += sCnt;
        coursesMap[cKey].dailyMap[periodKey] = {
          payment_count:
            (coursesMap[cKey].dailyMap[periodKey]?.payment_count || 0) + pCnt,
          customer_count:
            (coursesMap[cKey].dailyMap[periodKey]?.customer_count || 0) + sCnt,
        };
      });

      row.top_10_trainers.forEach((t) => {
        const tKey = String(t.trainer_id || t.trainer_name || "");
        if (!tKey) return;
        if (!trainersMap[tKey]) {
          trainersMap[tKey] = {
            key: tKey,
            trainer_id: t.trainer_id || tKey,
            trainer_name: t.trainer_name || "Trainer",
            course_name: t.course_name || "-",
            paid_amount: 0,
            payment_count: 0,
            dailyMap: {},
          };
        }
        const pAmt = toSafeAmount(t.paid_amount);
        const pCnt = toSafeCount(t.payment_count);
        trainersMap[tKey].paid_amount += pAmt;
        trainersMap[tKey].payment_count += pCnt;
        trainersMap[tKey].dailyMap[periodKey] = {
          paid_amount:
            (trainersMap[tKey].dailyMap[periodKey]?.paid_amount || 0) + pAmt,
          payment_count:
            (trainersMap[tKey].dailyMap[periodKey]?.payment_count || 0) + pCnt,
        };
      });

      dailySummary.push(row);
    });

    // If per-day top_10_trainers were empty, fall back to overall_report.top_10_trainers if available
    if (
      Object.keys(trainersMap).length === 0 &&
      Array.isArray(rawOverallReport?.top_10_trainers)
    ) {
      rawOverallReport.top_10_trainers.forEach((t, idx) => {
        const tKey = String(t.trainer_id || t.trainer_name || idx);
        trainersMap[tKey] = {
          key: tKey,
          trainer_id: t.trainer_id || tKey,
          trainer_name: t.trainer_name || "Trainer",
          course_name: t.course_name || "-",
          paid_amount: toSafeAmount(t.paid_amount),
          payment_count: toSafeCount(t.payment_count),
          dailyMap: {},
        };
      });
    }

    const daysCount = dailySummary.length;
    const ov = rawOverallReport || {};
    const hasOverall = Object.keys(ov).length > 0;

    const totalMasterAmount = hasOverall
      ? toSafeAmount(ov.total_master_amount)
      : sumTotals.total_master_amount;
    const totalMasterCount = hasOverall
      ? toSafeCount(ov.total_master_count)
      : sumTotals.total_master_count;
    const paidAmount = hasOverall
      ? toSafeAmount(ov.paid_amount)
      : sumTotals.paid_amount;
    const paidCount = hasOverall
      ? toSafeCount(ov.paid_count)
      : sumTotals.paid_count;
    const balanceAmount = hasOverall
      ? toSafeAmount(ov.balance_amount)
      : sumTotals.balance_amount;
    const balanceCount = hasOverall
      ? toSafeCount(ov.balance_count)
      : sumTotals.balance_count;
    const onlineTotalAmount = hasOverall
      ? toSafeAmount(ov.online_total_amount)
      : sumTotals.online_total_amount;
    const onlineCustomerCount = hasOverall
      ? toSafeCount(ov.online_customer_count)
      : sumTotals.online_customer_count;
    const classroomTotalAmount = hasOverall
      ? toSafeAmount(ov.classroom_total_amount)
      : sumTotals.classroom_total_amount;
    const classroomCustomerCount = hasOverall
      ? toSafeCount(ov.classroom_customer_count)
      : sumTotals.classroom_customer_count;

    const paidTotalTrainerCount = hasOverall
      ? toSafeCount(ov.paid_total_trainer_count)
      : sumTotals.paid_total_trainer_count;
    const notPaidTotalTrainerCount = hasOverall
      ? toSafeCount(ov.not_paid_total_trainer_count)
      : sumTotals.not_paid_total_trainer_count;
    const paidTotalCustomerCount = hasOverall
      ? toSafeCount(ov.paid_total_customer_count)
      : sumTotals.paid_total_customer_count;
    const notPaidTotalCustomerCount = hasOverall
      ? toSafeCount(ov.not_paid_total_customer_count)
      : sumTotals.not_paid_total_customer_count;
    const customerPaidCount = hasOverall
      ? toSafeCount(ov.customer_paid_count)
      : sumTotals.customer_paid_count;
    const trainerPaidCount = hasOverall
      ? toSafeCount(ov.trainer_paid_count)
      : sumTotals.trainer_paid_count;
    const byPaidAmount = hasOverall
      ? toSafeAmount(ov.by_paid_amount)
      : sumTotals.by_paid_amount;

    const paidCountRate =
      totalMasterCount > 0
        ? ((paidCount / totalMasterCount) * 100).toFixed(1)
        : "0.0";
    const realizationRate =
      totalMasterAmount > 0
        ? ((paidAmount / totalMasterAmount) * 100).toFixed(1)
        : "0.0";
    const balanceRate =
      totalMasterAmount > 0
        ? ((balanceAmount / totalMasterAmount) * 100).toFixed(1)
        : "0.0";
    const modeTotalAmount = classroomTotalAmount + onlineTotalAmount;
    const classroomShare =
      modeTotalAmount > 0
        ? ((classroomTotalAmount / modeTotalAmount) * 100).toFixed(1)
        : "0.0";
    const onlineShare =
      modeTotalAmount > 0
        ? ((onlineTotalAmount / modeTotalAmount) * 100).toFixed(1)
        : "0.0";

    const allCourses = Object.values(coursesMap).sort(
      (a, b) =>
        b.payment_count - a.payment_count ||
        b.customer_count - a.customer_count,
    );
    const totalCoursePayments = allCourses.reduce(
      (s, c) => s + (c.payment_count || 0),
      0,
    );

    const allTrainers = Object.values(trainersMap).sort(
      (a, b) =>
        b.paid_amount - a.paid_amount || b.payment_count - a.payment_count,
    );
    const totalTrainerPaid = allTrainers.reduce(
      (s, t) => s + (t.paid_amount || 0),
      0,
    );

    const buildBreakdownRecords = (fields) => {
      const items = fields.map((cfg) => {
        const dailyMap = {};
        let rowAmt = 0;
        let rowCnt = 0;
        dailySummary.forEach((d) => {
          const amt = toSafeAmount(d[cfg.amountKey]);
          const cnt = toSafeCount(d[cfg.countKey]);
          dailyMap[d.key] = { amount: amt, count: cnt };
          rowAmt += amt;
          rowCnt += cnt;
        });
        return {
          ...cfg,
          amount: rowAmt,
          count: rowCnt,
          dailyMap,
        };
      });
      const grandAmt = items.reduce((s, i) => s + i.amount, 0);
      const grandCnt = items.reduce((s, i) => s + i.count, 0);
      const sorted = items
        .map((i) => ({
          ...i,
          share:
            grandAmt > 0 ? Number(((i.amount / grandAmt) * 100).toFixed(1)) : 0,
        }))
        .sort((a, b) => b.amount - a.amount || b.count - a.count);

      const periodTotals = {};
      dailySummary.forEach((d) => {
        periodTotals[d.key] = sorted.reduce(
          (s, item) => s + (item.dailyMap?.[d.key]?.amount || 0),
          0,
        );
      });

      return {
        items: sorted,
        grandAmount: grandAmt,
        grandCount: grandCnt,
        activeCount: sorted.filter((i) => i.amount > 0 || i.count > 0).length,
        periodTotals,
      };
    };

    const stagesBreakdown = buildBreakdownRecords(PAYOUT_STAGE_FIELDS);
    const modesBreakdown = buildBreakdownRecords(COMMERCIAL_MODE_FIELDS);

    return {
      dailySummary,
      allCourses,
      totalCoursePayments,
      allTrainers,
      totalTrainerPaid,
      stagesBreakdown,
      modesBreakdown,
      totals: {
        daysCount,
        ...sumTotals,
        total_master_amount: totalMasterAmount,
        total_master_count: totalMasterCount,
        paid_amount: paidAmount,
        paid_count: paidCount,
        balance_amount: balanceAmount,
        balance_count: balanceCount,
        online_total_amount: onlineTotalAmount,
        online_customer_count: onlineCustomerCount,
        classroom_total_amount: classroomTotalAmount,
        classroom_customer_count: classroomCustomerCount,
        paid_total_trainer_count: paidTotalTrainerCount,
        not_paid_total_trainer_count: notPaidTotalTrainerCount,
        paid_total_customer_count: paidTotalCustomerCount,
        not_paid_total_customer_count: notPaidTotalCustomerCount,
        customer_paid_count: customerPaidCount,
        trainer_paid_count: trainerPaidCount,
        by_paid_amount: byPaidAmount,
        daily_avg:
          daysCount > 0 ? Math.round(totalMasterAmount / daysCount) : 0,
        paid_count_rate: paidCountRate,
        realization_rate: realizationRate,
        balance_rate: balanceRate,
        classroom_share: classroomShare,
        online_share: onlineShare,
        avg_days:
          ov.class_mode_avgDays !== undefined
            ? Number(ov.class_mode_avgDays) || 0
            : 0,
        on_time_rate:
          ov.class_mode_percentage !== undefined
            ? Number(ov.class_mode_percentage) || 0
            : 0,
      },
    };
  }, [rawDateWiseReports, rawOverallReport]);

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

  const filteredCourses = useMemo(() => {
    if (!q) return parsedData.allCourses;
    return parsedData.allCourses.filter((c) =>
      c.course_name.toLowerCase().includes(q),
    );
  }, [parsedData.allCourses, q]);

  const filteredTrainers = useMemo(() => {
    if (!q) return parsedData.allTrainers;
    return parsedData.allTrainers.filter(
      (t) =>
        t.trainer_name.toLowerCase().includes(q) ||
        t.course_name.toLowerCase().includes(q),
    );
  }, [parsedData.allTrainers, q]);

  const dailyFooterSums = useMemo(() => {
    const out = {
      total_master_amount: 0,
      total_master_count: 0,
      paid_amount: 0,
      paid_count: 0,
      balance_amount: 0,
      balance_count: 0,
      awaiting_finance_amount: 0,
      awaiting_finance_count: 0,
      requested_amount: 0,
      requested_count: 0,
      link_sent_amount: 0,
      link_sent_count: 0,
      pay_per_head_amount: 0,
      pay_per_head_count: 0,
      batch_amount: 0,
      batch_count: 0,
      online_total_amount: 0,
      online_customer_count: 0,
      classroom_total_amount: 0,
      classroom_customer_count: 0,
      paid_total_trainer_count: 0,
      not_paid_total_trainer_count: 0,
      paid_total_customer_count: 0,
      not_paid_total_customer_count: 0,
      by_paid_amount: 0,
      trainer_paid_count: 0,
      customer_paid_count: 0,
    };
    filteredDaily.forEach((d) => {
      Object.keys(out).forEach((k) => {
        out[k] += d[k] || 0;
      });
    });
    return out;
  }, [filteredDaily]);

  const matrixDates = useMemo(
    () =>
      (parsedData.dailySummary || []).map((d) => ({
        key: d.key || d.date,
        date: d.date,
        displayDate: d.displayDate,
        weekday: d.weekday,
        shortDate: d.shortDate || d.displayDate,
      })),
    [parsedData.dailySummary],
  );

  const courseMatrixTotals = useMemo(() => {
    const perDate = {};
    let grandTotal = 0;
    matrixDates.forEach((d) => {
      perDate[d.key] = 0;
    });
    filteredCourses.forEach((c) => {
      grandTotal += c.payment_count || 0;
      matrixDates.forEach((d) => {
        perDate[d.key] += c.dailyMap?.[d.key]?.payment_count || 0;
      });
    });
    return { perDate, grandTotal };
  }, [filteredCourses, matrixDates]);

  const trainerMatrixTotals = useMemo(() => {
    const perDate = {};
    let grandTotal = 0;
    matrixDates.forEach((d) => {
      perDate[d.key] = 0;
    });
    filteredTrainers.forEach((t) => {
      grandTotal += t.paid_amount || 0;
      matrixDates.forEach((d) => {
        perDate[d.key] += t.dailyMap?.[d.key]?.paid_amount || 0;
      });
    });
    return { perDate, grandTotal };
  }, [filteredTrainers, matrixDates]);

  // ---------------------------------------------------------------------------
  // Columns
  // ---------------------------------------------------------------------------
  const dailyColumns = useMemo(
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
      {
        title: "Total Claimed",
        dataIndex: "total_master_amount",
        key: "total_master_amount",
        align: "right",
        width: 145,
        sorter: (a, b) => a.total_master_amount - b.total_master_amount,
        render: (val, r) => (
          <div>
            <div style={{ fontWeight: 700, color: "#4f46e5" }}>
              {formatINR(val)}
            </div>
            {r.total_master_count > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.total_master_count)} claims
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Paid",
        dataIndex: "paid_amount",
        key: "paid_amount",
        align: "right",
        width: 125,
        sorter: (a, b) => a.paid_amount - b.paid_amount,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 700,
                color: val > 0 ? "#059669" : "#94a3b8",
              }}
            >
              {formatINR(val)}
            </div>
            {r.paid_count > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.paid_count)} paid
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Balance",
        dataIndex: "balance_amount",
        key: "balance_amount",
        align: "right",
        width: 135,
        sorter: (a, b) => a.balance_amount - b.balance_amount,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 700,
                color: val > 0 ? "#dc2626" : "#94a3b8",
              }}
            >
              {formatINR(val)}
            </div>
            {r.balance_count > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.balance_count)} pending
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Ready to Pay",
        dataIndex: "awaiting_finance_amount",
        key: "awaiting_finance_amount",
        align: "right",
        width: 145,
        sorter: (a, b) => a.awaiting_finance_amount - b.awaiting_finance_amount,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 600,
                color: val > 0 ? "#0284c7" : "#94a3b8",
              }}
            >
              {formatINR(val)}
            </div>
            {r.awaiting_finance_count > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.awaiting_finance_count)} finance
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Requested",
        dataIndex: "requested_amount",
        key: "requested_amount",
        align: "right",
        width: 135,
        sorter: (a, b) => a.requested_amount - b.requested_amount,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 600,
                color: val > 0 ? "#ea580c" : "#94a3b8",
              }}
            >
              {formatINR(val)}
            </div>
            {r.requested_count > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.requested_count)} req
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Link Sent",
        dataIndex: "link_sent_amount",
        key: "link_sent_amount",
        align: "right",
        width: 130,
        sorter: (a, b) => a.link_sent_amount - b.link_sent_amount,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 600,
                color: val > 0 ? "#7c3aed" : "#94a3b8",
              }}
            >
              {formatINR(val)}
            </div>
            {r.link_sent_count > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.link_sent_count)} sent
              </div>
            )}
          </div>
        ),
      },
      {
        title: "PPH",
        dataIndex: "pay_per_head_amount",
        key: "pay_per_head_amount",
        align: "right",
        width: 125,
        sorter: (a, b) => a.pay_per_head_amount - b.pay_per_head_amount,
        render: (val) => (
          <span
            style={{
              fontWeight: 600,
              color: val > 0 ? "#334155" : "#94a3b8",
            }}
          >
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Batch",
        dataIndex: "batch_amount",
        key: "batch_amount",
        align: "right",
        width: 115,
        sorter: (a, b) => a.batch_amount - b.batch_amount,
        render: (val) => (
          <span
            style={{
              fontWeight: 600,
              color: val > 0 ? "#334155" : "#94a3b8",
            }}
          >
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Classroom",
        dataIndex: "classroom_total_amount",
        key: "classroom_total_amount",
        align: "right",
        width: 130,
        sorter: (a, b) => a.classroom_total_amount - b.classroom_total_amount,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 600,
                color: val > 0 ? "#d97706" : "#94a3b8",
              }}
            >
              {formatINR(val)}
            </div>
            {r.classroom_customer_count > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.classroom_customer_count)} learners
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Online",
        dataIndex: "online_total_amount",
        key: "online_total_amount",
        align: "right",
        width: 125,
        sorter: (a, b) => a.online_total_amount - b.online_total_amount,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 600,
                color: val > 0 ? "#0284c7" : "#94a3b8",
              }}
            >
              {formatINR(val)}
            </div>
            {r.online_customer_count > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.online_customer_count)} learners
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Trainers (P / Pending)",
        key: "trainers_status",
        align: "center",
        width: 170,
        render: (_, r) => (
          <span
            style={{ fontWeight: 600, fontSize: "12px", whiteSpace: "nowrap" }}
          >
            <span style={{ color: "#059669" }}>
              {formatCount(r.paid_total_trainer_count)}
            </span>{" "}
            /{" "}
            <span style={{ color: "#dc2626" }}>
              {formatCount(r.not_paid_total_trainer_count)}
            </span>
          </span>
        ),
      },
      {
        title: "Customers (P / Pending)",
        key: "customers_status",
        align: "center",
        width: 190,
        render: (_, r) => (
          <span
            style={{ fontWeight: 600, fontSize: "12px", whiteSpace: "nowrap" }}
          >
            <span style={{ color: "#059669" }}>
              {formatCount(r.paid_total_customer_count)}
            </span>{" "}
            /{" "}
            <span style={{ color: "#dc2626" }}>
              {formatCount(r.not_paid_total_customer_count)}
            </span>
          </span>
        ),
      },
      {
        title: "Paid Date Disbursed",
        dataIndex: "by_paid_amount",
        key: "by_paid_amount",
        align: "right",
        fixed: "right",
        width: 180,
        sorter: (a, b) => a.by_paid_amount - b.by_paid_amount,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 700,
                color: val > 0 ? "#047857" : "#94a3b8",
              }}
            >
              {formatINR(val)}
            </div>
            {(r.trainer_paid_count > 0 || r.customer_paid_count > 0) && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.trainer_paid_count)} Tr •{" "}
                {formatCount(r.customer_paid_count)} Cust
              </div>
            )}
          </div>
        ),
      },
    ],
    [isMonthWise],
  );

  const courseSummaryColumns = useMemo(
    () => [
      {
        title: "#",
        key: "idx",
        width: 52,
        align: "center",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(coursePagination.page - 1) * coursePagination.limit + idx + 1}
          </span>
        ),
      },
      {
        title: "Course Name",
        dataIndex: "course_name",
        key: "course_name",
        width: 240,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#0f172a" }}>{val}</span>
        ),
      },
      {
        title: "Payments",
        dataIndex: "payment_count",
        key: "payment_count",
        align: "right",
        width: 125,
        sorter: (a, b) => a.payment_count - b.payment_count,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#4f46e5" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Students Trained",
        dataIndex: "customer_count",
        key: "customer_count",
        align: "right",
        width: 145,
        sorter: (a, b) => a.customer_count - b.customer_count,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#059669" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Share %",
        key: "share",
        align: "right",
        width: 110,
        render: (_, record) => {
          const pct =
            parsedData.totalCoursePayments > 0
              ? (
                  (record.payment_count / parsedData.totalCoursePayments) *
                  100
                ).toFixed(1)
              : "0.0";
          return (
            <span
              style={{
                fontSize: "11px",
                fontWeight: 700,
                color: "#4f46e5",
                background: "#eef2ff",
                padding: "2px 8px",
                borderRadius: 999,
              }}
            >
              {pct}%
            </span>
          );
        },
      },
    ],
    [
      parsedData.totalCoursePayments,
      coursePagination.page,
      coursePagination.limit,
    ],
  );

  const courseHorizontalColumns = useMemo(() => {
    const fixedLeft = [
      {
        title: "#",
        key: "idx",
        width: 48,
        align: "center",
        fixed: "left",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(coursePagination.page - 1) * coursePagination.limit + idx + 1}
          </span>
        ),
      },
      {
        title: "Course Name",
        dataIndex: "course_name",
        key: "course_name",
        width: 210,
        fixed: "left",
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#0f172a" }}>{val}</span>
        ),
      },
    ];

    const dateCols = matrixDates.map((d) => ({
      title: (
        <div style={{ textAlign: "right", lineHeight: 1.2 }}>
          <div style={{ fontWeight: 700, fontSize: "11.5px" }}>
            {d.shortDate}
          </div>
          {d.weekday && (
            <div
              style={{ fontSize: "9.5px", fontWeight: 500, color: "#64748b" }}
            >
              {d.weekday}
            </div>
          )}
        </div>
      ),
      key: `cr-dt-${d.key}`,
      width: 108,
      align: "right",
      render: (_, record) => {
        const cell = record.dailyMap?.[d.key];
        const cnt = cell?.payment_count || 0;
        if (cnt === 0) return EMPTY_MATRIX_CELL;
        return (
          <span
            style={{ fontWeight: 700, color: "#4f46e5", cursor: "pointer" }}
            onMouseEnter={(e) =>
              matrixTooltipRef.current?.show(
                {
                  entityName: record.course_name,
                  displayDate: d.displayDate,
                  weekday: d.weekday,
                  metricLabel: "Payments",
                  primaryDisplay: formatCount(cnt),
                  secondaryLabel: "Students",
                  secondaryDisplay: formatCount(cell?.customer_count || 0),
                  rangeTotalDisplay: `${formatCount(record.payment_count)} payments`,
                },
                e.currentTarget,
              )
            }
            onMouseLeave={() => matrixTooltipRef.current?.hide()}
          >
            {formatCount(cnt)}
          </span>
        );
      },
    }));

    return [
      ...fixedLeft,
      ...dateCols,
      {
        title: "TOTAL",
        dataIndex: "payment_count",
        key: "total",
        width: 110,
        align: "right",
        fixed: "right",
        sorter: (a, b) => a.payment_count - b.payment_count,
        render: (val) => (
          <span style={{ fontWeight: 800, color: "#4f46e5" }}>
            {formatCount(val)}
          </span>
        ),
      },
    ];
  }, [matrixDates, coursePagination.page, coursePagination.limit]);

  const trainerSummaryColumns = useMemo(
    () => [
      {
        title: "#",
        key: "idx",
        width: 52,
        align: "center",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(trainerPagination.page - 1) * trainerPagination.limit + idx + 1}
          </span>
        ),
      },
      {
        title: "Trainer Name",
        dataIndex: "trainer_name",
        key: "trainer_name",
        width: 210,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#0f172a" }}>{val}</span>
        ),
      },
      {
        title: "Course",
        dataIndex: "course_name",
        key: "course_name",
        width: 190,
        render: (val) => (
          <span style={{ fontWeight: 500, color: "#475569" }}>{val}</span>
        ),
      },
      {
        title: "Payments",
        dataIndex: "payment_count",
        key: "payment_count",
        align: "right",
        width: 115,
        sorter: (a, b) => a.payment_count - b.payment_count,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#334155" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Paid Amount",
        dataIndex: "paid_amount",
        key: "paid_amount",
        align: "right",
        width: 145,
        sorter: (a, b) => a.paid_amount - b.paid_amount,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#059669" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Share %",
        key: "share",
        align: "right",
        width: 105,
        render: (_, record) => {
          const pct =
            parsedData.totalTrainerPaid > 0
              ? (
                  (record.paid_amount / parsedData.totalTrainerPaid) *
                  100
                ).toFixed(1)
              : "0.0";
          return (
            <span style={{ fontWeight: 600, color: "#475569" }}>{pct}%</span>
          );
        },
      },
    ],
    [
      parsedData.totalTrainerPaid,
      trainerPagination.page,
      trainerPagination.limit,
    ],
  );

  const trainerHorizontalColumns = useMemo(() => {
    const fixedLeft = [
      {
        title: "#",
        key: "idx",
        width: 48,
        align: "center",
        fixed: "left",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(trainerPagination.page - 1) * trainerPagination.limit + idx + 1}
          </span>
        ),
      },
      {
        title: "Trainer Name",
        dataIndex: "trainer_name",
        key: "trainer_name",
        width: 175,
        fixed: "left",
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#0f172a" }}>{val}</span>
        ),
      },
      {
        title: "Course",
        dataIndex: "course_name",
        key: "course_name",
        width: 150,
        fixed: "left",
        render: (val) => (
          <span style={{ color: "#475569", fontWeight: 500 }}>{val}</span>
        ),
      },
    ];

    const dateCols = matrixDates.map((d) => ({
      title: (
        <div style={{ textAlign: "right", lineHeight: 1.2 }}>
          <div style={{ fontWeight: 700, fontSize: "11.5px" }}>
            {d.shortDate}
          </div>
          {d.weekday && (
            <div
              style={{ fontSize: "9.5px", fontWeight: 500, color: "#64748b" }}
            >
              {d.weekday}
            </div>
          )}
        </div>
      ),
      key: `tr-dt-${d.key}`,
      width: 112,
      align: "right",
      render: (_, record) => {
        const cell = record.dailyMap?.[d.key];
        const amt = cell?.paid_amount || 0;
        if (amt === 0) return EMPTY_MATRIX_CELL;
        return (
          <span
            style={{ fontWeight: 700, color: "#059669", cursor: "pointer" }}
            onMouseEnter={(e) =>
              matrixTooltipRef.current?.show(
                {
                  entityName: record.trainer_name,
                  displayDate: d.displayDate,
                  weekday: d.weekday,
                  metricLabel: "Paid Amount",
                  primaryDisplay: formatINR(amt),
                  secondaryLabel: "Payments",
                  secondaryDisplay: formatCount(cell?.payment_count || 0),
                  rangeTotalDisplay: formatINR(record.paid_amount),
                },
                e.currentTarget,
              )
            }
            onMouseLeave={() => matrixTooltipRef.current?.hide()}
          >
            {formatINR(amt)}
          </span>
        );
      },
    }));

    return [
      ...fixedLeft,
      ...dateCols,
      {
        title: "TOTAL",
        dataIndex: "paid_amount",
        key: "total",
        width: 120,
        align: "right",
        fixed: "right",
        sorter: (a, b) => a.paid_amount - b.paid_amount,
        render: (val) => (
          <span style={{ fontWeight: 800, color: "#059669" }}>
            {formatINR(val)}
          </span>
        ),
      },
    ];
  }, [matrixDates, trainerPagination.page, trainerPagination.limit]);

  // ---------------------------------------------------------------------------
  // Exports: Excel & Paginated HD PDF
  // ---------------------------------------------------------------------------
  const handleExportExcel = () => {
    if (isLoading || parsedData.dailySummary.length === 0) {
      CommonMessage("warning", "No trainer payment data available to export");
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
        { Metric: "Report", Value: "Trainer Payments Detailed Report" },
        { Metric: "Date Range", Value: `${sStr} to ${eStr}` },
        {
          Metric: "Granularity",
          Value: isMonthWise ? "Month-Wise" : "Date-Wise",
        },
        {
          Metric: "Total Payout Claimed",
          Value: parsedData.totals.total_master_amount,
        },
        {
          Metric: "Total Claims Count",
          Value: parsedData.totals.total_master_count,
        },
        {
          Metric: "Total Disbursed (Paid)",
          Value: parsedData.totals.paid_amount,
        },
        { Metric: "Paid Count", Value: parsedData.totals.paid_count },
        {
          Metric: "Trainers Paid (Bill Raised)",
          Value: parsedData.totals.paid_total_trainer_count,
        },
        {
          Metric: "Trainers Pending (Bill Raised)",
          Value: parsedData.totals.not_paid_total_trainer_count,
        },
        {
          Metric: "Customers Paid (Bill Raised)",
          Value: parsedData.totals.paid_total_customer_count,
        },
        {
          Metric: "Customers Pending (Bill Raised)",
          Value: parsedData.totals.not_paid_total_customer_count,
        },
        {
          Metric: "Amount Distributed (Paid Date)",
          Value: parsedData.totals.by_paid_amount,
        },
        {
          Metric: "Trainers Paid (Paid Date)",
          Value: parsedData.totals.trainer_paid_count,
        },
        {
          Metric: "Customers Paid (Paid Date)",
          Value: parsedData.totals.customer_paid_count,
        },
        {
          Metric: "Balance / Pending Amount",
          Value: parsedData.totals.balance_amount,
        },
        {
          Metric: "Ready to Pay (Finance)",
          Value: parsedData.totals.awaiting_finance_amount,
        },
        {
          Metric: "Unapproved Claims (Requested)",
          Value: parsedData.totals.requested_amount,
        },
        {
          Metric: "Unclaimed Links Sent",
          Value: parsedData.totals.link_sent_amount,
        },
        {
          Metric: "Pay Per Head (PPH) Amount",
          Value: parsedData.totals.pay_per_head_amount,
        },
        { Metric: "Batch Amount", Value: parsedData.totals.batch_amount },
        {
          Metric: "Classroom Training Amount",
          Value: parsedData.totals.classroom_total_amount,
        },
        {
          Metric: "Online Training Amount",
          Value: parsedData.totals.online_total_amount,
        },
      ];
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(overviewRows),
        "Overview KPIs",
      );

      const dailyRows = parsedData.dailySummary.map((d) => ({
        ...(isMonthWise
          ? { Month: d.displayDate, Cycle: d.weekday }
          : { Date: d.displayDate, Day: d.weekday }),
        "Total Claimed": d.total_master_amount,
        "Claims Count": d.total_master_count,
        Paid: d.paid_amount,
        "Paid Count": d.paid_count,
        Balance: d.balance_amount,
        "Balance Count": d.balance_count,
        "Ready to Pay": d.awaiting_finance_amount,
        Requested: d.requested_amount,
        "Link Sent": d.link_sent_amount,
        "PPH Amount": d.pay_per_head_amount,
        "Batch Amount": d.batch_amount,
        "Classroom Amount": d.classroom_total_amount,
        "Classroom Learners": d.classroom_customer_count,
        "Online Amount": d.online_total_amount,
        "Online Learners": d.online_customer_count,
        "Trainers Paid": d.paid_total_trainer_count,
        "Trainers Pending": d.not_paid_total_trainer_count,
        "Customers Paid": d.paid_total_customer_count,
        "Customers Pending": d.not_paid_total_customer_count,
        "Paid Date Amount": d.by_paid_amount,
        "Trainers Paid (Paid Date)": d.trainer_paid_count,
        "Customers Paid (Paid Date)": d.customer_paid_count,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(dailyRows),
        isMonthWise ? "Month-Wise Ledger" : "Date-Wise Ledger",
      );

      const courseSummaryRows = parsedData.allCourses.map((c, idx) => ({
        "S.No": idx + 1,
        "Course Name": c.course_name,
        Payments: c.payment_count,
        "Students Trained": c.customer_count,
        "Share %":
          parsedData.totalCoursePayments > 0
            ? `${((c.payment_count / parsedData.totalCoursePayments) * 100).toFixed(1)}%`
            : "0.0%",
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(courseSummaryRows),
        "Course Summary",
      );

      const courseMatrixRows = parsedData.allCourses.map((c) => {
        const r = { "Course Name": c.course_name };
        matrixDates.forEach((d) => {
          r[d.displayDate] = c.dailyMap?.[d.key]?.payment_count || 0;
        });
        r.Total = c.payment_count;
        return r;
      });
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(courseMatrixRows),
        isMonthWise ? "Course Month-Wise" : "Course Date-Wise",
      );

      const stageSheetRows = (parsedData.stagesBreakdown.items || []).map(
        (st, idx) => {
          const rowObj = {
            "S.No": idx + 1,
            "Payout Stage": st.name,
            "Share (%)": `${st.share}%`,
            Count: st.count,
            "Total (₹)": st.amount,
          };
          parsedData.dailySummary.forEach((d) => {
            const strictDate = moment(d.date, "YYYY-MM-DD", true);
            const colLabel = strictDate.isValid()
              ? strictDate.format("DD-MMM-YY")
              : d.displayDate;
            rowObj[colLabel] = st.dailyMap?.[d.key]?.amount || 0;
          });
          return rowObj;
        },
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(stageSheetRows),
        isMonthWise ? "Payout Stages Month-Wise" : "Payout Stages Date-Wise",
      );

      const modeSheetRows = (parsedData.modesBreakdown.items || []).map(
        (md, idx) => {
          const rowObj = {
            "S.No": idx + 1,
            "Model / Delivery Mode": md.name,
            Category: md.parent,
            "Share (%)": `${md.share}%`,
            Count: md.count,
            "Total (₹)": md.amount,
          };
          parsedData.dailySummary.forEach((d) => {
            const strictDate = moment(d.date, "YYYY-MM-DD", true);
            const colLabel = strictDate.isValid()
              ? strictDate.format("DD-MMM-YY")
              : d.displayDate;
            rowObj[colLabel] = md.dailyMap?.[d.key]?.amount || 0;
          });
          return rowObj;
        },
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(modeSheetRows),
        isMonthWise ? "Models & Modes Month-Wise" : "Models & Modes Date-Wise",
      );

      if (parsedData.allTrainers.length > 0) {
        const trainerRows = parsedData.allTrainers.map((t, idx) => ({
          "S.No": idx + 1,
          "Trainer Name": t.trainer_name,
          Course: t.course_name,
          Payments: t.payment_count,
          "Paid Amount": t.paid_amount,
          "Share %":
            parsedData.totalTrainerPaid > 0
              ? `${((t.paid_amount / parsedData.totalTrainerPaid) * 100).toFixed(1)}%`
              : "0.0%",
        }));
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(trainerRows),
          "Trainer Summary",
        );

        const trainerMatrixRows = parsedData.allTrainers.map((t, idx) => {
          const r = {
            "S.No": idx + 1,
            "Trainer Name": t.trainer_name,
            Course: t.course_name,
          };
          matrixDates.forEach((d) => {
            r[d.displayDate] = t.dailyMap?.[d.key]?.paid_amount || 0;
          });
          r.Total = t.paid_amount;
          return r;
        });
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(trainerMatrixRows),
          isMonthWise ? "Trainer Month-Wise" : "Trainer Date-Wise",
        );
      }

      const sFile = selectedDates?.[0]
        ? moment(selectedDates[0]).format("DD-MMM-YYYY")
        : "Start";
      const eFile = selectedDates?.[1]
        ? moment(selectedDates[1]).format("DD-MMM-YYYY")
        : "End";
      XLSX.writeFile(
        wb,
        `Trainer Payments ${isMonthWise ? "Month-Wise " : ""}Detailed Report ${sFile} to ${eFile}.xlsx`,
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
    const toastKey = "trainer-payments-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Trainer Payments Detailed PDF...",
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
        filename: `Trainer Payments Detailed Report ${sStr} to ${eStr}.pdf`,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Trainer Payments Detailed PDF (${curr}/${total})...`,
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
              {isMonthWise ? "Month-wise" : "Date-wise"}, Course & Pipeline
              sheets
            </span>
          </div>
        </div>
      ),
      onClick: handleExportExcel,
    },
  ];

  // Expandable row for Daily/Monthly Ledger
  const renderDailyExpanded = (record) => {
    const coursesForDay =
      record.courseResult?.length > 0
        ? record.courseResult
        : record.companies_top_10_courses || [];
    return (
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
          <div style={{ fontSize: "12px", fontWeight: 700, color: "#1e293b" }}>
            Disbursement & Course Activity — {record.displayDate}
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
            <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
              Links Dispatched: {formatCount(record.links_dispatched_count)} (
              {formatINR(record.links_dispatched_amount)})
            </Tag>
            <Tag color="purple" style={{ margin: 0, fontWeight: 600 }}>
              Claims Submitted: {formatCount(record.claim_submitted_count)} (
              {formatINR(record.claim_submitted_amount)})
            </Tag>
            <Tag color="green" style={{ margin: 0, fontWeight: 600 }}>
              Trainers Paid: {formatCount(record.paid_total_trainer_count)} |
              Customers: {formatCount(record.paid_total_customer_count)}
            </Tag>
          </div>
        </div>

        <div
          style={{
            background: "#ffffff",
            borderRadius: 8,
            border: "1px solid #e2e8f0",
            padding: "10px 12px",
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
            Course-Wise Payments ({coursesForDay.length})
          </div>
          {coursesForDay.length === 0 ? (
            <span style={{ fontSize: "11.5px", color: "#94a3b8" }}>
              No course payments recorded for this period.
            </span>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {coursesForDay.map((c, cIdx) => (
                <Tag
                  key={c.course_id || cIdx}
                  color="geekblue"
                  style={{ margin: 0, fontSize: "11px", fontWeight: 600 }}
                >
                  {c.course_name}: {formatCount(c.payment_count)} payments (
                  {formatCount(c.customer_count)} learners)
                </Tag>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="presales_report_wrapper">
      {/* 1. Header Card */}
      <div className="presales_header_card" style={{ marginBottom: 14 }}>
        <div className="presales_header_left">
          {onBack && (
            <Tooltip placement="top" title="Back to Reports">
              <Button onClick={onBack} className="wcd-back-btn">
                <FiArrowLeft size={16} />
              </Button>
            </Tooltip>
          )}
          <div className="trainer_payments_header_icon_box">
            <FaMoneyBillWave size={19} />
          </div>
          <div>
            <h1 className="presales_header_title">Trainer Payments Report</h1>
            <p className="presales_header_subtitle">
              {isMonthWise ? "Month-wise" : "Date-wise"} disbursement ledger,
              course breakdown, and payout pipeline analytics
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
                  <RedoOutlined spin style={{ color: "#0284c7" }} />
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

      {/* 2. Top-Level Tabs: Summary | Detailed + Date Type Toggle */}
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
                selectedRegionId,
                selectedBranchId,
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

      {/* 3. Interactive Filters Row */}
      <Row gutter={[12, 8]} style={{ marginTop: "0px" }}>
        <Col xs={24} sm={24} md={24} lg={16} xl={15} xxl={12}>
          <Row gutter={12} align="middle">
            <Col flex="1.5 1 0%">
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
                  label="Filter by Bill Raise Date"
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

            <Col flex="1 1 0%">
              <CommonSelectField
                height="33px"
                label="Select Region"
                labelMarginTop="0px"
                labelFontSize="11px"
                options={regionOptions}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedRegionId(val);
                  setSelectedBranchId(null);
                  if (val) {
                    getBranchesData(val);
                  } else {
                    setFilterBranchOptions([]);
                  }
                  fetchDetailsData({ regionId: val, branchId: null });
                }}
                value={selectedRegionId}
                disableClearable={isRegionDisabled ? true : false}
                disabled={isRegionDisabled}
              />
            </Col>

            <Col flex="1 1 0%">
              <CommonSelectField
                height="33px"
                label="Select Branch"
                labelMarginTop="0px"
                labelFontSize="11px"
                options={filterBranchOptions}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedBranchId(val);
                  fetchDetailsData({ branchId: val });
                }}
                value={selectedBranchId}
                disableClearable={false}
                disabled={selectedRegionId == 3}
              />
            </Col>
          </Row>
        </Col>
      </Row>

      <Divider className="customer_statusupdate_divider" />

      {/* 4. Main Content */}
      {isLoading ? (
        <TrainerDetailsSkeleton />
      ) : (
        <>
          {/* 4 KPI Cards */}
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Total Payout Claimed</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5", marginTop: 2 }}
                    >
                      {formatINR(parsedData.totals.total_master_amount)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#eef2ff", color: "#4f46e5" }}
                  >
                    <FaMoneyBillWave size={18} />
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
                    {formatCount(parsedData.totals.total_master_count)} Claims •
                    Avg {formatINR(parsedData.totals.daily_avg)}/
                    {isMonthWise ? "mo" : "day"}
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">
                      Total Disbursed (Paid)
                    </p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669", marginTop: 2 }}
                    >
                      {formatINR(parsedData.totals.paid_amount)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#ecfdf5", color: "#059669" }}
                  >
                    <FiCheckCircle size={20} />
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
                    {parsedData.totals.realization_rate}% Realized •{" "}
                    {formatCount(parsedData.totals.paid_count)} Paid
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Balance / Pending</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#dc2626", marginTop: 2 }}
                    >
                      {formatINR(parsedData.totals.balance_amount)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#fef2f2", color: "#dc2626" }}
                  >
                    <FiClock size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#fef2f2",
                      color: "#b91c1c",
                      border: "1px solid #fecaca",
                    }}
                  >
                    {parsedData.totals.balance_rate}% Pending •{" "}
                    {formatCount(parsedData.totals.balance_count)} Claims
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Classroom / Online</p>
                    <h3
                      className="presales_stat_value"
                      style={{
                        color: "#0284c7",
                        marginTop: 2,
                        fontSize: "19px",
                      }}
                    >
                      {formatINR(parsedData.totals.classroom_total_amount)}{" "}
                      <span style={{ color: "#94a3b8", fontSize: "14px" }}>
                        /
                      </span>{" "}
                      <span style={{ color: "#7c3aed", marginTop: "4px" }}>
                        {formatINR(parsedData.totals.online_total_amount)}
                      </span>
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#e0f2fe", color: "#0284c7" }}
                  >
                    <HiOutlineAcademicCap size={20} />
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
                    Class {parsedData.totals.classroom_share}% • Online{" "}
                    {parsedData.totals.online_share}%
                  </span>
                </div>
              </div>
            </Col>
          </Row>

          {/* Independent Bill-Based vs Paid-Date Coverage Strip */}
          <div
            className="trainer_coverage_strip_scroll"
            style={{
              display: "flex",
              flexWrap: "nowrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "8px 14px",
              marginBottom: 16,
              boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
              overflowX: "auto",
            }}
          >
            {/* Left Group: Bill-Raised Reach */}
            <div
              style={{
                display: "flex",
                flexWrap: "nowrap",
                alignItems: "center",
                gap: 7,
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  paddingRight: 2,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "#10b981",
                    boxShadow: "0 0 0 2.5px rgba(16, 185, 129, 0.16)",
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontSize: "10.5px",
                    fontWeight: 700,
                    letterSpacing: "0.03em",
                    textTransform: "uppercase",
                    color: "#475569",
                  }}
                >
                  Bill-Raised Reach
                </span>
              </div>

              {/* Trainers Pill (Green) */}
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 10px 4px 5px",
                  borderRadius: 999,
                  background:
                    "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
                  border: "1px solid #bbf7d0",
                  boxShadow: "0 1px 2px rgba(22, 163, 74, 0.06)",
                  fontSize: "11.5px",
                  lineHeight: 1.2,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: 19,
                    height: 19,
                    borderRadius: "50%",
                    background: "#16a34a",
                    color: "#ffffff",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <HiOutlineAcademicCap size={11} />
                </span>
                <span style={{ color: "#166534", fontWeight: 600 }}>
                  Trainers:
                </span>
                <span style={{ color: "#15803d", fontWeight: 700 }}>
                  {formatCount(parsedData.totals.paid_total_trainer_count)} Paid
                </span>
                <span style={{ color: "#86efac", fontWeight: 600 }}>/</span>
                <span style={{ color: "#475569", fontWeight: 600 }}>
                  {formatCount(parsedData.totals.not_paid_total_trainer_count)}{" "}
                  Pending
                </span>
              </div>

              {/* Customers Pill (Purple) */}
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 10px 4px 5px",
                  borderRadius: 999,
                  background:
                    "linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%)",
                  border: "1px solid #e9d5ff",
                  boxShadow: "0 1px 2px rgba(124, 58, 237, 0.06)",
                  fontSize: "11.5px",
                  lineHeight: 1.2,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: 19,
                    height: 19,
                    borderRadius: "50%",
                    background: "#7c3aed",
                    color: "#ffffff",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <FiUsers size={10.5} />
                </span>
                <span style={{ color: "#5b21b6", fontWeight: 600 }}>
                  Customers:
                </span>
                <span style={{ color: "#6d28d9", fontWeight: 700 }}>
                  {formatCount(parsedData.totals.paid_total_customer_count)}{" "}
                  Paid
                </span>
                <span style={{ color: "#d8b4fe", fontWeight: 600 }}>/</span>
                <span style={{ color: "#475569", fontWeight: 600 }}>
                  {formatCount(parsedData.totals.not_paid_total_customer_count)}{" "}
                  Pending
                </span>
              </div>
            </div>

            {/* Right Group: Paid-Date Activity */}
            <div
              style={{
                display: "flex",
                flexWrap: "nowrap",
                alignItems: "center",
                gap: 7,
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  paddingRight: 2,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "#06b6d4",
                    boxShadow: "0 0 0 2.5px rgba(6, 182, 212, 0.16)",
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontSize: "10.5px",
                    fontWeight: 700,
                    letterSpacing: "0.03em",
                    textTransform: "uppercase",
                    color: "#475569",
                  }}
                >
                  Paid-Date Activity
                </span>
              </div>

              {/* Disbursed Pill (Cyan) */}
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 10px 4px 5px",
                  borderRadius: 999,
                  background:
                    "linear-gradient(135deg, #ecfeff 0%, #cffafe 100%)",
                  border: "1px solid #a5f3fc",
                  boxShadow: "0 1px 2px rgba(8, 145, 178, 0.07)",
                  fontSize: "11.5px",
                  lineHeight: 1.2,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: 19,
                    height: 19,
                    borderRadius: "50%",
                    background: "#0891b2",
                    color: "#ffffff",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <FaMoneyBillWave size={10} />
                </span>
                <span style={{ color: "#155e75", fontWeight: 600 }}>
                  Disbursed:
                </span>
                <span
                  style={{
                    color: "#0e7490",
                    fontWeight: 800,
                    fontSize: "12px",
                  }}
                >
                  {formatINR(parsedData.totals.by_paid_amount)}
                </span>
              </div>

              {/* Beneficiaries Pill (Blue) */}
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 10px 4px 5px",
                  borderRadius: 999,
                  background:
                    "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
                  border: "1px solid #bfdbfe",
                  boxShadow: "0 1px 2px rgba(37, 99, 235, 0.06)",
                  fontSize: "11.5px",
                  lineHeight: 1.2,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: 19,
                    height: 19,
                    borderRadius: "50%",
                    background: "#2563eb",
                    color: "#ffffff",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <FiCheckCircle size={10.5} />
                </span>
                <span style={{ color: "#1d4ed8", fontWeight: 700 }}>
                  {formatCount(parsedData.totals.trainer_paid_count)} Trainers
                </span>
                <span style={{ color: "#93c5fd", fontWeight: 700 }}>•</span>
                <span style={{ color: "#1e40af", fontWeight: 700 }}>
                  {formatCount(parsedData.totals.customer_paid_count)} Customers
                </span>
              </div>
            </div>
          </div>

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
                  className={`accounts_details_subtab_btn ${uiSubTab === "courses" ? "active" : ""}`}
                  onClick={() => handleSubTabChange("courses")}
                >
                  <HiOutlineBookOpen size={15} />
                  <span>Course Breakdown</span>
                  <span className="accounts_details_count_pill">
                    {filteredCourses.length}
                  </span>
                </button>

                <button
                  type="button"
                  className={`accounts_details_subtab_btn ${uiSubTab === "trainers" ? "active" : ""}`}
                  onClick={() => handleSubTabChange("trainers")}
                >
                  <FiUsers size={14} />
                  <span>Trainer Ledger</span>
                  <span className="accounts_details_count_pill">
                    {filteredTrainers.length}
                  </span>
                </button>
              </div>

              <div className="accounts_details_toolbar_right">
                {(uiSubTab === "courses" || uiSubTab === "trainers") && (
                  <div
                    className="accounts_details_subtabs"
                    style={{ padding: 3 }}
                  >
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        (uiSubTab === "courses"
                          ? uiCourseViewMode
                          : uiTrainerViewMode) === "grouped"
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
                        (uiSubTab === "courses"
                          ? uiCourseViewMode
                          : uiTrainerViewMode) === "datewise"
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
                      : uiSubTab === "courses"
                        ? "Search course..."
                        : "Search trainer or course..."
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  allowClear
                  style={{
                    width: 240,
                    height: 34,
                    borderRadius: 8,
                    fontSize: 12.5,
                  }}
                />
              </div>
            </div>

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
                        (total, col) => total + (col.width || 120),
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
                            <span style={{ color: "#4f46e5" }}>
                              {formatINR(dailyFooterSums.total_master_amount)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            <span style={{ color: "#059669" }}>
                              {formatINR(dailyFooterSums.paid_amount)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <span style={{ color: "#dc2626" }}>
                              {formatINR(dailyFooterSums.balance_amount)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            <span style={{ color: "#0284c7" }}>
                              {formatINR(
                                dailyFooterSums.awaiting_finance_amount,
                              )}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            <span style={{ color: "#ea580c" }}>
                              {formatINR(dailyFooterSums.requested_amount)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={7} align="right">
                            <span style={{ color: "#7c3aed" }}>
                              {formatINR(dailyFooterSums.link_sent_amount)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={8} align="right">
                            {formatINR(dailyFooterSums.pay_per_head_amount)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={9} align="right">
                            {formatINR(dailyFooterSums.batch_amount)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={10} align="right">
                            <span style={{ color: "#d97706" }}>
                              {formatINR(
                                dailyFooterSums.classroom_total_amount,
                              )}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={11} align="right">
                            <span style={{ color: "#0284c7" }}>
                              {formatINR(dailyFooterSums.online_total_amount)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={12} align="center">
                            {formatCount(
                              dailyFooterSums.paid_total_trainer_count,
                            )}{" "}
                            /{" "}
                            {formatCount(
                              dailyFooterSums.not_paid_total_trainer_count,
                            )}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={13} align="center">
                            {formatCount(
                              dailyFooterSums.paid_total_customer_count,
                            )}{" "}
                            /{" "}
                            {formatCount(
                              dailyFooterSums.not_paid_total_customer_count,
                            )}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={14} align="right">
                            <span style={{ color: "#047857" }}>
                              {formatINR(dailyFooterSums.by_paid_amount)}
                            </span>
                          </Table.Summary.Cell>
                        </Table.Summary.Row>
                      </Table.Summary>
                    )}
                  />
                </div>
              )}

              {activeSubTab === "courses" &&
                (courseViewMode === "grouped" ? (
                  <div key="tab-cr-grouped" className="accounts_table_fade_in">
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={courseSummaryColumns}
                      dataSource={filteredCourses}
                      scroll={{
                        x: courseSummaryColumns.reduce(
                          (total, col) => total + (col.width || 120),
                          48,
                        ),
                      }}
                      limit={coursePagination.limit}
                      page_number={coursePagination.page}
                      totalPageNumber={filteredCourses.length}
                      pageSizeOptions={["10", "15", "30", "50"]}
                      showTotal={(total) => `Showing ${total} Courses`}
                      onPaginationChange={({ page, limit }) =>
                        setCoursePagination({ page, limit })
                      }
                      expandable={{
                        expandedRowRender: (record) => (
                          <CourseExpandedPanel
                            course={record}
                            dailySummary={parsedData.dailySummary}
                            totalCoursePayments={parsedData.totalCoursePayments}
                            isMonthWise={isMonthWise}
                          />
                        ),
                        expandIcon: ({ expanded, onExpand, record }) =>
                          renderExpandIcon({
                            expanded,
                            onExpand,
                            record,
                            hasChildren: parsedData.dailySummary.length > 0,
                          }),
                      }}
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} />
                            <Table.Summary.Cell index={1} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={2}>
                              ALL COURSES ({filteredCourses.length})
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={3} align="right">
                              <span style={{ color: "#4f46e5" }}>
                                {formatCount(
                                  filteredCourses.reduce(
                                    (s, c) => s + (c.payment_count || 0),
                                    0,
                                  ),
                                )}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={4} align="right">
                              <span style={{ color: "#059669" }}>
                                {formatCount(
                                  filteredCourses.reduce(
                                    (s, c) => s + (c.customer_count || 0),
                                    0,
                                  ),
                                )}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={5} align="right">
                              {parsedData.totalCoursePayments > 0
                                ? "100.0%"
                                : "0.0%"}
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ) : (
                  <div key="tab-cr-datewise" className="accounts_table_fade_in">
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={courseHorizontalColumns}
                      dataSource={filteredCourses}
                      scroll={{
                        x: courseHorizontalColumns.reduce(
                          (total, col) => total + (col.width || 110),
                          0,
                        ),
                      }}
                      limit={coursePagination.limit}
                      page_number={coursePagination.page}
                      totalPageNumber={filteredCourses.length}
                      pageSizeOptions={["10", "15", "30", "50"]}
                      showTotal={(total) =>
                        `Showing ${total} Courses × ${matrixDates.length} ${isMonthWise ? "Months" : "Dates"}`
                      }
                      onPaginationChange={({ page, limit }) =>
                        setCoursePagination({ page, limit })
                      }
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={1}>
                              ALL COURSES ({filteredCourses.length})
                            </Table.Summary.Cell>
                            {matrixDates.map((d, dIdx) => {
                              const colSum =
                                courseMatrixTotals.perDate[d.key] || 0;
                              return (
                                <Table.Summary.Cell
                                  key={`cr-sum-${d.key}`}
                                  index={2 + dIdx}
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
                              index={2 + matrixDates.length}
                              align="right"
                            >
                              <span style={{ color: "#4f46e5" }}>
                                {formatCount(courseMatrixTotals.grandTotal)}
                              </span>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ))}

              {activeSubTab === "trainers" &&
                (trainerViewMode === "grouped" ? (
                  <div key="tab-tr-grouped" className="accounts_table_fade_in">
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={trainerSummaryColumns}
                      dataSource={filteredTrainers}
                      scroll={{
                        x: trainerSummaryColumns.reduce(
                          (total, col) => total + (col.width || 120),
                          0,
                        ),
                      }}
                      limit={trainerPagination.limit}
                      page_number={trainerPagination.page}
                      totalPageNumber={filteredTrainers.length}
                      pageSizeOptions={["10", "15", "30", "50"]}
                      showTotal={(total) => `Showing ${total} Trainers`}
                      onPaginationChange={({ page, limit }) =>
                        setTrainerPagination({ page, limit })
                      }
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={1} colSpan={2}>
                              ALL TRAINERS ({filteredTrainers.length})
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={3} align="right">
                              {formatCount(
                                filteredTrainers.reduce(
                                  (s, t) => s + (t.payment_count || 0),
                                  0,
                                ),
                              )}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={4} align="right">
                              <span style={{ color: "#059669" }}>
                                {formatINR(
                                  filteredTrainers.reduce(
                                    (s, t) => s + (t.paid_amount || 0),
                                    0,
                                  ),
                                )}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={5} align="right">
                              {parsedData.totalTrainerPaid > 0
                                ? "100.0%"
                                : "0.0%"}
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ) : (
                  <div key="tab-tr-datewise" className="accounts_table_fade_in">
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={trainerHorizontalColumns}
                      dataSource={filteredTrainers}
                      scroll={{
                        x: trainerHorizontalColumns.reduce(
                          (total, col) => total + (col.width || 112),
                          0,
                        ),
                      }}
                      limit={trainerPagination.limit}
                      page_number={trainerPagination.page}
                      totalPageNumber={filteredTrainers.length}
                      pageSizeOptions={["10", "15", "30", "50"]}
                      showTotal={(total) =>
                        `Showing ${total} Trainers × ${matrixDates.length} ${isMonthWise ? "Months" : "Dates"}`
                      }
                      onPaginationChange={({ page, limit }) =>
                        setTrainerPagination({ page, limit })
                      }
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={1} colSpan={2}>
                              ALL TRAINERS ({filteredTrainers.length})
                            </Table.Summary.Cell>
                            {matrixDates.map((d, dIdx) => {
                              const colSum =
                                trainerMatrixTotals.perDate[d.key] || 0;
                              return (
                                <Table.Summary.Cell
                                  key={`tr-sum-${d.key}`}
                                  index={3 + dIdx}
                                  align="right"
                                >
                                  <span
                                    style={{
                                      color: colSum > 0 ? "#059669" : "#94a3b8",
                                    }}
                                  >
                                    {colSum > 0 ? formatINR(colSum) : "–"}
                                  </span>
                                </Table.Summary.Cell>
                              );
                            })}
                            <Table.Summary.Cell
                              index={3 + matrixDates.length}
                              align="right"
                            >
                              <span style={{ color: "#059669" }}>
                                {formatINR(trainerMatrixTotals.grandTotal)}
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

          {/* 4.2 Payout Pipeline & Mode Breakdown */}
          <div className="presales_section_header" style={{ marginTop: 22 }}>
            <h2 className="presales_section_title">
              <FiLayers style={{ color: "#6366f1" }} size={17} /> Payout
              Pipeline & Mode Breakdown —{" "}
              {pipelineViewMode === "grouped"
                ? "Summary"
                : isMonthWise
                  ? "Month-Wise"
                  : "Date-Wise"}
            </h2>
            <span className="presales_section_title_badge">
              Stages, Models & Delivery Analytics
            </span>
          </div>

          {(() => {
            const isModesActive = pipelineTab === "modes";
            const activeDataset = isModesActive
              ? parsedData.modesBreakdown
              : parsedData.stagesBreakdown;
            const activeRecords = activeDataset.items || [];
            const activeGrandTotal = activeDataset.grandAmount || 0;
            const activePeriodTotals = activeDataset.periodTotals || {};
            const leftFixedColSpan = isModesActive ? 4 : 3;
            const datesCount = (parsedData.dailySummary || []).length;

            let overallPeakAmt = 0;
            let overallPeakLabel = "—";
            (parsedData.dailySummary || []).forEach((d) => {
              const pVal = toSafeAmount(activePeriodTotals?.[d.key]);
              if (pVal > overallPeakAmt) {
                overallPeakAmt = pVal;
                overallPeakLabel = d.shortDate || d.displayDate || "—";
              }
            });

            const buildHorizontalCols = () => {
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
                  title: isModesActive ? "Model / Mode" : "Payout Stage",
                  dataIndex: "name",
                  key: "name",
                  width: 195,
                  fixed: "left",
                  render: (text, record) => (
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          backgroundColor: record.color || "#4f46e5",
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontWeight: 700, color: "#0f172a" }}>
                        {text}
                      </span>
                    </div>
                  ),
                },
              ];

              if (isModesActive) {
                fixedLeft.push({
                  title: "Type",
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
                        record.amount > 0
                          ? record.color || "#4f46e5"
                          : "#94a3b8",
                      background:
                        record.amount > 0
                          ? `${record.color || "#4f46e5"}14`
                          : "#f8fafc",
                      padding: "2px 7px",
                      borderRadius: 999,
                    }}
                  >
                    {val}%
                  </span>
                ),
              });

              const dateCols = (parsedData.dailySummary || []).map((d) => ({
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
                key: `tp-dt-${d.key}`,
                width: 118,
                align: "right",
                render: (_, record) => {
                  const val = record.dailyMap?.[d.key]?.amount || 0;
                  if (val === 0) return EMPTY_MATRIX_CELL;
                  return (
                    <span
                      style={{
                        fontWeight: 700,
                        color: record.color || "#4f46e5",
                      }}
                    >
                      {formatINR(val)}
                    </span>
                  );
                },
              }));

              return [
                ...fixedLeft,
                ...dateCols,
                {
                  title: "TOTAL",
                  dataIndex: "amount",
                  key: "total",
                  width: 132,
                  align: "right",
                  fixed: "right",
                  sorter: (a, b) => (a.amount || 0) - (b.amount || 0),
                  render: (val, record) => (
                    <span
                      style={{
                        fontWeight: 800,
                        color: val > 0 ? record.color || "#4f46e5" : "#94a3b8",
                      }}
                    >
                      {formatINR(val)}
                    </span>
                  ),
                },
              ];
            };

            const summaryRows = activeRecords.map((rec) => {
              let activePeriods = 0;
              let peakAmount = 0;
              let peakLabel = "—";
              (parsedData.dailySummary || []).forEach((d) => {
                const val = toSafeAmount(rec.dailyMap?.[d.key]?.amount);
                if (val > 0) {
                  activePeriods += 1;
                  if (val > peakAmount) {
                    peakAmount = val;
                    peakLabel = d.shortDate || d.displayDate || "—";
                  }
                }
              });
              const amt = toSafeAmount(rec.amount);
              return {
                ...rec,
                activePeriods,
                totalPeriods: datesCount,
                avgAmount: datesCount > 0 ? amt / datesCount : 0,
                peakAmount,
                peakLabel,
              };
            });

            const buildSummaryCols = () => {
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
                  title: isModesActive ? "Model / Mode" : "Payout Stage",
                  dataIndex: "name",
                  key: "name",
                  width: 215,
                  fixed: "left",
                  render: (text, record) => (
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          backgroundColor: record.color || "#4f46e5",
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontWeight: 700, color: "#0f172a" }}>
                        {text}
                      </span>
                    </div>
                  ),
                },
              ];

              if (isModesActive) {
                cols.push({
                  title: "Type",
                  dataIndex: "parent",
                  key: "parent",
                  width: 115,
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
                  title: "Count",
                  dataIndex: "count",
                  key: "count",
                  width: 105,
                  align: "center",
                  sorter: (a, b) => (a.count || 0) - (b.count || 0),
                  render: (val) => (
                    <span
                      style={{
                        fontWeight: 700,
                        color: val > 0 ? "#0f172a" : "#94a3b8",
                      }}
                    >
                      {formatCount(val)}
                    </span>
                  ),
                },
                {
                  title: "Share",
                  dataIndex: "share",
                  key: "share",
                  width: 105,
                  align: "center",
                  sorter: (a, b) => (a.amount || 0) - (b.amount || 0),
                  render: (val, record) => {
                    const accent = record.color || "#4f46e5";
                    return (
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          color: record.amount > 0 ? accent : "#94a3b8",
                          background:
                            record.amount > 0 ? `${accent}14` : "#f8fafc",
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
                  width: 125,
                  align: "center",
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
                  dataIndex: "avgAmount",
                  key: "avgAmount",
                  width: 140,
                  align: "right",
                  render: (val) => (
                    <span
                      style={{
                        fontWeight: 600,
                        color: val > 0 ? "#475569" : "#94a3b8",
                      }}
                    >
                      {formatINR(val)}
                    </span>
                  ),
                },
                {
                  title: isMonthWise ? "Peak Month" : "Peak Day",
                  dataIndex: "peakAmount",
                  key: "peakAmount",
                  width: 165,
                  align: "right",
                  render: (val, record) =>
                    val > 0 ? (
                      <div>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>
                          {formatINR(val)}
                        </div>
                        <div style={{ fontSize: "10.5px", color: "#64748b" }}>
                          {record.peakLabel}
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: "#94a3b8" }}>₹0</span>
                    ),
                },
                {
                  title: "TOTAL",
                  dataIndex: "amount",
                  key: "total",
                  width: 155,
                  align: "right",
                  fixed: "right",
                  sorter: (a, b) => (a.amount || 0) - (b.amount || 0),
                  render: (val, record) => (
                    <span
                      style={{
                        fontWeight: 800,
                        color: val > 0 ? record.color || "#4f46e5" : "#94a3b8",
                      }}
                    >
                      {formatINR(val)}
                    </span>
                  ),
                },
              );

              return cols;
            };

            const horizontalCols = buildHorizontalCols();
            const summaryCols = buildSummaryCols();

            return (
              <div className="accounts_details_ledger_card">
                <div
                  className="accounts_details_toolbar"
                  style={{ justifyContent: "space-between" }}
                >
                  <div className="accounts_details_subtabs">
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${pipelineTab === "stages" ? "active" : ""}`}
                      onClick={() => setPipelineTab("stages")}
                    >
                      <FiCheckCircle size={14} />
                      <span>Payout Stages</span>
                      <span className="accounts_details_count_pill">
                        {parsedData.stagesBreakdown.activeCount} /{" "}
                        {parsedData.stagesBreakdown.items.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${pipelineTab === "modes" ? "active" : ""}`}
                      onClick={() => setPipelineTab("modes")}
                    >
                      <FiLayers size={14} />
                      <span>Models & Delivery Modes</span>
                      <span className="accounts_details_count_pill">
                        {parsedData.modesBreakdown.activeCount} /{" "}
                        {parsedData.modesBreakdown.items.length}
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
                        className={`accounts_details_subtab_btn ${pipelineViewMode === "grouped" ? "active" : ""}`}
                        style={{ padding: "4px 12px", fontSize: "12px" }}
                        onClick={() => setPipelineViewMode("grouped")}
                      >
                        Summary
                      </button>
                      <button
                        type="button"
                        className={`accounts_details_subtab_btn ${pipelineViewMode === "datewise" ? "active" : ""}`}
                        style={{ padding: "4px 12px", fontSize: "12px" }}
                        onClick={() => setPipelineViewMode("datewise")}
                      >
                        {isMonthWise ? "Month-Wise" : "Date-Wise"}
                      </button>
                    </div>
                  </div>
                </div>

                {pipelineViewMode === "datewise" ? (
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
                        (total, col) => total + (col.width || 118),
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
                            {isModesActive ? "Categories" : "Stages"})
                          </Table.Summary.Cell>
                          {(parsedData.dailySummary || []).map((d, dIdx) => {
                            const colSum = activePeriodTotals?.[d.key] || 0;
                            return (
                              <Table.Summary.Cell
                                key={`tp-tot-${d.key}`}
                                index={leftFixedColSpan + dIdx}
                                align="right"
                              >
                                <span
                                  style={{
                                    color: colSum > 0 ? "#4f46e5" : "#94a3b8",
                                  }}
                                >
                                  {colSum > 0 ? formatINR(colSum) : "–"}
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
                            <span style={{ fontWeight: 800, color: "#4f46e5" }}>
                              {formatINR(activeGrandTotal)}
                            </span>
                          </Table.Summary.Cell>
                        </Table.Summary.Row>
                      </Table.Summary>
                    )}
                  />
                ) : (
                  <div
                    key={`tp-summary-${pipelineTab}`}
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      disableLocalPagination={true}
                      floatingScrollOnPageScroll={true}
                      columns={summaryCols}
                      dataSource={summaryRows}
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
                          renderExpandIcon({
                            expanded,
                            onExpand,
                            record,
                            hasChildren: datesCount > 0,
                          }),
                        expandedRowRender: (record) => (
                          <BreakdownExpandedPanel
                            record={record}
                            dailySummary={parsedData.dailySummary}
                            periodTotals={activePeriodTotals}
                            isMonthWise={isMonthWise}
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
                              colSpan={isModesActive ? 2 : 1}
                            >
                              ALL {isModesActive ? "CATEGORIES" : "STAGES"} (
                              {summaryRows.length})
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isModesActive ? 4 : 3}
                              align="center"
                            >
                              {formatCount(activeDataset.grandCount)}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isModesActive ? 5 : 4}
                              align="center"
                            >
                              {activeGrandTotal > 0 ? "100.0%" : "0.0%"}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isModesActive ? 6 : 5}
                              align="center"
                            >
                              {datesCount} {isMonthWise ? "Months" : "Days"}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isModesActive ? 7 : 6}
                              align="right"
                            >
                              {formatINR(
                                datesCount > 0
                                  ? activeGrandTotal / datesCount
                                  : 0,
                              )}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isModesActive ? 8 : 7}
                              align="right"
                            >
                              {overallPeakAmt > 0 ? (
                                <div>
                                  <div style={{ fontWeight: 700 }}>
                                    {formatINR(overallPeakAmt)}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "10px",
                                      color: "#64748b",
                                    }}
                                  >
                                    {overallPeakLabel}
                                  </div>
                                </div>
                              ) : (
                                "₹0"
                              )}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isModesActive ? 9 : 8}
                              align="right"
                            >
                              <span
                                style={{ fontWeight: 800, color: "#4f46e5" }}
                              >
                                {formatINR(activeGrandTotal)}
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

      {/* 5. Off-Screen Tabular PDF Export Pages (Matches AccountsDetailsReport) */}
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
              ? matchedRegionObj?.name || matchedRegionObj?.region_name || "All"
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
              ? matchedBranchObj?.name || matchedBranchObj?.branch_name || "All"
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
                    Granularity: {isMonthWise ? "Month-Wise" : "Date-Wise"}
                  </div>
                  <div
                    style={{ fontSize: 10, color: "#64748b", marginTop: "2px" }}
                  >
                    Region: {pdfRegionLabel} &bull; Branch: {pdfBranchLabel}
                  </div>
                </div>
              </div>
            );

            const pdfPages = [];

            // SECTION 1: Executive Overview KPIs + Date-Wise / Month-Wise Ledger
            const dailyList = parsedData.dailySummary || [];
            const pdfDailySums = dailyList.reduce(
              (acc, d) => {
                acc.total_master_amount += d.total_master_amount || 0;
                acc.total_master_count += d.total_master_count || 0;
                acc.paid_amount += d.paid_amount || 0;
                acc.paid_count += d.paid_count || 0;
                acc.balance_amount += d.balance_amount || 0;
                acc.balance_count += d.balance_count || 0;
                acc.awaiting_finance_amount += d.awaiting_finance_amount || 0;
                acc.requested_amount += d.requested_amount || 0;
                acc.link_sent_amount += d.link_sent_amount || 0;
                acc.pay_per_head_amount += d.pay_per_head_amount || 0;
                acc.batch_amount += d.batch_amount || 0;
                acc.classroom_total_amount += d.classroom_total_amount || 0;
                acc.online_total_amount += d.online_total_amount || 0;
                acc.paid_total_trainer_count += d.paid_total_trainer_count || 0;
                acc.not_paid_total_trainer_count +=
                  d.not_paid_total_trainer_count || 0;
                acc.paid_total_customer_count +=
                  d.paid_total_customer_count || 0;
                acc.not_paid_total_customer_count +=
                  d.not_paid_total_customer_count || 0;
                acc.by_paid_amount += d.by_paid_amount || 0;
                return acc;
              },
              {
                total_master_amount: 0,
                total_master_count: 0,
                paid_amount: 0,
                paid_count: 0,
                balance_amount: 0,
                balance_count: 0,
                awaiting_finance_amount: 0,
                requested_amount: 0,
                link_sent_amount: 0,
                pay_per_head_amount: 0,
                batch_amount: 0,
                classroom_total_amount: 0,
                online_total_amount: 0,
                paid_total_trainer_count: 0,
                not_paid_total_trainer_count: 0,
                paid_total_customer_count: 0,
                not_paid_total_customer_count: 0,
                by_paid_amount: 0,
              },
            );
            const getDailyRowHeight = (d) => {
              const hasSubLine =
                d.total_master_count > 0 ||
                d.paid_count > 0 ||
                d.balance_count > 0 ||
                d.awaiting_finance_count > 0 ||
                d.requested_count > 0 ||
                d.link_sent_count > 0 ||
                d.classroom_customer_count > 0 ||
                d.online_customer_count > 0 ||
                d.trainer_paid_count > 0 ||
                d.customer_paid_count > 0;
              return hasSubLine ? 27 : 19;
            };
            const dailyChunks = [];
            let curDailyChunk = [];
            let curDailyHeight = 0;
            dailyList.forEach((row) => {
              const rowH = getDailyRowHeight(row);
              const budget = dailyChunks.length === 0 ? 790 : 905;
              if (curDailyChunk.length > 0 && curDailyHeight + rowH > budget) {
                dailyChunks.push(curDailyChunk);
                curDailyChunk = [row];
                curDailyHeight = rowH;
              } else {
                curDailyChunk.push(row);
                curDailyHeight += rowH;
              }
            });
            if (curDailyChunk.length > 0 || dailyChunks.length === 0) {
              dailyChunks.push(curDailyChunk);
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
                                TRAINER PAYMENTS DETAILED REPORT
                              </h2>
                              <div
                                style={{
                                  fontSize: 10.5,
                                  color: "#64748b",
                                  marginTop: 1,
                                }}
                              >
                                {isMonthWise
                                  ? "Month-Wise Payout Audit Ledger"
                                  : "Date-Wise Payout Audit Ledger"}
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
                              Granularity:{" "}
                              {isMonthWise ? "Month-Wise" : "Date-Wise"}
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
                            marginBottom: 8,
                          }}
                        >
                          {[
                            {
                              label: "TOTAL CLAIMED",
                              val: formatINR(
                                parsedData.totals.total_master_amount,
                              ),
                              sub: `${formatCount(parsedData.totals.total_master_count)} Claims`,
                              color: "#4f46e5",
                              bg: "#f5f3ff",
                            },
                            {
                              label: "TOTAL PAID",
                              val: formatINR(parsedData.totals.paid_amount),
                              sub: `${parsedData.totals.realization_rate}% Realized • ${formatCount(parsedData.totals.paid_count)} Paid`,
                              color: "#059669",
                              bg: "#ecfdf5",
                            },
                            {
                              label: "BALANCE PENDING",
                              val: formatINR(parsedData.totals.balance_amount),
                              sub: `${parsedData.totals.balance_rate}% Pending • ${formatCount(parsedData.totals.balance_count)} Claims`,
                              color: "#dc2626",
                              bg: "#fef2f2",
                            },
                            {
                              label: "CLASS / ONLINE",
                              val: `${formatINR(parsedData.totals.classroom_total_amount)}`,
                              sub: `Online: ${formatINR(parsedData.totals.online_total_amount)} (${parsedData.totals.classroom_share}% / ${parsedData.totals.online_share}%)`,
                              color: "#0284c7",
                              bg: "#e0f2fe",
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
                                  fontSize: 7.5,
                                  fontWeight: 700,
                                  color: "#475569",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {k.label}
                              </div>
                              <div
                                style={{
                                  fontSize: 12,
                                  fontWeight: 800,
                                  color: k.color,
                                  marginTop: 2,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {k.val}
                              </div>
                              <div style={{ fontSize: 8, color: "#64748b" }}>
                                {k.sub}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* PDF Bill-Raised Reach vs Paid-Date Activity Strip */}
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                            padding: "5px 9px",
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            borderRadius: 6,
                            marginBottom: 10,
                            fontSize: 8,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <strong
                              style={{
                                color: "#334155",
                                textTransform: "uppercase",
                                fontSize: 7.5,
                              }}
                            >
                              Bill-Raised Reach:
                            </strong>
                            <span
                              style={{
                                background: "#dcfce7",
                                color: "#15803d",
                                border: "1px solid #bbf7d0",
                                borderRadius: 999,
                                padding: "2px 7px",
                                fontWeight: 700,
                              }}
                            >
                              Trainers:{" "}
                              {formatCount(
                                parsedData.totals.paid_total_trainer_count,
                              )}{" "}
                              Paid /{" "}
                              {formatCount(
                                parsedData.totals.not_paid_total_trainer_count,
                              )}{" "}
                              Pending
                            </span>
                            <span
                              style={{
                                background: "#f3e8ff",
                                color: "#6d28d9",
                                border: "1px solid #e9d5ff",
                                borderRadius: 999,
                                padding: "2px 7px",
                                fontWeight: 700,
                              }}
                            >
                              Customers:{" "}
                              {formatCount(
                                parsedData.totals.paid_total_customer_count,
                              )}{" "}
                              Paid /{" "}
                              {formatCount(
                                parsedData.totals.not_paid_total_customer_count,
                              )}{" "}
                              Pending
                            </span>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <strong
                              style={{
                                color: "#334155",
                                textTransform: "uppercase",
                                fontSize: 7.5,
                              }}
                            >
                              Paid-Date Activity:
                            </strong>
                            <span
                              style={{
                                background: "#cffafe",
                                color: "#0e7490",
                                border: "1px solid #a5f3fc",
                                borderRadius: 999,
                                padding: "2px 7px",
                                fontWeight: 800,
                              }}
                            >
                              Disbursed:{" "}
                              {formatINR(parsedData.totals.by_paid_amount)}
                            </span>
                            <span
                              style={{
                                background: "#dbeafe",
                                color: "#1d4ed8",
                                border: "1px solid #bfdbfe",
                                borderRadius: 999,
                                padding: "2px 7px",
                                fontWeight: 700,
                              }}
                            >
                              {formatCount(
                                parsedData.totals.trainer_paid_count,
                              )}{" "}
                              Trainers •{" "}
                              {formatCount(
                                parsedData.totals.customer_paid_count,
                              )}{" "}
                              Customers
                            </span>
                          </div>
                        </div>
                      </>
                    ) : (
                      renderPdfSectionHeader(
                        `${isMonthWise ? "MONTH-WISE" : "DATE-WISE"} PAYOUT AUDIT LEDGER (${dIdx + 1}/${dailyChunks.length})`,
                        `${dailyList.length} ${isMonthWise ? "Months" : "Days"} Breakdown — Continued`,
                        "#4f46e5",
                      )
                    )}

                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 7.5,
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#1e1b4b", color: "#ffffff" }}>
                          <th style={{ padding: "5px 3px", textAlign: "left" }}>
                            {isMonthWise ? "Month" : "Date"}
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Claimed
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Paid
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Balance
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Ready Pay
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Requested
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Link Sent
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            PPH
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Batch
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Classroom
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Online
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "center" }}
                          >
                            Trainers (P/P)
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "center" }}
                          >
                            Customers (P/P)
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Paid Date
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {dChunk.map((d, idx) => (
                          <tr
                            key={d.key || idx}
                            style={{
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            <td
                              style={{
                                padding: "4px 3px",
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                              }}
                            >
                              {d.displayDate}
                              {d.weekday ? (
                                <span
                                  style={{
                                    marginLeft: 3,
                                    fontSize: 6.5,
                                    color: "#64748b",
                                    fontWeight: 600,
                                  }}
                                >
                                  ({d.weekday})
                                </span>
                              ) : null}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              <div
                                style={{ color: "#4f46e5", fontWeight: 700 }}
                              >
                                {formatINR(d.total_master_amount)}
                              </div>
                              {d.total_master_count > 0 && (
                                <div
                                  style={{ fontSize: 6.5, color: "#64748b" }}
                                >
                                  {formatCount(d.total_master_count)} claims
                                </div>
                              )}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              <div
                                style={{
                                  color:
                                    d.paid_amount > 0 ? "#059669" : "#94a3b8",
                                  fontWeight: 700,
                                }}
                              >
                                {formatINR(d.paid_amount)}
                              </div>
                              {d.paid_count > 0 && (
                                <div
                                  style={{ fontSize: 6.5, color: "#64748b" }}
                                >
                                  {formatCount(d.paid_count)} paid
                                </div>
                              )}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              <div
                                style={{
                                  color:
                                    d.balance_amount > 0
                                      ? "#dc2626"
                                      : "#94a3b8",
                                  fontWeight: 700,
                                }}
                              >
                                {formatINR(d.balance_amount)}
                              </div>
                              {d.balance_count > 0 && (
                                <div
                                  style={{ fontSize: 6.5, color: "#64748b" }}
                                >
                                  {formatCount(d.balance_count)} pending
                                </div>
                              )}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              <div
                                style={{
                                  color:
                                    d.awaiting_finance_amount > 0
                                      ? "#0284c7"
                                      : "#94a3b8",
                                  fontWeight: 600,
                                }}
                              >
                                {formatINR(d.awaiting_finance_amount)}
                              </div>
                              {d.awaiting_finance_count > 0 && (
                                <div
                                  style={{ fontSize: 6.5, color: "#64748b" }}
                                >
                                  {formatCount(d.awaiting_finance_count)}{" "}
                                  finance
                                </div>
                              )}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              <div
                                style={{
                                  color:
                                    d.requested_amount > 0
                                      ? "#ea580c"
                                      : "#94a3b8",
                                  fontWeight: 600,
                                }}
                              >
                                {formatINR(d.requested_amount)}
                              </div>
                              {d.requested_count > 0 && (
                                <div
                                  style={{ fontSize: 6.5, color: "#64748b" }}
                                >
                                  {formatCount(d.requested_count)} req
                                </div>
                              )}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              <div
                                style={{
                                  color:
                                    d.link_sent_amount > 0
                                      ? "#7c3aed"
                                      : "#94a3b8",
                                  fontWeight: 600,
                                }}
                              >
                                {formatINR(d.link_sent_amount)}
                              </div>
                              {d.link_sent_count > 0 && (
                                <div
                                  style={{ fontSize: 6.5, color: "#64748b" }}
                                >
                                  {formatCount(d.link_sent_count)} sent
                                </div>
                              )}
                            </td>
                            <td
                              style={{
                                padding: "4px 3px",
                                textAlign: "right",
                                fontWeight: 600,
                                color:
                                  d.pay_per_head_amount > 0
                                    ? "#334155"
                                    : "#94a3b8",
                              }}
                            >
                              {formatINR(d.pay_per_head_amount)}
                            </td>
                            <td
                              style={{
                                padding: "4px 3px",
                                textAlign: "right",
                                fontWeight: 600,
                                color:
                                  d.batch_amount > 0 ? "#334155" : "#94a3b8",
                              }}
                            >
                              {formatINR(d.batch_amount)}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              <div
                                style={{
                                  color:
                                    d.classroom_total_amount > 0
                                      ? "#d97706"
                                      : "#94a3b8",
                                  fontWeight: 600,
                                }}
                              >
                                {formatINR(d.classroom_total_amount)}
                              </div>
                              {d.classroom_customer_count > 0 && (
                                <div
                                  style={{ fontSize: 6.5, color: "#64748b" }}
                                >
                                  {formatCount(d.classroom_customer_count)}{" "}
                                  learners
                                </div>
                              )}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              <div
                                style={{
                                  color:
                                    d.online_total_amount > 0
                                      ? "#0284c7"
                                      : "#94a3b8",
                                  fontWeight: 600,
                                }}
                              >
                                {formatINR(d.online_total_amount)}
                              </div>
                              {d.online_customer_count > 0 && (
                                <div
                                  style={{ fontSize: 6.5, color: "#64748b" }}
                                >
                                  {formatCount(d.online_customer_count)}{" "}
                                  learners
                                </div>
                              )}
                            </td>
                            <td
                              style={{
                                padding: "4px 3px",
                                textAlign: "center",
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                              }}
                            >
                              <span style={{ color: "#059669" }}>
                                {formatCount(d.paid_total_trainer_count)}
                              </span>{" "}
                              /{" "}
                              <span style={{ color: "#dc2626" }}>
                                {formatCount(d.not_paid_total_trainer_count)}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "4px 3px",
                                textAlign: "center",
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                              }}
                            >
                              <span style={{ color: "#059669" }}>
                                {formatCount(d.paid_total_customer_count)}
                              </span>{" "}
                              /{" "}
                              <span style={{ color: "#dc2626" }}>
                                {formatCount(d.not_paid_total_customer_count)}
                              </span>
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              <div
                                style={{
                                  color:
                                    d.by_paid_amount > 0
                                      ? "#047857"
                                      : "#94a3b8",
                                  fontWeight: 700,
                                }}
                              >
                                {formatINR(d.by_paid_amount)}
                              </div>
                              {(d.trainer_paid_count > 0 ||
                                d.customer_paid_count > 0) && (
                                <div
                                  style={{ fontSize: 6.5, color: "#64748b" }}
                                >
                                  {formatCount(d.trainer_paid_count)} Tr •{" "}
                                  {formatCount(d.customer_paid_count)} Cust
                                </div>
                              )}
                            </td>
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
                              style={{ padding: "5px 3px", color: "#1e1b4b" }}
                            >
                              GRAND TOTAL
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatINR(pdfDailySums.total_master_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatINR(pdfDailySums.paid_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#dc2626",
                              }}
                            >
                              {formatINR(pdfDailySums.balance_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatINR(pdfDailySums.awaiting_finance_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#ea580c",
                              }}
                            >
                              {formatINR(pdfDailySums.requested_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#7c3aed",
                              }}
                            >
                              {formatINR(pdfDailySums.link_sent_amount)}
                            </td>
                            <td
                              style={{ padding: "5px 3px", textAlign: "right" }}
                            >
                              {formatINR(pdfDailySums.pay_per_head_amount)}
                            </td>
                            <td
                              style={{ padding: "5px 3px", textAlign: "right" }}
                            >
                              {formatINR(pdfDailySums.batch_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#d97706",
                              }}
                            >
                              {formatINR(pdfDailySums.classroom_total_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatINR(pdfDailySums.online_total_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "center",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {formatCount(
                                pdfDailySums.paid_total_trainer_count,
                              )}{" "}
                              /{" "}
                              {formatCount(
                                pdfDailySums.not_paid_total_trainer_count,
                              )}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "center",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {formatCount(
                                pdfDailySums.paid_total_customer_count,
                              )}{" "}
                              /{" "}
                              {formatCount(
                                pdfDailySums.not_paid_total_customer_count,
                              )}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#047857",
                              }}
                            >
                              {formatINR(pdfDailySums.by_paid_amount)}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // SECTION 2: Course Breakdown Summary
            const courseList = parsedData.allCourses || [];
            const courseChunks = chunkArray(courseList, 36);
            courseChunks.forEach((cChunk, cIdx) => {
              const isLastCourse = cIdx === courseChunks.length - 1;
              pdfPages.push(
                <div
                  key={`pdf-course-sum-${cIdx}`}
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {renderPdfSectionHeader(
                      `COURSE PAYMENT BREAKDOWN — SUMMARY${
                        courseChunks.length > 1
                          ? ` (${cIdx + 1}/${courseChunks.length})`
                          : ""
                      }`,
                      `${courseList.length} Courses Consolidated Totals`,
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
                          <th
                            style={{
                              padding: "6px",
                              textAlign: "center",
                              width: "44px",
                            }}
                          >
                            #
                          </th>
                          <th style={{ padding: "6px", textAlign: "left" }}>
                            Course Name
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Payments
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Students Trained
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Share %
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {cChunk.length === 0 ? (
                          <tr>
                            <td
                              colSpan={5}
                              style={{
                                padding: "12px",
                                textAlign: "center",
                                color: "#94a3b8",
                              }}
                            >
                              No course records available
                            </td>
                          </tr>
                        ) : (
                          cChunk.map((c, idx) => {
                            const pct =
                              parsedData.totalCoursePayments > 0
                                ? (
                                    (c.payment_count /
                                      parsedData.totalCoursePayments) *
                                    100
                                  ).toFixed(1)
                                : "0.0";
                            return (
                              <tr
                                key={c.key || idx}
                                style={{
                                  background:
                                    idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                  borderBottom: "1px solid #e2e8f0",
                                }}
                              >
                                <td
                                  style={{
                                    padding: "5px 6px",
                                    textAlign: "center",
                                    color: "#64748b",
                                  }}
                                >
                                  {cIdx * 36 + idx + 1}
                                </td>
                                <td
                                  style={{
                                    padding: "5px 6px",
                                    fontWeight: 700,
                                  }}
                                >
                                  {c.course_name}
                                </td>
                                <td
                                  style={{
                                    padding: "5px 6px",
                                    textAlign: "right",
                                    color: "#4f46e5",
                                    fontWeight: 700,
                                  }}
                                >
                                  {formatCount(c.payment_count)}
                                </td>
                                <td
                                  style={{
                                    padding: "5px 6px",
                                    textAlign: "right",
                                    color: "#059669",
                                    fontWeight: 600,
                                  }}
                                >
                                  {formatCount(c.customer_count)}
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
                          })
                        )}

                        {isLastCourse && (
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
                              GRAND TOTAL ({courseList.length} Courses)
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(parsedData.totalCoursePayments)}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(
                                courseList.reduce(
                                  (s, c) => s + (c.customer_count || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td style={{ padding: "6px", textAlign: "right" }}>
                              {parsedData.totalCoursePayments > 0
                                ? "100.0%"
                                : "0.0%"}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // SECTION 3: Trainer Ledger — Summary
            const trainerList = parsedData.allTrainers || [];
            const totalTrainerPayments = trainerList.reduce(
              (s, t) => s + (t.payment_count || 0),
              0,
            );
            const trainerChunks = chunkArray(trainerList, 36);
            trainerChunks.forEach((tChunk, tIdx) => {
              const isLastTrainerChunk = tIdx === trainerChunks.length - 1;
              pdfPages.push(
                <div
                  key={`pdf-trainer-sum-${tIdx}`}
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {renderPdfSectionHeader(
                      `TRAINER PAYOUT LEDGER — SUMMARY${
                        trainerChunks.length > 1
                          ? ` (${tIdx + 1}/${trainerChunks.length})`
                          : ""
                      }`,
                      `${trainerList.length} Trainers Consolidated Payouts`,
                      "#059669",
                    )}
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 9.5,
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#065f46", color: "#ffffff" }}>
                          <th
                            style={{
                              padding: "6px",
                              textAlign: "center",
                              width: "40px",
                            }}
                          >
                            #
                          </th>
                          <th style={{ padding: "6px", textAlign: "left" }}>
                            Trainer Name
                          </th>
                          <th style={{ padding: "6px", textAlign: "left" }}>
                            Course
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Payments
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Paid Amount
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Share %
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {tChunk.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              style={{
                                padding: "12px",
                                textAlign: "center",
                                color: "#94a3b8",
                              }}
                            >
                              No trainer payout records available
                            </td>
                          </tr>
                        ) : (
                          tChunk.map((t, idx) => {
                            const pct =
                              parsedData.totalTrainerPaid > 0
                                ? (
                                    (t.paid_amount /
                                      parsedData.totalTrainerPaid) *
                                    100
                                  ).toFixed(1)
                                : "0.0";
                            return (
                              <tr
                                key={t.key || idx}
                                style={{
                                  background:
                                    idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                  borderBottom: "1px solid #e2e8f0",
                                }}
                              >
                                <td
                                  style={{
                                    padding: "5px 6px",
                                    textAlign: "center",
                                    color: "#64748b",
                                  }}
                                >
                                  {tIdx * 36 + idx + 1}
                                </td>
                                <td
                                  style={{
                                    padding: "5px 6px",
                                    fontWeight: 700,
                                  }}
                                >
                                  {t.trainer_name}
                                </td>
                                <td
                                  style={{
                                    padding: "5px 6px",
                                    color: "#475569",
                                  }}
                                >
                                  {t.course_name}
                                </td>
                                <td
                                  style={{
                                    padding: "5px 6px",
                                    textAlign: "right",
                                    fontWeight: 600,
                                  }}
                                >
                                  {formatCount(t.payment_count)}
                                </td>
                                <td
                                  style={{
                                    padding: "5px 6px",
                                    textAlign: "right",
                                    color: "#059669",
                                    fontWeight: 700,
                                  }}
                                >
                                  {formatINR(t.paid_amount)}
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
                          })
                        )}

                        {isLastTrainerChunk && (
                          <tr
                            style={{
                              background: "#ecfdf5",
                              borderTop: "2px solid #059669",
                              fontWeight: 800,
                            }}
                          >
                            <td
                              colSpan={3}
                              style={{ padding: "6px", color: "#064e3b" }}
                            >
                              GRAND TOTAL ({trainerList.length} Trainers)
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#334155",
                              }}
                            >
                              {formatCount(totalTrainerPayments)}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatINR(parsedData.totalTrainerPaid)}
                            </td>
                            <td style={{ padding: "6px", textAlign: "right" }}>
                              {parsedData.totalTrainerPaid > 0
                                ? "100.0%"
                                : "0.0%"}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // SECTION 4: Trainer Ledger — Date-Wise / Month-Wise Matrix
            const trainerDateBlocks = isMonthWise
              ? chunkArray(matrixDates, 7)
              : groupDatesSundayToSaturday(matrixDates, 7);
            if (trainerList.length > 0 && matrixDates.length > 0) {
              const trainerRowChunks = chunkArray(trainerList, 28);
              trainerDateBlocks.forEach((dBlock, dBlockIdx) => {
                const firstLabel =
                  dBlock[0]?.shortDate || dBlock[0]?.displayDate || "";
                const lastLabel =
                  dBlock[dBlock.length - 1]?.shortDate ||
                  dBlock[dBlock.length - 1]?.displayDate ||
                  firstLabel;
                const dRangeLabel = `${firstLabel}${dBlock.length > 1 ? ` to ${lastLabel}` : ""}`;

                trainerRowChunks.forEach((tChunk, tChunkIdx) => {
                  const isLastTrainerMatrixChunk =
                    tChunkIdx === trainerRowChunks.length - 1;
                  const blockTotalAllTrainers = dBlock.reduce(
                    (sum, d) =>
                      sum +
                      trainerList.reduce(
                        (s, t) =>
                          s + toSafeAmount(t.dailyMap?.[d.key]?.paid_amount),
                        0,
                      ),
                    0,
                  );
                  pdfPages.push(
                    <div
                      key={`pdf-trainer-dw-${dBlockIdx}-${tChunkIdx}`}
                      className="accounts_pdf_page"
                      style={PDF_PAGE_STYLE}
                    >
                      <div>
                        {renderPdfSectionHeader(
                          `TRAINER LEDGER — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}${
                            trainerDateBlocks.length > 1
                              ? ` • ${isMonthWise ? "Group" : "Week"} ${dBlockIdx + 1}/${trainerDateBlocks.length}`
                              : ""
                          }${
                            trainerRowChunks.length > 1
                              ? ` (${tChunkIdx + 1}/${trainerRowChunks.length})`
                              : ""
                          }`,
                          `${trainerList.length} Trainers • ${dRangeLabel}`,
                          "#059669",
                        )}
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
                                background: "#065f46",
                                color: "#ffffff",
                              }}
                            >
                              <th
                                style={{
                                  padding: "4px 3px",
                                  textAlign: "center",
                                  width: "28px",
                                }}
                              >
                                #
                              </th>
                              <th
                                style={{
                                  padding: "4px 4px",
                                  textAlign: "left",
                                  width: "144px",
                                }}
                              >
                                Trainer Name
                              </th>
                              {dBlock.map((d) => (
                                <th
                                  key={`th-tr-${d.key}`}
                                  style={{
                                    padding: "3.5px 3px",
                                    textAlign: "right",
                                    width: "66px",
                                    lineHeight: 1.15,
                                  }}
                                >
                                  <div>{d.shortDate || d.displayDate}</div>
                                  {d.weekday && (
                                    <div
                                      style={{
                                        fontSize: 6.5,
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
                                  width: "74px",
                                }}
                              >
                                Total
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {tChunk.map((t, idx) => {
                              const rowBlockTotal = dBlock.reduce(
                                (s, d) =>
                                  s +
                                  toSafeAmount(
                                    t.dailyMap?.[d.key]?.paid_amount,
                                  ),
                                0,
                              );
                              return (
                                <tr
                                  key={`tr-dw-${t.key || idx}`}
                                  style={{
                                    background:
                                      idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                    borderBottom: "1px solid #e2e8f0",
                                  }}
                                >
                                  <td
                                    style={{
                                      padding: "4px 3px",
                                      textAlign: "center",
                                      color: "#64748b",
                                    }}
                                  >
                                    {tChunkIdx * 28 + idx + 1}
                                  </td>
                                  <td
                                    style={{
                                      padding: "4px 4px",
                                      fontWeight: 700,
                                      color: "#0f172a",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {t.trainer_name}
                                  </td>
                                  {dBlock.map((d) => {
                                    const amt = toSafeAmount(
                                      t.dailyMap?.[d.key]?.paid_amount,
                                    );
                                    return (
                                      <td
                                        key={`td-tr-${t.key}-${d.key}`}
                                        style={{
                                          padding: "4px 3px",
                                          textAlign: "right",
                                          color:
                                            amt > 0 ? "#059669" : "#cbd5e1",
                                          fontWeight: amt > 0 ? 700 : 400,
                                          whiteSpace: "nowrap",
                                        }}
                                      >
                                        {amt > 0 ? formatINR(amt) : "–"}
                                      </td>
                                    );
                                  })}
                                  <td
                                    style={{
                                      padding: "4px 4px",
                                      textAlign: "right",
                                      fontWeight: 800,
                                      color:
                                        rowBlockTotal > 0
                                          ? "#059669"
                                          : "#94a3b8",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {rowBlockTotal > 0
                                      ? formatINR(rowBlockTotal)
                                      : "–"}
                                  </td>
                                </tr>
                              );
                            })}
                            {isLastTrainerMatrixChunk && (
                              <tr
                                style={{
                                  background: "#ecfdf5",
                                  borderTop: "2px solid #059669",
                                  fontWeight: 800,
                                }}
                              >
                                <td
                                  colSpan={2}
                                  style={{
                                    padding: "5px 4px",
                                    color: "#064e3b",
                                  }}
                                >
                                  GRAND TOTAL
                                </td>
                                {dBlock.map((d) => {
                                  const colSum = trainerList.reduce(
                                    (s, t) =>
                                      s +
                                      toSafeAmount(
                                        t.dailyMap?.[d.key]?.paid_amount,
                                      ),
                                    0,
                                  );
                                  return (
                                    <td
                                      key={`tot-tr-${d.key}`}
                                      style={{
                                        padding: "5px 3px",
                                        textAlign: "right",
                                        color:
                                          colSum > 0 ? "#059669" : "#94a3b8",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {colSum > 0 ? formatINR(colSum) : "–"}
                                    </td>
                                  );
                                })}
                                <td
                                  style={{
                                    padding: "5px 4px",
                                    textAlign: "right",
                                    color: "#059669",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {blockTotalAllTrainers > 0
                                    ? formatINR(blockTotalAllTrainers)
                                    : "–"}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>,
                  );
                });
              });
            }

            // SECTION 5: Payout Pipeline & Mode Breakdown (Summary + Weekly/Monthly Matrix)
            const dateBlocks = isMonthWise
              ? chunkArray(matrixDates, 7)
              : groupDatesSundayToSaturday(matrixDates, 7);

            const appendPipelineMatrixPdfPages = ({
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
                const blockTotalAmt = dBlock.reduce(
                  (s, d) => s + toSafeAmount(periodTotalsMap?.[d.key]),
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
                          <tr style={{ background: accent, color: "#ffffff" }}>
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
                          {records.map((rec, idx) => {
                            const rowBlockTotal = dBlock.reduce(
                              (s, d) =>
                                s + toSafeAmount(rec.dailyMap?.[d.key]?.amount),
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
                                  const val = toSafeAmount(
                                    rec.dailyMap?.[d.key]?.amount,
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
                                      {val > 0 ? formatINR(val) : "–"}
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
                                    ? formatINR(rowBlockTotal)
                                    : "–"}
                                </td>
                              </tr>
                            );
                          })}

                          <tr
                            style={{
                              background: "#f5f3ff",
                              borderTop: `1.5px solid ${accent}`,
                              fontWeight: 800,
                            }}
                          >
                            <td
                              colSpan={leftCols.length}
                              style={{ padding: "4.5px 4px", color: "#1e1b4b" }}
                            >
                              GRAND TOTAL
                            </td>
                            {dBlock.map((d) => {
                              const sumVal = toSafeAmount(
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
                                  {sumVal > 0 ? formatINR(sumVal) : "–"}
                                </td>
                              );
                            })}
                            <td
                              style={{
                                padding: "4.5px 4px",
                                textAlign: "right",
                                whiteSpace: "nowrap",
                                color: blockTotalAmt > 0 ? accent : "#94a3b8",
                              }}
                            >
                              {blockTotalAmt > 0
                                ? formatINR(blockTotalAmt)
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

            appendPipelineMatrixPdfPages({
              sectionKey: "tp-stages-dw",
              sectionTitle: `PAYOUT STAGES — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              accent: "#4f46e5",
              blockLabel: "PAYOUT STAGES",
              records: parsedData.stagesBreakdown.items || [],
              periodTotalsMap: parsedData.stagesBreakdown.periodTotals || {},
              dateColWidth: "66px",
              totalColWidth: "74px",
              leftCols: [
                {
                  key: "name",
                  label: "Payout Stage",
                  width: "128px",
                  cellStyle: { fontWeight: 700, color: "#0f172a" },
                  render: (st) => st.name,
                },
                {
                  key: "share",
                  label: "Share",
                  width: "44px",
                  align: "center",
                  cellStyle: { color: "#475569" },
                  render: (st) => `${st.share}%`,
                },
              ],
            });

            appendPipelineMatrixPdfPages({
              sectionKey: "tp-modes-dw",
              sectionTitle: `MODELS & DELIVERY MODES — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              accent: "#059669",
              blockLabel: "MODELS & DELIVERY",
              records: parsedData.modesBreakdown.items || [],
              periodTotalsMap: parsedData.modesBreakdown.periodTotals || {},
              dateColWidth: "62px",
              totalColWidth: "72px",
              leftCols: [
                {
                  key: "name",
                  label: "Model / Mode",
                  width: "122px",
                  cellStyle: { fontWeight: 700, color: "#0f172a" },
                  render: (md) => md.name,
                },
                {
                  key: "parent",
                  label: "Type",
                  width: "52px",
                  cellStyle: { color: "#475569" },
                  render: (md) => md.parent,
                },
                {
                  key: "share",
                  label: "Share",
                  width: "42px",
                  align: "center",
                  cellStyle: { color: "#475569" },
                  render: (md) => `${md.share}%`,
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
                      <span>ACTE CRM Trainer Payments Detailed Report</span>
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
