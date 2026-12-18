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
  FiPhoneCall,
  FiMapPin,
} from "react-icons/fi";
import {
  HiOutlineAcademicCap,
  HiOutlineBuildingOffice2,
} from "react-icons/hi2";
import { TbReportAnalytics, TbTargetArrow } from "react-icons/tb";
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
  getPreSalesDetailsReportsCounts,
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
  { key: "direct", label: "Direct", color: "#ec4899" },
  { key: "website", label: "Website", color: "#10b981" },
  { key: "reference", label: "Reference", color: "#f59e0b" },
  { key: "smo", label: "SMO", color: "#8b5cf6" },
  { key: "call", label: "Call", color: "#4f46e5" },
  { key: "live_chat", label: "Live Chat", color: "#06b6d4" },
];

const SUB_SOURCE_FIELDS = [
  { key: "ivr", label: "IVR", parent: "Call" },
  { key: "branch", label: "Branch", parent: "Call" },
  { key: "enquiry_form", label: "Enquiry Form", parent: "Website" },
  { key: "whatsapp_website", label: "WhatsApp Web", parent: "Website" },
  { key: "google_ads", label: "Google Ads", parent: "Website" },
  { key: "instant_form", label: "Instant Form", parent: "SMO" },
  { key: "call", altKey: "call_sub", label: "Call Sub", parent: "SMO" },
  { key: "whatsapp_smo", label: "WhatsApp SMO", parent: "SMO" },
];

const SOURCE_ID_TO_KEY = {
  1: "call",
  2: "direct",
  3: "live_chat",
  4: "website",
  5: "smo",
  6: "reference",
};

const SUB_SOURCE_ID_TO_KEY = {
  1: "ivr",
  2: "branch",
  3: "enquiry_form",
  4: "whatsapp_website",
  5: "instant_form",
  6: "call",
  7: "whatsapp_smo",
  8: "google_ads",
};

const normalizeSlug = (val) =>
  String(val || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const resolveSourceKeyFromItem = (src) => {
  const idNum = Number(src?.source_id);
  if (Number.isFinite(idNum) && SOURCE_ID_TO_KEY[idNum]) {
    return SOURCE_ID_TO_KEY[idNum];
  }
  const slug = normalizeSlug(src?.source_name);
  const matched = SOURCE_FIELDS.find(
    (f) => f.key === slug || normalizeSlug(f.label) === slug,
  );
  return matched ? matched.key : slug || "other";
};

const resolveSubSourceKeyFromItem = (sub, parentSourceKey) => {
  const idNum = Number(sub?.sub_source_id);
  if (Number.isFinite(idNum) && SUB_SOURCE_ID_TO_KEY[idNum]) {
    return SUB_SOURCE_ID_TO_KEY[idNum];
  }
  const slug = normalizeSlug(sub?.sub_source_name);
  if (slug === "whatsapp") {
    if (parentSourceKey === "website") return "whatsapp_website";
    if (parentSourceKey === "smo") return "whatsapp_smo";
  }
  if (slug === "call" || slug === "call_sub") {
    return "call";
  }
  const matched = SUB_SOURCE_FIELDS.find(
    (f) =>
      f.key === slug ||
      f.altKey === slug ||
      normalizeSlug(f.label) === slug,
  );
  return matched ? matched.key : slug || "other";
};

const METRIC_OPTIONS = [
  { key: "leads", label: "Total Leads", shortLabel: "Leads", color: "#4f46e5" },
  {
    key: "joinings",
    label: "Joinings Count",
    shortLabel: "Joinings",
    color: "#059669",
  },
  {
    key: "followups",
    label: "Follow-ups",
    shortLabel: "Follow-ups",
    color: "#0284c7",
  },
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

function PreSalesDetailsSkeleton() {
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

const renderRegionTag = (regionName) => (
  <p style={{ margin: 0 }}>{regionName}</p>
);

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

const getEntityDailyColumns = (isMonthWise = false) => [
  {
    title: isMonthWise ? "Month" : "Date",
    dataIndex: "displayDate",
    key: "displayDate",
    width: isMonthWise ? 205 : 145,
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
    title: "Total Leads",
    dataIndex: "leads",
    key: "leads",
    align: "right",
    width: 115,
    sorter: (a, b) => (a.leads || 0) - (b.leads || 0),
    render: (val) => (
      <span style={{ fontWeight: 700, color: val > 0 ? "#4f46e5" : "#94a3b8" }}>
        {formatCount(val)}
      </span>
    ),
  },
  {
    title: "Joinings",
    dataIndex: "joinings",
    key: "joinings",
    align: "right",
    width: 105,
    sorter: (a, b) => (a.joinings || 0) - (b.joinings || 0),
    render: (val) => (
      <span style={{ fontWeight: 700, color: val > 0 ? "#059669" : "#94a3b8" }}>
        {formatCount(val)}
      </span>
    ),
  },
  {
    title: "Follow-ups",
    dataIndex: "followups",
    key: "followups",
    align: "right",
    width: 115,
    sorter: (a, b) => (a.followups || 0) - (b.followups || 0),
    render: (val) => (
      <span style={{ fontWeight: 600, color: val > 0 ? "#0284c7" : "#94a3b8" }}>
        {formatCount(val)}
      </span>
    ),
  },
  {
    title: "Handled",
    dataIndex: "handled",
    key: "handled",
    align: "right",
    width: 100,
    render: (val) => (
      <span style={{ fontWeight: 600, color: val > 0 ? "#059669" : "#94a3b8" }}>
        {formatCount(val)}
      </span>
    ),
  },
];

function SourceBranchMatrixPanel({
  record,
  dailySummary = [],
  isMonthWise = false,
  isSubSourceView = false,
}) {
  const accentColor = isSubSourceView ? "#059669" : record?.color || "#4f46e5";
  const branches = record?.branchesList || [];
  const channelTotal = toSafeCount(record?.count);

  const columns = useMemo(() => {
    const fixedLeft = [
      {
        title: "#",
        key: "idx",
        width: 44,
        align: "center",
        fixed: "left",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b", fontSize: "11px" }}>
            {idx + 1}
          </span>
        ),
      },
      {
        title: "Branch",
        dataIndex: "branch_name",
        key: "branch_name",
        width: 150,
        fixed: "left",
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#0f172a", fontSize: "12px" }}>
            {val}
          </span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region_name",
        key: "region_name",
        width: 96,
        fixed: "left",
        render: (val) => (
          <span style={{ fontSize: "11.5px", color: "#475569", fontWeight: 500 }}>
            {val}
          </span>
        ),
      },
      {
        title: "Share",
        dataIndex: "share",
        key: "share",
        width: 72,
        align: "center",
        fixed: "left",
        render: (val) => (
          <span
            style={{
              fontSize: "10.5px",
              fontWeight: 700,
              color: val > 0 ? accentColor : "#94a3b8",
              background: val > 0 ? `${accentColor}14` : "#f8fafc",
              padding: "2px 6px",
              borderRadius: 999,
            }}
          >
            {val}%
          </span>
        ),
      },
    ];

    const dateCols = (dailySummary || []).map((d) => ({
      title: (
        <div style={{ textAlign: "right", lineHeight: 1.15 }}>
          <div style={{ fontWeight: 700, fontSize: "11px" }}>
            {d.shortDate || d.displayDate}
          </div>
          {d.weekday && (
            <div style={{ fontSize: "9px", fontWeight: 500, color: "#64748b" }}>
              {d.weekday}
            </div>
          )}
        </div>
      ),
      key: `src-br-dt-${d.key}`,
      width: 102,
      align: "right",
      render: (_, br) => {
        const val = toSafeCount(br?.dailyMap?.[d.key]);
        if (val === 0) return EMPTY_MATRIX_CELL;
        return (
          <span style={{ fontWeight: 700, color: accentColor, fontSize: "12px" }}>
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
        width: 104,
        align: "right",
        fixed: "right",
        sorter: (a, b) => (a.count || 0) - (b.count || 0),
        render: (val) => (
          <span style={{ fontWeight: 800, color: val > 0 ? accentColor : "#94a3b8" }}>
            {formatCount(val)}
          </span>
        ),
      },
    ];
  }, [dailySummary, accentColor]);

  return (
    <div
      style={{
        padding: "12px 14px 14px 28px",
        background: "#f8fafc",
        borderTop: "1px solid #e2e8f0",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
          marginBottom: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{ fontSize: "12px", fontWeight: 700, color: "#0f172a" }}
          >
            {record?.name} — Branch Breakdown
          </span>
          {isSubSourceView && record?.parent && (
            <Tag
              style={{
                margin: 0,
                fontSize: "10px",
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
            {branches.length} Contributing{" "}
            {branches.length === 1 ? "Branch" : "Branches"}
          </span>
        </div>

        <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#334155" }}>
          Channel Total:{" "}
          <span style={{ color: accentColor }}>{formatCount(channelTotal)}</span>
        </span>
      </div>

      {branches.length === 0 ? (
        <div
          style={{
            padding: "14px",
            textAlign: "center",
            color: "#94a3b8",
            fontSize: "12px",
            background: "#ffffff",
            borderRadius: 8,
            border: "1px solid #e2e8f0",
          }}
        >
          No branch attribution data available for this selection.
        </div>
      ) : (
        <CommonTable
          className="accounts_details_table accounts_nested_table"
          rowKey="key"
          size="small"
          checkBox="false"
          sticky={false}
          disableLocalPagination={true}
          columns={columns}
          dataSource={branches}
          scroll={{
            x: columns.reduce((s, c) => s + (c.width || 104), 0),
          }}
          summary={() => (
            <Table.Summary>
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} align="center">
                  Σ
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} colSpan={3}>
                  ALL BRANCHES ({branches.length})
                </Table.Summary.Cell>
                {(dailySummary || []).map((d, dIdx) => {
                  const brSum = branches.reduce(
                    (s, br) => s + toSafeCount(br?.dailyMap?.[d.key]),
                    0,
                  );
                  return (
                    <Table.Summary.Cell
                      key={`sub-br-tot-${d.key}`}
                      index={4 + dIdx}
                      align="right"
                    >
                      <span
                        style={{
                          fontWeight: 700,
                          color: brSum > 0 ? accentColor : "#94a3b8",
                        }}
                      >
                        {brSum > 0 ? formatCount(brSum) : "–"}
                      </span>
                    </Table.Summary.Cell>
                  );
                })}
                <Table.Summary.Cell
                  index={4 + (dailySummary || []).length}
                  align="right"
                >
                  <span style={{ fontWeight: 800, color: accentColor }}>
                    {formatCount(
                      branches.reduce((s, br) => s + toSafeCount(br.count), 0),
                    )}
                  </span>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
      )}
    </div>
  );
}

function SourceExpandedPanel({
  record,
  dailySummary = [],
  periodTotals = {},
  isMonthWise = false,
  isSubSourceView = false,
}) {
  const [innerTab, setInnerTab] = useState("branches");
  const accentColor = isSubSourceView ? "#059669" : record?.color || "#4f46e5";
  const channelTotal = toSafeCount(record?.count);
  const branchesList = record?.branchesList || [];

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

  const branchSummaryRows = useMemo(() => {
    const datesList = dailySummary || [];
    const totalPeriods = datesList.length;
    return branchesList.map((br) => {
      let activePeriods = 0;
      let peakCount = 0;
      let peakLabel = "—";
      datesList.forEach((d) => {
        const val = toSafeCount(br.dailyMap?.[d.key]);
        if (val > 0) {
          activePeriods += 1;
          if (val > peakCount) {
            peakCount = val;
            peakLabel = d.shortDate || d.displayDate || "—";
          }
        }
      });
      return {
        ...br,
        activePeriods,
        totalPeriods,
        peakCount,
        peakLabel,
      };
    });
  }, [branchesList, dailySummary]);

  const activePeriods = useMemo(
    () => rows.filter((r) => r.count > 0).length,
    [rows],
  );

  const branchSummaryCols = useMemo(
    () => [
      {
        title: "#",
        key: "idx",
        width: 48,
        align: "center",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>{idx + 1}</span>
        ),
      },
      {
        title: "Branch",
        dataIndex: "branch_name",
        key: "branch_name",
        width: 170,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#0f172a" }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region_name",
        key: "region_name",
        width: 110,
        render: (val) => renderRegionTag(val),
      },
      {
        title: `${record?.name || "Channel"} Leads`,
        dataIndex: "count",
        key: "count",
        width: 120,
        align: "right",
        sorter: (a, b) => (a.count || 0) - (b.count || 0),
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
        title: "Channel Share",
        dataIndex: "share",
        key: "share",
        width: 120,
        align: "center",
        sorter: (a, b) => (a.share || 0) - (b.share || 0),
        render: (val) => (
          <Tag
            style={{
              margin: 0,
              fontSize: "11px",
              fontWeight: 600,
              borderRadius: 6,
              color: val > 0 ? accentColor : "#94a3b8",
              background: val > 0 ? `${accentColor}12` : "#f8fafc",
              borderColor: val > 0 ? `${accentColor}30` : "#e2e8f0",
            }}
          >
            {val}%
          </Tag>
        ),
      },
      {
        title: isMonthWise ? "Active Months" : "Active Days",
        dataIndex: "activePeriods",
        key: "activePeriods",
        width: 115,
        align: "center",
        render: (val, br) => (
          <span style={{ fontWeight: 600, color: "#475569" }}>
            {val} / {br.totalPeriods}
          </span>
        ),
      },
      {
        title: isMonthWise ? "Peak Month" : "Peak Day",
        dataIndex: "peakCount",
        key: "peakCount",
        width: 150,
        align: "right",
        render: (val, br) =>
          val > 0 ? (
            <span style={{ fontWeight: 600, color: "#0f172a" }}>
              {formatCount(val)}{" "}
              <span style={{ fontSize: "10.5px", color: "#64748b" }}>
                ({br.peakLabel})
              </span>
            </span>
          ) : (
            EMPTY_MATRIX_CELL
          ),
      },
    ],
    [accentColor, isMonthWise, record?.name],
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
        title: `${record?.name || "Channel"} Leads`,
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
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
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
              className={`accounts_details_subtab_btn ${innerTab === "branches" ? "active" : ""}`}
              style={{ padding: "4px 12px", fontSize: "11.5px" }}
              onClick={() => setInnerTab("branches")}
            >
              <FiMapPin size={12} />
              <span>Branch Breakdown ({branchesList.length})</span>
            </button>
            <button
              type="button"
              className={`accounts_details_subtab_btn ${innerTab === "daily" ? "active" : ""}`}
              style={{ padding: "4px 12px", fontSize: "11.5px" }}
              onClick={() => setInnerTab("daily")}
            >
              <FiCalendar size={12} />
              <span>
                {isMonthWise ? "Month-Wise Data" : "Date-Wise Data"} (
                {activePeriods}/{rows.length})
              </span>
            </button>
          </div>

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
        </div>
        <span style={{ fontSize: "12px", fontWeight: 700, color: "#334155" }}>
          Total:{" "}
          <span style={{ color: accentColor }}>
            {formatCount(channelTotal)}
          </span>
        </span>
      </div>

      {innerTab === "branches" ? (
        <CommonTable
          className="accounts_details_table accounts_nested_table"
          rowKey="key"
          checkBox="false"
          sticky={false}
          size="small"
          tableLayout="auto"
          disableLocalPagination={true}
          columns={branchSummaryCols}
          dataSource={branchSummaryRows}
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
          columns={expandedCols}
          dataSource={rows}
          scroll={{ x: "max-content" }}
        />
      )}
    </div>
  );
}

function BranchExpandedPanel({ branch, isMonthWise = false }) {
  const [innerTab, setInnerTab] = useState("daily");
  const dailyData = useMemo(
    () => branch?.dailyHistory || [],
    [branch?.dailyHistory],
  );
  const usersData = branch?.usersList || [];
  const branchTotal = branch?.leads || 0;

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
              title: "Leads",
              dataIndex: "leads",
              key: "leads",
              align: "right",
              sorter: (a, b) => a.leads - b.leads,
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
              title: "Joinings",
              dataIndex: "joinings",
              key: "joinings",
              align: "right",
              sorter: (a, b) => a.joinings - b.joinings,
              render: (val) => (
                <span
                  style={{
                    fontWeight: 700,
                    color: val > 0 ? "#059669" : "#94a3b8",
                  }}
                >
                  {formatCount(val)}
                </span>
              ),
            },
            {
              title: "Follow-ups",
              dataIndex: "followups",
              key: "followups",
              align: "right",
              sorter: (a, b) => a.followups - b.followups,
              render: (val) => (
                <span
                  style={{
                    fontWeight: 600,
                    color: val > 0 ? "#0284c7" : "#94a3b8",
                  }}
                >
                  {formatCount(val)}
                </span>
              ),
            },
            {
              title: "Branch Share %",
              dataIndex: "leads",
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

function UserExpandedPanel({ user, isMonthWise = false }) {
  const dailyData = useMemo(
    () => user?.dailyHistory || [],
    [user?.dailyHistory],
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

const MatrixHoverTooltip = forwardRef(function MatrixHoverTooltip(_, ref) {
  const [tip, setTip] = useState(null);

  useImperativeHandle(
    ref,
    () => ({
      show(payload, anchorEl) {
        if (!anchorEl || !payload) return;
        const rect = anchorEl.getBoundingClientRect();
        const cardWidth = payload.cardWidth || 256;
        const maxItems = payload.maxBreakdownItems || 3;
        const shownItems = Array.isArray(payload.topUsers)
          ? Math.min(payload.topUsers.length, maxItems)
          : 0;
        const estimatedHeight =
          payload.entityType === "branch" || shownItems > 0
            ? 155 + shownItems * 20
            : 162;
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
  }, [tip]);

  if (!tip || typeof document === "undefined") return null;

  const {
    count,
    metricLabel,
    metricColor,
    displayDate,
    weekday,
    entityType,
    entityName,
    entityBadge,
    subLabel,
    rangeTotal,
    extraInfo,
    topUsers,
    breakdownTitle,
    maxBreakdownItems,
  } = tip;
  const maxItemsToShow = maxBreakdownItems || 3;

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

            {(entityType === "branch" || entityType === "source") && subLabel && (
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
            {displayDate} {weekday ? `· ${weekday}` : ""}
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
              Period {metricLabel || "Leads"}
            </span>
            <span
              style={{
                fontWeight: 800,
                color: count > 0 ? metricColor || "#4f46e5" : "#94a3b8",
                fontSize: "13px",
              }}
            >
              {formatCount(count)}
            </span>
          </div>

          {extraInfo && (
            <div
              style={{
                fontSize: "11px",
                color: "#475569",
                padding: "2px 0",
              }}
            >
              {extraInfo}
            </div>
          )}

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
            <span style={{ color: "#64748b" }}>Range Total</span>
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
                {breakdownTitle || "Top Contributors"}
              </div>
              {topUsers.slice(0, maxItemsToShow).map((tu) => (
                <div
                  key={tu.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: "11px",
                    padding: "1.5px 0",
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      color: "#334155",
                      fontWeight: 500,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {tu.user_name}
                  </span>
                  <span
                    style={{
                      fontWeight: 700,
                      color: metricColor || "#4f46e5",
                      flexShrink: 0,
                    }}
                  >
                    {formatCount(tu.count)}
                  </span>
                </div>
              ))}
              {topUsers.length > maxItemsToShow && (
                <div
                  style={{
                    fontSize: "10px",
                    color: "#64748b",
                    marginTop: 3,
                    textAlign: "right",
                    fontWeight: 600,
                  }}
                >
                  +{topUsers.length - maxItemsToShow} more
                </div>
              )}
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

export default function PreSalesDetailsReport({
  onBack,
  onSwitchTab,
  summaryStartAndEndDate = [],
  saleRoleId,
  roleIds,
  initialRegionId = null,
  initialBranchId = null,
  initialSelectedUsers = [],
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
  const roleRegionConfig = useMemo(() => getRoleBasedRegionConfig(), []);
  const effectiveSaleRoleId = saleRoleId || roleIds?.sale_role_id;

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
  const [matrixMetric, setMatrixMetric] = useState("leads"); // "leads" | "joinings" | "followups"
  const [sourceBreakdownTab, setSourceBreakdownTab] = useState("sources"); // "sources" | "sub_sources"
  const [sourceViewMode, setSourceViewMode] = useState("datewise"); // "datewise" | "grouped"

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

  useEffect(() => {
    setDailyPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
    setBranchPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
    setUserPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
  }, [searchQuery, rawDateWiseReports]);

  useEffect(() => {
    selectedUserIdRef.current = selectedUserId;
  }, [selectedUserId]);

  const userCodeLookup = useMemo(() => {
    const map = {};
    [...downlineUsers, ...counselorUsers].forEach((u) => {
      if (u?.user_id) {
        map[String(u.user_id)] = u.view_user_id || String(u.user_id);
      }
    });
    return map;
  }, [downlineUsers, counselorUsers]);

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
      ...(regionId && { region: regionId }),
      ...(branchId && { branch: branchId }),
      user_ids: Array.isArray(users) && users.length >= 1 ? users : [],
    };

    try {
      const response = await getPreSalesDetailsReportsCounts(payload);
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
      console.error("getPreSalesDetailsReportsCounts error:", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to fetch Pre-Sales detailed report";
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
    const payload = {
      ...(effectiveSaleRoleId && { roles: [effectiveSaleRoleId] }),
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
      console.error("get presales users error", err);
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
    if (effectiveSaleRoleId) {
      didInitFetchRef.current = true;
    }
    fetchUsersAndDetails({
      startDate: initDates[0],
      endDate: initDates[1],
      regionId: initReg,
      branchId: initialBranchId || null,
      user_ids: initialSelectedUsers || [],
    });
  }, []);

  useEffect(() => {
    if (effectiveSaleRoleId && !didInitFetchRef.current) {
      didInitFetchRef.current = true;
      fetchUsersAndDetails({
        regionId: selectedRegionId,
        branchId: selectedBranchId,
      });
    }
  }, [effectiveSaleRoleId]);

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
  // Parse API date_wise_reports / month_wise_reports with Hierarchy Merging
  // ---------------------------------------------------------------------------
  const parsedData = useMemo(() => {
    const dailySummary = [];
    const branchesMap = {};
    const usersMap = {};

    let grandLeads = 0;
    let grandLive = 0;
    let grandAssigned = 0;
    let grandAwaiting = 0;
    let grandConsigned = 0;
    let grandOpen = 0;
    let grandValid = 0;
    let grandEligible = 0;
    let grandInterested = 0;
    let grandFollowupLeads = 0;
    let grandJoinings = 0;
    let grandTotalFollowups = 0;
    let grandHandledFollowups = 0;
    let grandUnhandledFollowups = 0;

    const grandSources = {
      direct: 0,
      website: 0,
      reference: 0,
      smo: 0,
      call: 0,
      live_chat: 0,
    };
    const grandSubSources = {
      ivr: 0,
      branch: 0,
      enquiry_form: 0,
      whatsapp_website: 0,
      google_ads: 0,
      instant_form: 0,
      call: 0,
      whatsapp_smo: 0,
    };
    const sourceBranchesAcc = {};
    const subSourceBranchesAcc = {};
    const branchSourceAcc = {};

    const ensureSourceBranchNode = (
      accObj,
      itemKey,
      bKey,
      bId,
      bName,
      regId,
      regName,
    ) => {
      if (!accObj[itemKey]) accObj[itemKey] = {};
      if (!accObj[itemKey][bKey]) {
        accObj[itemKey][bKey] = {
          key: bKey,
          branch_id: bId ?? bKey,
          branch_name: bName || "Unassigned Branch",
          region_id: regId ?? "other",
          region_name: regName || "Other",
          count: 0,
          dailyMap: {},
        };
      }
      return accObj[itemKey][bKey];
    };

    const ensureBranchSourceOverview = (bKey, bId, bName, regId, regName) => {
      if (!branchSourceAcc[bKey]) {
        branchSourceAcc[bKey] = {
          key: bKey,
          branch_id: bId ?? bKey,
          branch_name: bName || "Unassigned Branch",
          region_id: regId ?? "other",
          region_name: regName || "Other",
          sourceTotal: 0,
          subSourceTotal: 0,
          sourceCounts: {},
          subSourceCounts: {},
          sourceDailyMap: {},
          subSourceDailyMap: {},
        };
      }
      return branchSourceAcc[bKey];
    };

    const hasUserFilter =
      Array.isArray(selectedUserId) && selectedUserId.length > 0;

    const ensureBranch = (bId, bName, regId, regName) => {
      const bKey = String(bId ?? bName ?? "unassigned");
      if (!branchesMap[bKey]) {
        branchesMap[bKey] = {
          key: bKey,
          id: bId ?? bKey,
          name: bName || "Unassigned Branch",
          region_id: regId ?? "other",
          region_name: regName || "Other",
          leads: 0,
          joinings: 0,
          followups: 0,
          handled: 0,
          unhandled: 0,
          dailyMap: {},
          usersMap: {},
        };
      }
      return branchesMap[bKey];
    };

    const ensureBranchDay = (brObj, periodKey, meta) => {
      if (!brObj.dailyMap[periodKey]) {
        brObj.dailyMap[periodKey] = {
          key: `${brObj.key}-${periodKey}`,
          date: meta.sortKey,
          displayDate: meta.displayDate,
          shortDate: meta.shortDate,
          weekday: meta.weekday,
          leads: 0,
          joinings: 0,
          followups: 0,
          handled: 0,
          unhandled: 0,
          topUsers: [],
        };
      }
      return brObj.dailyMap[periodKey];
    };

    const ensureUser = (uObj, bId, bName, regId, regName) => {
      const uId = String(uObj?.user_id || uObj?.view_user_id || "");
      const key = uId || uObj?.user_name || "unknown";
      const viewId = uObj?.view_user_id || userCodeLookup[uId] || uId || "-";
      if (!usersMap[key]) {
        usersMap[key] = {
          key,
          id: key,
          view_user_id: viewId,
          user_name: uObj?.user_name || "Unknown User",
          branch_id: bId ?? "unassigned",
          branch_name: bName || "Unassigned Branch",
          region_id: regId ?? "other",
          region_name: regName || "Other",
          leads: 0,
          joinings: 0,
          followups: 0,
          handled: 0,
          unhandled: 0,
          dailyMap: {},
          dailyHistory: [],
        };
      }
      return usersMap[key];
    };

    const ensureUserDay = (usrObj, periodKey, meta) => {
      if (!usrObj.dailyMap[periodKey]) {
        usrObj.dailyMap[periodKey] = {
          key: `${usrObj.key}-${periodKey}`,
          date: meta.sortKey,
          displayDate: meta.displayDate,
          shortDate: meta.shortDate,
          weekday: meta.weekday,
          leads: 0,
          joinings: 0,
          followups: 0,
          handled: 0,
          unhandled: 0,
        };
      }
      return usrObj.dailyMap[periodKey];
    };

    const isUserAllowed = (uObj) => {
      if (!hasUserFilter) return true;
      const uId = String(uObj?.user_id || "");
      const vId = String(uObj?.view_user_id || "");
      return (
        selectedUserId.includes(uObj?.user_id) ||
        selectedUserId.includes(uId) ||
        selectedUserId.includes(vId)
      );
    };

    (rawDateWiseReports || []).forEach((day, dayIdx) => {
      const periodMeta = getReportPeriodMeta(day, dayIdx);
      const periodKey = periodMeta.key;

      const bc = day?.bucket_counts || {};
      const sc = day?.source_counts || {};
      const ssc = day?.sub_source_counts || {};
      const alc = day?.assign_leads_counts || {};
      const tfups = day?.followup_leads || {};
      const vla = day?.valid_lead_actions || {};
      const ela = day?.eligible_lead_actions || {};
      const ila = day?.interested_lead_actions || {};

      const dayRegionsLookup = {};
      const ensureDayRegion = (reg) => {
        const regName = reg?.region_name || reg?.region || "Other";
        const regId = reg?.region_id ?? regName;
        const rKey = String(regId);
        if (!dayRegionsLookup[rKey]) {
          dayRegionsLookup[rKey] = {
            region_id: regId,
            region: regName,
            leads: 0,
            joinings: 0,
            followups: 0,
            branchesMap: {},
          };
        }
        return dayRegionsLookup[rKey];
      };

      const mergeHierarchy = (regionsArr, metricKey) => {
        (regionsArr || []).forEach((reg) => {
          if (!reg || !matchesRegion(reg, selectedRegionId)) return;
          const regName = reg.region_name || reg.region || "Other";
          const regId = reg.region_id ?? regName;
          const isEmptyNullReg =
            reg.region_id == null &&
            !reg.region_name &&
            !reg.region &&
            (!reg.branches || reg.branches.length === 0);
          if (isEmptyNullReg) return;

          const dayRegObj = ensureDayRegion(reg);

          (reg.branches || []).forEach((br) => {
            if (!br || !matchesBranch(br, selectedBranchId)) return;
            const bId = br.branch_id ?? br.branch_name ?? "unassigned";
            const bName = br.branch_name || br.name || "Unassigned Branch";
            if (
              br.branch_id == null &&
              !br.branch_name &&
              !br.name &&
              (!br.users || br.users.length === 0)
            ) {
              return;
            }

            const brObj = ensureBranch(bId, bName, regId, regName);
            const brDay = ensureBranchDay(brObj, periodKey, periodMeta);

            if (!dayRegObj.branchesMap[String(bId)]) {
              dayRegObj.branchesMap[String(bId)] = {
                branch_id: bId,
                branch_name: bName,
                leads: 0,
                joinings: 0,
                followups: 0,
                usersMap: {},
              };
            }
            const dayBrObj = dayRegObj.branchesMap[String(bId)];

            let branchVal = 0;
            let branchHandled = 0;
            let branchUnhandled = 0;

            (br.users || []).forEach((u) => {
              if (!u || !isUserAllowed(u)) return;
              const uCount =
                metricKey === "followups"
                  ? toSafeCount(u.total_followups)
                  : toSafeCount(u.leads_count ?? u.customer_count ?? u.count);
              const uHandled =
                metricKey === "followups"
                  ? toSafeCount(u.follow_up_handled)
                  : 0;
              const uUnhandled =
                metricKey === "followups"
                  ? toSafeCount(u.follow_up_unhandled)
                  : 0;

              branchVal += uCount;
              branchHandled += uHandled;
              branchUnhandled += uUnhandled;

              const usrObj = ensureUser(u, bId, bName, regId, regName);
              const usrDay = ensureUserDay(usrObj, periodKey, periodMeta);

              usrObj[metricKey] += uCount;
              usrDay[metricKey] += uCount;
              if (metricKey === "followups") {
                usrObj.handled += uHandled;
                usrObj.unhandled += uUnhandled;
                usrDay.handled += uHandled;
                usrDay.unhandled += uUnhandled;
              }

              if (!brObj.usersMap[usrObj.key]) {
                brObj.usersMap[usrObj.key] = {
                  id: usrObj.key,
                  view_user_id: usrObj.view_user_id,
                  user_name: usrObj.user_name,
                  leads: 0,
                  joinings: 0,
                  followups: 0,
                  handled: 0,
                  unhandled: 0,
                };
              }
              brObj.usersMap[usrObj.key][metricKey] += uCount;
              if (metricKey === "followups") {
                brObj.usersMap[usrObj.key].handled += uHandled;
                brObj.usersMap[usrObj.key].unhandled += uUnhandled;
              }

              if (uCount > 0) {
                const existingTop = brDay.topUsers.find(
                  (tu) => tu.id === usrObj.key,
                );
                if (existingTop) {
                  existingTop[metricKey] =
                    (existingTop[metricKey] || 0) + uCount;
                } else {
                  brDay.topUsers.push({
                    id: usrObj.key,
                    user_name: usrObj.user_name,
                    leads: metricKey === "leads" ? uCount : 0,
                    joinings: metricKey === "joinings" ? uCount : 0,
                    followups: metricKey === "followups" ? uCount : 0,
                  });
                }

                if (!dayBrObj.usersMap[usrObj.key]) {
                  dayBrObj.usersMap[usrObj.key] = {
                    id: usrObj.key,
                    view_user_id: usrObj.view_user_id,
                    user_name: usrObj.user_name,
                    leads: 0,
                    joinings: 0,
                    followups: 0,
                  };
                }
                dayBrObj.usersMap[usrObj.key][metricKey] += uCount;
              }
            });

            const rawBrTotal =
              metricKey === "followups"
                ? toSafeCount(br.total_followups)
                : toSafeCount(br.leads_count ?? br.total_count);
            const effectiveBrCount = hasUserFilter
              ? branchVal
              : rawBrTotal > 0
                ? rawBrTotal
                : branchVal;

            brObj[metricKey] += effectiveBrCount;
            brDay[metricKey] += effectiveBrCount;
            dayBrObj[metricKey] += effectiveBrCount;
            dayRegObj[metricKey] += effectiveBrCount;

            if (metricKey === "followups") {
              const effHandled = hasUserFilter
                ? branchHandled
                : toSafeCount(br.follow_up_handled) || branchHandled;
              const effUnhandled = hasUserFilter
                ? branchUnhandled
                : toSafeCount(br.follow_up_unhandled) || branchUnhandled;
              brObj.handled += effHandled;
              brObj.unhandled += effUnhandled;
              brDay.handled += effHandled;
              brDay.unhandled += effUnhandled;
            }
          });
        });
      };

      mergeHierarchy(day?.all_new?.user_leads_counts, "leads");
      mergeHierarchy(day?.joinings_new?.user_leads_counts, "joinings");
      mergeHierarchy(day?.followup_leads_new?.user_leads_counts, "followups");

      const sourceRegionsArr =
        day?.source_counts_new?.regionAndbranchWise_leads_counts || [];
      sourceRegionsArr.forEach((reg) => {
        if (!reg || !matchesRegion(reg, selectedRegionId)) return;
        const regName = reg.region_name || reg.region || "Other";
        const regId = reg.region_id ?? regName;
        const isEmptyNullReg =
          reg.region_id == null &&
          !reg.region_name &&
          !reg.region &&
          (!reg.branches || reg.branches.length === 0);
        if (isEmptyNullReg) return;

        (reg.branches || []).forEach((br) => {
          if (!br || !matchesBranch(br, selectedBranchId)) return;
          const bId = br.branch_id ?? br.branch_name ?? "unassigned";
          const bName = br.branch_name || br.name || "Unassigned Branch";
          if (
            br.branch_id == null &&
            !br.branch_name &&
            !br.name &&
            (!br.sources || br.sources.length === 0)
          ) {
            return;
          }
          const bKey = String(bId);
          const brOverview = ensureBranchSourceOverview(
            bKey,
            bId,
            bName,
            regId,
            regName,
          );

          (br.sources || []).forEach((src) => {
            const srcKey = resolveSourceKeyFromItem(src);
            const srcCnt = toSafeCount(src?.leads_count);
            if (srcCnt > 0) {
              const sbNode = ensureSourceBranchNode(
                sourceBranchesAcc,
                srcKey,
                bKey,
                bId,
                bName,
                regId,
                regName,
              );
              sbNode.count += srcCnt;
              sbNode.dailyMap[periodKey] =
                (sbNode.dailyMap[periodKey] || 0) + srcCnt;

              brOverview.sourceTotal += srcCnt;
              brOverview.sourceCounts[srcKey] =
                (brOverview.sourceCounts[srcKey] || 0) + srcCnt;
              if (!brOverview.sourceDailyMap[periodKey]) {
                brOverview.sourceDailyMap[periodKey] = {};
              }
              brOverview.sourceDailyMap[periodKey][srcKey] =
                (brOverview.sourceDailyMap[periodKey][srcKey] || 0) + srcCnt;
            }

            (src?.sub_sources || []).forEach((sub) => {
              const subKey = resolveSubSourceKeyFromItem(sub, srcKey);
              const subCnt = toSafeCount(sub?.leads_count);
              if (subCnt > 0) {
                const subNode = ensureSourceBranchNode(
                  subSourceBranchesAcc,
                  subKey,
                  bKey,
                  bId,
                  bName,
                  regId,
                  regName,
                );
                subNode.count += subCnt;
                subNode.dailyMap[periodKey] =
                  (subNode.dailyMap[periodKey] || 0) + subCnt;

                brOverview.subSourceTotal += subCnt;
                brOverview.subSourceCounts[subKey] =
                  (brOverview.subSourceCounts[subKey] || 0) + subCnt;
                if (!brOverview.subSourceDailyMap[periodKey]) {
                  brOverview.subSourceDailyMap[periodKey] = {};
                }
                brOverview.subSourceDailyMap[periodKey][subKey] =
                  (brOverview.subSourceDailyMap[periodKey][subKey] || 0) + subCnt;
              }
            });
          });
        });
      });

      const dayLeads = toSafeCount(bc.all);
      const dayLive = toSafeCount(bc.website_leads);
      const dayOpen = toSafeCount(bc.open_leads);
      const dayAssigned =
        alc.assign_leads != null
          ? toSafeCount(alc.assign_leads)
          : Math.max(0, dayLeads - dayOpen);
      const dayAwaiting = toSafeCount(alc.awaiting_leads);
      const dayConsigned = toSafeCount(alc.consigned_leads);
      const dayValid = toSafeCount(bc.valid_leads);
      const dayEligible = toSafeCount(bc.eligible_leads);
      const dayInterested = toSafeCount(bc.interested_leads);
      const dayFollowupLeads = toSafeCount(bc.followup_leads);
      const dayJoinings = toSafeCount(bc.joinings ?? day?.joinings_new?.total);
      const dayTotalFollowups = toSafeCount(
        tfups.total_followups ?? day?.followup_leads_new?.total_followups,
      );
      const dayHandled = toSafeCount(
        tfups.follow_up_handled ?? day?.followup_leads_new?.follow_up_handled,
      );
      const dayUnhandled = toSafeCount(
        tfups.follow_up_unhandled ??
          day?.followup_leads_new?.follow_up_unhandled,
      );

      const daySources = {};
      SOURCE_FIELDS.forEach((sf) => {
        const val = toSafeCount(sc[sf.key]);
        daySources[sf.key] = val;
        grandSources[sf.key] += val;
      });
      if (sc && typeof sc === "object") {
        Object.keys(sc).forEach((k) => {
          if (daySources[k] === undefined) {
            const extraVal = toSafeCount(sc[k]);
            daySources[k] = extraVal;
            grandSources[k] = (grandSources[k] || 0) + extraVal;
          }
        });
      }

      const daySubSources = {};
      SUB_SOURCE_FIELDS.forEach((ssf) => {
        const val = getSubSourceVal(ssc, ssf);
        daySubSources[ssf.key] = val;
        grandSubSources[ssf.key] += val;
      });
      if (ssc && typeof ssc === "object") {
        const knownSubKeys = new Set(SUB_SOURCE_FIELDS.map((s) => s.key));
        const usedAltKeys = new Set(
          SUB_SOURCE_FIELDS.filter(
            (s) => s.altKey && ssc[s.key] === undefined,
          ).map((s) => s.altKey),
        );
        Object.keys(ssc).forEach((k) => {
          if (!knownSubKeys.has(k) && !usedAltKeys.has(k)) {
            const extraVal = toSafeCount(ssc[k]);
            daySubSources[k] = extraVal;
            grandSubSources[k] = (grandSubSources[k] || 0) + extraVal;
          }
        });
      }

      grandLeads += dayLeads;
      grandLive += dayLive;
      grandAssigned += dayAssigned;
      grandAwaiting += dayAwaiting;
      grandConsigned += dayConsigned;
      grandOpen += dayOpen;
      grandValid += dayValid;
      grandEligible += dayEligible;
      grandInterested += dayInterested;
      grandFollowupLeads += dayFollowupLeads;
      grandJoinings += dayJoinings;
      grandTotalFollowups += dayTotalFollowups;
      grandHandledFollowups += dayHandled;
      grandUnhandledFollowups += dayUnhandled;

      const convPct =
        dayLeads > 0 ? ((dayJoinings / dayLeads) * 100).toFixed(1) : "0.0";
      const followupRate =
        dayTotalFollowups > 0
          ? ((dayHandled / dayTotalFollowups) * 100).toFixed(1)
          : "0.0";

      const dayRegionsList = Object.values(dayRegionsLookup)
        .map((r) => ({
          region_id: r.region_id,
          region: r.region,
          leads: r.leads,
          joinings: r.joinings,
          followups: r.followups,
          branches: Object.values(r.branchesMap)
            .map((b) => ({
              branch_id: b.branch_id,
              branch_name: b.branch_name,
              leads: b.leads,
              joinings: b.joinings,
              followups: b.followups,
              users: Object.values(b.usersMap).sort(
                (a, b2) => b2.leads - a.leads,
              ),
            }))
            .sort((a, b2) => b2.leads - a.leads),
        }))
        .filter(
          (r) =>
            r.leads > 0 ||
            r.joinings > 0 ||
            r.followups > 0 ||
            r.branches.length > 0,
        );

      dailySummary.push({
        key: periodKey,
        date: periodMeta.sortKey,
        displayDate: periodMeta.displayDate,
        shortDate: periodMeta.shortDate,
        weekday: periodMeta.weekday,
        leads: dayLeads,
        live_leads: dayLive,
        assigned_leads: dayAssigned,
        awaiting_leads: dayAwaiting,
        consigned_leads: dayConsigned,
        open_leads: dayOpen,
        valid_leads: dayValid,
        eligible_leads: dayEligible,
        interested_leads: dayInterested,
        followup_leads: dayFollowupLeads,
        joinings: dayJoinings,
        total_followups: dayTotalFollowups,
        handled_followups: dayHandled,
        unhandled_followups: dayUnhandled,
        followup_rate: followupRate,
        conversion_pct: convPct,
        valid_actions: vla,
        eligible_actions: ela,
        interested_actions: ila,
        ...daySources,
        sub_sources: daySubSources,
        regions: dayRegionsList,
      });
    });

    const allBranches = Object.values(branchesMap)
      .map((b) => ({
        ...b,
        convPct:
          b.leads > 0 ? ((b.joinings / b.leads) * 100).toFixed(1) : "0.0",
        dailyHistory: Object.values(b.dailyMap).sort((a, b2) =>
          String(a.date || "").localeCompare(String(b2.date || "")),
        ),
        usersList: Object.values(b.usersMap).sort(
          (a, b2) => b2.leads - a.leads,
        ),
      }))
      .sort((a, b) => b.leads - a.leads);

    const allUsers = Object.values(usersMap)
      .map((u) => ({
        ...u,
        convPct:
          u.leads > 0 ? ((u.joinings / u.leads) * 100).toFixed(1) : "0.0",
        dailyHistory: Object.values(u.dailyMap).sort((a, b2) =>
          String(a.date || "").localeCompare(String(b2.date || "")),
        ),
      }))
      .sort((a, b) => b.leads - a.leads);

    const daysCount = dailySummary.length;
    const leadsAvg =
      daysCount > 0 ? (grandLeads / daysCount).toFixed(1) : "0.0";
    const joiningsAvg =
      daysCount > 0 ? (grandJoinings / daysCount).toFixed(1) : "0.0";
    const validRate =
      grandLeads > 0 ? ((grandValid / grandLeads) * 100).toFixed(1) : "0.0";
    const conversionRate =
      grandLeads > 0 ? ((grandJoinings / grandLeads) * 100).toFixed(1) : "0.0";
    const followupHandledRate =
      grandTotalFollowups > 0
        ? ((grandHandledFollowups / grandTotalFollowups) * 100).toFixed(1)
        : "0.0";

    const formatBranchesList = (accMap, parentTotal) =>
      Object.values(accMap || {})
        .filter((b) => b.count > 0)
        .map((b) => ({
          ...b,
          share:
            parentTotal > 0
              ? Number(((b.count / parentTotal) * 100).toFixed(1))
              : 0,
        }))
        .sort(
          (a, b) =>
            b.count - a.count || a.branch_name.localeCompare(b.branch_name),
        );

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
      const totalCnt = toSafeCount(grandSources[cfg.key]);
      return {
        key: cfg.key,
        name: cfg.label,
        color: cfg.color || "#4f46e5",
        count: totalCnt,
        dailyMap,
        branchesList: formatBranchesList(
          sourceBranchesAcc[cfg.key],
          totalCnt,
        ),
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
        const totalCnt = toSafeCount(grandSubSources[cfg.key]);
        return {
          key: cfg.key,
          name: cfg.label,
          parent: cfg.parent || "General",
          count: totalCnt,
          dailyMap,
          branchesList: formatBranchesList(
            subSourceBranchesAcc[cfg.key],
            totalCnt,
          ),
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

    const branchSourceRows = Object.values(branchSourceAcc)
      .filter((b) => b.sourceTotal > 0 || b.subSourceTotal > 0)
      .sort(
        (a, b) =>
          b.sourceTotal - a.sourceTotal ||
          a.branch_name.localeCompare(b.branch_name),
      );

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
      branchSourceRows,
      totals: {
        daysCount,
        total_leads: grandLeads,
        live_leads: grandLive,
        assigned_leads: grandAssigned,
        awaiting_leads: grandAwaiting,
        consigned_leads: grandConsigned,
        open_leads: grandOpen,
        valid_leads: grandValid,
        eligible_leads: grandEligible,
        interested_leads: grandInterested,
        followup_leads: grandFollowupLeads,
        total_joinings: grandJoinings,
        total_followups: grandTotalFollowups,
        handled_followups: grandHandledFollowups,
        unhandled_followups: grandUnhandledFollowups,
        leads_avg: leadsAvg,
        joinings_avg: joiningsAvg,
        valid_rate: validRate,
        conversion_rate: conversionRate,
        followup_handled_rate: followupHandledRate,
        sources: grandSources,
        sub_sources: grandSubSources,
      },
    };
  }, [
    rawDateWiseReports,
    selectedRegionId,
    selectedBranchId,
    selectedUserId,
    userCodeLookup,
  ]);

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

  const dailyFooterSums = useMemo(() => {
    const out = {
      leads: 0,
      live_leads: 0,
      assigned_leads: 0,
      open_leads: 0,
      valid_leads: 0,
      eligible_leads: 0,
      interested_leads: 0,
      followup_leads: 0,
      joinings: 0,
      total_followups: 0,
      handled_followups: 0,
      unhandled_followups: 0,
      direct: 0,
      website: 0,
      reference: 0,
      smo: 0,
      call: 0,
      live_chat: 0,
    };
    filteredDaily.forEach((d) => {
      out.leads += d.leads || 0;
      out.live_leads += d.live_leads || 0;
      out.assigned_leads += d.assigned_leads || 0;
      out.open_leads += d.open_leads || 0;
      out.valid_leads += d.valid_leads || 0;
      out.eligible_leads += d.eligible_leads || 0;
      out.interested_leads += d.interested_leads || 0;
      out.followup_leads += d.followup_leads || 0;
      out.joinings += d.joinings || 0;
      out.total_followups += d.total_followups || 0;
      out.handled_followups += d.handled_followups || 0;
      out.unhandled_followups += d.unhandled_followups || 0;
      SOURCE_FIELDS.forEach((sf) => {
        out[sf.key] += d[sf.key] || 0;
      });
    });
    out.conversion_pct =
      out.leads > 0 ? ((out.joinings / out.leads) * 100).toFixed(1) : "0.0";
    return out;
  }, [filteredDaily]);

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

  const activeMetricConfig = useMemo(
    () =>
      METRIC_OPTIONS.find((m) => m.key === matrixMetric) || METRIC_OPTIONS[0],
    [matrixMetric],
  );

  const branchMatrixTotals = useMemo(() => {
    const perDate = {};
    let grandTotal = 0;
    matrixDates.forEach((d) => {
      perDate[d.key] = 0;
    });
    filteredBranches.forEach((b) => {
      grandTotal += b[matrixMetric] || 0;
      matrixDates.forEach((d) => {
        perDate[d.key] += b.dailyMap?.[d.key]?.[matrixMetric] || 0;
      });
    });
    return { perDate, grandTotal };
  }, [filteredBranches, matrixDates, matrixMetric]);

  const userMatrixTotals = useMemo(() => {
    const perDate = {};
    let grandTotal = 0;
    matrixDates.forEach((d) => {
      perDate[d.key] = 0;
    });
    filteredUsers.forEach((u) => {
      grandTotal += u[matrixMetric] || 0;
      matrixDates.forEach((d) => {
        perDate[d.key] += u.dailyMap?.[d.key]?.[matrixMetric] || 0;
      });
    });
    return { perDate, grandTotal };
  }, [filteredUsers, matrixDates, matrixMetric]);

  // ---------------------------------------------------------------------------
  // Table Columns
  // ---------------------------------------------------------------------------
  const dailyColumns = useMemo(
    () => [
      {
        title: isMonthWise ? "Month" : "Date",
        dataIndex: "displayDate",
        key: "displayDate",
        fixed: "left",
        width: isMonthWise ? 205 : 150,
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
        title: "Leads",
        dataIndex: "leads",
        key: "leads",
        align: "right",
        width: 95,
        sorter: (a, b) => a.leads - b.leads,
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
        title: "Live",
        dataIndex: "live_leads",
        key: "live_leads",
        align: "right",
        width: 85,
        sorter: (a, b) => a.live_leads - b.live_leads,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#059669" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Assigned",
        dataIndex: "assigned_leads",
        key: "assigned_leads",
        align: "right",
        width: 100,
        sorter: (a, b) => a.assigned_leads - b.assigned_leads,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0284c7" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Open",
        dataIndex: "open_leads",
        key: "open_leads",
        align: "right",
        width: 85,
        sorter: (a, b) => a.open_leads - b.open_leads,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#d97706" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Valid",
        dataIndex: "valid_leads",
        key: "valid_leads",
        align: "right",
        width: 85,
        sorter: (a, b) => a.valid_leads - b.valid_leads,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#334155" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Eligible",
        dataIndex: "eligible_leads",
        key: "eligible_leads",
        align: "right",
        width: 90,
        sorter: (a, b) => a.eligible_leads - b.eligible_leads,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#334155" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Interested",
        dataIndex: "interested_leads",
        key: "interested_leads",
        align: "right",
        width: 110,
        sorter: (a, b) => a.interested_leads - b.interested_leads,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#7c3aed" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Follow-ups",
        dataIndex: "total_followups",
        key: "total_followups",
        align: "right",
        width: 120,
        sorter: (a, b) => a.total_followups - b.total_followups,
        render: (val, r) => (
          <div>
            <div style={{ fontWeight: 700, color: "#0284c7" }}>
              {formatCount(val)}
            </div>
            <div style={{ fontSize: "10px", color: "#64748b" }}>
              {formatCount(r.handled_followups)} Done
            </div>
          </div>
        ),
      },
      {
        title: "Joinings",
        dataIndex: "joinings",
        key: "joinings",
        align: "right",
        width: 95,
        sorter: (a, b) => a.joinings - b.joinings,
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#059669" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Conv. %",
        dataIndex: "conversion_pct",
        key: "conversion_pct",
        align: "right",
        width: 85,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#475569" }}>{val}%</span>
        ),
      },
      ...SOURCE_FIELDS.map((sf) => ({
        title: sf.label,
        dataIndex: sf.key,
        key: sf.key,
        align: "right",
        width: 105,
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
        width: 170,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0f172a" }}>{val}</span>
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
        title: "Users",
        dataIndex: "usersList",
        key: "usersCount",
        align: "center",
        width: 85,
        render: (list) => (
          <span style={{ fontWeight: 600, color: "#334155" }}>
            {Array.isArray(list) ? list.length : 0}
          </span>
        ),
      },
      {
        title: "Total Leads",
        dataIndex: "leads",
        key: "leads",
        align: "right",
        width: 115,
        sorter: (a, b) => a.leads - b.leads,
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
        title: "Joinings",
        dataIndex: "joinings",
        key: "joinings",
        align: "right",
        width: 105,
        sorter: (a, b) => a.joinings - b.joinings,
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#059669" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Follow-ups",
        dataIndex: "followups",
        key: "followups",
        align: "right",
        width: 115,
        sorter: (a, b) => a.followups - b.followups,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 700,
                color: val > 0 ? "#0284c7" : "#94a3b8",
              }}
            >
              {formatCount(val)}
            </div>
            {val > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.handled)} Done
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Conv. %",
        dataIndex: "convPct",
        key: "convPct",
        align: "right",
        width: 90,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#475569" }}>{val}%</span>
        ),
      },
      {
        title: "Leads Share %",
        dataIndex: "leads",
        key: "share_pct",
        align: "right",
        fixed: "right",
        width: 165,
        render: (val) => {
          const pct =
            parsedData.totals.total_leads > 0
              ? ((val / parsedData.totals.total_leads) * 100).toFixed(1)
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
                  width: 56,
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
      parsedData.totals.total_leads,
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
      width: 110,
      sorter: (a, b) =>
        (a.dailyMap?.[d.key]?.[matrixMetric] || 0) -
        (b.dailyMap?.[d.key]?.[matrixMetric] || 0),
      render: (_, row) => {
        const dayCell = row.dailyMap?.[d.key];
        const count = dayCell?.[matrixMetric] || 0;
        if (!count) return EMPTY_MATRIX_CELL;
        const rankedUsers = [...(dayCell?.topUsers || [])]
          .map((u) => ({
            id: u.id,
            user_name: u.user_name,
            count: u[matrixMetric] || 0,
          }))
          .filter((u) => u.count > 0)
          .sort((a, b) => b.count - a.count);

        return (
          <div
            className="accounts_matrix_cell"
            onMouseEnter={(e) =>
              matrixTooltipRef.current?.show(
                {
                  count,
                  metricLabel: activeMetricConfig.shortLabel,
                  metricColor: activeMetricConfig.color,
                  displayDate: d.displayDate,
                  weekday: d.weekday,
                  entityType: "branch",
                  entityName: row.name,
                  subLabel: row.region_name,
                  rangeTotal: row[matrixMetric],
                  topUsers: rankedUsers,
                },
                e.currentTarget,
              )
            }
            onMouseLeave={() => matrixTooltipRef.current?.hide()}
          >
            <div style={{ fontWeight: 700, color: activeMetricConfig.color }}>
              {formatCount(count)}
            </div>
          </div>
        );
      },
    }));

    const fixedRight = {
      title: "Total",
      dataIndex: matrixMetric,
      key: "total",
      fixed: "right",
      align: "right",
      width: 122,
      sorter: (a, b) => (a[matrixMetric] || 0) - (b[matrixMetric] || 0),
      render: (val) => (
        <span style={{ fontWeight: 800, color: activeMetricConfig.color }}>
          {formatCount(val)}
        </span>
      ),
    };

    return [...fixedLeft, ...dateCols, fixedRight];
  }, [
    matrixDates,
    matrixMetric,
    activeMetricConfig,
    branchPagination.page,
    branchPagination.limit,
  ]);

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
        width: 220,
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
        width: 145,
        render: (val) => (
          <span style={{ color: "#334155", fontWeight: 500 }}>{val}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region_name",
        key: "region_name",
        width: 110,
        render: (val) => renderRegionTag(val),
      },
      {
        title: "Total Leads",
        dataIndex: "leads",
        key: "leads",
        align: "right",
        width: 110,
        sorter: (a, b) => a.leads - b.leads,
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
        title: "Joinings",
        dataIndex: "joinings",
        key: "joinings",
        align: "right",
        width: 100,
        sorter: (a, b) => a.joinings - b.joinings,
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#059669" : "#94a3b8",
            }}
          >
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Follow-ups",
        dataIndex: "followups",
        key: "followups",
        align: "right",
        width: 115,
        sorter: (a, b) => a.followups - b.followups,
        render: (val, r) => (
          <div>
            <div
              style={{
                fontWeight: 700,
                color: val > 0 ? "#0284c7" : "#94a3b8",
              }}
            >
              {formatCount(val)}
            </div>
            {val > 0 && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {formatCount(r.handled)} Done
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Conv. %",
        dataIndex: "convPct",
        key: "convPct",
        align: "right",
        width: 90,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#475569" }}>{val}%</span>
        ),
      },
      {
        title: "Leads Share %",
        dataIndex: "leads",
        key: "share_pct",
        align: "right",
        fixed: "right",
        width: 165,
        render: (val) => {
          const pct =
            parsedData.totals.total_leads > 0
              ? ((val / parsedData.totals.total_leads) * 100).toFixed(1)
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
                  width: 56,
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
    [parsedData.totals.total_leads, userPagination.page, userPagination.limit],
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
      width: 110,
      sorter: (a, b) =>
        (a.dailyMap?.[d.key]?.[matrixMetric] || 0) -
        (b.dailyMap?.[d.key]?.[matrixMetric] || 0),
      render: (_, row) => {
        const dayCell = row.dailyMap?.[d.key];
        const count = dayCell?.[matrixMetric] || 0;
        if (!count) return EMPTY_MATRIX_CELL;
        const extraInfo =
          matrixMetric === "followups"
            ? `Handled: ${formatCount(dayCell?.handled)} | Pending: ${formatCount(dayCell?.unhandled)}`
            : `Joinings: ${formatCount(dayCell?.joinings)} | Leads: ${formatCount(dayCell?.leads)}`;
        return (
          <div
            className="accounts_matrix_cell"
            onMouseEnter={(e) =>
              matrixTooltipRef.current?.show(
                {
                  count,
                  metricLabel: activeMetricConfig.shortLabel,
                  metricColor: activeMetricConfig.color,
                  displayDate: d.displayDate,
                  weekday: d.weekday,
                  entityType: "user",
                  entityName: row.user_name,
                  entityBadge: row.view_user_id,
                  subLabel: row.branch_name,
                  rangeTotal: row[matrixMetric],
                  extraInfo,
                },
                e.currentTarget,
              )
            }
            onMouseLeave={() => matrixTooltipRef.current?.hide()}
          >
            <div style={{ fontWeight: 700, color: activeMetricConfig.color }}>
              {formatCount(count)}
            </div>
          </div>
        );
      },
    }));

    const fixedRight = {
      title: "Total",
      dataIndex: matrixMetric,
      key: "total",
      fixed: "right",
      align: "right",
      width: 122,
      sorter: (a, b) => (a[matrixMetric] || 0) - (b[matrixMetric] || 0),
      render: (val) => (
        <span style={{ fontWeight: 800, color: activeMetricConfig.color }}>
          {formatCount(val)}
        </span>
      ),
    };

    return [...fixedLeft, ...dateCols, fixedRight];
  }, [
    matrixDates,
    matrixMetric,
    activeMetricConfig,
    branchPagination.page,
    branchPagination.limit,
  ]);

  // ---------------------------------------------------------------------------
  // Exports: Excel & Paginated PDF
  // ---------------------------------------------------------------------------
  const handleExportExcel = () => {
    if (isLoading || parsedData.dailySummary.length === 0) {
      CommonMessage("warning", "No Pre-Sales data available to export");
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
        { Metric: "Report", Value: "Pre-Sales Detailed Report" },
        { Metric: "Date Range", Value: `${sStr} to ${eStr}` },
        { Metric: "Total Leads", Value: parsedData.totals.total_leads },
        {
          Metric: "Picked from Live Leads",
          Value: parsedData.totals.live_leads,
        },
        {
          Metric: "Picked from Assigned Leads",
          Value: parsedData.totals.assigned_leads,
        },
        {
          Metric: "Picked from Open Leads",
          Value: parsedData.totals.open_leads,
        },
        { Metric: "Valid Leads", Value: parsedData.totals.valid_leads },
        { Metric: "Eligible Leads", Value: parsedData.totals.eligible_leads },
        {
          Metric: "Interested Leads",
          Value: parsedData.totals.interested_leads,
        },
        { Metric: "Total Joinings", Value: parsedData.totals.total_joinings },
        {
          Metric: "Net Conversion %",
          Value: `${parsedData.totals.conversion_rate}%`,
        },
        {
          Metric: "Total Follow-ups",
          Value: parsedData.totals.total_followups,
        },
        {
          Metric: "Handled Follow-ups",
          Value: parsedData.totals.handled_followups,
        },
        {
          Metric: "Pending Follow-ups",
          Value: parsedData.totals.unhandled_followups,
        },
        {
          Metric: isMonthWise ? "Monthly Avg Leads" : "Daily Avg Leads",
          Value: parsedData.totals.leads_avg,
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
          "Total Leads": d.leads,
          Live: d.live_leads,
          Assigned: d.assigned_leads,
          Open: d.open_leads,
          Valid: d.valid_leads,
          Eligible: d.eligible_leads,
          Interested: d.interested_leads,
          "Follow-up Leads": d.followup_leads,
          Joinings: d.joinings,
          "Conv %": `${d.conversion_pct}%`,
          "Total Follow-ups": d.total_followups,
          "Handled Follow-ups": d.handled_followups,
          "Pending Follow-ups": d.unhandled_followups,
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
        "Total Leads": b.leads,
        Joinings: b.joinings,
        "Total Follow-ups": b.followups,
        "Handled Follow-ups": b.handled,
        "Conv %": `${b.convPct}%`,
        "Leads Share %":
          parsedData.totals.total_leads > 0
            ? `${((b.leads / parsedData.totals.total_leads) * 100).toFixed(1)}%`
            : "0.0%",
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(branchSummaryRows),
        "Branch Summary",
      );

      const branchMatrixRows = [];
      (parsedData.allBranches || []).forEach((b, idx) => {
        METRIC_OPTIONS.forEach((m) => {
          const r = {
            "S.No": idx + 1,
            Branch: b.name,
            Region: b.region_name,
            Metric: m.label,
            Total: b[m.key] || 0,
          };
          matrixDates.forEach((d) => {
            r[d.displayDate] = b.dailyMap?.[d.key]?.[m.key] || 0;
          });
          branchMatrixRows.push(r);
        });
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
        "Total Leads": u.leads,
        Joinings: u.joinings,
        "Total Follow-ups": u.followups,
        "Handled Follow-ups": u.handled,
        "Conv %": `${u.convPct}%`,
        "Leads Share %":
          parsedData.totals.total_leads > 0
            ? `${((u.leads / parsedData.totals.total_leads) * 100).toFixed(1)}%`
            : "0.0%",
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(userSummaryRows),
        "User Summary",
      );

      const userMatrixRows = [];
      (parsedData.allUsers || []).forEach((u, idx) => {
        METRIC_OPTIONS.forEach((m) => {
          const r = {
            "S.No": idx + 1,
            "User ID": u.view_user_id,
            "User Name": u.user_name,
            Branch: u.branch_name,
            Region: u.region_name,
            Metric: m.label,
            Total: u[m.key] || 0,
          };
          matrixDates.forEach((d) => {
            r[d.displayDate] = u.dailyMap?.[d.key]?.[m.key] || 0;
          });
          userMatrixRows.push(r);
        });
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

      const leadSourceBranchRows = [];
      let lsBranchSno = 1;
      (parsedData.leadSources || []).forEach((s) => {
        (s.branchesList || []).forEach((br) => {
          const rowObj = {
            "S.No": lsBranchSno++,
            "Lead Source": s.name,
            Branch: br.branch_name,
            Region: br.region_name,
            "Share (%)": `${br.share}%`,
            Total: br.count,
          };
          (parsedData.dailySummary || []).forEach((d) => {
            const strictDate = moment(d.date, "YYYY-MM-DD", true);
            const colLabel =
              d.excelCol ||
              (strictDate.isValid()
                ? strictDate.format("DD-MMM-YY")
                : d.displayDate);
            rowObj[colLabel] = br.dailyMap?.[d.key] || 0;
          });
          leadSourceBranchRows.push(rowObj);
        });
      });
      if (leadSourceBranchRows.length === 0) {
        leadSourceBranchRows.push({
          "S.No": 1,
          "Lead Source": "No Data",
          Branch: "-",
          Region: "-",
          "Share (%)": "0%",
          Total: 0,
        });
      }
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(leadSourceBranchRows),
        "Lead Sources Branch-Wise",
      );

      const leadSubSourceBranchRows = [];
      let lssBranchSno = 1;
      (parsedData.leadSubSources || []).forEach((sub) => {
        (sub.branchesList || []).forEach((br) => {
          const rowObj = {
            "S.No": lssBranchSno++,
            "Sub-Source": sub.name,
            Channel: sub.parent,
            Branch: br.branch_name,
            Region: br.region_name,
            "Share (%)": `${br.share}%`,
            Total: br.count,
          };
          (parsedData.dailySummary || []).forEach((d) => {
            const strictDate = moment(d.date, "YYYY-MM-DD", true);
            const colLabel =
              d.excelCol ||
              (strictDate.isValid()
                ? strictDate.format("DD-MMM-YY")
                : d.displayDate);
            rowObj[colLabel] = br.dailyMap?.[d.key] || 0;
          });
          leadSubSourceBranchRows.push(rowObj);
        });
      });
      if (leadSubSourceBranchRows.length === 0) {
        leadSubSourceBranchRows.push({
          "S.No": 1,
          "Sub-Source": "No Data",
          Channel: "-",
          Branch: "-",
          Region: "-",
          "Share (%)": "0%",
          Total: 0,
        });
      }
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(leadSubSourceBranchRows),
        "Lead Sub-Sources Branch-Wise",
      );

      const sFile = selectedDates?.[0]
        ? moment(selectedDates[0]).format("DD-MMM-YYYY")
        : "Start";
      const eFile = selectedDates?.[1]
        ? moment(selectedDates[1]).format("DD-MMM-YYYY")
        : "End";
      XLSX.writeFile(
        wb,
        `PreSales ${isMonthWise ? "Month-Wise " : ""}Detailed Report ${sFile} to ${eFile}.xlsx`,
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
    const toastKey = "presales-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Pre-Sales Detailed PDF...",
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
        filename: `PreSales Detailed Report ${sStr} to ${eStr}.pdf`,
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Pre-Sales Detailed PDF (${curr}/${total})...`,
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

  // Expandable row for Date-Wise / Month-Wise Ledger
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
        <div style={{ fontSize: "12px", fontWeight: 700, color: "#1e293b" }}>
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
          <span style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>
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
                <strong style={{ fontSize: "12.5px", color: "#0f172a" }}>
                  {reg.region}
                </strong>
                <span
                  style={{
                    fontSize: 12,
                    color: "#4f46e5",
                    fontWeight: 700,
                  }}
                >
                  Leads: {formatCount(reg.leads)} | Join:{" "}
                  {formatCount(reg.joinings)}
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
                        color: br.leads > 0 ? "#4f46e5" : "#64748b",
                      }}
                    >
                      {formatCount(br.leads)} ({formatCount(br.joinings)} Join)
                    </span>
                  </div>

                  {(br.users || []).length > 0 && (
                    <div style={{ paddingLeft: 10, marginTop: 2 }}>
                      {br.users.map((u, uIdx) => (
                        <div
                          key={u.id || uIdx}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "10.5px",
                            color: "#64748b",
                            marginBottom: "4px",
                          }}
                        >
                          <span>
                            {u.view_user_id} - {u.user_name}
                          </span>
                          <span style={{ fontWeight: 600, color: "#4f46e5" }}>
                            {formatCount(u.leads)}L / {formatCount(u.joinings)}J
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
          <div className="presales_header_icon_box">
            <TbReportAnalytics />
          </div>
          <div>
            <h1 className="presales_header_title">Pre-Sales Report</h1>
            <p className="presales_header_subtitle">
              {isMonthWise ? "Month-wise" : "Date-wise"} lead inflow, funnel
              stages, branch breakdown, and user performance analytics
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
                      label="Select Date"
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
        <PreSalesDetailsSkeleton />
      ) : (
        <>
          {/* 4 KPI Cards */}
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Total Leads</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.total_leads)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#eef2ff", color: "#4f46e5" }}
                  >
                    <TbTargetArrow size={20} />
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
                    {isMonthWise ? "Monthly Avg" : "Daily Avg"}:{" "}
                    {parsedData.totals.leads_avg} ({parsedData.totals.daysCount}{" "}
                    {isMonthWise ? "months" : "days"})
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Valid & Interested</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#7c3aed", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.valid_leads)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#f5f3ff", color: "#7c3aed" }}
                  >
                    <FiTrendingUp size={19} />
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
                    {parsedData.totals.valid_rate}% Valid •{" "}
                    {formatCount(parsedData.totals.interested_leads)} Interested
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Total Follow-ups</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#0284c7", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.total_followups)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#e0f2fe", color: "#0284c7" }}
                  >
                    <FiPhoneCall size={18} />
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
                    {parsedData.totals.followup_handled_rate}% Handled (
                    {formatCount(parsedData.totals.handled_followups)})
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Total Joinings</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.total_joinings)}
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
                    {parsedData.totals.conversion_rate}% Net Conv. • Avg{" "}
                    {parsedData.totals.joinings_avg}/
                    {isMonthWise ? "month" : "day"}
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
                  {METRIC_OPTIONS.map((m) => {
                    const isActive = matrixMetric === m.key;
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => setMatrixMetric(m.key)}
                        style={{
                          padding: "4px 11px",
                          borderRadius: 999,
                          border: isActive
                            ? `1px solid ${m.color}`
                            : "1px solid #e2e8f0",
                          background: isActive ? `${m.color}14` : "#f8fafc",
                          color: isActive ? m.color : "#475569",
                          fontSize: "11.5px",
                          fontWeight: 700,
                          cursor: "pointer",
                          transition: "all 0.16s ease",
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
                        (total, col) => total + (col.width || 95),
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
                              {formatCount(dailyFooterSums.leads)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            <span style={{ color: "#059669" }}>
                              {formatCount(dailyFooterSums.live_leads)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <span style={{ color: "#0284c7" }}>
                              {formatCount(dailyFooterSums.assigned_leads)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            <span style={{ color: "#d97706" }}>
                              {formatCount(dailyFooterSums.open_leads)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            {formatCount(dailyFooterSums.valid_leads)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={7} align="right">
                            {formatCount(dailyFooterSums.eligible_leads)}
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={8} align="right">
                            <span style={{ color: "#7c3aed" }}>
                              {formatCount(dailyFooterSums.interested_leads)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={9} align="right">
                            <span style={{ color: "#0284c7" }}>
                              {formatCount(dailyFooterSums.total_followups)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={10} align="right">
                            <span style={{ color: "#059669" }}>
                              {formatCount(dailyFooterSums.joinings)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={11} align="right">
                            {dailyFooterSums.conversion_pct}%
                          </Table.Summary.Cell>
                          {SOURCE_FIELDS.map((sf, idx) => (
                            <Table.Summary.Cell
                              key={`sum-${sf.key}`}
                              index={12 + idx}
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
                          (total, col) => total + (col.width || 115),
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
                      summary={() => {
                        const totLeads = filteredBranches.reduce(
                          (s, b) => s + (b.leads || 0),
                          0,
                        );
                        const totJoin = filteredBranches.reduce(
                          (s, b) => s + (b.joinings || 0),
                          0,
                        );
                        const totFup = filteredBranches.reduce(
                          (s, b) => s + (b.followups || 0),
                          0,
                        );
                        const conv =
                          totLeads > 0
                            ? ((totJoin / totLeads) * 100).toFixed(1)
                            : "0.0";
                        return (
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
                                  {formatCount(totLeads)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={6} align="right">
                                <span style={{ color: "#059669" }}>
                                  {formatCount(totJoin)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={7} align="right">
                                <span style={{ color: "#0284c7" }}>
                                  {formatCount(totFup)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={8} align="right">
                                {conv}%
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={9} align="right">
                                100.0%
                              </Table.Summary.Cell>
                            </Table.Summary.Row>
                          </Table.Summary>
                        );
                      }}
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
                          (total, col) => total + (col.width || 110),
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
                                      color:
                                        colSum > 0
                                          ? activeMetricConfig.color
                                          : "#94a3b8",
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
                              <span style={{ color: activeMetricConfig.color }}>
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
                          (total, col) => total + (col.width || 115),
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
                      summary={() => {
                        const totLeads = filteredUsers.reduce(
                          (s, u) => s + (u.leads || 0),
                          0,
                        );
                        const totJoin = filteredUsers.reduce(
                          (s, u) => s + (u.joinings || 0),
                          0,
                        );
                        const totFup = filteredUsers.reduce(
                          (s, u) => s + (u.followups || 0),
                          0,
                        );
                        const conv =
                          totLeads > 0
                            ? ((totJoin / totLeads) * 100).toFixed(1)
                            : "0.0";
                        return (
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
                                  {formatCount(totLeads)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={6} align="right">
                                <span style={{ color: "#059669" }}>
                                  {formatCount(totJoin)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={7} align="right">
                                <span style={{ color: "#0284c7" }}>
                                  {formatCount(totFup)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={8} align="right">
                                {conv}%
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={9} align="right">
                                100.0%
                              </Table.Summary.Cell>
                            </Table.Summary.Row>
                          </Table.Summary>
                        );
                      }}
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
                          (total, col) => total + (col.width || 110),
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
                                      color:
                                        colSum > 0
                                          ? activeMetricConfig.color
                                          : "#94a3b8",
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
                              <span style={{ color: activeMetricConfig.color }}>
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
                : sourceViewMode === "branchwise"
                  ? "Branch-Wise"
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
                  const cellAccent = isSubView
                    ? "#059669"
                    : record.color || "#4f46e5";
                  const topBranches = (record.branchesList || [])
                    .map((br) => ({
                      id: br.key,
                      user_name: br.branch_name,
                      count: toSafeCount(br?.dailyMap?.[d.key]),
                    }))
                    .filter((br) => br.count > 0)
                    .sort((a, b) => b.count - a.count);

                  return (
                    <div
                      className="accounts_matrix_cell"
                      onMouseEnter={(e) =>
                        matrixTooltipRef.current?.show(
                          {
                            count: val,
                            metricLabel: isSubView
                              ? "Sub-Source Leads"
                              : "Source Leads",
                            metricColor: cellAccent,
                            displayDate: d.displayDate,
                            weekday: d.weekday,
                            entityType: "source",
                            entityName: record.name,
                            subLabel: isSubView ? record.parent : undefined,
                            rangeTotal: record.count,
                            breakdownTitle: `Branch Breakdown (${topBranches.length})`,
                            maxBreakdownItems: 7,
                            topUsers: topBranches,
                          },
                          e.currentTarget,
                        )
                      }
                      onMouseLeave={() => matrixTooltipRef.current?.hide()}
                    >
                      <span
                        style={{
                          fontWeight: 700,
                          color: cellAccent,
                        }}
                      >
                        {formatCount(val)}
                      </span>
                    </div>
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

            const buildSourceBranchMatrixColumns = (isSubView, itemsList) => {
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
                  title: "Branch",
                  dataIndex: "branch_name",
                  key: "branch_name",
                  width: 165,
                  fixed: "left",
                  render: (val) => (
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      {val}
                    </span>
                  ),
                },
                {
                  title: "Region",
                  dataIndex: "region_name",
                  key: "region_name",
                  width: 108,
                  fixed: "left",
                  render: (val) => renderRegionTag(val),
                },
              ];

              const itemCols = (itemsList || []).map((item) => {
                const colColor = isSubView ? "#059669" : item.color || "#4f46e5";
                return {
                  title: (
                    <div style={{ textAlign: "right", lineHeight: 1.2 }}>
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          fontWeight: 700,
                          fontSize: "11.5px",
                          color: "#0f172a",
                        }}
                      >
                        {!isSubView && (
                          <span
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: "50%",
                              backgroundColor: colColor,
                              display: "inline-block",
                            }}
                          />
                        )}
                        <span>{item.name}</span>
                      </div>
                      {isSubView && item.parent && (
                        <div
                          style={{
                            fontSize: "9.5px",
                            fontWeight: 500,
                            color: "#64748b",
                          }}
                        >
                          {item.parent}
                        </div>
                      )}
                    </div>
                  ),
                  key: `br-src-col-${item.key}`,
                  width: isSubView ? 124 : 114,
                  align: "right",
                  sorter: (a, b) =>
                    ((isSubView
                      ? a.subSourceCounts?.[item.key]
                      : a.sourceCounts?.[item.key]) || 0) -
                    ((isSubView
                      ? b.subSourceCounts?.[item.key]
                      : b.sourceCounts?.[item.key]) || 0),
                  render: (_, br) => {
                    const val = toSafeCount(
                      isSubView
                        ? br.subSourceCounts?.[item.key]
                        : br.sourceCounts?.[item.key],
                    );
                    if (val === 0) return EMPTY_MATRIX_CELL;
                    return (
                      <span style={{ fontWeight: 700, color: colColor }}>
                        {formatCount(val)}
                      </span>
                    );
                  },
                };
              });

              return [
                ...fixedLeft,
                ...itemCols,
                {
                  title: "TOTAL",
                  key: "total",
                  width: 118,
                  align: "right",
                  fixed: "right",
                  sorter: (a, b) =>
                    ((isSubView ? a.subSourceTotal : a.sourceTotal) || 0) -
                    ((isSubView ? b.subSourceTotal : b.sourceTotal) || 0),
                  render: (_, br) => {
                    const tot = toSafeCount(
                      isSubView ? br.subSourceTotal : br.sourceTotal,
                    );
                    return (
                      <span
                        style={{
                          fontWeight: 800,
                          color:
                            tot > 0
                              ? isSubView
                                ? "#059669"
                                : "#4f46e5"
                              : "#94a3b8",
                        }}
                      >
                        {formatCount(tot)}
                      </span>
                    );
                  },
                },
              ];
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
            const branchMatrixCols = buildSourceBranchMatrixColumns(
              isSubSourceActive,
              activeRecords,
            );
            const activeBranchSourceRows = parsedData.branchSourceRows || [];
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
                      <button
                        type="button"
                        className={`accounts_details_subtab_btn ${sourceViewMode === "branchwise" ? "active" : ""}`}
                        style={{ padding: "4px 12px", fontSize: "12px" }}
                        onClick={() => setSourceViewMode("branchwise")}
                      >
                        Branch-Wise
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
                        42,
                      ),
                    }}
                    expandable={{
                      columnWidth: 42,
                      fixed: "left",
                      rowExpandable: (record) =>
                        (record.branchesList?.length || 0) > 0,
                      expandIcon: ({ expanded, onExpand, record }) =>
                        renderExpandIcon({
                          expanded,
                          onExpand,
                          record,
                          hasChildren: (record.branchesList?.length || 0) > 0,
                        }),
                      expandedRowRender: (record) => (
                        <SourceBranchMatrixPanel
                          record={record}
                          dailySummary={parsedData.dailySummary}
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
                            colSpan={leftFixedColSpan - 1}
                          >
                            GRAND TOTAL ({activeRecords.length}{" "}
                            {isSubSourceActive ? "Sub-Sources" : "Sources"})
                          </Table.Summary.Cell>
                          {(parsedData.dailySummary || []).map((d, dIdx) => {
                            const colSum = activePeriodTotals?.[d.key] || 0;
                            return (
                              <Table.Summary.Cell
                                key={`src-tot-${d.key}`}
                                index={1 + leftFixedColSpan + dIdx}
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
                              1 +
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
                ) : sourceViewMode === "branchwise" ? (
                  <div
                    key={`src-branchwise-${sourceBreakdownTab}`}
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      disableLocalPagination={true}
                      floatingScrollOnPageScroll={true}
                      columns={branchMatrixCols}
                      dataSource={activeBranchSourceRows}
                      scroll={{
                        x: branchMatrixCols.reduce(
                          (total, col) => total + (col.width || 114),
                          42,
                        ),
                      }}
                      expandable={{
                        columnWidth: 42,
                        fixed: "left",
                        rowExpandable: () =>
                          (parsedData.dailySummary || []).length > 0,
                        expandIcon: ({ expanded, onExpand, record }) =>
                          renderExpandIcon({
                            expanded,
                            onExpand,
                            record,
                            hasChildren:
                              (parsedData.dailySummary || []).length > 0,
                          }),
                        expandedRowRender: (br) => (
                          <div
                            style={{
                              padding: "12px 14px 14px 28px",
                              background: "#f8fafc",
                              borderTop: "1px solid #e2e8f0",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                marginBottom: 8,
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "12px",
                                  fontWeight: 700,
                                  color: "#0f172a",
                                }}
                              >
                                {br.branch_name} ({br.region_name}) —{" "}
                                {isMonthWise ? "Month-Wise" : "Date-Wise"}{" "}
                                {isSubSourceActive
                                  ? "Sub-Sources"
                                  : "Lead Sources"}
                              </span>
                              <span
                                style={{
                                  fontSize: "11.5px",
                                  fontWeight: 700,
                                  color: isSubSourceActive
                                    ? "#059669"
                                    : "#4f46e5",
                                }}
                              >
                                Branch Total:{" "}
                                {formatCount(
                                  isSubSourceActive
                                    ? br.subSourceTotal
                                    : br.sourceTotal,
                                )}
                              </span>
                            </div>
                            <CommonTable
                              className="accounts_details_table accounts_nested_table"
                              rowKey="key"
                              size="small"
                              checkBox="false"
                              sticky={false}
                              disableLocalPagination={true}
                              dataSource={parsedData.dailySummary || []}
                              scroll={{ x: "max-content" }}
                              columns={[
                                {
                                  title: isMonthWise ? "Month" : "Date",
                                  dataIndex: "displayDate",
                                  key: "displayDate",
                                  width: 150,
                                  fixed: "left",
                                  render: (val, d) => (
                                    <span
                                      style={{
                                        fontWeight: 600,
                                        color: "#1e293b",
                                      }}
                                    >
                                      {val}{" "}
                                      {!isMonthWise && d.weekday ? (
                                        <span
                                          style={{
                                            fontSize: "10px",
                                            color: "#64748b",
                                          }}
                                        >
                                          ({d.weekday})
                                        </span>
                                      ) : null}
                                    </span>
                                  ),
                                },
                                ...(activeRecords || []).map((item) => ({
                                  title: item.name,
                                  key: `br-day-src-${item.key}`,
                                  width: 108,
                                  align: "right",
                                  render: (_, d) => {
                                    const dayObj = isSubSourceActive
                                      ? br.subSourceDailyMap?.[d.key]
                                      : br.sourceDailyMap?.[d.key];
                                    const v = toSafeCount(dayObj?.[item.key]);
                                    return v > 0 ? (
                                      <span
                                        style={{
                                          fontWeight: 700,
                                          color: isSubSourceActive
                                            ? "#059669"
                                            : item.color || "#4f46e5",
                                        }}
                                      >
                                        {formatCount(v)}
                                      </span>
                                    ) : (
                                      EMPTY_MATRIX_CELL
                                    );
                                  },
                                })),
                                {
                                  title: "Day Total",
                                  key: "dayTotal",
                                  width: 100,
                                  align: "right",
                                  fixed: "right",
                                  render: (_, d) => {
                                    const dayObj = isSubSourceActive
                                      ? br.subSourceDailyMap?.[d.key]
                                      : br.sourceDailyMap?.[d.key];
                                    const sum = (activeRecords || []).reduce(
                                      (acc, item) =>
                                        acc + toSafeCount(dayObj?.[item.key]),
                                      0,
                                    );
                                    return (
                                      <span
                                        style={{
                                          fontWeight: 800,
                                          color:
                                            sum > 0
                                              ? isSubSourceActive
                                                ? "#059669"
                                                : "#4f46e5"
                                              : "#94a3b8",
                                        }}
                                      >
                                        {formatCount(sum)}
                                      </span>
                                    );
                                  },
                                },
                              ]}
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
                              ALL BRANCHES ({activeBranchSourceRows.length})
                            </Table.Summary.Cell>
                            {(activeRecords || []).map((item, iIdx) => {
                              const sumCol = activeBranchSourceRows.reduce(
                                (s, br) =>
                                  s +
                                  toSafeCount(
                                    isSubSourceActive
                                      ? br.subSourceCounts?.[item.key]
                                      : br.sourceCounts?.[item.key],
                                  ),
                                0,
                              );
                              return (
                                <Table.Summary.Cell
                                  key={`br-src-tot-${item.key}`}
                                  index={4 + iIdx}
                                  align="right"
                                >
                                  <span
                                    style={{
                                      color:
                                        sumCol > 0
                                          ? isSubSourceActive
                                            ? "#059669"
                                            : item.color || "#4f46e5"
                                          : "#94a3b8",
                                    }}
                                  >
                                    {sumCol > 0 ? formatCount(sumCol) : "–"}
                                  </span>
                                </Table.Summary.Cell>
                              );
                            })}
                            <Table.Summary.Cell
                              index={4 + (activeRecords || []).length}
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
                                {formatCount(
                                  activeBranchSourceRows.reduce(
                                    (s, br) =>
                                      s +
                                      toSafeCount(
                                        isSubSourceActive
                                          ? br.subSourceTotal
                                          : br.sourceTotal,
                                      ),
                                    0,
                                  ),
                                )}
                              </span>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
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
                        rowExpandable: (record) =>
                          datesCount > 0 ||
                          (record.branchesList?.length || 0) > 0,
                        expandIcon: ({ expanded, onExpand, record }) =>
                          datesCount > 0 ||
                          (record.branchesList?.length || 0) > 0 ? (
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
                  (b) => String(b?.region_id ?? "").trim() === activeRegionVal,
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
                  (b) => String(b?.id ?? "").trim() === activeBranchVal,
                )?.name ||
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

            // SECTION 1: Overview KPIs + Date-Wise / Month-Wise Pre-Sales Ledger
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
                                PRE-SALES DETAILED REPORT
                              </h2>
                              <div
                                style={{
                                  fontSize: 10.5,
                                  color: "#64748b",
                                  marginTop: 1,
                                }}
                              >
                                {isMonthWise
                                  ? "Month-Wise Pre-Sales Funnel & Conversion Ledger"
                                  : "Date-Wise Pre-Sales Funnel & Conversion Ledger"}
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
                              label: "TOTAL LEADS",
                              val: formatCount(parsedData.totals.total_leads),
                              sub: `${isMonthWise ? "Monthly Avg" : "Daily Avg"}: ${parsedData.totals.leads_avg}`,
                              color: "#4f46e5",
                              bg: "#eef2ff",
                            },
                            {
                              label: "VALID & INTERESTED",
                              val: formatCount(parsedData.totals.valid_leads),
                              sub: `${parsedData.totals.valid_rate}% Valid | ${formatCount(parsedData.totals.interested_leads)} Int.`,
                              color: "#7c3aed",
                              bg: "#f5f3ff",
                            },
                            {
                              label: "TOTAL FOLLOW-UPS",
                              val: formatCount(
                                parsedData.totals.total_followups,
                              ),
                              sub: `${parsedData.totals.followup_handled_rate}% Handled`,
                              color: "#0284c7",
                              bg: "#e0f2fe",
                            },
                            {
                              label: "TOTAL JOININGS",
                              val: formatCount(
                                parsedData.totals.total_joinings,
                              ),
                              sub: `${parsedData.totals.conversion_rate}% Net Conv.`,
                              color: "#059669",
                              bg: "#ecfdf5",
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
                        `${isMonthWise ? "MONTH-WISE" : "DATE-WISE"} PRE-SALES LEDGER (${dIdx + 1}/${dailyChunks.length})`,
                        `${dailyList.length} ${isMonthWise ? "Months" : "Days"} Breakdown — Continued`,
                        "#4f46e5",
                      )
                    )}

                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 8,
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
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Leads
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Live
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Asgn.
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Valid
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Elig.
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Int.
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            F-ups
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Join
                          </th>
                          <th
                            style={{ padding: "5px 3px", textAlign: "right" }}
                          >
                            Conv%
                          </th>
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
                                padding: "4px 3px",
                                textAlign: "right",
                                fontWeight: 800,
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(d.leads)}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              {formatCount(d.live_leads)}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              {formatCount(d.assigned_leads)}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              {formatCount(d.valid_leads)}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              {formatCount(d.eligible_leads)}
                            </td>
                            <td
                              style={{
                                padding: "4px 3px",
                                textAlign: "right",
                                color: "#7c3aed",
                              }}
                            >
                              {formatCount(d.interested_leads)}
                            </td>
                            <td
                              style={{
                                padding: "4px 3px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatCount(d.total_followups)}
                            </td>
                            <td
                              style={{
                                padding: "4px 3px",
                                textAlign: "right",
                                fontWeight: 800,
                                color: "#059669",
                              }}
                            >
                              {formatCount(d.joinings)}
                            </td>
                            <td
                              style={{ padding: "4px 3px", textAlign: "right" }}
                            >
                              {d.conversion_pct}%
                            </td>
                          </tr>
                        ))}

                        {isLast && (
                          <tr
                            style={{
                              background: "#eef2ff",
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
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(parsedData.totals.total_leads)}
                            </td>
                            <td
                              style={{ padding: "5px 3px", textAlign: "right" }}
                            >
                              {formatCount(parsedData.totals.live_leads)}
                            </td>
                            <td
                              style={{ padding: "5px 3px", textAlign: "right" }}
                            >
                              {formatCount(parsedData.totals.assigned_leads)}
                            </td>
                            <td
                              style={{ padding: "5px 3px", textAlign: "right" }}
                            >
                              {formatCount(parsedData.totals.valid_leads)}
                            </td>
                            <td
                              style={{ padding: "5px 3px", textAlign: "right" }}
                            >
                              {formatCount(parsedData.totals.eligible_leads)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#7c3aed",
                              }}
                            >
                              {formatCount(parsedData.totals.interested_leads)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatCount(parsedData.totals.total_followups)}
                            </td>
                            <td
                              style={{
                                padding: "5px 3px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(parsedData.totals.total_joinings)}
                            </td>
                            <td
                              style={{ padding: "5px 3px", textAlign: "right" }}
                            >
                              {parsedData.totals.conversion_rate}%
                            </td>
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
                        fontSize: 9,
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
                            Leads
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Joinings
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Follow-ups
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Conv %
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Share %
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {bChunk.map((b, idx) => {
                          const pct =
                            parsedData.totals.total_leads > 0
                              ? (
                                  (b.leads / parsedData.totals.total_leads) *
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
                                  color: "#4f46e5",
                                  fontWeight: 700,
                                }}
                              >
                                {formatCount(b.leads)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#059669",
                                  fontWeight: 700,
                                }}
                              >
                                {formatCount(b.joinings)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#0284c7",
                                  fontWeight: 700,
                                }}
                              >
                                {formatCount(b.followups)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                }}
                              >
                                {b.convPct}%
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
                              background: "#eef2ff",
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
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(parsedData.totals.total_leads)}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(parsedData.totals.total_joinings)}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatCount(parsedData.totals.total_followups)}
                            </td>
                            <td style={{ padding: "6px", textAlign: "right" }}>
                              {parsedData.totals.conversion_rate}%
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

            // Shared helper: packs each metric's horizontal blocks onto its own full pages without mixing metrics
            const appendPackedPreSalesMatrixPages = ({
              sectionKey,
              sectionTitle,
              records,
              maxRowsPerChunk,
              leftCols,
              dateColWidth,
              totalColWidth,
            }) => {
              const MAX_PAGE_BLOCKS_HEIGHT = 880;

              METRIC_OPTIONS.forEach((metricCfg) => {
                const sortedMetricRecords = [...(records || [])].sort(
                  (a, b) =>
                    (b[metricCfg.key] || 0) - (a[metricCfg.key] || 0) ||
                    (b.leads || 0) - (a.leads || 0),
                );
                const rowChunks = chunkArray(
                  sortedMetricRecords,
                  maxRowsPerChunk,
                );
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

                  rowChunks.forEach((rChunk, rChunkIdx) => {
                    const isLastRowChunk = rChunkIdx === rowChunks.length - 1;
                    const estHeight =
                      56 + rChunk.length * 19 + (isLastRowChunk ? 21 : 0);

                    metricBlocks.push({
                      key: `${sectionKey}-${metricCfg.key}-${dBlockIdx}-${rChunkIdx}`,
                      startLabel: firstLabel,
                      endLabel: lastLabel,
                      estHeight,
                      element: (
                        <div
                          key={`blk-${sectionKey}-${metricCfg.key}-${dBlockIdx}-${rChunkIdx}`}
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
                              background: `${metricCfg.color}12`,
                              borderLeft: `3px solid ${metricCfg.color}`,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 9,
                                fontWeight: 800,
                                color: metricCfg.color,
                                letterSpacing: "0.02em",
                              }}
                            >
                              {metricCfg.label.toUpperCase()}
                              {dateBlocks.length > 1
                                ? ` • ${isMonthWise ? "Group" : "Week"} ${dBlockIdx + 1}/${dateBlocks.length}`
                                : ""}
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
                                style={{
                                  background: metricCfg.color,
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
                                    key={`th-${metricCfg.key}-${d.key}`}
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
                                    s +
                                    (rec.dailyMap?.[d.key]?.[metricCfg.key] ||
                                      0),
                                  0,
                                );
                                return (
                                  <tr
                                    key={`tr-${metricCfg.key}-${rec.id || idx}`}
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
                                        rec.dailyMap?.[d.key]?.[
                                          metricCfg.key
                                        ] || 0;
                                      return (
                                        <td
                                          key={`td-${metricCfg.key}-${rec.id}-${d.key}`}
                                          style={{
                                            padding: "4px 3px",
                                            textAlign: "right",
                                            whiteSpace: "nowrap",
                                            color:
                                              val > 0
                                                ? metricCfg.color
                                                : "#94a3b8",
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
                                            ? metricCfg.color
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
                                    background: "#eef2ff",
                                    borderTop: `1.5px solid ${metricCfg.color}`,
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
                                    const sumVal = sortedMetricRecords.reduce(
                                      (s, item) =>
                                        s +
                                        (item.dailyMap?.[d.key]?.[
                                          metricCfg.key
                                        ] || 0),
                                      0,
                                    );
                                    return (
                                      <td
                                        key={`tot-${metricCfg.key}-${d.key}`}
                                        style={{
                                          padding: "4.5px 3px",
                                          textAlign: "right",
                                          whiteSpace: "nowrap",
                                          color:
                                            sumVal > 0
                                              ? metricCfg.color
                                              : "#94a3b8",
                                        }}
                                      >
                                        {sumVal > 0 ? formatCount(sumVal) : "–"}
                                      </td>
                                    );
                                  })}
                                  {(() => {
                                    const blockGrandTotal =
                                      sortedMetricRecords.reduce(
                                        (s, item) =>
                                          s +
                                          dBlock.reduce(
                                            (ds, d) =>
                                              ds +
                                              (item.dailyMap?.[d.key]?.[
                                                metricCfg.key
                                              ] || 0),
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
                                              ? metricCfg.color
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

                metricBlocks.forEach((blk) => {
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
                      key={`pdf-${sectionKey}-${metricCfg.key}-${pageIdx}`}
                      className="accounts_pdf_page"
                      style={PDF_PAGE_STYLE}
                    >
                      <div>
                        {renderPdfSectionHeader(
                          `${sectionTitle} (${metricCfg.label.toUpperCase()})${
                            packedPages.length > 1
                              ? ` • (${pageIdx + 1}/${packedPages.length})`
                              : ""
                          }`,
                          `${isMonthWise ? "Monthly" : "Weekly (Sun–Sat)"} ${metricCfg.label} Breakdown${pageRange ? ` (${pageRange})` : ""}`,
                          metricCfg.color,
                        )}
                        {pageBlocks.map((b) => b.element)}
                      </div>
                    </div>,
                  );
                });
              });
            };

            // SECTION 3: Branch Date-Wise / Month-Wise Matrix (All Metrics)
            appendPackedPreSalesMatrixPages({
              sectionKey: "br-dw",
              sectionTitle: `BRANCH BREAKDOWN — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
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
                        fontSize: 8.5,
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                          <th style={{ padding: "5px 4px", textAlign: "left" }}>
                            ID
                          </th>
                          <th style={{ padding: "5px 4px", textAlign: "left" }}>
                            User Name
                          </th>
                          <th style={{ padding: "5px 4px", textAlign: "left" }}>
                            Branch
                          </th>
                          <th style={{ padding: "5px 4px", textAlign: "left" }}>
                            Region
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Leads
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Joinings
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Follow-ups
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Conv %
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {uChunk.map((u, idx) => (
                          <tr
                            key={u.id || idx}
                            style={{
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            <td
                              style={{
                                padding: "4px",
                                fontWeight: 700,
                                color: "#4f46e5",
                              }}
                            >
                              {u.view_user_id}
                            </td>
                            <td style={{ padding: "4px", fontWeight: 600 }}>
                              {u.user_name}
                            </td>
                            <td style={{ padding: "4px", color: "#475569" }}>
                              {u.branch_name}
                            </td>
                            <td style={{ padding: "4px", color: "#475569" }}>
                              {u.region_name}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#4f46e5",
                                fontWeight: 700,
                              }}
                            >
                              {formatCount(u.leads)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#059669",
                                fontWeight: 700,
                              }}
                            >
                              {formatCount(u.joinings)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#0284c7",
                                fontWeight: 700,
                              }}
                            >
                              {formatCount(u.followups)}
                            </td>
                            <td style={{ padding: "4px", textAlign: "right" }}>
                              {u.convPct}%
                            </td>
                          </tr>
                        ))}

                        {isLastUserChunk && (
                          <tr
                            style={{
                              background: "#eef2ff",
                              borderTop: "2px solid #4f46e5",
                              fontWeight: 800,
                            }}
                          >
                            <td
                              colSpan={4}
                              style={{ padding: "5px 4px", color: "#1e1b4b" }}
                            >
                              GRAND TOTAL ({usersList.length} Users)
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(
                                usersList.reduce(
                                  (s, u) => s + (u.leads || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(
                                usersList.reduce(
                                  (s, u) => s + (u.joinings || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatCount(
                                usersList.reduce(
                                  (s, u) => s + (u.followups || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td
                              style={{ padding: "5px 4px", textAlign: "right" }}
                            >
                              {parsedData.totals.conversion_rate}%
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // SECTION 5: USER PERFORMANCE LEDGER — DATE-WISE / MONTH-WISE (All Metrics)
            appendPackedPreSalesMatrixPages({
              sectionKey: "usr-dw",
              sectionTitle: `USER LEDGER — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              records: usersList,
              maxRowsPerChunk: 34,
              dateColWidth: "60px",
              totalColWidth: "66px",
              leftCols: [
                {
                  key: "id",
                  label: "ID",
                  width: "54px",
                  cellStyle: { fontWeight: 700, color: "#4f46e5" },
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

            // SECTION 6: Lead Sources & Sub-Sources — Summary + Date-Wise Matrix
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
              const sDateBlocks = isMonthWise
                ? chunkArray(datesList, 7)
                : groupDatesSundayToSaturday(datesList, 7);
              const MAX_PAGE_BLOCKS_HEIGHT = 880;
              const perRowH = 19;
              const totalRowH = 21;
              const metricBlocks = [];

              sDateBlocks.forEach((dBlock, dBlockIdx) => {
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
                          {sDateBlocks.length > 1
                            ? ` • ${isMonthWise ? "Group" : "Week"} ${dBlockIdx + 1}/${sDateBlocks.length}`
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

            // SECTION 6B: Branch × Source & Sub-Source Attribution Overview + Date-Wise Breakdown
            const branchSrcRows = parsedData.branchSourceRows || [];
            if (branchSrcRows.length > 0) {
              const activeSrcCols = parsedData.leadSources || [];
              const srcGrandAll = branchSrcRows.reduce(
                (s, b) => s + toSafeCount(b.sourceTotal),
                0,
              );
              const activeSubCols = parsedData.leadSubSources || [];
              const subGrandAll = branchSrcRows.reduce(
                (s, b) => s + toSafeCount(b.subSourceTotal),
                0,
              );

              pdfPages.push(
                <div
                  key="pdf-branch-source-overview"
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {renderPdfSectionHeader(
                      "BRANCH × LEAD SOURCE & SUB-SOURCE OVERVIEW",
                      "Channel Attribution Totals Distributed Across Branches",
                      "#4f46e5",
                    )}

                    <div style={{ marginBottom: 14 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "4px 8px",
                          marginBottom: 4,
                          borderRadius: 4,
                          background: "#4f46e512",
                          borderLeft: "3px solid #4f46e5",
                        }}
                      >
                        <span
                          style={{
                            fontSize: 9,
                            fontWeight: 800,
                            color: "#4f46e5",
                          }}
                        >
                          BRANCH × LEAD SOURCE MATRIX
                        </span>
                        <span
                          style={{
                            fontSize: 8.5,
                            fontWeight: 700,
                            color: "#334155",
                          }}
                        >
                          {branchSrcRows.length} Branches •{" "}
                          {formatCount(srcGrandAll)} Leads
                        </span>
                      </div>

                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 8,
                          tableLayout: "fixed",
                        }}
                      >
                        <thead>
                          <tr style={{ background: "#4f46e5", color: "#ffffff" }}>
                            <th style={{ padding: "4px 4px", width: "110px", textAlign: "left" }}>
                              Branch
                            </th>
                            <th style={{ padding: "4px 4px", width: "68px", textAlign: "left" }}>
                              Region
                            </th>
                            {activeSrcCols.map((src) => (
                              <th
                                key={`pdf-bs-th-${src.key}`}
                                style={{ padding: "4px 3px", textAlign: "right" }}
                              >
                                {src.name}
                              </th>
                            ))}
                            <th style={{ padding: "4px 4px", width: "54px", textAlign: "right" }}>
                              Total
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {branchSrcRows.map((br, idx) => (
                            <tr
                              key={`pdf-bs-row-${br.key}`}
                              style={{
                                background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                borderBottom: "1px solid #e2e8f0",
                              }}
                            >
                              <td style={{ padding: "3.5px 4px", fontWeight: 700, color: "#0f172a" }}>
                                {br.branch_name}
                              </td>
                              <td style={{ padding: "3.5px 4px", color: "#475569" }}>
                                {br.region_name}
                              </td>
                              {activeSrcCols.map((src) => {
                                const v = toSafeCount(br.sourceCounts?.[src.key]);
                                return (
                                  <td
                                    key={`pdf-bs-${br.key}-${src.key}`}
                                    style={{
                                      padding: "3.5px 3px",
                                      textAlign: "right",
                                      color: v > 0 ? "#4f46e5" : "#94a3b8",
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
                                  color: "#0f172a",
                                }}
                              >
                                {formatCount(br.sourceTotal)}
                              </td>
                            </tr>
                          ))}
                          <tr
                            style={{
                              background: "#eef2ff",
                              borderTop: "1.5px solid #4f46e5",
                              fontWeight: 800,
                            }}
                          >
                            <td colSpan={2} style={{ padding: "4px", color: "#1e1b4b" }}>
                              GRAND TOTAL
                            </td>
                            {activeSrcCols.map((src) => {
                              const colSum = branchSrcRows.reduce(
                                (s, br) => s + toSafeCount(br.sourceCounts?.[src.key]),
                                0,
                              );
                              return (
                                <td
                                  key={`pdf-bs-tot-${src.key}`}
                                  style={{ padding: "4px 3px", textAlign: "right", color: "#4f46e5" }}
                                >
                                  {colSum > 0 ? formatCount(colSum) : "–"}
                                </td>
                              );
                            })}
                            <td style={{ padding: "4px", textAlign: "right", color: "#4f46e5" }}>
                              {formatCount(srcGrandAll)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "4px 8px",
                          marginBottom: 4,
                          borderRadius: 4,
                          background: "#05966912",
                          borderLeft: "3px solid #059669",
                        }}
                      >
                        <span
                          style={{
                            fontSize: 9,
                            fontWeight: 800,
                            color: "#059669",
                          }}
                        >
                          BRANCH × LEAD SUB-SOURCE MATRIX
                        </span>
                        <span
                          style={{
                            fontSize: 8.5,
                            fontWeight: 700,
                            color: "#334155",
                          }}
                        >
                          {branchSrcRows.length} Branches •{" "}
                          {formatCount(subGrandAll)} Leads
                        </span>
                      </div>

                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 7.5,
                          tableLayout: "fixed",
                        }}
                      >
                        <thead>
                          <tr style={{ background: "#059669", color: "#ffffff" }}>
                            <th style={{ padding: "4px 3px", width: "92px", textAlign: "left" }}>
                              Branch
                            </th>
                            {activeSubCols.map((sub) => (
                              <th
                                key={`pdf-bss-th-${sub.key}`}
                                style={{ padding: "3.5px 2px", textAlign: "right", lineHeight: 1.15 }}
                              >
                                <div>{sub.name}</div>
                                <div style={{ fontSize: 6.5, fontWeight: 500, opacity: 0.85 }}>
                                  {sub.parent}
                                </div>
                              </th>
                            ))}
                            <th style={{ padding: "4px 3px", width: "44px", textAlign: "right" }}>
                              Total
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {branchSrcRows.map((br, idx) => (
                            <tr
                              key={`pdf-bss-row-${br.key}`}
                              style={{
                                background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                borderBottom: "1px solid #e2e8f0",
                              }}
                            >
                              <td style={{ padding: "3.5px 3px", fontWeight: 700, color: "#0f172a" }}>
                                {br.branch_name}
                              </td>
                              {activeSubCols.map((sub) => {
                                const v = toSafeCount(br.subSourceCounts?.[sub.key]);
                                return (
                                  <td
                                    key={`pdf-bss-${br.key}-${sub.key}`}
                                    style={{
                                      padding: "3.5px 2px",
                                      textAlign: "right",
                                      color: v > 0 ? "#059669" : "#94a3b8",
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
                                  color: "#0f172a",
                                }}
                              >
                                {formatCount(br.subSourceTotal)}
                              </td>
                            </tr>
                          ))}
                          <tr
                            style={{
                              background: "#ecfdf5",
                              borderTop: "1.5px solid #059669",
                              fontWeight: 800,
                            }}
                          >
                            <td style={{ padding: "4px 3px", color: "#064e3b" }}>
                              TOTAL
                            </td>
                            {activeSubCols.map((sub) => {
                              const colSum = branchSrcRows.reduce(
                                (s, br) => s + toSafeCount(br.subSourceCounts?.[sub.key]),
                                0,
                              );
                              return (
                                <td
                                  key={`pdf-bss-tot-${sub.key}`}
                                  style={{ padding: "4px 2px", textAlign: "right", color: "#059669" }}
                                >
                                  {colSum > 0 ? formatCount(colSum) : "–"}
                                </td>
                              );
                            })}
                            <td style={{ padding: "4px 3px", textAlign: "right", color: "#059669" }}>
                              {formatCount(subGrandAll)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>,
              );
            }

            const appendSourceBranchBreakdownPdfPages = ({
              sectionKey,
              sectionTitle,
              accent,
              itemsList,
              isSubItem,
            }) => {
              const datesList = parsedData.dailySummary || [];
              const sDateBlocks = isMonthWise
                ? chunkArray(datesList, 7)
                : groupDatesSundayToSaturday(datesList, 7);
              const MAX_PAGE_BLOCKS_HEIGHT = 880;
              const perRowH = 18;
              const totalRowH = 21;
              const metricBlocks = [];

              (itemsList || [])
                .filter((item) => (item.branchesList || []).length > 0)
                .forEach((item) => {
                  const brRecords = item.branchesList || [];
                  const itemAccent = isSubItem ? accent : item.color || accent;
                  sDateBlocks.forEach((dBlock, dBlockIdx) => {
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
                      54 + Math.max(1, brRecords.length) * perRowH + totalRowH;
                    const blockTotalCnt = dBlock.reduce(
                      (s, d) =>
                        s +
                        brRecords.reduce(
                          (bs, br) => bs + toSafeCount(br.dailyMap?.[d.key]),
                          0,
                        ),
                      0,
                    );

                    metricBlocks.push({
                      key: `${sectionKey}-${item.key}-${dBlockIdx}`,
                      startLabel: firstLabel,
                      endLabel: lastLabel,
                      estHeight,
                      element: (
                        <div
                          key={`blk-${sectionKey}-${item.key}-${dBlockIdx}`}
                          style={{ marginBottom: 11 }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              padding: "3.5px 8px",
                              marginBottom: 4,
                              borderRadius: 4,
                              background: `${itemAccent}12`,
                              borderLeft: `3px solid ${itemAccent}`,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 9,
                                fontWeight: 800,
                                color: itemAccent,
                                letterSpacing: "0.02em",
                              }}
                            >
                              {item.name}
                              {isSubItem && item.parent ? ` (${item.parent})` : ""} •{" "}
                              {brRecords.length}{" "}
                              {brRecords.length === 1 ? "Branch" : "Branches"}
                              {sDateBlocks.length > 1
                                ? ` • ${isMonthWise ? "Group" : "Week"} ${dBlockIdx + 1}/${sDateBlocks.length}`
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
                              fontSize: 8,
                              tableLayout: "fixed",
                            }}
                          >
                            <thead>
                              <tr
                                style={{
                                  background: itemAccent,
                                  color: "#ffffff",
                                }}
                              >
                                <th
                                  style={{
                                    padding: "4px 4px",
                                    textAlign: "left",
                                    width: "110px",
                                  }}
                                >
                                  Branch
                                </th>
                                <th
                                  style={{
                                    padding: "4px 4px",
                                    textAlign: "left",
                                    width: "66px",
                                  }}
                                >
                                  Region
                                </th>
                                <th
                                  style={{
                                    padding: "4px 3px",
                                    textAlign: "center",
                                    width: "40px",
                                  }}
                                >
                                  Share
                                </th>
                                {dBlock.map((d) => (
                                  <th
                                    key={`th-${sectionKey}-${item.key}-${d.key}`}
                                    style={{
                                      padding: "3.5px 3px",
                                      textAlign: "right",
                                      width: "54px",
                                      lineHeight: 1.15,
                                    }}
                                  >
                                    <div>{d.shortDate || d.displayDate}</div>
                                    {d.weekday && (
                                      <div
                                        style={{
                                          fontSize: 6.8,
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
                                    width: "56px",
                                  }}
                                >
                                  Total
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {brRecords.map((br, idx) => {
                                const rowBlockTotal = dBlock.reduce(
                                  (s, d) =>
                                    s + toSafeCount(br.dailyMap?.[d.key]),
                                  0,
                                );
                                return (
                                  <tr
                                    key={`tr-${sectionKey}-${item.key}-${br.key || idx}`}
                                    style={{
                                      background:
                                        idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                      borderBottom: "1px solid #e2e8f0",
                                    }}
                                  >
                                    <td
                                      style={{
                                        padding: "3.5px 4px",
                                        fontWeight: 700,
                                        color: "#0f172a",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {br.branch_name}
                                    </td>
                                    <td
                                      style={{
                                        padding: "3.5px 4px",
                                        color: "#475569",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {br.region_name}
                                    </td>
                                    <td
                                      style={{
                                        padding: "3.5px 3px",
                                        textAlign: "center",
                                        color: "#475569",
                                      }}
                                    >
                                      {br.share}%
                                    </td>
                                    {dBlock.map((d) => {
                                      const val = toSafeCount(
                                        br.dailyMap?.[d.key],
                                      );
                                      return (
                                        <td
                                          key={`td-${sectionKey}-${item.key}-${br.key}-${d.key}`}
                                          style={{
                                            padding: "3.5px 3px",
                                            textAlign: "right",
                                            whiteSpace: "nowrap",
                                            color:
                                              val > 0 ? itemAccent : "#94a3b8",
                                            fontWeight: val > 0 ? 700 : 400,
                                          }}
                                        >
                                          {val > 0 ? formatCount(val) : "–"}
                                        </td>
                                      );
                                    })}
                                    <td
                                      style={{
                                        padding: "3.5px 4px",
                                        textAlign: "right",
                                        whiteSpace: "nowrap",
                                        fontWeight: 800,
                                        color:
                                          rowBlockTotal > 0
                                            ? itemAccent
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

                              <tr
                                style={{
                                  background: "#f5f3ff",
                                  borderTop: `1.5px solid ${itemAccent}`,
                                  fontWeight: 800,
                                }}
                              >
                                <td
                                  colSpan={3}
                                  style={{
                                    padding: "4px 4px",
                                    color: "#1e1b4b",
                                  }}
                                >
                                  ALL BRANCHES ({item.name})
                                </td>
                                {dBlock.map((d) => {
                                  const sumVal = brRecords.reduce(
                                    (s, br) =>
                                      s + toSafeCount(br.dailyMap?.[d.key]),
                                    0,
                                  );
                                  return (
                                    <td
                                      key={`tot-${sectionKey}-${item.key}-${d.key}`}
                                      style={{
                                        padding: "4px 3px",
                                        textAlign: "right",
                                        whiteSpace: "nowrap",
                                        color:
                                          sumVal > 0 ? itemAccent : "#94a3b8",
                                      }}
                                    >
                                      {sumVal > 0 ? formatCount(sumVal) : "–"}
                                    </td>
                                  );
                                })}
                                <td
                                  style={{
                                    padding: "4px 4px",
                                    textAlign: "right",
                                    whiteSpace: "nowrap",
                                    color:
                                      blockTotalCnt > 0
                                        ? itemAccent
                                        : "#94a3b8",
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
                });

              if (metricBlocks.length === 0) return;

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
                        `${isMonthWise ? "Monthly" : "Weekly (Sun–Sat)"} Branch Attribution Breakdown`,
                        accent,
                      )}
                      {pageBlocks.map((b) => b.element)}
                    </div>
                  </div>,
                );
              });
            };

            appendSourceBranchBreakdownPdfPages({
              sectionKey: "lead-sources-branch-dw",
              sectionTitle: `LEAD SOURCES — BRANCH BREAKDOWN (${isMonthWise ? "MONTH-WISE" : "DATE-WISE"})`,
              accent: "#4f46e5",
              itemsList: parsedData.leadSources || [],
              isSubItem: false,
            });

            appendSourceBranchBreakdownPdfPages({
              sectionKey: "lead-sub-sources-branch-dw",
              sectionTitle: `LEAD SUB-SOURCES — BRANCH BREAKDOWN (${isMonthWise ? "MONTH-WISE" : "DATE-WISE"})`,
              accent: "#059669",
              itemsList: parsedData.leadSubSources || [],
              isSubItem: true,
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
                      <span>ACTE CRM Pre-Sales Detailed Report</span>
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
