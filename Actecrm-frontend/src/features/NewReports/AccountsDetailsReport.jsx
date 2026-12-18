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
  FiClock,
  FiUsers,
  FiFileText,
  FiBarChart2,
  FiChevronRight,
  FiChevronDown,
  FiTable,
  FiCreditCard,
  FiLayers,
} from "react-icons/fi";
import { FaRupeeSign } from "react-icons/fa";
import { LuLandmark, LuIndianRupee, LuRefreshCw } from "react-icons/lu";
import { HiOutlineBuildingOffice2, HiOutlineSparkles } from "react-icons/hi2";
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
  getAccountsDetailsReports,
  getBranches,
  getUsersByTheirRole,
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

const MATRIX_METRICS = [
  { key: "total_collection", label: "Total Collection", color: "#059669" },
  { key: "new_payment", label: "New Payment", color: "#0284c7" },
  { key: "re_payment", label: "Re-Payment", color: "#ea580c" },
  { key: "sale_volume", label: "Sale Volume", color: "#4f46e5" },
  { key: "collection", label: "Collection", color: "#c026d3" },
  { key: "pending_payment", label: "Pending Payment", color: "#dc2626" },
];

const PAYMENT_MODE_CONFIG = [
  { id: 1, key: "cash", name: "Cash", color: "#059669" },
  { id: 12, key: "card_pos", name: "Card (POS)", color: "#0891b2" },
  { id: 4, key: "upi", name: "UPI", color: "#0284c7" },
  { id: 5, key: "razorPay", name: "Razorpay", color: "#4f46e5" },
  { id: 13, key: "bank", name: "Bank", color: "#7c3aed" },
];

const SUB_PAYMENT_BANK_CONFIG = [
  { key: "razorPay_upi", name: "Razorpay UPI", parent: "UPI" },
  { key: "razorPay", name: "Razorpay", parent: "Razorpay" },
  { key: "sbi_gpay", name: "SBI GPay", parent: "UPI" },
  { key: "kotak_blr", name: "Kotak BLR", parent: "Bank" },
  { key: "cash", name: "Cash", parent: "Cash" },
  { key: "sbi_blr", name: "SBI BLR", parent: "Bank" },
  { key: "hdfc", name: "HDFC Bank", parent: "Bank" },
  { key: "sbi_pos", name: "SBI POS", parent: "POS" },
  { key: "razorPay_pos", name: "Razorpay POS", parent: "POS" },
  { key: "bandhan", name: "Bandhan Bank", parent: "Bank" },
  { key: "sbi", name: "SBI Bank", parent: "Bank" },
  { key: "bandhan_blr", name: "Bandhan BLR", parent: "Bank" },
];

const formatFallbackBankLabel = (rawKey) =>
  String(rawKey || "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();

const sortByMetricDesc = (rows, metricKey) =>
  [...(rows || [])].sort(
    (a, b) =>
      (b[metricKey] || 0) - (a[metricKey] || 0) ||
      (b.sale_volume || 0) - (a.sale_volume || 0),
  );

const computeMatrixTotals = (rows, dates, metricKey) => {
  const perDate = {};
  const perDateAdm = {};
  let grandTotal = 0;
  let grandAdm = 0;
  (dates || []).forEach((d) => {
    perDate[d.key] = 0;
    perDateAdm[d.key] = 0;
  });
  (rows || []).forEach((item) => {
    grandTotal += item[metricKey] || 0;
    grandAdm += item.customer_count || 0;
    const dMap = item.dailyMap || {};
    (dates || []).forEach((d) => {
      const cell = dMap[d.key];
      const val = cell?.[metricKey] || 0;
      const adm = cell?.customer_count || 0;
      if (val) perDate[d.key] += val;
      if (adm) perDateAdm[d.key] += adm;
    });
  });
  return { perDate, perDateAdm, grandTotal, grandAdm };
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

const extractMetricDayData = (
  day,
  key,
  newKey,
  activeRegionId,
  activeBranchId,
  activeUserIds,
) => {
  const metricObj = day?.[newKey];
  const rawRegions = Array.isArray(metricObj?.user_customer_counts)
    ? metricObj.user_customer_counts
    : [];

  const hasUserFilter =
    Array.isArray(activeUserIds) && activeUserIds.length > 0;
  const hasRegionFilter = Boolean(activeRegionId);
  const hasBranchFilter = Boolean(activeBranchId);

  let sumRegions = 0;
  let sumCustomers = 0;
  const filteredRegions = [];

  rawRegions.forEach((reg) => {
    if (!matchesRegion(reg, activeRegionId)) return;

    let regSum = 0;
    let regCust = 0;
    const filteredBranches = [];

    (reg.branches || []).forEach((br) => {
      if (!matchesBranch(br, activeBranchId)) return;

      let brUserSum = 0;
      let brUserCust = 0;
      const filteredUsers = [];
      (br.users || []).forEach((u) => {
        const uId = String(u.user_id || u.view_user_id || "");
        if (
          hasUserFilter &&
          !activeUserIds.includes(u.user_id) &&
          !activeUserIds.includes(uId)
        ) {
          return;
        }
        const amt = Math.round(Number(u.amount || 0));
        const uCust =
          Number(u.customer_count ?? u.admission_count ?? u.admissions ?? 0) ||
          0;
        brUserSum += amt;
        brUserCust += uCust;
        filteredUsers.push({
          ...u,
          amountNum: amt,
          custNum: uCust,
        });
      });

      const brRawTotal = Math.round(Number(br.total || 0));
      const brTotal = hasUserFilter
        ? brUserSum
        : brRawTotal > 0
          ? brRawTotal
          : brUserSum;
      const brCust = hasUserFilter
        ? brUserCust
        : Number(br.customer_count || 0) || brUserCust;

      regSum += brTotal;
      regCust += brCust;

      filteredBranches.push({
        ...br,
        computedTotal: brTotal,
        computedCust: brCust,
        users: filteredUsers,
      });
    });

    const regRawTotal = Math.round(Number(reg.total || 0));
    const regTotal =
      hasBranchFilter || hasUserFilter
        ? regSum
        : regRawTotal > 0
          ? regRawTotal
          : regSum;
    const regTotalCust =
      hasBranchFilter || hasUserFilter
        ? regCust
        : Number(reg.total_customer_count || 0) || regCust;

    sumRegions += regTotal;
    sumCustomers += regTotalCust;

    filteredRegions.push({
      ...reg,
      computedTotal: regTotal,
      computedCust: regTotalCust,
      branches: filteredBranches,
    });
  });

  const topRawTotal = Math.round(
    Number(
      metricObj?.total !== undefined && Number(metricObj?.total) > 0
        ? metricObj.total
        : day?.[key] || 0,
    ),
  );

  const total =
    hasRegionFilter || hasBranchFilter || hasUserFilter
      ? sumRegions
      : sumRegions > 0
        ? sumRegions
        : topRawTotal;

  return {
    total,
    customerCount: sumCustomers,
    regions: filteredRegions,
  };
};

function AccountsDetailsSkeleton() {
  return (
    <div style={{ marginTop: 14 }}>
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
                    style={{ width: 95, height: 14 }}
                  />
                  <Skeleton.Input
                    active
                    style={{ width: 130, height: 26, marginTop: 4 }}
                  />
                </div>
                <Skeleton.Avatar
                  active
                  size={38}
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
              </div>
            </div>
          </Col>
        ))}
      </Row>
      <div
        className="accounts_details_ledger_card"
        style={{ padding: 20, marginTop: 18 }}
      >
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>

      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        {[1, 2].map((panel) => (
          <Col xs={24} lg={12} key={panel}>
            <div className="presales_panel_card" style={{ padding: 18 }}>
              <Skeleton active paragraph={{ rows: 5 }} />
            </div>
          </Col>
        ))}
      </Row>
    </div>
  );
}

// Normalizes either a date-wise entry ({ date }) or a month-wise entry ({ month, year, start_date, end_date }).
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
      excelDate: displayDate,
      excelCol: shortDate,
    };
  }

  const dayMoment = day?.date ? moment(day.date) : null;
  const displayDate = dayMoment ? dayMoment.format("DD MMM YYYY") : "-";
  return {
    key: day?.date || `day-${idx}`,
    sortKey: day?.date,
    displayDate,
    shortDate: dayMoment ? dayMoment.format("DD MMM YY") : "-",
    weekday: dayMoment ? dayMoment.format("ddd") : "",
    excelDate: day?.date,
    excelCol: day?.date ? moment(day.date).format("DD-MMM-YY") : displayDate,
  };
};

const getEntityDailyColumns = (
  includeCustomers = false,
  isMonthWise = false,
) => [
  {
    title: isMonthWise ? "Month" : "Date",
    dataIndex: "displayDate",
    key: "date",
    width: isMonthWise ? 210 : 155,
    sorter: (a, b) => String(a.date || "").localeCompare(String(b.date || "")),
    render: (text, r) => (
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ fontWeight: 700, color: "#0f172a" }}>{text}</span>
        <span
          style={{
            fontSize: "10px",
            fontWeight: 600,
            color: "#64748b",
            background: "#f1f5f9",
            padding: "1px 5px",
            borderRadius: 4,
          }}
        >
          {r.weekday}
        </span>
      </div>
    ),
  },
  {
    title: "Total Collection",
    dataIndex: "total_collection",
    key: "total_collection",
    align: "right",
    sorter: (a, b) => a.total_collection - b.total_collection,
    render: (v) => (
      <span style={{ fontWeight: 700, color: "#059669" }}>{formatINR(v)}</span>
    ),
  },
  {
    title: "New Payment",
    dataIndex: "new_payment",
    key: "new_payment",
    align: "right",
    sorter: (a, b) => a.new_payment - b.new_payment,
    render: (v) => (
      <span style={{ fontWeight: 600, color: "#0284c7" }}>{formatINR(v)}</span>
    ),
  },
  {
    title: "Re-Payment",
    dataIndex: "re_payment",
    key: "re_payment",
    align: "right",
    sorter: (a, b) => a.re_payment - b.re_payment,
    render: (v) => (
      <span style={{ fontWeight: 600, color: "#ea580c" }}>{formatINR(v)}</span>
    ),
  },
  {
    title: "Sale Volume",
    dataIndex: "sale_volume",
    key: "sale_volume",
    align: "right",
    sorter: (a, b) => a.sale_volume - b.sale_volume,
    render: (v, r) => (
      <div>
        <div style={{ fontWeight: 700, color: "#4f46e5" }}>{formatINR(v)}</div>
        {includeCustomers && r.customer_count > 0 && (
          <div style={{ fontSize: "10px", color: "#64748b", fontWeight: 500 }}>
            {formatCount(r.customer_count)} Admissions
          </div>
        )}
      </div>
    ),
  },
  {
    title: "Collection",
    dataIndex: "collection",
    key: "collection",
    align: "right",
    sorter: (a, b) => a.collection - b.collection,
    render: (v) => (
      <span style={{ fontWeight: 600, color: "#c026d3" }}>{formatINR(v)}</span>
    ),
  },
  {
    title: "Pending Payment",
    dataIndex: "pending_payment",
    key: "pending_payment",
    align: "right",
    sorter: (a, b) => a.pending_payment - b.pending_payment,
    render: (v) => (
      <span style={{ fontWeight: 700, color: v > 0 ? "#dc2626" : "#94a3b8" }}>
        {formatINR(v)}
      </span>
    ),
  },
];

function PaymentExpandedPanel({
  record,
  dailySummary = [],
  periodTotals = {},
  isMonthWise = false,
  isBankView = false,
}) {
  const accentColor = isBankView ? "#059669" : record?.color || "#4f46e5";
  const channelTotal = Number(record?.amount) || 0;

  const rows = useMemo(
    () =>
      (dailySummary || []).map((d) => {
        const amt = Number(record?.dailyMap?.[d.key]) || 0;
        const periodTotal = Number(periodTotals?.[d.key]) || 0;
        const pctOfChannel =
          channelTotal > 0 ? ((amt / channelTotal) * 100).toFixed(1) : "0.0";
        const pctOfPeriod =
          periodTotal > 0 ? ((amt / periodTotal) * 100).toFixed(1) : "0.0";
        return {
          key: d.key,
          displayDate: d.displayDate,
          weekday: d.weekday,
          amount: amt,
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
        title: `${record?.name || "Channel"} Amount`,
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
        title: "% of Channel Total",
        dataIndex: "pctOfChannel",
        key: "pctOfChannel",
        align: "center",
        width: 140,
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
        title: `All ${isBankView ? "Banks" : "Modes"} (${isMonthWise ? "Month" : "Day"})`,
        dataIndex: "periodTotal",
        key: "periodTotal",
        align: "right",
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#475569" }}>
            {formatINR(val)}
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
              color: r.amount > 0 ? accentColor : "#94a3b8",
              background: r.amount > 0 ? `${accentColor}12` : "#f8fafc",
              borderColor: r.amount > 0 ? `${accentColor}30` : "#e2e8f0",
            }}
          >
            {val}%
          </Tag>
        ),
      },
    ],
    [isMonthWise, isBankView, record?.name, accentColor],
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
          {isBankView && record?.parent && (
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
        className="accounts_details_table"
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

function BranchExpandedPanel({ branch, isMonthWise = false }) {
  const [innerTab, setInnerTab] = useState("daily");

  const dailyData = useMemo(() => {
    const list = branch?.dailyHistory || [];
    return list;
  }, [branch?.dailyHistory]);

  const usersData = branch?.users || [];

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
          rowKey="key"
          size="small"
          checkBox="false"
          sticky={false}
          tableLayout="auto"
          dataSource={dailyData}
          columns={getEntityDailyColumns(true, isMonthWise)}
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
          rowKey="key"
          size="small"
          checkBox="false"
          sticky={false}
          tableLayout="auto"
          dataSource={usersData}
          width={600}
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
              title: "Total Collection",
              dataIndex: "total_collection",
              align: "right",
              render: (v) => formatINR(v),
            },
            {
              title: "New Pay",
              dataIndex: "new_payment",
              align: "right",
              render: (v) => formatINR(v),
            },
            {
              title: "Re-Pay",
              dataIndex: "re_payment",
              align: "right",
              render: (v) => formatINR(v),
            },
            {
              title: "Sale Volume",
              dataIndex: "sale_volume",
              align: "right",
              render: (v) => formatINR(v),
            },
            {
              title: "Admissions",
              dataIndex: "customer_count",
              align: "center",
              render: (v) => formatCount(v),
            },
            {
              title: "Collection",
              dataIndex: "collection",
              align: "right",
              render: (v) => formatINR(v),
            },
            {
              title: "Pending",
              dataIndex: "pending_payment",
              align: "right",
              render: (v) => formatINR(v),
            },
          ]}
        />
      )}
    </div>
  );
}

function CounsellorExpandedPanel({ counsellor, isMonthWise = false }) {
  const dailyData = useMemo(() => {
    const list = counsellor?.dailyHistory || [];
    return list;
  }, [counsellor?.dailyHistory]);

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
            {counsellor?.view_user_id}
          </span>{" "}
          {counsellor?.user_name} ({counsellor?.branch_name})
        </div>

        <span style={{ fontSize: "11.5px", fontWeight: 600, color: "#64748b" }}>
          {dailyData.length} {isMonthWise ? "Months" : "Days"}
        </span>
      </div>

      <CommonTable
        className="accounts_details_table accounts_nested_table"
        rowKey="key"
        size="small"
        checkBox="false"
        sticky={false}
        tableLayout="auto"
        dataSource={dailyData}
        columns={getEntityDailyColumns(true, isMonthWise)}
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
        const cardWidth = 264;
        const estimatedHeight = payload.entityType === "branch" ? 236 : 216;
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

  const { cell, displayDate, weekday, entityType, entityName, entityBadge } =
    tip;

  const metricRows = [
    {
      label: "Sale Volume",
      value: formatINR(cell?.sale_volume),
      dot: "#4f46e5",
      color: "#4338ca",
    },
    {
      label: "Collection",
      value: formatINR(cell?.collection),
      dot: "#d946ef",
      color: "#c026d3",
    },
    {
      label: "Pending",
      value: formatINR(cell?.pending_payment),
      dot: "#ef4444",
      color: (cell?.pending_payment || 0) > 0 ? "#dc2626" : "#94a3b8",
    },
  ];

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
        {/* Header */}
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

            {(entityType === "branch" || cell?.customer_count > 0) && (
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
                {formatCount(cell?.customer_count)} Adm
              </span>
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 4,
            }}
          >
            <span
              style={{ fontSize: "11px", fontWeight: 600, color: "#475569" }}
            >
              {displayDate}
            </span>
            {weekday && (
              <span
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "#64748b",
                  background: "rgba(255,255,255,0.85)",
                  padding: "1px 6px",
                  borderRadius: 4,
                  border: "1px solid #e2e8f0",
                }}
              >
                {weekday}
              </span>
            )}
          </div>
        </div>

        {/* Metrics */}
        <div
          style={{
            padding: "8px 12px",
            display: "flex",
            flexDirection: "column",
            gap: 5,
          }}
        >
          {metricRows.map((row) => (
            <div
              key={row.label}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "11.5px",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  color: "#475569",
                  fontWeight: 500,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: row.dot,
                    flexShrink: 0,
                  }}
                />
                {row.label}
              </span>
              <span style={{ fontWeight: 700, color: row.color }}>
                {row.value}
              </span>
            </div>
          ))}

          {/* New Pay vs Re-Pay split */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8,
              background: "#f8fafc",
              border: "1px solid #f1f5f9",
              borderRadius: 8,
              padding: "6px 8px",
              marginTop: 2,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 600,
                  color: "#64748b",
                  lineHeight: 1.2,
                }}
              >
                New Payment
              </div>
              <div
                style={{
                  fontSize: "11.5px",
                  fontWeight: 700,
                  color: "#0284c7",
                  marginTop: 1,
                }}
              >
                {formatINR(cell?.new_payment)}
              </div>
            </div>
            <div style={{ borderLeft: "1px solid #e2e8f0", paddingLeft: 8 }}>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 600,
                  color: "#64748b",
                  lineHeight: 1.2,
                }}
              >
                Re-Payment
              </div>
              <div
                style={{
                  fontSize: "11.5px",
                  fontWeight: 700,
                  color: "#ea580c",
                  marginTop: 1,
                }}
              >
                {formatINR(cell?.re_payment)}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            background: "#ecfdf5",
            borderTop: "1px solid #d1fae5",
            padding: "7px 12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span style={{ fontSize: "11px", fontWeight: 700, color: "#047857" }}>
            Total Collection
          </span>
          <span
            style={{ fontSize: "12.5px", fontWeight: 800, color: "#059669" }}
          >
            {formatINR(cell?.total_collection)}
          </span>
        </div>
      </div>

      {/* Pointer arrow */}
      <div
        style={{
          position: "absolute",
          left: tip.arrowLeft - 6,
          ...(tip.placeBelow
            ? {
                top: -5,
                borderTop: "1px solid #e2e8f0",
                borderLeft: "1px solid #e2e8f0",
                background: "#f8fafc",
              }
            : {
                bottom: -5,
                borderRight: "1px solid #d1fae5",
                borderBottom: "1px solid #d1fae5",
                background: "#ecfdf5",
              }),
          width: 10,
          height: 10,
          transform: "rotate(45deg)",
        }}
      />
    </div>,
    document.body,
  );
});

export default function AccountsDetailsReport({
  onBack,
  onSwitchTab,
  summaryStartAndEndDate,
  roleIds,
  initialConvenienceFees = "Yes",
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

  const [selectedDates, setSelectedDates] = useState([]);
  const [convenienceFeesType, setConvenienceFeesType] = useState(
    initialConvenienceFees || "Yes",
  );
  const [dateType, setDateType] = useState("date");
  const [selectedMonths, setSelectedMonths] = useState(() => getLast3Months());
  const isMonthWise = dateType === "month";
  const [selectedRegionId, setSelectedRegionId] = useState(
    roleRegionConfig.disabled ? roleRegionConfig.regionId : initialRegionId,
  );
  const [isRegionDisabled] = useState(roleRegionConfig.disabled);
  const [selectedBranchId, setSelectedBranchId] = useState(initialBranchId);
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);
  const [accountsUsers, setAccountsUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(
    Array.isArray(initialSelectedUsers) ? initialSelectedUsers : [],
  );

  const selectedUserIdRef = useRef(selectedUserId);
  const prevSelectedUserIdRef = useRef(JSON.stringify(selectedUserId));
  const accountsUsersRef = useRef([]);
  const didInitFetchRef = useRef(false);
  const pdfTemplateRef = useRef(null);
  const matrixTooltipRef = useRef(null);

  const [isViewPending, startViewTransition] = useTransition();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSubTab, setActiveSubTab] = useState("daily"); // "daily" | "branches" | "counsellors"
  const [uiSubTab, setUiSubTab] = useState("daily");
  const [branchViewMode, setBranchViewMode] = useState("grouped"); // "grouped" | "datewise"
  const [uiBranchViewMode, setUiBranchViewMode] = useState("grouped");
  const [counsellorViewMode, setCounsellorViewMode] = useState("grouped"); // "grouped" | "datewise"
  const [uiCounsellorViewMode, setUiCounsellorViewMode] = useState("grouped");
  const [matrixMetric, setMatrixMetric] = useState("total_collection");
  const [uiMatrixMetric, setUiMatrixMetric] = useState("total_collection");
  const [paymentBreakdownTab, setPaymentBreakdownTab] = useState("modes"); // "modes" | "banks"
  const [paymentViewMode, setPaymentViewMode] = useState("datewise"); // "datewise" | "grouped"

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
        if (
          nextMode === uiCounsellorViewMode &&
          nextMode === counsellorViewMode
        ) {
          return;
        }
        setUiCounsellorViewMode(nextMode);
        startViewTransition(() => {
          setCounsellorViewMode(nextMode);
        });
      }
    },
    [
      uiBranchViewMode,
      branchViewMode,
      uiCounsellorViewMode,
      counsellorViewMode,
    ],
  );

  const handleMatrixMetricChange = useCallback(
    (nextMetric) => {
      if (nextMetric === uiMatrixMetric && nextMetric === matrixMetric) return;
      matrixTooltipRef.current?.hide();
      setUiMatrixMetric(nextMetric);
      setBranchPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
      setCounsellorPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
      startViewTransition(() => {
        setMatrixMetric(nextMetric);
      });
    },
    [uiMatrixMetric, matrixMetric],
  );

  const [dailyPagination, setDailyPagination] = useState({
    page: 1,
    limit: 15,
  });
  const [branchPagination, setBranchPagination] = useState({
    page: 1,
    limit: 15,
  });
  const [counsellorPagination, setCounsellorPagination] = useState({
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
    setCounsellorPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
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

  const fetchUsersAndDetails = async (overrides = {}) => {
    const startDate =
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0];
    const endDate =
      overrides.endDate !== undefined ? overrides.endDate : selectedDates?.[1];
    const conv =
      overrides.convenienceFeesType !== undefined
        ? overrides.convenienceFeesType
        : convenienceFeesType;
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const activeDateType =
      overrides.dateType !== undefined ? overrides.dateType : dateType;

    setIsLoading(true);
    const activeRoles = roleIds ? [roleIds.sale_role_id].filter(Boolean) : [];
    const payload = {
      ...(activeRoles.length > 0 && { roles: activeRoles }),
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      page: 1,
      limit: 1000,
    };
    try {
      const response = await getUsersByTheirRole(payload);
      const sale_users = response?.data?.data || [];
      const sale_downlines = downlineUsers.filter((downline) =>
        sale_users.some((user) => user.user_id === downline.user_id),
      );
      accountsUsersRef.current = sale_downlines;
      setAccountsUsers(sale_downlines);

      const defaultUserIds = hasAllRegionsPermission
        ? []
        : sale_downlines.map((su) => su.user_id);
      const resolvedUsers =
        Array.isArray(overrides.user_ids) && overrides.user_ids.length >= 1
          ? overrides.user_ids
          : selectedUserIdRef.current && selectedUserIdRef.current.length >= 1
            ? selectedUserIdRef.current
            : defaultUserIds;

      fetchDetailsData({
        dateType: activeDateType,
        startDate,
        endDate,
        convenienceFeesType: conv,
        regionId,
        branchId,
        user_ids: resolvedUsers,
      });
    } catch (err) {
      console.error("get accounts users error", err);
      accountsUsersRef.current = [];
      setAccountsUsers([]);
      fetchDetailsData({
        dateType: activeDateType,
        startDate,
        endDate,
        convenienceFeesType: conv,
        regionId,
        branchId,
        user_ids:
          Array.isArray(overrides.user_ids) && overrides.user_ids.length >= 1
            ? overrides.user_ids
            : [],
      });
    }
  };

  const fetchDetailsData = async (overrides = {}) => {
    const startDate =
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0];
    const endDate =
      overrides.endDate !== undefined ? overrides.endDate : selectedDates?.[1];
    const conv =
      overrides.convenienceFeesType !== undefined
        ? overrides.convenienceFeesType
        : convenienceFeesType;
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const defaultUserIds = hasAllRegionsPermission
      ? []
      : (accountsUsersRef.current || []).map((su) => su.user_id);
    const users =
      Array.isArray(overrides.user_ids) && overrides.user_ids.length >= 1
        ? overrides.user_ids
        : overrides.user_ids !== undefined
          ? selectedUserIdRef.current && selectedUserIdRef.current.length >= 1
            ? selectedUserIdRef.current
            : defaultUserIds
          : selectedUserIdRef.current && selectedUserIdRef.current.length >= 1
            ? selectedUserIdRef.current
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
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      user_ids: Array.isArray(users) && users.length >= 1 ? users : [],
      convenience_fees_type: conv,
    };

    try {
      const response = await getAccountsDetailsReports(payload);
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
      console.error("getAccountsDetailsReports error:", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to fetch accounts details report";
      CommonMessage("error", errorMessage);
      setRawDateWiseReports([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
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
    if (roleIds && !didInitFetchRef.current) {
      didInitFetchRef.current = true;
      fetchUsersAndDetails({
        startDate: initDates[0],
        endDate: initDates[1],
        convenienceFeesType: initialConvenienceFees || "Yes",
        regionId: initReg,
        branchId: initialBranchId || null,
        user_ids: initialSelectedUsers || [],
      });
    }
  }, []);

  useEffect(() => {
    if (roleIds && !didInitFetchRef.current) {
      didInitFetchRef.current = true;
      const initDates =
        summaryStartAndEndDate && summaryStartAndEndDate.length === 2
          ? summaryStartAndEndDate
          : selectedDates?.length === 2
            ? selectedDates
            : getThisMonthDateRange();
      const initReg = roleRegionConfig.disabled
        ? roleRegionConfig.regionId
        : selectedRegionId;
      fetchUsersAndDetails({
        startDate: initDates[0],
        endDate: initDates[1],
        convenienceFeesType: convenienceFeesType || "Yes",
        regionId: initReg,
        branchId: selectedBranchId || null,
        user_ids: initialSelectedUsers || [],
      });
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
    setConvenienceFeesType("Yes");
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
      convenienceFeesType: "Yes",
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
      fetchUsersAndDetails({ user_ids: [] });
    }
  };

  const handleSelectUserBlur = () => {
    const val =
      selectedUserIdRef.current !== undefined
        ? selectedUserIdRef.current
        : selectedUserId;
    const stringifiedValue = JSON.stringify(val || []);
    if (prevSelectedUserIdRef.current === stringifiedValue) {
      return;
    }
    prevSelectedUserIdRef.current = stringifiedValue;
    if (Array.isArray(val) && val.length <= 0) {
      fetchUsersAndDetails({ user_ids: [] });
    } else {
      fetchDetailsData({ user_ids: val });
    }
  };

  const handleConvenienceFeesChange = (newType) => {
    if (newType === convenienceFeesType) return;
    setConvenienceFeesType(newType);
    fetchDetailsData({ convenienceFeesType: newType });
  };

  // ---------------------------------------------------------------------------
  // Parse API date_wise_reports with Region/Branch/User awareness
  // ---------------------------------------------------------------------------
  const parsedData = useMemo(() => {
    const METRIC_KEYS = [
      { key: "sale_volume", newKey: "sale_volume_new" },
      { key: "collection", newKey: "collection_new" },
      { key: "pending_payment", newKey: "pending_payment_new" },
      { key: "new_payment", newKey: "new_payment_new" },
      { key: "re_payment", newKey: "re_payment_new" },
      { key: "total_collection", newKey: "total_collection_new" },
    ];

    const dailySummary = [];
    const usersMap = {};
    const branchesMap = {};

    let grandSaleVolume = 0;
    let grandCourseFees = 0;
    let grandGstAmount = 0;
    let grandCollection = 0;
    let grandPendingPayment = 0;
    let grandNewPayment = 0;
    let grandRePayment = 0;
    let grandTotalCollection = 0;
    let grandVerified = 0;
    let grandNeedToVerify = 0;
    let grandRejected = 0;
    let grandAdmissionTotal = 0;
    let grandCustomerCount = 0;
    const grandPaymentsTotals = {};
    const grandSubBanksTotals = {};

    (rawDateWiseReports || []).forEach((day, dayIdx) => {
      const svData = extractMetricDayData(
        day,
        "sale_volume",
        "sale_volume_new",
        selectedRegionId,
        selectedBranchId,
        selectedUserId,
      );
      const collData = extractMetricDayData(
        day,
        "collection",
        "collection_new",
        selectedRegionId,
        selectedBranchId,
        selectedUserId,
      );
      const pendingData = extractMetricDayData(
        day,
        "pending_payment",
        "pending_payment_new",
        selectedRegionId,
        selectedBranchId,
        selectedUserId,
      );
      const newPayData = extractMetricDayData(
        day,
        "new_payment",
        "new_payment_new",
        selectedRegionId,
        selectedBranchId,
        selectedUserId,
      );
      const rePayData = extractMetricDayData(
        day,
        "re_payment",
        "re_payment_new",
        selectedRegionId,
        selectedBranchId,
        selectedUserId,
      );
      const totCollData = extractMetricDayData(
        day,
        "total_collection",
        "total_collection_new",
        selectedRegionId,
        selectedBranchId,
        selectedUserId,
      );

      const courseFees = Math.round(Number(day.course_fees || 0));
      const gstAmount = Math.round(Number(day.gst_amount || 0));
      const verified = Math.round(Number(day.verified || 0));
      const needToVerify = Math.round(Number(day.need_to_verify || 0));
      const rejected = Math.round(Number(day.rejected || 0));
      const admissionTotal = Number(day.admission_total || 0);

      grandSaleVolume += svData.total;
      grandCustomerCount += svData.customerCount;
      grandCourseFees += courseFees;
      grandGstAmount += gstAmount;
      grandCollection += collData.total;
      grandPendingPayment += pendingData.total;
      grandNewPayment += newPayData.total;
      grandRePayment += rePayData.total;
      grandTotalCollection += totCollData.total;
      grandVerified += verified;
      grandNeedToVerify += needToVerify;
      grandRejected += rejected;
      grandAdmissionTotal += admissionTotal;

      // Build day drilldown per region using Sale Volume & Total Collection
      const dayRegionMap = {};
      const mergeDayRegions = (regionsList, metricProp) => {
        regionsList.forEach((reg) => {
          const rKey = String(reg.region_id || reg.region);
          if (!dayRegionMap[rKey]) {
            dayRegionMap[rKey] = {
              region_id: reg.region_id,
              region: reg.region,
              sale_volume: 0,
              total_collection: 0,
              pending_payment: 0,
              branchesMap: {},
            };
          }
          dayRegionMap[rKey][metricProp] += reg.computedTotal;

          (reg.branches || []).forEach((br) => {
            const bKey = String(br.branch_id || br.branch_name);
            if (!dayRegionMap[rKey].branchesMap[bKey]) {
              dayRegionMap[rKey].branchesMap[bKey] = {
                branch_id: br.branch_id,
                branch_name: br.branch_name,
                sale_volume: 0,
                customer_count: 0,
                total_collection: 0,
                pending_payment: 0,
                usersMap: {},
              };
            }
            dayRegionMap[rKey].branchesMap[bKey][metricProp] +=
              br.computedTotal;
            if (metricProp === "sale_volume") {
              dayRegionMap[rKey].branchesMap[bKey].customer_count +=
                br.computedCust || 0;
            }

            (br.users || []).forEach((u) => {
              const uKey = String(u.user_id || u.view_user_id || u.user_name);
              if (!dayRegionMap[rKey].branchesMap[bKey].usersMap[uKey]) {
                dayRegionMap[rKey].branchesMap[bKey].usersMap[uKey] = {
                  user_id: u.user_id,
                  view_user_id: u.view_user_id || u.user_id,
                  user_name: u.user_name,
                  sale_volume: 0,
                  customer_count: 0,
                  total_collection: 0,
                  pending_payment: 0,
                };
              }
              dayRegionMap[rKey].branchesMap[bKey].usersMap[uKey][metricProp] +=
                u.amountNum;
              if (metricProp === "sale_volume") {
                dayRegionMap[rKey].branchesMap[bKey].usersMap[
                  uKey
                ].customer_count += u.custNum || 0;
              }
            });
          });
        });
      };

      mergeDayRegions(svData.regions, "sale_volume");
      mergeDayRegions(totCollData.regions, "total_collection");
      mergeDayRegions(pendingData.regions, "pending_payment");

      const dayRegions = Object.values(dayRegionMap).map((r) => ({
        ...r,
        branches: Object.values(r.branchesMap).map((b) => ({
          ...b,
          users: Object.values(b.usersMap).filter(
            (u) =>
              u.sale_volume > 0 ||
              u.total_collection > 0 ||
              u.pending_payment > 0,
          ),
        })),
      }));

      const dayPaymentsRaw =
        day?.payments && typeof day.payments === "object" ? day.payments : {};
      const daySubBanksRaw =
        day?.subPaymentBanks && typeof day.subPaymentBanks === "object"
          ? day.subPaymentBanks
          : {};

      Object.entries(dayPaymentsRaw).forEach(([pKey, pVal]) => {
        grandPaymentsTotals[pKey] =
          (grandPaymentsTotals[pKey] || 0) + (Number(pVal) || 0);
      });
      Object.entries(daySubBanksRaw).forEach(([bKey, bVal]) => {
        grandSubBanksTotals[bKey] =
          (grandSubBanksTotals[bKey] || 0) + (Number(bVal) || 0);
      });

      const periodMeta = getReportPeriodMeta(day, dayIdx);
      dailySummary.push({
        key: periodMeta.key,
        date: periodMeta.sortKey,
        displayDate: periodMeta.displayDate,
        shortDate: periodMeta.shortDate,
        weekday: periodMeta.weekday,
        excelDate: periodMeta.excelDate,
        excelCol: periodMeta.excelCol,
        sale_volume: svData.total,
        customer_count: svData.customerCount,
        course_fees: courseFees,
        gst_amount: gstAmount,
        collection: collData.total,
        pending_payment: pendingData.total,
        new_payment: newPayData.total,
        re_payment: rePayData.total,
        total_collection: totCollData.total,
        verified,
        need_to_verify: needToVerify,
        rejected,
        admission_total: admissionTotal,
        payments: dayPaymentsRaw,
        subPaymentBanks: daySubBanksRaw,
        regions: dayRegions,
      });

      // Accumulate Branches & Users across days/months (including per-period maps)
      const dayKeyStr = periodMeta.key;
      const dayDisplayStr = periodMeta.displayDate;
      const dayShortStr = periodMeta.shortDate;
      const dayWeekdayStr = periodMeta.weekday;
      const daySortKeyStr = periodMeta.sortKey;
      const dayExcelColStr = periodMeta.excelCol;

      METRIC_KEYS.forEach(({ key, newKey }) => {
        const res = extractMetricDayData(
          day,
          key,
          newKey,
          selectedRegionId,
          selectedBranchId,
          selectedUserId,
        );

        res.regions.forEach((reg) => {
          const regId = String(reg.region_id || reg.region);
          const regName = reg.region || `Region ${regId}`;

          (reg.branches || []).forEach((br) => {
            const brId = String(br.branch_id || br.branch_name);
            const brName = br.branch_name || `Branch ${brId}`;

            if (!branchesMap[brId]) {
              branchesMap[brId] = {
                key: brId,
                id: brId,
                name: brName,
                region_id: regId,
                region_name: regName,
                sale_volume: 0,
                collection: 0,
                pending_payment: 0,
                new_payment: 0,
                re_payment: 0,
                total_collection: 0,
                customer_count: 0,
                usersMap: {},
                dailyMap: {},
              };
            }
            branchesMap[brId][key] += br.computedTotal;
            if (key === "sale_volume") {
              branchesMap[brId].customer_count += br.computedCust;
            }

            if (!branchesMap[brId].dailyMap[dayKeyStr]) {
              branchesMap[brId].dailyMap[dayKeyStr] = {
                key: `${brId}-${dayKeyStr}`,
                date: daySortKeyStr,
                displayDate: dayDisplayStr,
                shortDate: dayShortStr,
                weekday: dayWeekdayStr,
                excelCol: dayExcelColStr,
                branch_id: brId,
                branch_name: brName,
                region_name: regName,
                sale_volume: 0,
                collection: 0,
                pending_payment: 0,
                new_payment: 0,
                re_payment: 0,
                total_collection: 0,
                customer_count: 0,
              };
            }
            branchesMap[brId].dailyMap[dayKeyStr][key] += br.computedTotal;
            if (key === "sale_volume") {
              branchesMap[brId].dailyMap[dayKeyStr].customer_count +=
                br.computedCust;
            }

            (br.users || []).forEach((u) => {
              const uId = String(u.user_id || u.view_user_id || u.user_name);
              const viewId = u.view_user_id || u.user_id || "-";
              const uName = u.user_name || "Unknown";

              if (!usersMap[uId]) {
                usersMap[uId] = {
                  key: uId,
                  id: uId,
                  view_user_id: viewId,
                  user_name: uName,
                  name: viewId !== "-" ? `${viewId} - ${uName}` : uName,
                  branch_id: brId,
                  branch_name: brName,
                  region_id: regId,
                  region_name: regName,
                  sale_volume: 0,
                  customer_count: 0,
                  collection: 0,
                  pending_payment: 0,
                  new_payment: 0,
                  re_payment: 0,
                  total_collection: 0,
                  dailyMap: {},
                };
              }
              usersMap[uId][key] += u.amountNum;
              if (key === "sale_volume") {
                usersMap[uId].customer_count += u.custNum || 0;
              }

              if (!usersMap[uId].dailyMap[dayKeyStr]) {
                usersMap[uId].dailyMap[dayKeyStr] = {
                  key: `${uId}-${dayKeyStr}`,
                  date: daySortKeyStr,
                  displayDate: dayDisplayStr,
                  shortDate: dayShortStr,
                  weekday: dayWeekdayStr,
                  excelCol: dayExcelColStr,
                  user_id: uId,
                  view_user_id: viewId,
                  user_name: uName,
                  name: viewId !== "-" ? `${viewId} - ${uName}` : uName,
                  branch_name: brName,
                  region_name: regName,
                  sale_volume: 0,
                  customer_count: 0,
                  collection: 0,
                  pending_payment: 0,
                  new_payment: 0,
                  re_payment: 0,
                  total_collection: 0,
                };
              }
              usersMap[uId].dailyMap[dayKeyStr][key] += u.amountNum;
              if (key === "sale_volume") {
                usersMap[uId].dailyMap[dayKeyStr].customer_count +=
                  u.custNum || 0;
              }

              if (!branchesMap[brId].usersMap[uId]) {
                branchesMap[brId].usersMap[uId] = {
                  key: `${brId}-${uId}`,
                  view_user_id: viewId,
                  user_name: uName,
                  sale_volume: 0,
                  customer_count: 0,
                  collection: 0,
                  pending_payment: 0,
                  new_payment: 0,
                  re_payment: 0,
                  total_collection: 0,
                };
              }
              branchesMap[brId].usersMap[uId][key] += u.amountNum;
              if (key === "sale_volume") {
                branchesMap[brId].usersMap[uId].customer_count +=
                  u.custNum || 0;
              }
            });
          });
        });
      });
    });

    const allBranches = Object.values(branchesMap)
      .map((b) => ({
        ...b,
        users: Object.values(b.usersMap).sort(
          (a, c) =>
            (c.total_collection || 0) - (a.total_collection || 0) ||
            (c.sale_volume || 0) - (a.sale_volume || 0),
        ),
        dailyHistory: Object.values(b.dailyMap).sort((a, c) =>
          String(a.date || "").localeCompare(String(c.date || "")),
        ),
      }))
      .sort(
        (a, b) =>
          (b.total_collection || 0) - (a.total_collection || 0) ||
          (b.sale_volume || 0) - (a.sale_volume || 0),
      );

    const allUsers = Object.values(usersMap)
      .map((u) => ({
        ...u,
        dailyHistory: Object.values(u.dailyMap).sort((a, c) =>
          String(a.date || "").localeCompare(String(c.date || "")),
        ),
      }))
      .sort(
        (a, b) =>
          (b.total_collection || 0) - (a.total_collection || 0) ||
          (b.sale_volume || 0) - (a.sale_volume || 0),
      );

    const branchDailyRows = allBranches
      .flatMap((b) => b.dailyHistory)
      .sort((a, b) => {
        const cmp = String(a.date || "").localeCompare(String(b.date || ""));
        if (cmp !== 0) return cmp;
        return (b.sale_volume || 0) - (a.sale_volume || 0);
      });

    const counsellorDailyRows = allUsers
      .flatMap((u) => u.dailyHistory)
      .sort((a, b) => {
        const cmp = String(a.date || "").localeCompare(String(b.date || ""));
        if (cmp !== 0) return cmp;
        return (b.sale_volume || 0) - (a.sale_volume || 0);
      });

    const daysCount = Math.max(1, dailySummary.length);
    const totalPaymentsSplit = grandNewPayment + grandRePayment;
    const newPayPct =
      totalPaymentsSplit > 0
        ? ((grandNewPayment / totalPaymentsSplit) * 100).toFixed(1)
        : "0.0";
    const rePayPct =
      totalPaymentsSplit > 0
        ? ((grandRePayment / totalPaymentsSplit) * 100).toFixed(1)
        : "0.0";

    const totals = {
      sale_volume: grandSaleVolume,
      course_fees: grandCourseFees,
      gst_amount: grandGstAmount,
      collection: grandCollection,
      pending_payment: grandPendingPayment,
      new_payment: grandNewPayment,
      re_payment: grandRePayment,
      total_collection: grandTotalCollection,
      verified: grandVerified,
      need_to_verify: grandNeedToVerify,
      rejected: grandRejected,
      admission_total: grandAdmissionTotal,
      customer_count: grandCustomerCount,
      avg_ticket:
        grandCustomerCount > 0
          ? Math.round(grandSaleVolume / grandCustomerCount)
          : 0,
      daily_sale_avg: Math.round(grandSaleVolume / daysCount),
      daily_settled_coll_avg: Math.round(grandCollection / daysCount),
      daily_coll_avg: Math.round(grandTotalCollection / daysCount),
      daily_pending_avg: Math.round(grandPendingPayment / daysCount),
      settled_collection_ratio:
        grandSaleVolume > 0
          ? ((grandCollection / grandSaleVolume) * 100).toFixed(1)
          : "0.0",
      collection_ratio:
        grandSaleVolume > 0
          ? ((grandTotalCollection / grandSaleVolume) * 100).toFixed(1)
          : "0.0",
      pending_ratio:
        grandSaleVolume > 0
          ? ((grandPendingPayment / grandSaleVolume) * 100).toFixed(1)
          : "0.0",
      new_pay_pct: newPayPct,
      re_pay_pct: rePayPct,
    };

    const rawModes = PAYMENT_MODE_CONFIG.map((cfg) => {
      const dailyMap = {};
      dailySummary.forEach((d) => {
        dailyMap[d.key] = Math.round(Number(d.payments?.[cfg.key]) || 0);
      });
      return {
        ...cfg,
        amount: Math.round(Number(grandPaymentsTotals[cfg.key]) || 0),
        dailyMap,
      };
    });
    const totalPaymentModesAmount = rawModes.reduce(
      (sum, m) => sum + m.amount,
      0,
    );
    const paymentModes = rawModes
      .map((item) => ({
        ...item,
        share:
          totalPaymentModesAmount > 0
            ? Number(((item.amount / totalPaymentModesAmount) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
    const activePaymentModesCount = paymentModes.filter(
      (m) => m.amount > 0,
    ).length;

    const knownSubBankKeys = new Set(SUB_PAYMENT_BANK_CONFIG.map((b) => b.key));
    const extraSubBanks = Object.keys(grandSubBanksTotals)
      .filter((k) => !knownSubBankKeys.has(k))
      .map((k) => ({
        key: k,
        name: formatFallbackBankLabel(k),
        parent: "Bank",
      }));
    const rawSubBanks = [...SUB_PAYMENT_BANK_CONFIG, ...extraSubBanks].map(
      (cfg) => {
        const dailyMap = {};
        dailySummary.forEach((d) => {
          dailyMap[d.key] = Math.round(
            Number(d.subPaymentBanks?.[cfg.key]) || 0,
          );
        });
        return {
          ...cfg,
          amount: Math.round(Number(grandSubBanksTotals[cfg.key]) || 0),
          dailyMap,
        };
      },
    );
    const totalSubBanksAmount = rawSubBanks.reduce(
      (sum, b) => sum + b.amount,
      0,
    );
    const subPaymentBanks = rawSubBanks
      .map((item) => ({
        ...item,
        share:
          totalSubBanksAmount > 0
            ? Number(((item.amount / totalSubBanksAmount) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
    const activeSubBanksCount = subPaymentBanks.filter(
      (b) => b.amount > 0,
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
    const paymentModePeriodTotals = buildPeriodTotalsMap(paymentModes);
    const paymentBankPeriodTotals = buildPeriodTotalsMap(subPaymentBanks);

    return {
      dailySummary,
      allBranches,
      allUsers,
      branchDailyRows,
      counsellorDailyRows,
      totals,
      paymentModes,
      subPaymentBanks,
      totalPaymentModesAmount,
      totalSubBanksAmount,
      activePaymentModesCount,
      activeSubBanksCount,
      paymentModePeriodTotals,
      paymentBankPeriodTotals,
    };
  }, [rawDateWiseReports, selectedRegionId, selectedBranchId, selectedUserId]);

  // Apply search filter
  const filteredDaily = useMemo(() => {
    let list = parsedData.dailySummary || [];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (d) =>
          String(d.date || "")
            .toLowerCase()
            .includes(q) ||
          d.displayDate.toLowerCase().includes(q) ||
          d.weekday.toLowerCase().includes(q),
      );
    }
    return list;
  }, [parsedData.dailySummary, searchQuery]);

  const filteredBranches = useMemo(() => {
    let list = parsedData.allBranches || [];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.region_name.toLowerCase().includes(q),
      );
    }
    return list;
  }, [parsedData.allBranches, searchQuery]);

  const filteredCounsellors = useMemo(() => {
    let list = parsedData.allUsers || [];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.view_user_id.toLowerCase().includes(q) ||
          u.branch_name.toLowerCase().includes(q) ||
          u.region_name.toLowerCase().includes(q),
      );
    }
    return list;
  }, [parsedData.allUsers, searchQuery]);

  const matrixDatesForBranches = useMemo(() => {
    return parsedData.dailySummary || [];
  }, [parsedData.dailySummary]);

  const matrixDatesForCounsellors = useMemo(() => {
    return parsedData.dailySummary || [];
  }, [parsedData.dailySummary]);

  const branchGroupedTotals = useMemo(() => {
    return (filteredBranches || []).reduce(
      (acc, b) => {
        acc.sale_volume += b.sale_volume || 0;
        acc.customer_count += b.customer_count || 0;
        acc.total_collection += b.total_collection || 0;
        acc.collection += b.collection || 0;
        acc.pending_payment += b.pending_payment || 0;
        acc.new_payment += b.new_payment || 0;
        acc.re_payment += b.re_payment || 0;
        return acc;
      },
      {
        sale_volume: 0,
        customer_count: 0,
        total_collection: 0,
        collection: 0,
        pending_payment: 0,
        new_payment: 0,
        re_payment: 0,
      },
    );
  }, [filteredBranches]);

  const counsellorGroupedTotals = useMemo(() => {
    return (filteredCounsellors || []).reduce(
      (acc, u) => {
        acc.sale_volume += u.sale_volume || 0;
        acc.customer_count += u.customer_count || 0;
        acc.collection += u.collection || 0;
        acc.pending_payment += u.pending_payment || 0;
        acc.new_payment += u.new_payment || 0;
        acc.re_payment += u.re_payment || 0;
        acc.total_collection += u.total_collection || 0;
        return acc;
      },
      {
        sale_volume: 0,
        customer_count: 0,
        collection: 0,
        pending_payment: 0,
        new_payment: 0,
        re_payment: 0,
        total_collection: 0,
      },
    );
  }, [filteredCounsellors]);

  const sortedMatrixBranches = useMemo(
    () => sortByMetricDesc(filteredBranches, matrixMetric),
    [filteredBranches, matrixMetric],
  );

  const sortedMatrixCounsellors = useMemo(
    () => sortByMetricDesc(filteredCounsellors, matrixMetric),
    [filteredCounsellors, matrixMetric],
  );

  const branchMatrixTotals = useMemo(
    () =>
      computeMatrixTotals(
        sortedMatrixBranches,
        matrixDatesForBranches,
        matrixMetric,
      ),
    [sortedMatrixBranches, matrixDatesForBranches, matrixMetric],
  );

  const counsellorMatrixTotals = useMemo(
    () =>
      computeMatrixTotals(
        sortedMatrixCounsellors,
        matrixDatesForCounsellors,
        matrixMetric,
      ),
    [sortedMatrixCounsellors, matrixDatesForCounsellors, matrixMetric],
  );

  // ---------------------------------------------------------------------------
  // Exports (PDF + CSV/Excel)
  // ---------------------------------------------------------------------------
  const handleExportExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      const dailyRows = (parsedData.dailySummary || []).map((d, idx) => ({
        "S.No": idx + 1,
        ...(isMonthWise
          ? { Month: d.displayDate, Cycle: d.weekday }
          : { Date: d.date, Day: d.weekday }),
        Verified: d.verified,
        "Need to Verify": d.need_to_verify,
        Rejected: d.rejected,
        "Total Collection": d.total_collection,
        "New Payment": d.new_payment,
        "Re-Payment": d.re_payment,
        "Sale Volume": d.sale_volume,
        Admissions: d.customer_count,
        "Course Fees": d.course_fees,
        "GST Amount": d.gst_amount,
        Collection: d.collection,
        "Pending Payment": d.pending_payment,
        Cash: Math.round(Number(d.payments?.cash) || 0),
        "Card (POS)": Math.round(Number(d.payments?.card_pos) || 0),
        UPI: Math.round(Number(d.payments?.upi) || 0),
        Razorpay: Math.round(Number(d.payments?.razorPay) || 0),
        Bank: Math.round(Number(d.payments?.bank) || 0),
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(dailyRows),
        isMonthWise ? "Month-Wise Ledger" : "Date-Wise Ledger",
      );

      const branchRows = (parsedData.allBranches || []).map((b, idx) => ({
        "S.No": idx + 1,
        Branch: b.name,
        Region: b.region_name,
        "Total Collection": b.total_collection,
        "New Payment": b.new_payment,
        "Re-Payment": b.re_payment,
        "Sale Volume": b.sale_volume,
        Admissions: b.customer_count,
        Collection: b.collection,
        "Pending Payment": b.pending_payment,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(branchRows),
        "Branch Breakdown",
      );

      const userRows = (parsedData.allUsers || []).map((u, idx) => ({
        "S.No": idx + 1,
        "User ID": u.view_user_id,
        Name: u.user_name,
        Branch: u.branch_name,
        Region: u.region_name,
        "Total Collection": u.total_collection,
        "New Payment": u.new_payment,
        "Re-Payment": u.re_payment,
        "Sale Volume": u.sale_volume,
        Admissions: u.customer_count || 0,
        Collection: u.collection,
        "Pending Payment": u.pending_payment,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(userRows),
        "User Ledger",
      );

      const exportMatrixMetrics = MATRIX_METRICS.flatMap((m) =>
        m.key === "sale_volume"
          ? [m, { key: "customer_count", label: "Admissions" }]
          : [m],
      );

      const branchHorizontalRows = [];
      filteredBranches.forEach((b, idx) => {
        exportMatrixMetrics.forEach((m) => {
          const rowObj = {
            "S.No": idx + 1,
            Branch: b.name,
            Region: b.region_name,
            Metric: m.label,
            Total: b[m.key] || 0,
          };
          matrixDatesForBranches.forEach((d) => {
            const colLabel =
              d.excelCol ||
              (d.date ? moment(d.date).format("DD-MMM-YY") : d.displayDate);
            rowObj[colLabel] = b.dailyMap?.[d.key]?.[m.key] || 0;
          });
          branchHorizontalRows.push(rowObj);
        });
      });
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(branchHorizontalRows),
        isMonthWise ? "Branch Month-Wise" : "Branch Date-Wise",
      );

      const userHorizontalRows = [];
      filteredCounsellors.forEach((u, idx) => {
        exportMatrixMetrics.forEach((m) => {
          const rowObj = {
            "S.No": idx + 1,
            "User ID": u.view_user_id,
            Name: u.user_name,
            Branch: u.branch_name,
            Region: u.region_name,
            Metric: m.label,
            Total: u[m.key] || 0,
          };
          matrixDatesForCounsellors.forEach((d) => {
            const colLabel =
              d.excelCol ||
              (d.date ? moment(d.date).format("DD-MMM-YY") : d.displayDate);
            rowObj[colLabel] = u.dailyMap?.[d.key]?.[m.key] || 0;
          });
          userHorizontalRows.push(rowObj);
        });
      });
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(userHorizontalRows),
        isMonthWise ? "User Month-Wise" : "User Date-Wise",
      );

      const paymentModeSheetRows = (parsedData.paymentModes || []).map(
        (m, idx) => {
          const rowObj = {
            "S.No": idx + 1,
            "Payment Mode": m.name,
            "Share (%)": `${m.share}%`,
            "Total (₹)": m.amount,
          };
          (parsedData.dailySummary || []).forEach((d) => {
            const colLabel =
              d.excelCol ||
              (d.date ? moment(d.date).format("DD-MMM-YY") : d.displayDate);
            rowObj[colLabel] = m.dailyMap?.[d.key] || 0;
          });
          return rowObj;
        },
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(paymentModeSheetRows),
        isMonthWise ? "Payment Modes Month-Wise" : "Payment Modes Date-Wise",
      );

      const paymentBankSheetRows = (parsedData.subPaymentBanks || []).map(
        (b, idx) => {
          const rowObj = {
            "S.No": idx + 1,
            "Bank / Sub-Channel": b.name,
            Mode: b.parent,
            "Share (%)": `${b.share}%`,
            "Total (₹)": b.amount,
          };
          (parsedData.dailySummary || []).forEach((d) => {
            const colLabel =
              d.excelCol ||
              (d.date ? moment(d.date).format("DD-MMM-YY") : d.displayDate);
            rowObj[colLabel] = b.dailyMap?.[d.key] || 0;
          });
          return rowObj;
        },
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(paymentBankSheetRows),
        isMonthWise ? "Payment Banks Month-Wise" : "Payment Banks Date-Wise",
      );

      const sStr = selectedDates?.[0]
        ? moment(selectedDates[0]).format("DD-MMM-YYYY")
        : "Start";
      const eStr = selectedDates?.[1]
        ? moment(selectedDates[1]).format("DD-MMM-YYYY")
        : "End";
      XLSX.writeFile(
        wb,
        `Accounts ${isMonthWise ? "Month-Wise " : ""}Detailed Report ${sStr} to ${eStr}.xlsx`,
      );
      CommonMessage("success", "Spreadsheet downloaded successfully!");
    } catch (err) {
      console.error("Excel export error:", err);
      CommonMessage("error", "Failed to download spreadsheet");
    }
  };

  const handleExportPDF = async () => {
    if (isLoading) {
      CommonMessage("warning", "Please wait for data to finish loading");
      return;
    }
    const toastKey = "accounts-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Accounts Detailed PDF...",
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
        filename: `Accounts Detailed Report ${sStr} to ${eStr}.pdf`,
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Accounts Detailed PDF (${curr}/${total})...`,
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

  // ---------------------------------------------------------------------------
  // Region Tag Helper
  // ---------------------------------------------------------------------------
  const renderRegionTag = (regionName) => {
    // const r = String(regionName || "").toLowerCase();
    // if (r.includes("bangalore")) {
    //   return (
    //     <Tag
    //       style={{
    //         background: "#eef2ff",
    //         color: "#4338ca",
    //         border: "1px solid #c7d2fe",
    //         fontWeight: 600,
    //         borderRadius: 6,
    //         margin: 0,
    //       }}
    //     >
    //       Bangalore
    //     </Tag>
    //   );
    // }
    // if (r.includes("chennai")) {
    //   return (
    //     <Tag
    //       style={{
    //         background: "#ecfdf5",
    //         color: "#047857",
    //         border: "1px solid #a7f3d0",
    //         fontWeight: 600,
    //         borderRadius: 6,
    //         margin: 0,
    //       }}
    //     >
    //       Chennai
    //     </Tag>
    //   );
    // }
    // if (r.includes("hub")) {
    //   return (
    //     <Tag
    //       style={{
    //         background: "#f5f3ff",
    //         color: "#6d28d9",
    //         border: "1px solid #ddd6fe",
    //         fontWeight: 600,
    //         borderRadius: 6,
    //         margin: 0,
    //       }}
    //     >
    //       Hub
    //     </Tag>
    //   );
    // }
    return <p>{regionName}</p>;
  };

  // ---------------------------------------------------------------------------
  // Table Columns
  // ---------------------------------------------------------------------------
  const dailyColumns = useMemo(
    () => [
      {
        title: isMonthWise ? "Month" : "Date",
        dataIndex: "displayDate",
        key: "date",
        width: isMonthWise ? 215 : 150,
        fixed: "left",
        render: (text, r) => (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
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
          </div>
        ),
      },
      {
        title: "Verification",
        key: "verification",
        width: 170,
        align: "center",
        render: (_, r) => (
          <div
            style={{
              display: "inline-flex",
              gap: 4,
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            <Tag
              color="success"
              style={{ margin: 0, fontSize: "10.5px", fontWeight: 600 }}
            >
              ✓ {formatINR(r.verified)}
            </Tag>
            {r.need_to_verify > 0 && (
              <Tag
                color="warning"
                style={{ margin: 0, fontSize: "10.5px", fontWeight: 600 }}
              >
                ⏳ {formatINR(r.need_to_verify)}
              </Tag>
            )}
            {r.rejected > 0 && (
              <Tag
                color="error"
                style={{ margin: 0, fontSize: "10.5px", fontWeight: 600 }}
              >
                ✕ {formatINR(r.rejected)}
              </Tag>
            )}
          </div>
        ),
      },
      {
        title: "Total Collection",
        dataIndex: "total_collection",
        key: "total_collection",
        width: 160,
        align: "right",
        sorter: (a, b) => a.total_collection - b.total_collection,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#059669" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "New Payment",
        dataIndex: "new_payment",
        key: "new_payment",
        width: 130,
        align: "right",
        sorter: (a, b) => a.new_payment - b.new_payment,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0284c7" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Re-Payment",
        dataIndex: "re_payment",
        key: "re_payment",
        width: 130,
        align: "right",
        sorter: (a, b) => a.re_payment - b.re_payment,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#ea580c" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Sale Volume",
        dataIndex: "sale_volume",
        key: "sale_volume",
        width: 120,
        align: "right",
        sorter: (a, b) => a.sale_volume - b.sale_volume,
        render: (val, r) => (
          <div>
            <div style={{ fontWeight: 600, color: "#4f46e5" }}>
              {formatINR(val)}
            </div>
            {r.customer_count > 0 && (
              <div style={{ fontSize: "10.5px", color: "#64748b" }}>
                {r.customer_count} Admissions
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Collection",
        dataIndex: "collection",
        key: "collection",
        width: 120,
        align: "right",
        sorter: (a, b) => a.collection - b.collection,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#c026d3" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Pending Payment",
        dataIndex: "pending_payment",
        key: "pending_payment",
        width: 150,
        align: "right",
        sorter: (a, b) => a.pending_payment - b.pending_payment,
        render: (val) => (
          <span
            style={{
              fontWeight: 600,
              color: val > 0 ? "#dc2626" : "#94a3b8",
            }}
          >
            {formatINR(val)}
          </span>
        ),
      },
    ],
    [isMonthWise],
  );

  const branchColumns = useMemo(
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
        width: 140,
        render: (text) => (
          <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region_name",
        key: "region",
        width: 100,
        render: (text) => renderRegionTag(text),
      },
      {
        title: "Total Collection",
        dataIndex: "total_collection",
        key: "total_collection",
        width: 160,
        align: "right",
        sorter: (a, b) => a.total_collection - b.total_collection,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#059669" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "New Payment",
        dataIndex: "new_payment",
        key: "new_payment",
        width: 130,
        align: "right",
        sorter: (a, b) => a.new_payment - b.new_payment,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0284c7" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Re-Payment",
        dataIndex: "re_payment",
        key: "re_payment",
        width: 130,
        align: "right",
        sorter: (a, b) => a.re_payment - b.re_payment,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#ea580c" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Sale Volume",
        dataIndex: "sale_volume",
        key: "sale_volume",
        width: 130,
        align: "right",
        sorter: (a, b) => a.sale_volume - b.sale_volume,
        render: (val, r) => (
          <div>
            <div style={{ fontWeight: 600, color: "#4f46e5" }}>
              {formatINR(val)}
            </div>
            {r.customer_count > 0 && (
              <div style={{ fontSize: "10.5px", color: "#64748b" }}>
                {formatCount(r.customer_count)} Admissions
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Collection",
        dataIndex: "collection",
        key: "collection",
        width: 120,
        align: "right",
        sorter: (a, b) => a.collection - b.collection,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#c026d3" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Pending Payment",
        dataIndex: "pending_payment",
        key: "pending_payment",
        width: 150,
        align: "right",
        sorter: (a, b) => a.pending_payment - b.pending_payment,
        render: (val) => (
          <span
            style={{
              fontWeight: 600,
              color: val > 0 ? "#dc2626" : "#94a3b8",
            }}
          >
            {formatINR(val)}
          </span>
        ),
      },
    ],
    [branchPagination.page, branchPagination.limit],
  );

  const counsellorColumns = useMemo(
    () => [
      {
        title: "#",
        key: "idx",
        width: 52,
        align: "center",
        render: (_, __, idx) => (
          <span style={{ fontWeight: 600, color: "#64748b" }}>
            {(counsellorPagination.page - 1) * counsellorPagination.limit +
              idx +
              1}
          </span>
        ),
      },
      {
        title: "User",
        key: "counsellor",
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
        key: "branch",
        width: 145,
        render: (text) => (
          <span style={{ fontWeight: 500, color: "#334155" }}>{text}</span>
        ),
      },
      {
        title: "Region",
        dataIndex: "region_name",
        key: "region",
        width: 110,
        render: (text) => renderRegionTag(text),
      },
      {
        title: "Total Collection",
        dataIndex: "total_collection",
        key: "total_collection",
        width: 168,
        align: "right",
        sorter: (a, b) => a.total_collection - b.total_collection,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#059669" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "New Payment",
        dataIndex: "new_payment",
        key: "new_payment",
        width: 135,
        align: "right",
        sorter: (a, b) => a.new_payment - b.new_payment,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0284c7" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Re-Payment",
        dataIndex: "re_payment",
        key: "re_payment",
        width: 135,
        align: "right",
        sorter: (a, b) => a.re_payment - b.re_payment,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#ea580c" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Sale Volume",
        dataIndex: "sale_volume",
        key: "sale_volume",
        width: 135,
        align: "right",
        sorter: (a, b) => a.sale_volume - b.sale_volume,
        render: (val, r) => (
          <div>
            <div style={{ fontWeight: 600, color: "#4f46e5" }}>
              {formatINR(val)}
            </div>
            {r.customer_count > 0 && (
              <div style={{ fontSize: "10.5px", color: "#64748b" }}>
                {formatCount(r.customer_count)} Admissions
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Collection",
        dataIndex: "collection",
        key: "collection",
        width: 120,
        align: "right",
        sorter: (a, b) => a.collection - b.collection,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#c026d3" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Pending Payment",
        dataIndex: "pending_payment",
        key: "pending_payment",
        width: 175,
        align: "right",
        sorter: (a, b) => a.pending_payment - b.pending_payment,
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#dc2626" : "#94a3b8",
            }}
          >
            {formatINR(val)}
          </span>
        ),
      },
    ],
    [counsellorPagination.page, counsellorPagination.limit],
  );

  const activeMetricConfig = useMemo(
    () =>
      MATRIX_METRICS.find((m) => m.key === matrixMetric) || MATRIX_METRICS[0],
    [matrixMetric],
  );

  const buildHorizontalDateColumns = useCallback(
    (datesList, entityType) => {
      const leftCols =
        entityType === "branch"
          ? [
              {
                title: "#",
                key: "idx",
                width: 48,
                align: "center",
                fixed: "left",
                render: (_, __, idx) => (
                  <span style={{ fontWeight: 600, color: "#64748b" }}>
                    {(branchPagination.page - 1) * branchPagination.limit +
                      idx +
                      1}
                  </span>
                ),
              },
              {
                title: "Branch",
                dataIndex: "name",
                key: "name",
                width: 150,
                fixed: "left",
                render: (text) => (
                  <span style={{ fontWeight: 600, color: "#0f172a" }}>
                    {text}
                  </span>
                ),
              },
              {
                title: "Region",
                dataIndex: "region_name",
                key: "region_name",
                width: 105,
                fixed: "left",
                render: (text) => renderRegionTag(text),
              },
            ]
          : [
              {
                title: "#",
                key: "idx",
                width: 48,
                align: "center",
                fixed: "left",
                render: (_, __, idx) => (
                  <span style={{ fontWeight: 600, color: "#64748b" }}>
                    {(counsellorPagination.page - 1) *
                      counsellorPagination.limit +
                      idx +
                      1}
                  </span>
                ),
              },
              {
                title: "User",
                key: "counsellor",
                width: 195,
                fixed: "left",
                render: (_, r) => (
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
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
                key: "branch",
                width: 130,
                fixed: "left",
                render: (text) => (
                  <span style={{ fontWeight: 500, color: "#334155" }}>
                    {text}
                  </span>
                ),
              },
              {
                title: "Region",
                dataIndex: "region_name",
                key: "region",
                width: 100,
                fixed: "left",
                render: (text) => renderRegionTag(text),
              },
            ];

      const dateCols = (datesList || []).map((d) => ({
        title: (
          <div style={{ textAlign: "center", lineHeight: 1.2 }}>
            <div
              style={{ fontWeight: 700, color: "#0f172a", fontSize: "11px" }}
            >
              {d.shortDate || d.displayDate}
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
        key: `date-${d.key}`,
        width: 112,
        align: "right",
        sorter: (a, b) =>
          (a.dailyMap?.[d.key]?.[matrixMetric] || 0) -
          (b.dailyMap?.[d.key]?.[matrixMetric] || 0),
        render: (_, record) => {
          const cell = record.dailyMap?.[d.key];
          const val = cell?.[matrixMetric] || 0;
          if (!val) {
            return EMPTY_MATRIX_CELL;
          }
          return (
            <div
              className="accounts_matrix_cell"
              onMouseEnter={(e) =>
                matrixTooltipRef.current?.show(
                  {
                    cell,
                    displayDate: d.displayDate,
                    weekday: d.weekday,
                    entityType,
                    entityName:
                      entityType === "branch" ? record.name : record.user_name,
                    entityBadge:
                      entityType === "branch" ? null : record.view_user_id,
                  },
                  e.currentTarget,
                )
              }
              onMouseLeave={() => matrixTooltipRef.current?.hide()}
            >
              <div style={{ fontWeight: 700, color: activeMetricConfig.color }}>
                {formatINR(val)}
              </div>
              {matrixMetric === "sale_volume" && cell?.customer_count > 0 && (
                <div style={{ fontSize: "10px", color: "#64748b" }}>
                  {cell.customer_count} Admissions
                </div>
              )}
            </div>
          );
        },
      }));

      const totalCol = {
        title: `Total`,
        key: "row_total",
        width: 128,
        align: "right",
        fixed: "right",
        sorter: (a, b) => (a[matrixMetric] || 0) - (b[matrixMetric] || 0),
        render: (_, record) => (
          <div>
            <div style={{ fontWeight: 800, color: activeMetricConfig.color }}>
              {formatINR(record[matrixMetric] || 0)}
            </div>
            {matrixMetric === "sale_volume" && record.customer_count > 0 && (
              <div
                style={{
                  fontSize: "10px",
                  color: "#64748b",
                  fontWeight: 500,
                }}
              >
                {formatCount(record.customer_count)} Admissions
              </div>
            )}
          </div>
        ),
      };

      return [...leftCols, ...dateCols, totalCol];
    },
    [
      matrixMetric,
      activeMetricConfig,
      branchPagination.page,
      branchPagination.limit,
      counsellorPagination.page,
      counsellorPagination.limit,
    ],
  );

  const branchHorizontalColumns = useMemo(
    () => buildHorizontalDateColumns(matrixDatesForBranches, "branch"),
    [matrixDatesForBranches, buildHorizontalDateColumns],
  );

  const counsellorHorizontalColumns = useMemo(
    () => buildHorizontalDateColumns(matrixDatesForCounsellors, "counsellor"),
    [matrixDatesForCounsellors, buildHorizontalDateColumns],
  );

  return (
    <div className="presales_report_wrapper">
      {/* ====================================================================
          1. Header Bar (Matches AccountsReport.jsx cleanly; Back goes to NewReports.jsx)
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
          <div className="accounts_header_icon_box">
            <FaRupeeSign size={19} />
          </div>
          <div>
            <h1 className="presales_header_title">Accounts Report</h1>
            <p className="presales_header_subtitle">
              Financial performance, collections, pending payments, and payment
              verification tracking
            </p>
          </div>
        </div>

        {/* Right Header Actions: Download & Refresh only */}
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
                  <RedoOutlined spin style={{ color: "#7c3aed" }} />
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
          2. Accounts Top-Level Tabs: Summary | Detailed + Date Type Filter
          ==================================================================== */}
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
                convenienceFeesType,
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

      {/* ====================================================================
          3. Filters Row (Zero clipping/overlap, exact AccountsReport filters)
          ==================================================================== */}
      {(() => {
        const canFilterRegion = permissions.includes("Region-Wise Filtering");
        const canFilterBranch = permissions.includes("Branch-Wise Filtering");
        const canFilterUser = downlineUsers.length >= 2;
        return (
          <Row gutter={[12, 8]} style={{ marginTop: 0 }}>
            <Col span={24}>
              <Row gutter={[12, 8]} align="middle">
                <Col flex="0 0 auto">
                  <div className="postsales_datetype_box">
                    <div className="postsales_datetype_toggle">
                      <button
                        type="button"
                        className={`postsales_toggle_btn ${convenienceFeesType === "Yes" ? "active" : ""}`}
                        onClick={() => handleConvenienceFeesChange("Yes")}
                      >
                        Include Conv.Fees
                      </button>
                      <button
                        type="button"
                        className={`postsales_toggle_btn ${convenienceFeesType === "No" ? "active" : ""}`}
                        onClick={() => handleConvenienceFeesChange("No")}
                      >
                        Exclude Conv.Fees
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
                      disableClearable={isRegionDisabled}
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
                      disabled={selectedRegionId == 3}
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
                      options={accountsUsers}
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

      {/* ====================================================================
          4. Content Area (Skeleton OR KPIs + Strip + Ledger Card)
          ==================================================================== */}
      {isLoading ? (
        <AccountsDetailsSkeleton />
      ) : (
        <>
          {/* 1. Payment Verification, Tax & Audit Status Strip */}
          <div
            className="accounts_details_audit_strip"
            style={{ marginTop: 0, marginBottom: 16 }}
          >
            <div className="accounts_audit_item">
              <span
                className="accounts_audit_dot"
                style={{ background: "#10b981" }}
              />
              <div>
                <div className="accounts_audit_label">Verified</div>
                <div
                  className="accounts_audit_val"
                  style={{ color: "#059669" }}
                >
                  {formatINR(parsedData.totals.verified)}
                </div>
              </div>
            </div>

            <div className="accounts_audit_divider" />

            <div className="accounts_audit_item">
              <span
                className="accounts_audit_dot"
                style={{ background: "#f59e0b" }}
              />
              <div>
                <div className="accounts_audit_label">Need to Verify</div>
                <div
                  className="accounts_audit_val"
                  style={{ color: "#d97706" }}
                >
                  {formatINR(parsedData.totals.need_to_verify)}
                </div>
              </div>
            </div>

            <div className="accounts_audit_divider" />

            <div className="accounts_audit_item">
              <span
                className="accounts_audit_dot"
                style={{ background: "#ef4444" }}
              />
              <div>
                <div className="accounts_audit_label">Rejected</div>
                <div
                  className="accounts_audit_val"
                  style={{ color: "#dc2626" }}
                >
                  {formatINR(parsedData.totals.rejected)}
                </div>
              </div>
            </div>

            <div className="accounts_audit_divider" />

            <div className="accounts_audit_item">
              <span
                className="accounts_audit_dot"
                style={{ background: "#c026d3" }}
              />
              <div>
                <div className="accounts_audit_label">Collection</div>
                <div
                  className="accounts_audit_val"
                  style={{ color: "#c026d3" }}
                >
                  {formatINR(parsedData.totals.collection)}
                </div>
              </div>
            </div>

            <div className="accounts_audit_divider" />

            <div className="accounts_audit_item">
              <span
                className="accounts_audit_dot"
                style={{ background: "#e11d48" }}
              />
              <div>
                <div className="accounts_audit_label">Pending Payment</div>
                <div
                  className="accounts_audit_val"
                  style={{ color: "#e11d48" }}
                >
                  {formatINR(parsedData.totals.pending_payment)}
                </div>
              </div>
            </div>

            <div className="accounts_audit_divider" />

            <div className="accounts_audit_item">
              <span
                className="accounts_audit_dot"
                style={{ background: "#4f46e5" }}
              />
              <div>
                <div className="accounts_audit_label">Course Fees (Gross)</div>
                <div className="accounts_audit_val">
                  {formatINR(parsedData.totals.course_fees)}
                </div>
              </div>
            </div>

            <div className="accounts_audit_divider" />

            <div className="accounts_audit_item">
              <span
                className="accounts_audit_dot"
                style={{ background: "#64748b" }}
              />
              <div>
                <div className="accounts_audit_label">GST Tax Component</div>
                <div className="accounts_audit_val">
                  {formatINR(parsedData.totals.gst_amount)}
                </div>
              </div>
            </div>

            <div className="accounts_audit_divider" />

            <div className="accounts_audit_item" style={{ minWidth: 100 }}>
              <span
                className="accounts_audit_dot"
                style={{ background: "#7c3aed" }}
              />
              <div>
                <div className="accounts_audit_label">Admissions</div>
                <div
                  className="accounts_audit_val"
                  style={{ color: "#7c3aed" }}
                >
                  {formatCount(parsedData.totals.admission_total)}
                </div>
              </div>
            </div>
          </div>

          {/* Primary 4 Executive KPI Cards: Total Collection, New Payment, Re-Payment, Sale Volume */}
          <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
            {/* Card 1: Total Collection */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Total Collection</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669", marginTop: 2 }}
                    >
                      {formatINR(parsedData.totals.total_collection)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#ecfdf5", color: "#059669" }}
                  >
                    <TbTargetArrow size={19} />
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
                    {formatINR(parsedData.totals.daily_coll_avg)}
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 2: New Payment */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">New Payment</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#0284c7", marginTop: 2 }}
                    >
                      {formatINR(parsedData.totals.new_payment)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#f0f9ff", color: "#0284c7" }}
                  >
                    <LuIndianRupee size={18} />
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
                    {(parsedData.totals.total_collection > 0
                      ? (
                          (parsedData.totals.new_payment /
                            parsedData.totals.total_collection) *
                          100
                        ).toFixed(1)
                      : "0.0")}
                    % of Total Coll
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 3: Re-Payment */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Re-Payment</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#ea580c", marginTop: 2 }}
                    >
                      {formatINR(parsedData.totals.re_payment)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#fff7ed", color: "#ea580c" }}
                  >
                    <LuRefreshCw size={18} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#fff7ed",
                      color: "#c2410c",
                      border: "1px solid #fed7aa",
                    }}
                  >
                    {(parsedData.totals.total_collection > 0
                      ? (
                          (parsedData.totals.re_payment /
                            parsedData.totals.total_collection) *
                          100
                        ).toFixed(1)
                      : "0.0")}
                    % of Total Coll
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 4: Sale Volume */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Sale Volume</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5", marginTop: 2 }}
                    >
                      {formatINR(parsedData.totals.sale_volume)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#eef2ff", color: "#4f46e5" }}
                  >
                    <FiTrendingUp size={19} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <HiOutlineSparkles size={12} />
                    <span className="presales_avg_label">Avg/Adm:</span>
                    <strong className="presales_avg_val">
                      {formatINR(parsedData.totals.avg_ticket)}
                    </strong>
                  </span>
                  <span className="presales_stat_subtext">
                    {formatCount(parsedData.totals.customer_count)} admissions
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
                  className={`accounts_details_subtab_btn ${uiSubTab === "counsellors" ? "active" : ""}`}
                  onClick={() => handleSubTabChange("counsellors")}
                >
                  <FiUsers size={14} />
                  <span>User Ledger</span>
                  <span className="accounts_details_count_pill">
                    {filteredCounsellors.length}
                  </span>
                </button>
              </div>

              <div className="accounts_details_toolbar_right">
                {(uiSubTab === "branches" || uiSubTab === "counsellors") && (
                  <div
                    className="accounts_details_subtabs"
                    style={{ padding: 3 }}
                  >
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        (uiSubTab === "branches"
                          ? uiBranchViewMode
                          : uiCounsellorViewMode) === "grouped"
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
                          : uiCounsellorViewMode) === "datewise"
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
              (uiSubTab === "counsellors" &&
                uiCounsellorViewMode === "datewise")) && (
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
                  {MATRIX_METRICS.map((m) => {
                    const isActive = uiMatrixMetric === m.key;
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => handleMatrixMetricChange(m.key)}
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
                  {uiSubTab === "branches"
                    ? `${matrixDatesForBranches.length} horizontal ${isMonthWise ? "month" : "date"} columns (hover any amount for full breakdown)`
                    : `${matrixDatesForCounsellors.length} horizontal ${isMonthWise ? "month" : "date"} columns (hover any amount for full breakdown)`}
                </span>
              </div>
            )}

            <div
              className={`accounts_table_stage ${isViewPending ? "is-pending" : ""}`}
            >
              {/* Sub-Tab 1: Date-Wise Ledger */}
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
                        (total, col) => total + (col.width || 135),
                        48,
                      ),
                    }}
                    limit={dailyPagination.limit}
                    page_number={dailyPagination.page}
                    totalPageNumber={filteredDaily.length}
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
                          <Table.Summary.Cell index={0} />
                          <Table.Summary.Cell index={1}>
                            GRAND TOTAL
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={2} align="center">
                            <Tag color="success" style={{ margin: 0 }}>
                              ✓ {formatINR(parsedData.totals.verified)}
                            </Tag>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            <span style={{ color: "#059669" }}>
                              {formatINR(parsedData.totals.total_collection)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <span style={{ color: "#0284c7" }}>
                              {formatINR(parsedData.totals.new_payment)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            <span style={{ color: "#ea580c" }}>
                              {formatINR(parsedData.totals.re_payment)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            <span style={{ color: "#4f46e5" }}>
                              {formatINR(parsedData.totals.sale_volume)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={7} align="right">
                            <span style={{ color: "#c026d3" }}>
                              {formatINR(parsedData.totals.collection)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={8} align="right">
                            <span style={{ color: "#dc2626" }}>
                              {formatINR(parsedData.totals.pending_payment)}
                            </span>
                          </Table.Summary.Cell>
                        </Table.Summary.Row>
                      </Table.Summary>
                    )}
                    expandable={{
                      expandIcon: ({ expanded, onExpand, record }) =>
                        record.regions && record.regions.length > 0 ? (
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
                            {expanded ? (
                              <FiChevronDown size={13} />
                            ) : (
                              <FiChevronRight size={13} />
                            )}
                          </button>
                        ) : null,
                      expandedRowRender: (record) => (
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
                              fontSize: "12px",
                              fontWeight: 700,
                              color: "#1e293b",
                              marginBottom: 10,
                            }}
                          >
                            Regional & Branch Activity — {record.displayDate} (
                            {record.weekday})
                          </div>
                          <Row gutter={[12, 12]}>
                            {(record.regions || []).map((reg, rIdx) => (
                              <Col
                                xs={24}
                                sm={12}
                                lg={8}
                                key={reg.region_id || rIdx}
                              >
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
                                    <div
                                      style={{
                                        display: "flex",
                                        gap: 16,
                                        alignItems: "center",
                                      }}
                                    >
                                      <span
                                        style={{
                                          fontSize: 13,
                                          color: "#4f46e5",
                                          fontWeight: 700,
                                        }}
                                      >
                                        Sale: {formatINR(reg.sale_volume)}
                                      </span>

                                      <span
                                        style={{
                                          fontSize: 13,
                                          color: "#059669",
                                          fontWeight: 700,
                                        }}
                                      >
                                        Total Coll:{" "}
                                        {formatINR(reg.total_collection)}
                                      </span>
                                    </div>
                                  </div>
                                  {(reg.branches || []).map((br, bIdx) => (
                                    <div
                                      key={br.branch_id || bIdx}
                                      style={{ marginBottom: 6 }}
                                    >
                                      <div
                                        style={{
                                          display: "flex",
                                          justifyContent: "space-between",
                                          fontSize: "11.5px",
                                          color: "#334155",
                                          fontWeight: 600,
                                        }}
                                      >
                                        <span>
                                          {br.branch_name}
                                          {br.customer_count > 0 && (
                                            <span
                                              style={{
                                                fontSize: "10.5px",
                                                color: "#64748b",
                                                fontWeight: 500,
                                                marginLeft: 5,
                                              }}
                                            >
                                              ({formatCount(br.customer_count)}{" "}
                                              Admissions)
                                            </span>
                                          )}
                                        </span>
                                        <span>
                                          {formatINR(br.sale_volume)} /{" "}
                                          <span style={{ color: "#059669" }}>
                                            {formatINR(br.total_collection)}
                                          </span>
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
                                              key={u.user_id || uIdx}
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
                                                {u.customer_count > 0 && (
                                                  <span
                                                    style={{
                                                      color: "#4f46e5",
                                                      fontWeight: 600,
                                                      marginLeft: 5,
                                                    }}
                                                  >
                                                    (
                                                    {formatCount(
                                                      u.customer_count,
                                                    )}{" "}
                                                    Admissions)
                                                  </span>
                                                )}
                                              </span>
                                              <span>
                                                {formatINR(u.sale_volume)} /{" "}
                                                {formatINR(u.total_collection)}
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
                      ),
                      rowExpandable: (record) =>
                        record.regions && record.regions.length > 0,
                    }}
                  />
                </div>
              )}

              {/* Sub-Tab 2: Branch Breakdown */}
              {activeSubTab === "branches" &&
                (branchViewMode === "grouped" ? (
                  <div
                    key="tab-branches-grouped"
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={branchColumns}
                      dataSource={filteredBranches}
                      scroll={{
                        x: branchColumns.reduce(
                          (total, col) => total + (col.width || 135),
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
                            <Table.Summary.Cell index={4} align="right">
                              <span style={{ color: "#059669" }}>
                                {formatINR(
                                  branchGroupedTotals.total_collection,
                                )}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={5} align="right">
                              <span style={{ color: "#0284c7" }}>
                                {formatINR(branchGroupedTotals.new_payment)}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={6} align="right">
                              <span style={{ color: "#ea580c" }}>
                                {formatINR(branchGroupedTotals.re_payment)}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={7} align="right">
                              <div>
                                <div style={{ color: "#4f46e5" }}>
                                  {formatINR(branchGroupedTotals.sale_volume)}
                                </div>
                                {branchGroupedTotals.customer_count > 0 && (
                                  <div
                                    style={{
                                      fontSize: "10.5px",
                                      color: "#64748b",
                                      fontWeight: 500,
                                    }}
                                  >
                                    {formatCount(
                                      branchGroupedTotals.customer_count,
                                    )}{" "}
                                    Admissions
                                  </div>
                                )}
                              </div>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={8} align="right">
                              <span style={{ color: "#c026d3" }}>
                                {formatINR(branchGroupedTotals.collection)}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={9} align="right">
                              <span style={{ color: "#dc2626" }}>
                                {formatINR(branchGroupedTotals.pending_payment)}
                              </span>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                      expandable={{
                        expandIcon: ({ expanded, onExpand, record }) =>
                          record.dailyHistory?.length > 0 ||
                          record.users?.length > 0 ? (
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
                              {expanded ? (
                                <FiChevronDown size={13} />
                              ) : (
                                <FiChevronRight size={13} />
                              )}
                            </button>
                          ) : null,
                        expandedRowRender: (record) => (
                          <BranchExpandedPanel
                            branch={record}
                            isMonthWise={isMonthWise}
                          />
                        ),
                      }}
                    />
                  </div>
                ) : (
                  <div
                    key="tab-branches-datewise"
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={branchHorizontalColumns}
                      dataSource={sortedMatrixBranches}
                      scroll={{
                        x: branchHorizontalColumns.reduce(
                          (total, col) => total + (col.width || 112),
                          0,
                        ),
                      }}
                      limit={branchPagination.limit}
                      page_number={branchPagination.page}
                      totalPageNumber={sortedMatrixBranches.length}
                      pageSizeOptions={["10", "15", "30", "50"]}
                      showTotal={(total) =>
                        `Showing ${total} Branches × ${matrixDatesForBranches.length} ${isMonthWise ? "Months" : "Dates"}`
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
                              ALL BRANCHES ({sortedMatrixBranches.length})
                            </Table.Summary.Cell>
                            {matrixDatesForBranches.map((d, dIdx) => {
                              const colSum =
                                branchMatrixTotals.perDate[d.key] || 0;
                              const colAdm =
                                branchMatrixTotals.perDateAdm[d.key] || 0;
                              return (
                                <Table.Summary.Cell
                                  key={`br-sum-${d.key}`}
                                  index={3 + dIdx}
                                  align="right"
                                >
                                  <div>
                                    <div
                                      style={{
                                        color:
                                          colSum > 0
                                            ? activeMetricConfig.color
                                            : "#94a3b8",
                                      }}
                                    >
                                      {colSum > 0 ? formatINR(colSum) : "–"}
                                    </div>
                                    {matrixMetric === "sale_volume" &&
                                      colAdm > 0 && (
                                        <div
                                          style={{
                                            fontSize: "10px",
                                            color: "#64748b",
                                            fontWeight: 500,
                                          }}
                                        >
                                          {formatCount(colAdm)} Admissions
                                        </div>
                                      )}
                                  </div>
                                </Table.Summary.Cell>
                              );
                            })}
                            <Table.Summary.Cell
                              index={3 + matrixDatesForBranches.length}
                              align="right"
                            >
                              <div>
                                <div
                                  style={{ color: activeMetricConfig.color }}
                                >
                                  {formatINR(branchMatrixTotals.grandTotal)}
                                </div>
                                {matrixMetric === "sale_volume" &&
                                  branchMatrixTotals.grandAdm > 0 && (
                                    <div
                                      style={{
                                        fontSize: "10px",
                                        color: "#64748b",
                                        fontWeight: 500,
                                      }}
                                    >
                                      {formatCount(branchMatrixTotals.grandAdm)}{" "}
                                      Admissions
                                    </div>
                                  )}
                              </div>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ))}

              {/* Sub-Tab 3: User Ledger */}
              {activeSubTab === "counsellors" &&
                (counsellorViewMode === "grouped" ? (
                  <div
                    key="tab-users-grouped"
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={counsellorColumns}
                      dataSource={filteredCounsellors}
                      scroll={{
                        x: counsellorColumns.reduce(
                          (total, col) => total + (col.width || 135),
                          48,
                        ),
                      }}
                      limit={counsellorPagination.limit}
                      page_number={counsellorPagination.page}
                      totalPageNumber={filteredCounsellors.length}
                      pageSizeOptions={["10", "20", "50", "100"]}
                      showTotal={(total) => `Showing ${total} Users`}
                      onPaginationChange={({ page, limit }) =>
                        setCounsellorPagination({ page, limit })
                      }
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} />
                            <Table.Summary.Cell index={1} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={2} colSpan={3}>
                              TOTAL ({filteredCounsellors.length} Users)
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={5} align="right">
                              <span style={{ color: "#059669" }}>
                                {formatINR(
                                  counsellorGroupedTotals.total_collection,
                                )}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={6} align="right">
                              <span style={{ color: "#0284c7" }}>
                                {formatINR(counsellorGroupedTotals.new_payment)}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={7} align="right">
                              <span style={{ color: "#ea580c" }}>
                                {formatINR(counsellorGroupedTotals.re_payment)}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={8} align="right">
                              <div>
                                <div style={{ color: "#4f46e5" }}>
                                  {formatINR(
                                    counsellorGroupedTotals.sale_volume,
                                  )}
                                </div>
                                {counsellorGroupedTotals.customer_count > 0 && (
                                  <div
                                    style={{
                                      fontSize: "10.5px",
                                      color: "#64748b",
                                      fontWeight: 500,
                                    }}
                                  >
                                    {formatCount(
                                      counsellorGroupedTotals.customer_count,
                                    )}{" "}
                                    Admissions
                                  </div>
                                )}
                              </div>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={9} align="right">
                              <span style={{ color: "#c026d3" }}>
                                {formatINR(counsellorGroupedTotals.collection)}
                              </span>
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={10} align="right">
                              <span style={{ color: "#dc2626" }}>
                                {formatINR(
                                  counsellorGroupedTotals.pending_payment,
                                )}
                              </span>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                      expandable={{
                        expandIcon: ({ expanded, onExpand, record }) =>
                          record.dailyHistory &&
                          record.dailyHistory.length > 0 ? (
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
                              {expanded ? (
                                <FiChevronDown size={13} />
                              ) : (
                                <FiChevronRight size={13} />
                              )}
                            </button>
                          ) : null,
                        expandedRowRender: (record) => (
                          <CounsellorExpandedPanel
                            counsellor={record}
                            isMonthWise={isMonthWise}
                          />
                        ),
                      }}
                    />
                  </div>
                ) : (
                  <div
                    key="tab-users-datewise"
                    className="accounts_table_fade_in"
                  >
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={counsellorHorizontalColumns}
                      dataSource={sortedMatrixCounsellors}
                      scroll={{
                        x: counsellorHorizontalColumns.reduce(
                          (total, col) => total + (col.width || 112),
                          0,
                        ),
                      }}
                      limit={counsellorPagination.limit}
                      page_number={counsellorPagination.page}
                      totalPageNumber={sortedMatrixCounsellors.length}
                      pageSizeOptions={["10", "20", "50", "100"]}
                      showTotal={(total) =>
                        `Showing ${total} Users × ${matrixDatesForCounsellors.length} ${isMonthWise ? "Months" : "Dates"}`
                      }
                      onPaginationChange={({ page, limit }) =>
                        setCounsellorPagination({ page, limit })
                      }
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell index={1} colSpan={3}>
                              TOTAL ({sortedMatrixCounsellors.length} Users)
                            </Table.Summary.Cell>
                            {matrixDatesForCounsellors.map((d, dIdx) => {
                              const colSum =
                                counsellorMatrixTotals.perDate[d.key] || 0;
                              const colAdm =
                                counsellorMatrixTotals.perDateAdm[d.key] || 0;
                              return (
                                <Table.Summary.Cell
                                  key={`usr-sum-${d.key}`}
                                  index={4 + dIdx}
                                  align="right"
                                >
                                  <div>
                                    <div
                                      style={{
                                        color:
                                          colSum > 0
                                            ? activeMetricConfig.color
                                            : "#94a3b8",
                                      }}
                                    >
                                      {colSum > 0 ? formatINR(colSum) : "–"}
                                    </div>
                                    {matrixMetric === "sale_volume" &&
                                      colAdm > 0 && (
                                        <div
                                          style={{
                                            fontSize: "10px",
                                            color: "#64748b",
                                            fontWeight: 500,
                                          }}
                                        >
                                          {formatCount(colAdm)} Admissions
                                        </div>
                                      )}
                                  </div>
                                </Table.Summary.Cell>
                              );
                            })}
                            <Table.Summary.Cell
                              index={4 + matrixDatesForCounsellors.length}
                              align="right"
                            >
                              <div>
                                <div
                                  style={{ color: activeMetricConfig.color }}
                                >
                                  {formatINR(counsellorMatrixTotals.grandTotal)}
                                </div>
                                {matrixMetric === "sale_volume" &&
                                  counsellorMatrixTotals.grandAdm > 0 && (
                                    <div
                                      style={{
                                        fontSize: "10px",
                                        color: "#64748b",
                                        fontWeight: 500,
                                      }}
                                    >
                                      {formatCount(
                                        counsellorMatrixTotals.grandAdm,
                                      )}{" "}
                                      Admissions
                                    </div>
                                  )}
                              </div>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ))}
            </div>
          </div>

          {/* ================================================================
              Payment Mode & Bank Breakdown (Date-Wise / Month-Wise & Summary)
              ================================================================ */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <FiLayers style={{ color: "#6366f1" }} size={17} /> Payment Mode &
              Bank Breakdown —{" "}
              {paymentViewMode === "grouped"
                ? "Summary"
                : isMonthWise
                  ? "Month-Wise"
                  : "Date-Wise"}
            </h2>
            <span className="presales_section_title_badge">
              Mode & Bank Settlement Analytics
            </span>
          </div>

          {(() => {
            const buildPaymentHorizontalColumns = (isBankView) => {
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
                  title: isBankView ? "Bank / Sub-Channel" : "Payment Mode",
                  dataIndex: "name",
                  key: "name",
                  width: 165,
                  fixed: "left",
                  render: (text, record) => (
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      {!isBankView && (
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            backgroundColor: record.color,
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span style={{ fontWeight: 600, color: "#0f172a" }}>
                        {text}
                      </span>
                    </div>
                  ),
                },
              ];

              if (isBankView) {
                fixedLeft.push({
                  title: "Mode",
                  dataIndex: "parent",
                  key: "parent",
                  width: 100,
                  fixed: "left",
                  render: (text) => (
                    <Tag
                      style={{
                        margin: 0,
                        fontSize: "11px",
                        fontWeight: 600,
                        borderRadius: 5,
                      }}
                    >
                      {text}
                    </Tag>
                  ),
                });
              }

              fixedLeft.push({
                title: "Share",
                dataIndex: "share",
                key: "share",
                width: 78,
                align: "center",
                fixed: "left",
                render: (val) => (
                  <span style={{ fontWeight: 600, color: "#475569" }}>
                    {val}%
                  </span>
                ),
              });

              const dateCols = datesList.map((d) => ({
                title: (
                  <div style={{ textAlign: "center", lineHeight: 1.2 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        color: "#0f172a",
                        fontSize: "11px",
                      }}
                    >
                      {d.shortDate || d.displayDate}
                    </div>
                    {d.weekday && (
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
                    )}
                  </div>
                ),
                key: `pay-date-${d.key}`,
                width: 112,
                align: "right",
                sorter: (a, b) =>
                  (a.dailyMap?.[d.key] || 0) - (b.dailyMap?.[d.key] || 0),
                render: (_, record) => {
                  const val = record.dailyMap?.[d.key] || 0;
                  if (!val) return EMPTY_MATRIX_CELL;
                  return (
                    <span
                      style={{
                        fontWeight: 700,
                        color: isBankView
                          ? "#059669"
                          : record.color || "#4f46e5",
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
                  width: 128,
                  align: "right",
                  fixed: "right",
                  sorter: (a, b) => (a.amount || 0) - (b.amount || 0),
                  render: (val, record) => (
                    <span
                      style={{
                        fontWeight: 800,
                        color:
                          val > 0
                            ? isBankView
                              ? "#059669"
                              : record.color || "#4f46e5"
                            : "#94a3b8",
                      }}
                    >
                      {formatINR(val)}
                    </span>
                  ),
                },
              ];
            };

            const buildPaymentSummaryRows = (records, dailySummary) => {
              const datesList = dailySummary || [];
              const totalPeriods = datesList.length;
              return (records || []).map((rec) => {
                let activePeriods = 0;
                let peakAmount = 0;
                let peakLabel = "—";
                datesList.forEach((d) => {
                  const val = Number(rec.dailyMap?.[d.key]) || 0;
                  if (val > 0) {
                    activePeriods += 1;
                    if (val > peakAmount) {
                      peakAmount = val;
                      peakLabel = d.shortDate || d.displayDate || "—";
                    }
                  }
                });
                const amt = Number(rec.amount) || 0;
                return {
                  ...rec,
                  activePeriods,
                  totalPeriods,
                  avgAmount: totalPeriods > 0 ? amt / totalPeriods : 0,
                  peakAmount,
                  peakLabel,
                };
              });
            };

            const buildPaymentSummaryColumns = (isBankView) => {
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
                  title: isBankView ? "Bank / Sub-Channel" : "Payment Mode",
                  dataIndex: "name",
                  key: "name",
                  width: 210,
                  fixed: "left",
                  render: (text, record) => (
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      {!isBankView && (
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

              if (isBankView) {
                cols.push({
                  title: "Mode",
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
                  sorter: (a, b) => (a.amount || 0) - (b.amount || 0),
                  render: (val, record) => {
                    const accent = isBankView
                      ? "#059669"
                      : record.color || "#4f46e5";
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
                  dataIndex: "avgAmount",
                  key: "avgAmount",
                  width: 150,
                  align: "right",
                  sorter: (a, b) => (a.avgAmount || 0) - (b.avgAmount || 0),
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
                  width: 175,
                  align: "right",
                  sorter: (a, b) => (a.peakAmount || 0) - (b.peakAmount || 0),
                  render: (val, record) =>
                    val > 0 ? (
                      <div>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>
                          {formatINR(val)}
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
                      <span style={{ color: "#94a3b8" }}>₹0</span>
                    ),
                },
                {
                  title: "TOTAL",
                  dataIndex: "amount",
                  key: "total",
                  width: 165,
                  align: "right",
                  fixed: "right",
                  sorter: (a, b) => (a.amount || 0) - (b.amount || 0),
                  render: (val, record) => (
                    <span
                      style={{
                        fontWeight: 800,
                        color:
                          val > 0
                            ? isBankView
                              ? "#059669"
                              : record.color || "#4f46e5"
                            : "#94a3b8",
                      }}
                    >
                      {formatINR(val)}
                    </span>
                  ),
                },
              );

              return cols;
            };

            const isBankActive = paymentBreakdownTab === "banks";
            const activeRecords = isBankActive
              ? parsedData.subPaymentBanks
              : parsedData.paymentModes;
            const activeSummaryRows = buildPaymentSummaryRows(
              activeRecords,
              parsedData.dailySummary,
            );
            const activeGrandTotal = isBankActive
              ? parsedData.totalSubBanksAmount
              : parsedData.totalPaymentModesAmount;
            const activePeriodTotals = isBankActive
              ? parsedData.paymentBankPeriodTotals
              : parsedData.paymentModePeriodTotals;
            const horizontalCols = buildPaymentHorizontalColumns(isBankActive);
            const summaryCols = buildPaymentSummaryColumns(isBankActive);
            const leftFixedColSpan = isBankActive ? 4 : 3;
            const datesCount = (parsedData.dailySummary || []).length;
            let overallPeakAmt = 0;
            let overallPeakLabel = "—";
            (parsedData.dailySummary || []).forEach((d) => {
              const pVal = Number(activePeriodTotals?.[d.key]) || 0;
              if (pVal > overallPeakAmt) {
                overallPeakAmt = pVal;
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
                      className={`accounts_details_subtab_btn ${paymentBreakdownTab === "modes" ? "active" : ""}`}
                      onClick={() => setPaymentBreakdownTab("modes")}
                    >
                      <FiCreditCard size={14} />
                      <span>Payment Modes</span>
                      <span className="accounts_details_count_pill">
                        {parsedData.activePaymentModesCount} /{" "}
                        {parsedData.paymentModes.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${paymentBreakdownTab === "banks" ? "active" : ""}`}
                      onClick={() => setPaymentBreakdownTab("banks")}
                    >
                      <LuLandmark size={14} />
                      <span>Payment Banks</span>
                      <span className="accounts_details_count_pill">
                        {parsedData.activeSubBanksCount} /{" "}
                        {parsedData.subPaymentBanks.length}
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
                        className={`accounts_details_subtab_btn ${paymentViewMode === "grouped" ? "active" : ""}`}
                        style={{ padding: "4px 12px", fontSize: "12px" }}
                        onClick={() => setPaymentViewMode("grouped")}
                      >
                        Summary
                      </button>
                      <button
                        type="button"
                        className={`accounts_details_subtab_btn ${paymentViewMode === "datewise" ? "active" : ""}`}
                        style={{ padding: "4px 12px", fontSize: "12px" }}
                        onClick={() => setPaymentViewMode("datewise")}
                      >
                        {isMonthWise ? "Month-Wise" : "Date-Wise"}
                      </button>
                    </div>
                  </div>
                </div>

                {paymentViewMode === "datewise" ? (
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
                            {isBankActive ? "Banks" : "Modes"})
                          </Table.Summary.Cell>
                          {(parsedData.dailySummary || []).map((d, dIdx) => {
                            const colSum = activePeriodTotals?.[d.key] || 0;
                            return (
                              <Table.Summary.Cell
                                key={`pay-tot-${d.key}`}
                                index={leftFixedColSpan + dIdx}
                                align="right"
                              >
                                <span
                                  style={{
                                    color:
                                      colSum > 0
                                        ? isBankActive
                                          ? "#059669"
                                          : "#4f46e5"
                                        : "#94a3b8",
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
                            <span
                              style={{
                                color: isBankActive ? "#059669" : "#4f46e5",
                              }}
                            >
                              {formatINR(activeGrandTotal)}
                            </span>
                          </Table.Summary.Cell>
                        </Table.Summary.Row>
                      </Table.Summary>
                    )}
                  />
                ) : (
                  <div
                    key={`pay-summary-${paymentBreakdownTab}`}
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
                          <PaymentExpandedPanel
                            record={record}
                            dailySummary={parsedData.dailySummary}
                            periodTotals={activePeriodTotals}
                            isMonthWise={isMonthWise}
                            isBankView={isBankActive}
                          />
                        ),
                      }}
                      summary={() => (
                        <Table.Summary>
                          <Table.Summary.Row>
                            <Table.Summary.Cell index={0} align="center" />
                            <Table.Summary.Cell index={1} align="center">
                              Σ
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={2}
                              colSpan={isBankActive ? 2 : 1}
                            >
                              ALL {isBankActive ? "BANKS" : "MODES"} (
                              {activeSummaryRows.length})
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isBankActive ? 4 : 3}
                              align="center"
                            >
                              {activeGrandTotal > 0 ? "100.0%" : "0.0%"}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isBankActive ? 5 : 4}
                              align="center"
                            >
                              {datesCount} {isMonthWise ? "Months" : "Days"}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isBankActive ? 6 : 5}
                              align="right"
                            >
                              {formatINR(
                                datesCount > 0
                                  ? activeGrandTotal / datesCount
                                  : 0,
                              )}
                            </Table.Summary.Cell>
                            <Table.Summary.Cell
                              index={isBankActive ? 7 : 6}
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
                                      fontWeight: 500,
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
                              index={isBankActive ? 8 : 7}
                              align="right"
                            >
                              <span
                                style={{
                                  fontWeight: 800,
                                  color: isBankActive ? "#059669" : "#4f46e5",
                                }}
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

      {/* ====================================================================
          5. Off-Screen Tabular PDF Export Pages (Paginated cleanly)
          ==================================================================== */}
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
                    Conv. Fees: {convenienceFeesType}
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

            // -----------------------------------------------------------------
            // SECTION 1: KPI Summary & Daily Date-Wise Ledger
            // -----------------------------------------------------------------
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

            dailyChunks.forEach((dChunk, dChunkIdx) => {
              const isFirstDaily = dChunkIdx === 0;
              const isLastDaily = dChunkIdx === dailyChunks.length - 1;
              pdfPages.push(
                <div
                  key={`pdf-daily-${dChunkIdx}`}
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {isFirstDaily ? (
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
                                ACCOUNTS DETAILED REPORT
                              </h2>
                              <div
                                style={{
                                  fontSize: 10.5,
                                  color: "#64748b",
                                  marginTop: 1,
                                }}
                              >
                                {isMonthWise
                                  ? "Month-Wise Financial Audit Ledger"
                                  : "Date-Wise Financial Audit Ledger"}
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
                              Conv. Fees: {convenienceFeesType}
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

                        {/* Payment Verification & Audit Status Strip + 6 KPI Cards */}
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(3, 1fr)",
                            gap: 6,
                            marginBottom: 8,
                          }}
                        >
                          {[
                            {
                              label: "VERIFIED PAYMENTS",
                              val: formatINR(parsedData.totals.verified),
                              color: "#059669",
                              bg: "#ecfdf5",
                              border: "#a7f3d0",
                            },
                            {
                              label: "NEED TO VERIFY",
                              val: formatINR(parsedData.totals.need_to_verify),
                              color: "#d97706",
                              bg: "#fffbeb",
                              border: "#fde68a",
                            },
                            {
                              label: "REJECTED PAYMENTS",
                              val: formatINR(parsedData.totals.rejected),
                              color: "#dc2626",
                              bg: "#fef2f2",
                              border: "#fecaca",
                            },
                          ].map((v) => (
                            <div
                              key={v.label}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                background: v.bg,
                                border: `1px solid ${v.border}`,
                                borderRadius: 6,
                                padding: "5px 9px",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 7.5,
                                  fontWeight: 700,
                                  color: "#475569",
                                }}
                              >
                                {v.label}
                              </span>
                              <span
                                style={{
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  color: v.color,
                                }}
                              >
                                {v.val}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(6, 1fr)",
                            gap: 6,
                            marginBottom: 13,
                          }}
                        >
                          {[
                            {
                              label: "TOTAL COLLECTION",
                              val: formatINR(
                                parsedData.totals.total_collection,
                              ),
                              color: "#059669",
                              bg: "#ecfdf5",
                            },
                            {
                              label: "NEW PAYMENT",
                              val: formatINR(parsedData.totals.new_payment),
                              color: "#0284c7",
                              bg: "#e0f2fe",
                            },
                            {
                              label: "RE-PAYMENT",
                              val: formatINR(parsedData.totals.re_payment),
                              color: "#ea580c",
                              bg: "#fff7ed",
                            },
                            {
                              label: "SALE VOLUME",
                              val: formatINR(parsedData.totals.sale_volume),
                              color: "#4f46e5",
                              bg: "#f5f3ff",
                            },
                            {
                              label: "COLLECTION",
                              val: formatINR(parsedData.totals.collection),
                              color: "#c026d3",
                              bg: "#fdf4ff",
                            },
                            {
                              label: "PENDING PAYMENT",
                              val: formatINR(parsedData.totals.pending_payment),
                              color: "#dc2626",
                              bg: "#fef2f2",
                            },
                          ].map((k) => (
                            <div
                              key={k.label}
                              style={{
                                background: k.bg,
                                padding: "7px 8px",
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
                                  fontSize: 11.5,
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
                      </>
                    ) : (
                      renderPdfSectionHeader(
                        `${isMonthWise ? "MONTH-WISE" : "DATE-WISE"} FINANCIAL AUDIT LEDGER (${dChunkIdx + 1}/${dailyChunks.length})`,
                        `${dailyList.length} ${isMonthWise ? "Months" : "Days"} Breakdown — Continued`,
                        "#4f46e5",
                      )
                    )}

                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 9,
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#1e1b4b", color: "#ffffff" }}>
                          <th style={{ padding: "6px 6px", textAlign: "left" }}>
                            {isMonthWise ? "Month" : "Date"}
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Total Coll.
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            New Pay
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Re-Pay
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Sale Vol.
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "center" }}
                          >
                            Adm.
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Course Fees
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            GST
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Collection
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Pending
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {dChunk.map((d, idx) => (
                          <tr
                            key={d.key}
                            style={{
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            <td style={{ padding: "5px 6px", fontWeight: 600 }}>
                              {d.displayDate}
                              {d.weekday ? ` (${d.weekday})` : ""}
                            </td>
                            <td
                              style={{
                                padding: "5px 6px",
                                textAlign: "right",
                                color: "#059669",
                                fontWeight: 700,
                              }}
                            >
                              {formatINR(d.total_collection)}
                            </td>
                            <td
                              style={{ padding: "5px 6px", textAlign: "right" }}
                            >
                              {formatINR(d.new_payment)}
                            </td>
                            <td
                              style={{ padding: "5px 6px", textAlign: "right" }}
                            >
                              {formatINR(d.re_payment)}
                            </td>
                            <td
                              style={{
                                padding: "5px 6px",
                                textAlign: "right",
                                color: "#4f46e5",
                                fontWeight: 700,
                              }}
                            >
                              {formatINR(d.sale_volume)}
                            </td>
                            <td
                              style={{
                                padding: "5px 5px",
                                textAlign: "center",
                              }}
                            >
                              {formatCount(d.customer_count)}
                            </td>
                            <td
                              style={{ padding: "5px 6px", textAlign: "right" }}
                            >
                              {formatINR(d.course_fees)}
                            </td>
                            <td
                              style={{ padding: "5px 6px", textAlign: "right" }}
                            >
                              {formatINR(d.gst_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5px 6px",
                                textAlign: "right",
                                color: "#c026d3",
                              }}
                            >
                              {formatINR(d.collection)}
                            </td>
                            <td
                              style={{
                                padding: "5px 6px",
                                textAlign: "right",
                                color: "#dc2626",
                              }}
                            >
                              {formatINR(d.pending_payment)}
                            </td>
                          </tr>
                        ))}

                        {isLastDaily && (
                          <tr
                            style={{
                              background: "#f5f3ff",
                              borderTop: "2px solid #4f46e5",
                              fontWeight: 800,
                            }}
                          >
                            <td
                              style={{ padding: "5.5px 6px", color: "#1e1b4b" }}
                            >
                              GRAND TOTAL
                            </td>
                            <td
                              style={{
                                padding: "5.5px 6px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatINR(parsedData.totals.total_collection)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 6px",
                                textAlign: "right",
                              }}
                            >
                              {formatINR(parsedData.totals.new_payment)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 6px",
                                textAlign: "right",
                              }}
                            >
                              {formatINR(parsedData.totals.re_payment)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 6px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatINR(parsedData.totals.sale_volume)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "center",
                              }}
                            >
                              {formatCount(parsedData.totals.customer_count)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 6px",
                                textAlign: "right",
                              }}
                            >
                              {formatINR(parsedData.totals.course_fees)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 6px",
                                textAlign: "right",
                              }}
                            >
                              {formatINR(parsedData.totals.gst_amount)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 6px",
                                textAlign: "right",
                                color: "#c026d3",
                              }}
                            >
                              {formatINR(parsedData.totals.collection)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 6px",
                                textAlign: "right",
                                color: "#dc2626",
                              }}
                            >
                              {formatINR(parsedData.totals.pending_payment)}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // -----------------------------------------------------------------
            // SECTION 2: Branch Performance Breakdown (Summary)
            // -----------------------------------------------------------------
            const branchList = parsedData.allBranches || [];
            const branchChunks = chunkArray(branchList, 36);
            branchChunks.forEach((bChunk, bChunkIdx) => {
              const isLastBranchChunk = bChunkIdx === branchChunks.length - 1;
              pdfPages.push(
                <div
                  key={`pdf-branch-summary-${bChunkIdx}`}
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {renderPdfSectionHeader(
                      `BRANCH PERFORMANCE BREAKDOWN — SUMMARY${
                        branchChunks.length > 1
                          ? ` (${bChunkIdx + 1}/${branchChunks.length})`
                          : ""
                      }`,
                      `${branchList.length} Branches Total`,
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
                          <th style={{ padding: "6px 6px", textAlign: "left" }}>
                            Branch
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "center" }}
                          >
                            Region
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Total Coll.
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            New Pay
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Re-Pay
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Sale Vol.
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "center" }}
                          >
                            Adm.
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Collection
                          </th>
                          <th
                            style={{ padding: "6px 6px", textAlign: "right" }}
                          >
                            Pending
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {bChunk.map((b, idx) => (
                          <tr
                            key={b.id || idx}
                            style={{
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            <td style={{ padding: "5px 6px", fontWeight: 700 }}>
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
                                textAlign: "right",
                                color: "#059669",
                                fontWeight: 700,
                              }}
                            >
                              {formatINR(b.total_collection)}
                            </td>
                            <td
                              style={{ padding: "5px 6px", textAlign: "right" }}
                            >
                              {formatINR(b.new_payment)}
                            </td>
                            <td
                              style={{ padding: "5px 6px", textAlign: "right" }}
                            >
                              {formatINR(b.re_payment)}
                            </td>
                            <td
                              style={{
                                padding: "5px 6px",
                                textAlign: "right",
                                color: "#4f46e5",
                                fontWeight: 700,
                              }}
                            >
                              {formatINR(b.sale_volume)}
                            </td>
                            <td
                              style={{
                                padding: "5px 6px",
                                textAlign: "center",
                              }}
                            >
                              {b.customer_count}
                            </td>
                            <td
                              style={{
                                padding: "5px 6px",
                                textAlign: "right",
                                color: "#c026d3",
                              }}
                            >
                              {formatINR(b.collection)}
                            </td>
                            <td
                              style={{
                                padding: "5px 6px",
                                textAlign: "right",
                                color: "#dc2626",
                              }}
                            >
                              {formatINR(b.pending_payment)}
                            </td>
                          </tr>
                        ))}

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
                              style={{ padding: "6px 6px", color: "#1e1b4b" }}
                            >
                              GRAND TOTAL ({branchList.length} Branches)
                            </td>
                            <td
                              style={{
                                padding: "6px 6px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatINR(parsedData.totals.total_collection)}
                            </td>
                            <td
                              style={{
                                padding: "6px 6px",
                                textAlign: "right",
                              }}
                            >
                              {formatINR(parsedData.totals.new_payment)}
                            </td>
                            <td
                              style={{
                                padding: "6px 6px",
                                textAlign: "right",
                              }}
                            >
                              {formatINR(parsedData.totals.re_payment)}
                            </td>
                            <td
                              style={{
                                padding: "6px 6px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatINR(parsedData.totals.sale_volume)}
                            </td>
                            <td
                              style={{
                                padding: "6px 6px",
                                textAlign: "center",
                              }}
                            >
                              {formatCount(parsedData.totals.customer_count)}
                            </td>
                            <td
                              style={{
                                padding: "6px 6px",
                                textAlign: "right",
                                color: "#c026d3",
                              }}
                            >
                              {formatINR(parsedData.totals.collection)}
                            </td>
                            <td
                              style={{
                                padding: "6px 6px",
                                textAlign: "right",
                                color: "#dc2626",
                              }}
                            >
                              {formatINR(parsedData.totals.pending_payment)}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // Shared helper: packs each metric's horizontal blocks onto its own full pages without mixing metrics
            const appendPackedMatrixPdfPages = ({
              sectionKey,
              sectionTitle,
              records,
              datesList,
              dateBlockSize,
              maxRowsPerChunk,
              leftCols,
              dateColWidth,
              totalColWidth,
            }) => {
              const dateBlocks = isMonthWise
                ? chunkArray(datesList, dateBlockSize)
                : groupDatesSundayToSaturday(datesList, dateBlockSize);
              const MAX_PAGE_BLOCKS_HEIGHT = 880;

              MATRIX_METRICS.forEach((metricCfg) => {
                const isSaleVolMetric = metricCfg.key === "sale_volume";
                const sortedMetricRecords = sortByMetricDesc(
                  records,
                  metricCfg.key,
                );
                const rowChunks = chunkArray(
                  sortedMetricRecords,
                  isSaleVolMetric
                    ? Math.min(maxRowsPerChunk, 28)
                    : maxRowsPerChunk,
                );
                const perRowH = isSaleVolMetric ? 27 : 19;
                const totalRowH = isSaleVolMetric ? 28 : 21;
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
                      56 +
                      rChunk.length * perRowH +
                      (isLastRowChunk ? totalRowH : 0);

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
                                const rowBlockAdm = isSaleVolMetric
                                  ? dBlock.reduce(
                                      (s, d) =>
                                        s +
                                        (rec.dailyMap?.[d.key]
                                          ?.customer_count || 0),
                                      0,
                                    )
                                  : 0;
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
                                      const adm = isSaleVolMetric
                                        ? rec.dailyMap?.[d.key]
                                            ?.customer_count || 0
                                        : 0;
                                      const hasCell = val > 0 || adm > 0;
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
                                          {hasCell ? (
                                            <>
                                              <div>
                                                {val > 0 ? formatINR(val) : "–"}
                                              </div>
                                              {isSaleVolMetric && adm > 0 && (
                                                <div
                                                  style={{
                                                    fontSize: 6.8,
                                                    fontWeight: 500,
                                                    color: "#64748b",
                                                    lineHeight: 1.15,
                                                  }}
                                                >
                                                  {formatCount(adm)} adm
                                                </div>
                                              )}
                                            </>
                                          ) : (
                                            "–"
                                          )}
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
                                      {rowBlockTotal > 0 || rowBlockAdm > 0 ? (
                                        <>
                                          <div>
                                            {rowBlockTotal > 0
                                              ? formatINR(rowBlockTotal)
                                              : "–"}
                                          </div>
                                          {isSaleVolMetric &&
                                            rowBlockAdm > 0 && (
                                              <div
                                                style={{
                                                  fontSize: 6.8,
                                                  fontWeight: 600,
                                                  color: "#475569",
                                                  lineHeight: 1.15,
                                                }}
                                              >
                                                {formatCount(rowBlockAdm)} adm
                                              </div>
                                            )}
                                        </>
                                      ) : (
                                        "–"
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}

                              {isLastRowChunk && (
                                <tr
                                  style={{
                                    background: "#f5f3ff",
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
                                    const sumVal = records.reduce(
                                      (s, item) =>
                                        s +
                                        (item.dailyMap?.[d.key]?.[
                                          metricCfg.key
                                        ] || 0),
                                      0,
                                    );
                                    const sumAdm = isSaleVolMetric
                                      ? records.reduce(
                                          (s, item) =>
                                            s +
                                            (item.dailyMap?.[d.key]
                                              ?.customer_count || 0),
                                          0,
                                        )
                                      : 0;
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
                                        {sumVal > 0 || sumAdm > 0 ? (
                                          <>
                                            <div>
                                              {sumVal > 0
                                                ? formatINR(sumVal)
                                                : "–"}
                                            </div>
                                            {isSaleVolMetric && sumAdm > 0 && (
                                              <div
                                                style={{
                                                  fontSize: 6.8,
                                                  fontWeight: 600,
                                                  color: "#475569",
                                                  lineHeight: 1.15,
                                                }}
                                              >
                                                {formatCount(sumAdm)} adm
                                              </div>
                                            )}
                                          </>
                                        ) : (
                                          "–"
                                        )}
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
                                            (item.dailyMap?.[d.key]?.[
                                              metricCfg.key
                                            ] || 0),
                                          0,
                                        ),
                                      0,
                                    );
                                    const blockGrandAdm = isSaleVolMetric
                                      ? records.reduce(
                                          (s, item) =>
                                            s +
                                            dBlock.reduce(
                                              (ds, d) =>
                                                ds +
                                                (item.dailyMap?.[d.key]
                                                  ?.customer_count || 0),
                                              0,
                                            ),
                                          0,
                                        )
                                      : 0;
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
                                        {blockGrandTotal > 0 ||
                                        blockGrandAdm > 0 ? (
                                          <>
                                            <div>
                                              {blockGrandTotal > 0
                                                ? formatINR(blockGrandTotal)
                                                : "–"}
                                            </div>
                                            {isSaleVolMetric &&
                                              blockGrandAdm > 0 && (
                                                <div
                                                  style={{
                                                    fontSize: 6.8,
                                                    fontWeight: 700,
                                                    color: "#475569",
                                                    lineHeight: 1.15,
                                                  }}
                                                >
                                                  {formatCount(blockGrandAdm)}{" "}
                                                  adm
                                                </div>
                                              )}
                                          </>
                                        ) : (
                                          "–"
                                        )}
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
                          `Horizontal ${isMonthWise ? "Month" : "Date"} Breakdown${pageRange ? ` (${pageRange})` : ""}`,
                          metricCfg.color,
                        )}
                        {pageBlocks.map((b) => b.element)}
                      </div>
                    </div>,
                  );
                });
              });
            };

            // -----------------------------------------------------------------
            // SECTION 3: Branch Breakdown — Date-Wise / Month-Wise (Per Metric)
            // -----------------------------------------------------------------
            appendPackedMatrixPdfPages({
              sectionKey: "branch-dw",
              sectionTitle: `BRANCH BREAKDOWN — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              records: branchList,
              datesList: matrixDatesForBranches,
              dateBlockSize: 7,
              maxRowsPerChunk: 34,
              dateColWidth: "66px",
              totalColWidth: "84px",
              leftCols: [
                {
                  key: "branch",
                  label: "Branch",
                  width: "112px",
                  cellStyle: { fontWeight: 700 },
                  render: (b) => b.name,
                },
                {
                  key: "region",
                  label: "Region",
                  width: "60px",
                  align: "center",
                  cellStyle: { color: "#475569" },
                  render: (b) => b.region_name,
                },
              ],
            });

            // -----------------------------------------------------------------
            // SECTION 4: User Performance Ledger — Summary (38 rows/page)
            // -----------------------------------------------------------------
            const usersList = parsedData.allUsers || [];
            const userSummaryChunks = chunkArray(usersList, 38);
            userSummaryChunks.forEach((chunk, chunkIdx) => {
              const isLastUserSummary =
                chunkIdx === userSummaryChunks.length - 1;
              pdfPages.push(
                <div
                  key={`pdf-users-sum-${chunkIdx}`}
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {renderPdfSectionHeader(
                      `USER PERFORMANCE LEDGER — SUMMARY ${
                        userSummaryChunks.length > 1
                          ? `(${chunkIdx + 1}/${userSummaryChunks.length})`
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
                            Name
                          </th>
                          <th style={{ padding: "6px 5px", textAlign: "left" }}>
                            Branch
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "right" }}
                          >
                            Total Coll.
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "right" }}
                          >
                            New Pay
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "right" }}
                          >
                            Re-Pay
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "right" }}
                          >
                            Sale Vol.
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "center" }}
                          >
                            Adm.
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "right" }}
                          >
                            Collection
                          </th>
                          <th
                            style={{ padding: "6px 5px", textAlign: "right" }}
                          >
                            Pending
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {chunk.map((u, idx) => (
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
                                fontWeight: 700,
                                color: "#4f46e5",
                              }}
                            >
                              {u.view_user_id}
                            </td>
                            <td style={{ padding: "4px 5px", fontWeight: 600 }}>
                              {u.user_name}
                            </td>
                            <td
                              style={{ padding: "4px 5px", color: "#475569" }}
                            >
                              {u.branch_name}
                            </td>
                            <td
                              style={{
                                padding: "4px 5px",
                                textAlign: "right",
                                color: "#059669",
                                fontWeight: 700,
                              }}
                            >
                              {formatINR(u.total_collection)}
                            </td>
                            <td
                              style={{ padding: "4px 5px", textAlign: "right" }}
                            >
                              {formatINR(u.new_payment)}
                            </td>
                            <td
                              style={{ padding: "4px 5px", textAlign: "right" }}
                            >
                              {formatINR(u.re_payment)}
                            </td>
                            <td
                              style={{
                                padding: "4px 5px",
                                textAlign: "right",
                                color: "#4f46e5",
                                fontWeight: 700,
                              }}
                            >
                              {formatINR(u.sale_volume)}
                            </td>
                            <td
                              style={{
                                padding: "4px 5px",
                                textAlign: "center",
                              }}
                            >
                              {formatCount(u.customer_count)}
                            </td>
                            <td
                              style={{
                                padding: "4px 5px",
                                textAlign: "right",
                                color: "#c026d3",
                              }}
                            >
                              {formatINR(u.collection)}
                            </td>
                            <td
                              style={{
                                padding: "4px 5px",
                                textAlign: "right",
                                color: "#dc2626",
                              }}
                            >
                              {formatINR(u.pending_payment)}
                            </td>
                          </tr>
                        ))}

                        {isLastUserSummary && (
                          <tr
                            style={{
                              background: "#f5f3ff",
                              borderTop: "2px solid #4f46e5",
                              fontWeight: 800,
                            }}
                          >
                            <td
                              colSpan={3}
                              style={{ padding: "5.5px 5px", color: "#1e1b4b" }}
                            >
                              GRAND TOTAL ({usersList.length} Users)
                            </td>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatINR(parsedData.totals.total_collection)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "right",
                              }}
                            >
                              {formatINR(parsedData.totals.new_payment)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "right",
                              }}
                            >
                              {formatINR(parsedData.totals.re_payment)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatINR(parsedData.totals.sale_volume)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "center",
                              }}
                            >
                              {formatCount(
                                usersList.reduce(
                                  (s, usr) => s + (usr.customer_count || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "right",
                                color: "#c026d3",
                              }}
                            >
                              {formatINR(parsedData.totals.collection)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px 5px",
                                textAlign: "right",
                                color: "#dc2626",
                              }}
                            >
                              {formatINR(parsedData.totals.pending_payment)}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // -----------------------------------------------------------------
            // SECTION 5: User Ledger — Date-Wise / Month-Wise (Per Metric)
            // -----------------------------------------------------------------
            appendPackedMatrixPdfPages({
              sectionKey: "users-dw",
              sectionTitle: `USER LEDGER — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              records: usersList,
              datesList: matrixDatesForCounsellors,
              dateBlockSize: 7,
              maxRowsPerChunk: 36,
              dateColWidth: "62px",
              totalColWidth: "72px",
              leftCols: [
                {
                  key: "id",
                  label: "ID",
                  width: "52px",
                  cellStyle: { fontWeight: 700, color: "#4f46e5" },
                  render: (u) => u.view_user_id,
                },
                {
                  key: "name",
                  label: "User Name",
                  width: "98px",
                  cellStyle: { fontWeight: 600 },
                  render: (u) => u.user_name,
                },
                {
                  key: "branch",
                  label: "Branch",
                  width: "72px",
                  cellStyle: { color: "#475569" },
                  render: (u) => u.branch_name,
                },
              ],
            });

            // -----------------------------------------------------------------
            // SECTION 6: Payment Modes & Banks — Date-Wise / Month-Wise Matrix
            // -----------------------------------------------------------------
            const appendPaymentMatrixPdfPages = ({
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
                const estHeight = 56 + records.length * perRowH + totalRowH;
                const blockTotalAmt = dBlock.reduce(
                  (s, d) => s + (periodTotalsMap?.[d.key] || 0),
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
                          {records.map((rec, idx) => {
                            const rowBlockTotal = dBlock.reduce(
                              (s, d) => s + (rec.dailyMap?.[d.key] || 0),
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
                                  const val = rec.dailyMap?.[d.key] || 0;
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
                              style={{
                                padding: "4.5px 4px",
                                color: "#1e1b4b",
                              }}
                            >
                              GRAND TOTAL
                            </td>
                            {dBlock.map((d) => {
                              const sumVal = periodTotalsMap?.[d.key] || 0;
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

            const buildPdfPaymentSummaryBlock = ({
              title,
              accent,
              isBankView,
              records,
              grandTotal,
              periodTotalsMap,
            }) => {
              const datesList = parsedData.dailySummary || [];
              const datesLen = datesList.length;
              let overallPeakVal = 0;
              let overallPeakDate = "—";
              datesList.forEach((d) => {
                const pv = Number(periodTotalsMap?.[d.key]) || 0;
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
                      {(records || []).length} {isBankView ? "Banks" : "Modes"}{" "}
                      • {formatINR(grandTotal)}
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
                            width: "26px",
                          }}
                        >
                          #
                        </th>
                        <th
                          style={{
                            padding: "4px 5px",
                            textAlign: "left",
                            width: isBankView ? "148px" : "180px",
                          }}
                        >
                          {isBankView ? "Bank / Sub-Channel" : "Payment Mode"}
                        </th>
                        {isBankView && (
                          <th
                            style={{
                              padding: "4px 4px",
                              textAlign: "left",
                              width: "74px",
                            }}
                          >
                            Mode
                          </th>
                        )}
                        <th
                          style={{
                            padding: "4px 4px",
                            textAlign: "center",
                            width: "52px",
                          }}
                        >
                          Share
                        </th>
                        <th
                          style={{
                            padding: "4px 4px",
                            textAlign: "center",
                            width: "72px",
                          }}
                        >
                          {isMonthWise ? "Active Mos" : "Active Days"}
                        </th>
                        <th
                          style={{
                            padding: "4px 5px",
                            textAlign: "right",
                            width: "86px",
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
                            width: "92px",
                          }}
                        >
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(records || []).map((rec, idx) => {
                        let activeCount = 0;
                        let peakAmt = 0;
                        let peakLbl = "—";
                        datesList.forEach((d) => {
                          const v = Number(rec.dailyMap?.[d.key]) || 0;
                          if (v > 0) {
                            activeCount += 1;
                            if (v > peakAmt) {
                              peakAmt = v;
                              peakLbl = d.shortDate || d.displayDate || "—";
                            }
                          }
                        });
                        const amt = Number(rec.amount) || 0;
                        const avgAmt = datesLen > 0 ? amt / datesLen : 0;

                        return (
                          <tr
                            key={`pdf-sum-${title}-${rec.key || idx}`}
                            style={{
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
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
                            {isBankView && (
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
                                color: amt > 0 ? accent : "#94a3b8",
                                fontWeight: 700,
                              }}
                            >
                              {rec.share}%
                            </td>
                            <td
                              style={{
                                padding: "3.5px 4px",
                                textAlign: "center",
                                color: activeCount > 0 ? "#334155" : "#94a3b8",
                              }}
                            >
                              {activeCount} / {datesLen}
                            </td>
                            <td
                              style={{
                                padding: "3.5px 5px",
                                textAlign: "right",
                                color: avgAmt > 0 ? "#475569" : "#94a3b8",
                              }}
                            >
                              {avgAmt > 0 ? formatINR(avgAmt) : "–"}
                            </td>
                            <td
                              style={{
                                padding: "3.5px 5px",
                                textAlign: "right",
                                color: peakAmt > 0 ? "#0f172a" : "#94a3b8",
                              }}
                            >
                              {peakAmt > 0
                                ? `${formatINR(peakAmt)} (${peakLbl})`
                                : "–"}
                            </td>
                            <td
                              style={{
                                padding: "3.5px 5px",
                                textAlign: "right",
                                fontWeight: 800,
                                color: amt > 0 ? accent : "#94a3b8",
                              }}
                            >
                              {amt > 0 ? formatINR(amt) : "–"}
                            </td>
                          </tr>
                        );
                      })}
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
                          colSpan={isBankView ? 2 : 1}
                          style={{ padding: "4px 5px", color: "#0f172a" }}
                        >
                          ALL {isBankView ? "BANKS" : "MODES"} (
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
                            ? formatINR(grandTotal / datesLen)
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
                            ? `${formatINR(overallPeakVal)} (${overallPeakDate})`
                            : "–"}
                        </td>
                        <td
                          style={{
                            padding: "4px 5px",
                            textAlign: "right",
                            color: accent,
                          }}
                        >
                          {grandTotal > 0 ? formatINR(grandTotal) : "–"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            };

            pdfPages.push(
              <div
                key="pdf-payment-summary"
                className="accounts_pdf_page"
                style={PDF_PAGE_STYLE}
              >
                <div>
                  {renderPdfSectionHeader(
                    "PAYMENT MODES & BANKS — SUMMARY",
                    "Overall Settlement Summary, Share, Averages & Peak Activity",
                    "#4f46e5",
                  )}
                  {buildPdfPaymentSummaryBlock({
                    title: "PAYMENT MODES SUMMARY",
                    accent: "#4f46e5",
                    isBankView: false,
                    records: parsedData.paymentModes || [],
                    grandTotal: parsedData.totalPaymentModesAmount || 0,
                    periodTotalsMap: parsedData.paymentModePeriodTotals || {},
                  })}
                  {buildPdfPaymentSummaryBlock({
                    title: "PAYMENT BANKS SUMMARY",
                    accent: "#059669",
                    isBankView: true,
                    records: parsedData.subPaymentBanks || [],
                    grandTotal: parsedData.totalSubBanksAmount || 0,
                    periodTotalsMap: parsedData.paymentBankPeriodTotals || {},
                  })}
                </div>
              </div>,
            );

            appendPaymentMatrixPdfPages({
              sectionKey: "pay-modes-dw",
              sectionTitle: `PAYMENT MODES — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              accent: "#4f46e5",
              blockLabel: "PAYMENT MODES",
              records: parsedData.paymentModes || [],
              periodTotalsMap: parsedData.paymentModePeriodTotals || {},
              dateColWidth: "66px",
              totalColWidth: "74px",
              leftCols: [
                {
                  key: "name",
                  label: "Payment Mode",
                  width: "120px",
                  cellStyle: { fontWeight: 700, color: "#0f172a" },
                  render: (m) => m.name,
                },
                {
                  key: "share",
                  label: "Share",
                  width: "44px",
                  align: "center",
                  cellStyle: { color: "#475569" },
                  render: (m) => `${m.share}%`,
                },
              ],
            });

            appendPaymentMatrixPdfPages({
              sectionKey: "pay-banks-dw",
              sectionTitle: `PAYMENT BANKS — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              accent: "#059669",
              blockLabel: "PAYMENT BANKS",
              records: parsedData.subPaymentBanks || [],
              periodTotalsMap: parsedData.paymentBankPeriodTotals || {},
              dateColWidth: "62px",
              totalColWidth: "72px",
              leftCols: [
                {
                  key: "name",
                  label: "Bank / Sub-Channel",
                  width: "112px",
                  cellStyle: { fontWeight: 700, color: "#0f172a" },
                  render: (b) => b.name,
                },
                {
                  key: "parent",
                  label: "Mode",
                  width: "56px",
                  cellStyle: { color: "#475569" },
                  render: (b) => b.parent,
                },
                {
                  key: "share",
                  label: "Share",
                  width: "42px",
                  align: "center",
                  cellStyle: { color: "#475569" },
                  render: (b) => `${b.share}%`,
                },
              ],
            });

            const totalPdfPages = pdfPages.length;
            return (
              <div ref={pdfTemplateRef}>
                {pdfPages.map((pageEl, pIdx) =>
                  React.cloneElement(pageEl, {
                    children: (
                      <>
                        {pageEl.props.children}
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
                          <span>ACTE CRM Accounts Detailed Report</span>
                          <span>
                            Page {pIdx + 1} of {totalPdfPages}
                          </span>
                        </div>
                      </>
                    ),
                  }),
                )}
              </div>
            );
          })()}
      </div>
    </div>
  );
}
