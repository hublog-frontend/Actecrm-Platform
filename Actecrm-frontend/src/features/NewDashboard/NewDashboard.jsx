import React, { useEffect, useMemo, useRef, useState } from "react";
import "./NewDashboard.css";
import ReactApexChart from "react-apexcharts";
import { Col, Input, Row, Select, Skeleton, Tag, Tooltip } from "antd";
import { RedoOutlined } from "@ant-design/icons";
import {
  FiActivity,
  FiArrowUpRight,
  FiAward,
  FiBarChart2,
  FiChevronDown,
  FiChevronUp,
  FiCreditCard,
  FiGlobe,
  FiLayers,
  FiLock,
  FiMapPin,
  FiPieChart,
  FiSearch,
  FiServer,
  FiTrendingUp,
  FiUserCheck,
  FiUsers,
} from "react-icons/fi";
import {
  HiOutlineAcademicCap,
  HiOutlineClipboardDocumentCheck,
  HiOutlineFire,
  HiOutlineSparkles,
} from "react-icons/hi2";
import { IoTicketOutline } from "react-icons/io5";
import { FaChalkboardTeacher } from "react-icons/fa";
import { FaIndianRupeeSign } from "react-icons/fa6";
import { BiRupee } from "react-icons/bi";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonSelectField from "../Common/CommonSelectField";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import CommonTable from "../Common/CommonTable";
import { getCurrentandPreviousweekDate } from "../Common/Validation";
import {
  getBranches,
  getDashboardComparisonData,
  getNewDashboardData,
} from "../ApiService/action";

const FONT_FAMILY = '"Poppins", sans-serif';

const METRIC_THEME = {
  leads: {
    label: "Leads",
    color: "#4f46e5",
    soft: "#eef2ff",
    isCurrency: false,
  },
  followups: {
    label: "Follow-up Handled",
    color: "#f59e0b",
    soft: "#fef3c7",
    isCurrency: false,
  },
  admissions: {
    label: "Joinings",
    color: "#10b981",
    soft: "#d1fae5",
    isCurrency: false,
  },
  totalCollection: {
    label: "Total Collection",
    color: "#0ea5e9",
    soft: "#e0f2fe",
    isCurrency: true,
  },
};

const REGION_PALETTE = {
  Hub: "#4f46e5",
  Chennai: "#0284c7",
  Bangalore: "#10b981",
};

const SOURCE_META = [
  { key: "website", label: "Website", color: "#4f46e5" },
  { key: "call", label: "Inbound Call", color: "#0284c7" },
  { key: "smo", label: "SMO", color: "#10b981" },
  { key: "direct", label: "Direct / Walk-in", color: "#f59e0b" },
  { key: "reference", label: "Reference", color: "#ec4899" },
  { key: "live_chat", label: "Live Chat", color: "#8b5cf6" },
];

const PAYMENT_MODE_META = [
  { key: "razorPay", label: "Razorpay", color: "#4f46e5" },
  { key: "razorPay_upi", label: "Razorpay UPI", color: "#6366f1" },
  { key: "razorPay_pos", label: "Razorpay POS", color: "#818cf8" },
  { key: "upi", label: "UPI", color: "#0ea5e9" },
  { key: "axis_bank", label: "Axis Bank", color: "#10b981" },
  { key: "hdfc_bank", label: "HDFC Bank", color: "#14b8a6" },
  { key: "sbi_bank", label: "SBI Bank", color: "#06b6d4" },
  { key: "sbi_pos", label: "SBI POS", color: "#22c55e" },
  { key: "kotak", label: "Kotak", color: "#f59e0b" },
  { key: "bank", label: "Bank Transfer", color: "#a855f7" },
  { key: "card_pos", label: "Card POS", color: "#ec4899" },
  { key: "cash", label: "Cash", color: "#64748b" },
  { key: "tds", label: "TDS", color: "#ef4444" },
];

const RA_LIFECYCLE_METRICS = [
  {
    key: "student_verified",
    label: "Student Verified",
    color: "#ffa502",
    team: "RA Team Milestone",
  },
  {
    key: "class_scheduled",
    label: "Class Scheduled",
    color: "#a29bfe",
    team: "RA Team Milestone",
  },
  {
    key: "class_going_updation",
    label: "Class % Update",
    color: "#00cec9",
    team: "RA Team Milestone",
  },
  {
    key: "passedout_processed",
    label: "Passedout",
    color: "#fd79a8",
    team: "RA Team Milestone",
  },
  {
    key: "certificate_generated",
    label: "Cert. Gen",
    color: "#7e61bb",
    team: "RA Team Milestone",
  },
  {
    key: "course_completed",
    label: "Completed",
    color: "#3c9111",
    team: "RA Team Milestone",
  },
  {
    key: "escalated",
    label: "Escalated",
    color: "#d32f2f",
    team: "RA Team Milestone",
  },
  { key: "hold", label: "Hold", color: "#ffa502", team: "RA Team Milestone" },
  {
    key: "partially_closed",
    label: "Part. Closed",
    color: "#d32f2f",
    team: "RA Team Milestone",
  },
  {
    key: "discontinued",
    label: "Discontinued",
    color: "#d32f2f",
    team: "RA Team Milestone",
  },
  {
    key: "refund",
    label: "Refund",
    color: "#d32f2f",
    team: "RA Team Milestone",
  },
];

const HR_LIFECYCLE_METRICS = [
  {
    key: "trainer_assigned",
    label: "Trainer Assigned",
    color: "#2ed573",
    team: "HR Team Allocation",
  },
  {
    key: "trainer_reAssigned",
    label: "Trainer Re-Assigned",
    color: "#eb6d4b",
    team: "HR Team Allocation",
  },
];

const formatCount = (val) =>
  Math.round(Number(val) || 0).toLocaleString("en-IN");

const formatINRFull = (val) =>
  `₹${Math.round(Number(val) || 0).toLocaleString("en-IN")}`;

const formatINRCompact = (val) => {
  const num = Number(val) || 0;
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)} L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`;
  return `₹${Math.round(num)}`;
};

const getLoggedInUserId = () => {
  try {
    const raw = localStorage.getItem("loginUserDetails");
    return raw ? String(JSON.parse(raw)?.user_id || "").trim() : "";
  } catch {
    return "";
  }
};

const getRoleRegionFallback = () => {
  const userId = getLoggedInUserId().toUpperCase();
  if (userId.startsWith("HUB")) return 3;
  if (userId.startsWith("CHN")) return 1;
  if (userId.startsWith("BNG")) return 2;
  return null;
};

const trimTrailingZeroDays = (rows, getVal) => {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  let lastNonZeroIdx = -1;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (getVal(rows[i]) > 0) {
      lastNonZeroIdx = i;
      break;
    }
  }
  return lastNonZeroIdx >= 0 ? rows.slice(0, lastNonZeroIdx + 1) : rows;
};

const buildExecutiveRows = (
  preSalesData,
  admissionsData,
  accountsData,
  filterUsersList = [],
) => {
  const userMap = new Map();
  const getEntry = (uid, name, region, branch, isSeededSale = false) => {
    if (!uid) return null;
    if (!userMap.has(uid)) {
      userMap.set(uid, {
        key: uid,
        user_id: uid,
        user_name: name || uid,
        region_name: region || "-",
        branch_name: branch || "-",
        leads: 0,
        followups: 0,
        followupsPending: 0,
        totalFollowups: 0,
        admissions: 0,
        totalCollection: 0,
        saleVolume: 0,
        collection: 0,
        isSeededSale,
      });
    }
    const existing = userMap.get(uid);
    if (isSeededSale) existing.isSeededSale = true;
    if (existing.region_name === "-" && region) existing.region_name = region;
    if (existing.branch_name === "-" && branch) existing.branch_name = branch;
    return existing;
  };

  (filterUsersList || []).forEach((u) => {
    if (u?.is_sale) {
      getEntry(u.user_id, u.user_name, u.region_name, u.branch_name, true);
    }
  });

  const walkNestedRegions = (regionsList, valueField, sourceKey) => {
    (regionsList || []).forEach((reg) => {
      const regName = reg.region || reg.region_name;
      (reg.branches || []).forEach((br) => {
        (br.users || []).forEach((u) => {
          const entry = getEntry(
            u.user_id,
            u.user_name,
            regName,
            br.branch_name,
          );
          if (entry) {
            entry[valueField] += Number(u[sourceKey] || 0);
          }
        });
      });
    });
  };

  walkNestedRegions(
    preSalesData?.all_new?.user_leads_counts,
    "leads",
    "leads_count",
  );
  walkNestedRegions(
    preSalesData?.followup_leads_new?.user_leads_counts,
    "followups",
    "follow_up_handled",
  );
  walkNestedRegions(
    preSalesData?.followup_leads_new?.user_leads_counts,
    "followupsPending",
    "follow_up_unhandled",
  );
  walkNestedRegions(
    preSalesData?.followup_leads_new?.user_leads_counts,
    "totalFollowups",
    "total_followups",
  );
  walkNestedRegions(
    admissionsData?.region_branches_usersCounts,
    "admissions",
    "customer_count",
  );
  walkNestedRegions(
    accountsData?.total_collection_new?.user_customer_counts,
    "totalCollection",
    "amount",
  );
  walkNestedRegions(
    accountsData?.sale_volume_new?.user_customer_counts,
    "saleVolume",
    "amount",
  );
  walkNestedRegions(
    accountsData?.collection_new?.user_customer_counts,
    "collection",
    "amount",
  );

  return [...userMap.values()]
    .filter(
      (r) =>
        r.isSeededSale ||
        r.leads > 0 ||
        r.admissions > 0 ||
        r.totalCollection > 0 ||
        r.saleVolume > 0 ||
        r.collection > 0,
    )
    .map((r) => ({
      ...r,
      convRate:
        r.leads > 0 ? Number(((r.admissions / r.leads) * 100).toFixed(1)) : 0,
    }));
};

const buildTooltipCard = ({ title, subtitle, badge, rows = [] }) => {
  const rowsHtml = rows
    .map(
      (r) => `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-top:5px;">
        <div style="display:flex;align-items:center;gap:7px;padding-top:1px;">
          <span style="width:8px;height:8px;border-radius:50%;background:${r.color || "#6366f1"};box-shadow:0 0 8px ${r.color || "#6366f1"};flex-shrink:0;"></span>
          <span style="color:#cbd5e1;font-size:11.5px;font-weight:500;">${r.label}</span>
        </div>
        <strong style="color:${r.valueColor || "#ffffff"};font-size:12.5px;font-weight:700;font-variant-numeric:tabular-nums;text-align:right;line-height:1.35;">${r.value}</strong>
      </div>
    `,
    )
    .join("");

  return `
    <div style="padding:10px 13px;font-family:Poppins,sans-serif;min-width:195px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:6px;margin-bottom:2px;border-bottom:1px solid rgba(255,255,255,0.1);">
        <div>
          <div style="font-size:12px;font-weight:700;color:#ffffff;line-height:1.25;">${title}</div>
          ${subtitle ? `<div style="font-size:10.5px;color:#94a3b8;margin-top:1px;">${subtitle}</div>` : ""}
        </div>
        ${badge ? `<span style="font-size:10px;font-weight:600;color:#a5b4fc;background:rgba(99,102,241,0.22);border:1px solid rgba(129,140,248,0.35);padding:1px 7px;border-radius:999px;white-space:nowrap;">${badge}</span>` : ""}
      </div>
      ${rowsHtml}
    </div>
  `;
};

function DashboardSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="nd_kpi_grid_5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div className="nd_kpi_card" key={idx}>
            <Skeleton active paragraph={{ rows: 2 }} title={{ width: "60%" }} />
          </div>
        ))}
      </div>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <div className="nd_panel">
            <Skeleton active paragraph={{ rows: 7 }} />
          </div>
        </Col>
        <Col xs={24} lg={9}>
          <div className="nd_panel">
            <Skeleton active paragraph={{ rows: 7 }} />
          </div>
        </Col>
      </Row>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <div className="nd_panel">
            <Skeleton active paragraph={{ rows: 6 }} />
          </div>
        </Col>
        <Col xs={24} lg={15}>
          <div className="nd_panel">
            <Skeleton active paragraph={{ rows: 6 }} />
          </div>
        </Col>
      </Row>
      <div className="nd_panel">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
      <Row gutter={[16, 16]}>
        {[0, 1, 2].map((i) => (
          <Col xs={24} md={12} xl={8} key={i}>
            <div className="nd_panel">
              <Skeleton active paragraph={{ rows: 6 }} />
            </div>
          </Col>
        ))}
      </Row>
    </div>
  );
}

function ChartPanel({
  icon,
  title,
  subtitle,
  avgBadge,
  extra,
  children,
  bodyStyle,
}) {
  return (
    <div className="nd_panel">
      <div className="nd_panel_header">
        <div className="nd_panel_title_group">
          <div className="nd_panel_icon">{icon}</div>
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <h3 className="nd_panel_title">{title}</h3>
              {avgBadge && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "2px 10px",
                    borderRadius: 999,
                    background:
                      "linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)",
                    border: "1px solid #c7d2fe",
                    color: "#3730a3",
                    fontSize: "11px",
                    fontWeight: 600,
                    lineHeight: "18px",
                  }}
                >
                  {avgBadge}
                </span>
              )}
            </div>
            {subtitle && <p className="nd_panel_sub">{subtitle}</p>}
          </div>
        </div>
        {extra && <div>{extra}</div>}
      </div>
      <div className="nd_panel_body" style={bodyStyle}>
        {children}
      </div>
    </div>
  );
}

function MetricSwitch({ value, onChange }) {
  return (
    <div className="nd_segmented">
      {[
        { key: "leads", label: "Leads" },
        { key: "followups", label: "Follow-ups" },
        { key: "admissions", label: "Joinings" },
        { key: "totalCollection", label: "Total Collection" },
      ].map((opt) => (
        <button
          key={opt.key}
          type="button"
          className={`nd_seg_btn ${value === opt.key ? "active" : ""}`}
          onClick={() => onChange(opt.key)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function EmptyChartState({ text = "No data available for selected filters" }) {
  return (
    <div className="nd_empty_state">
      <FiBarChart2 size={26} color="#cbd5e1" />
      <span>{text}</span>
    </div>
  );
}

function DonutSplitCard({ chartConfig, emptyText }) {
  if (chartConfig.empty) {
    return <EmptyChartState text={emptyText} />;
  }
  const total = chartConfig.items.reduce((s, i) => s + i.value, 0);
  const maxItem = Math.max(1, ...chartConfig.items.map((i) => i.value));

  return (
    <div className="nd_donut_stack">
      <div className="nd_donut_ring_wrap">
        <ReactApexChart
          type="donut"
          width={215}
          height={205}
          series={chartConfig.series}
          options={chartConfig.options}
        />
      </div>
      <div className="nd_legend_list">
        {chartConfig.items.map((item) => {
          const share =
            total > 0 ? ((item.value / total) * 100).toFixed(1) : "0.0";
          const fillPct = Math.max(6, (item.value / maxItem) * 100);
          return (
            <div className="nd_legend_item" key={item.label}>
              <div className="nd_legend_top_row">
                <div className="nd_legend_left">
                  <span
                    className="nd_legend_dot"
                    style={{ background: item.color }}
                  />
                  <span className="nd_legend_label" title={item.label}>
                    {item.label}
                  </span>
                </div>
                <div className="nd_legend_right">
                  <span className="nd_legend_val">
                    {chartConfig.isCurrency
                      ? formatINRCompact(item.value)
                      : formatCount(item.value)}
                  </span>
                  <span className="nd_legend_share">{share}%</span>
                </div>
              </div>
              <div className="nd_legend_bar_track">
                <div
                  className="nd_legend_bar_fill"
                  style={{ width: `${fillPct}%`, background: item.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function NewDashboard() {
  const navigate = useNavigate();
  const downlineUsers = useSelector((state) => state.downlineusers) || [];
  const regionOptions = useSelector((state) => state.globalregionslist) || [];
  const permissions = useSelector((state) => state.userpermissions) || [];
  const permissionsLoaded = permissions.length > 0;

  // Dashboard Module granular permissions
  const canViewDashboardPage = permissions.includes("Dashboard Page");
  const canViewKpis = permissions.includes("Key Performance Indicators");
  const canViewTrajectory = permissions.includes(
    "Daily Performance Trajectory",
  );
  const canViewRegionPerf = permissions.includes("Region-Wise Performance");
  const canViewBranchPerf = permissions.includes("Branch-Wise Performance");
  const canViewUserPerf = permissions.includes("User-Wise Performance Chart");
  const canViewAcquisition = permissions.includes("Lead Acquisition Mix");
  const canViewCollectionsModes = permissions.includes(
    "Collections & Payment Modes",
  );
  const canViewTemperature = permissions.includes(
    "Lead Temperature & Screening",
  );
  const canViewCourses = permissions.includes("Top Enrolled Courses");
  const canViewPostSalesLifecycle = permissions.includes(
    "Post-Sales RA & HR Updation Lifecycle",
  );
  const canViewTicketsCard = permissions.includes("Support Tickets");
  const canViewTrainerPayCard = permissions.includes("Trainer Payouts");
  const canViewServerCard = permissions.includes("Server Fulfillment");
  const canViewExecutivesTable = permissions.includes(
    "Top Sales & Admission Executives",
  );

  // Filter & regional scope permissions
  const hasAllRegionsPermission = permissions.includes(
    "View Reports Across All Regions",
  );
  const canFilterRegion = permissions.includes("Region-Wise Filtering");
  const canFilterBranch = permissions.includes("Branch-Wise Filtering");

  // Derived backend data requirements based on permitted Dashboard sections
  const canPreSales =
    canViewDashboardPage &&
    (canViewKpis ||
      canViewTrajectory ||
      canViewRegionPerf ||
      canViewBranchPerf ||
      canViewUserPerf ||
      canViewAcquisition ||
      canViewTemperature ||
      canViewExecutivesTable);
  const canAdmissions =
    canViewDashboardPage &&
    (canViewKpis ||
      canViewRegionPerf ||
      canViewBranchPerf ||
      canViewUserPerf ||
      canViewCourses ||
      canViewExecutivesTable);
  const canAccounts =
    canViewDashboardPage &&
    (canViewKpis ||
      canViewTrajectory ||
      canViewRegionPerf ||
      canViewBranchPerf ||
      canViewUserPerf ||
      canViewCollectionsModes ||
      canViewExecutivesTable);
  const canPostSales = canViewDashboardPage && canViewPostSalesLifecycle;
  const canTrainerPay = canViewDashboardPage && canViewTrainerPayCard;
  const canServer = canViewDashboardPage && canViewServerCard;
  const canTickets = canViewDashboardPage && canViewTicketsCard;

  const roleRegionFallback = getRoleRegionFallback();
  const isRegionLocked =
    !hasAllRegionsPermission && Boolean(roleRegionFallback);

  const [selectedDates, setSelectedDates] = useState(() =>
    getCurrentandPreviousweekDate(),
  );
  const [selectedRegionId, setSelectedRegionId] = useState(() =>
    hasAllRegionsPermission ? null : getRoleRegionFallback(),
  );
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [branchOptions, setBranchOptions] = useState([]);
  const [filterUsers, setFilterUsers] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [trendMode, setTrendMode] = useState(canPreSales ? "leads" : "revenue");
  const [regionMetric, setRegionMetric] = useState("leads");
  const [branchMetric, setBranchMetric] = useState("leads");
  const [userMetric, setUserMetric] = useState("leads");
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [mixMode, setMixMode] = useState("source");
  const [peerExecutiveRows, setPeerExecutiveRows] = useState([]);
  const [courseMode, setCourseMode] = useState("overall");
  const [leaderboardSearch, setLeaderboardSearch] = useState("");
  const [leaderboardPagination, setLeaderboardPagination] = useState({
    page: 1,
    limit: 10,
  });

  const [dashboardData, setDashboardData] = useState({
    summary: null,
    preSales: null,
    preSalesTrend: [],
    admissions: null,
    accounts: null,
    accountsTrend: [],
    postSales: null,
    trainerPay: null,
    server: null,
    tickets: null,
  });

  const requestSeqRef = useRef(0);
  const [compMetric, setCompMetric] = useState("sale_volume");
  const [compGranularity, setCompGranularity] = useState("day");
  const [compCompareBy, setCompCompareBy] = useState("overall");
  const [compCompareIds, setCompCompareIds] = useState([]);
  const [compLoading, setCompLoading] = useState(false);
  const [compData, setCompData] = useState({
    periods: [],
    series: [],
    available_groups: [],
  });
  const compRequestSeqRef = useRef(0);

  const selectedUserIdsRef = useRef([]);
  const prevSelectedUserIdsRef = useRef("[]");

  useEffect(() => {
    selectedUserIdsRef.current = selectedUserIds;
  }, [selectedUserIds]);

  useEffect(() => {
    if (hasAllRegionsPermission) {
      setSelectedRegionId(null);
      setSelectedBranchId(null);
    } else {
      const fallback = getRoleRegionFallback();
      if (fallback) setSelectedRegionId(fallback);
    }
  }, [hasAllRegionsPermission]);

  useEffect(() => {
    let active = true;
    const loadBranches = async () => {
      if (!selectedRegionId) {
        setBranchOptions([]);
        return;
      }
      try {
        const res = await getBranches({ region_id: selectedRegionId });
        if (active) setBranchOptions(res?.data?.result || []);
      } catch {
        if (active) setBranchOptions([]);
      }
    };
    loadBranches();
    return () => {
      active = false;
    };
  }, [selectedRegionId]);

  const fetchDashboardTelemetry = async (
    overrides = {},
    showSkeleton = true,
  ) => {
    if (!permissionsLoaded) return;
    if (!canViewDashboardPage) {
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    const dates = overrides.dates ?? selectedDates;
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const explicitUserIds =
      overrides.userIds !== undefined
        ? overrides.userIds
        : selectedUserIdsRef.current;

    const startDate = dates?.[0]
      ? moment(dates[0]).format("YYYY-MM-DD")
      : moment(getThisMonthDateRange()[0]).format("YYYY-MM-DD");
    const endDate = dates?.[1]
      ? moment(dates[1]).format("YYYY-MM-DD")
      : startDate;

    if (showSkeleton) setIsLoading(true);
    setIsRefreshing(true);

    const loggedInUserId = getLoggedInUserId();
    const downlineUserIds = downlineUsers.map((u) => u.user_id).filter(Boolean);
    const fallbackDownlines =
      downlineUserIds.length > 0
        ? downlineUserIds
        : loggedInUserId
          ? [loggedInUserId]
          : [];

    const effectiveUserIds =
      Array.isArray(explicitUserIds) && explicitUserIds.length > 0
        ? explicitUserIds
        : hasAllRegionsPermission
          ? []
          : fallbackDownlines;

    try {
      const response = await getNewDashboardData({
        start_date: startDate,
        end_date: endDate,
        region_id: regionId || null,
        branch_id: branchId || null,
        user_ids: effectiveUserIds,
        downline_user_ids: fallbackDownlines,
        has_all_regions_permission: hasAllRegionsPermission,
        permissions: {
          preSales: canPreSales,
          admissions: canAdmissions,
          accounts: canAccounts,
          postSales: canPostSales,
          trainerPay: canTrainerPay,
          server: canServer,
          tickets: canTickets,
        },
      });

      if (seq !== requestSeqRef.current) return;

      const payload = response?.data?.data || {};
      if (Array.isArray(payload.filterUsers)) {
        setFilterUsers(payload.filterUsers);
      }
      if (!Array.isArray(explicitUserIds) || explicitUserIds.length === 0) {
        setPeerExecutiveRows(
          buildExecutiveRows(
            payload.preSales,
            payload.admissions,
            payload.accounts,
            payload.filterUsers || filterUsers,
          ),
        );
      }
      setDashboardData({
        summary: payload.summary || null,
        preSales: payload.preSales || null,
        preSalesTrend: payload.preSalesTrend || [],
        admissions: payload.admissions || null,
        accounts: payload.accounts || null,
        accountsTrend: payload.accountsTrend || [],
        postSales: payload.postSales || null,
        trainerPay: payload.trainerPay || null,
        server: payload.server || null,
        tickets: payload.tickets || null,
      });
    } catch {
      if (seq !== requestSeqRef.current) return;
      setDashboardData({
        summary: null,
        preSales: null,
        preSalesTrend: [],
        admissions: null,
        accounts: null,
        accountsTrend: [],
        postSales: null,
        trainerPay: null,
        server: null,
        tickets: null,
      });
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
        setTimeout(() => setIsRefreshing(false), 300);
      }
    }
  };

  useEffect(() => {
    if (!permissionsLoaded) return;
    if (!canViewDashboardPage) {
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }
    const initialRegion = hasAllRegionsPermission
      ? null
      : getRoleRegionFallback();
    fetchDashboardTelemetry({ regionId: initialRegion, branchId: null }, true);
  }, [
    permissionsLoaded,
    canViewDashboardPage,
    canPreSales,
    canAdmissions,
    canAccounts,
    canPostSales,
    canTrainerPay,
    canServer,
    canTickets,
    hasAllRegionsPermission,
    hasAllRegionsPermission ? 0 : downlineUsers.length,
  ]);

  useEffect(() => {
    if (!permissionsLoaded || !canViewDashboardPage) return;

    const seq = ++compRequestSeqRef.current;
    const startDate = selectedDates?.[0]
      ? moment(selectedDates[0]).format("YYYY-MM-DD")
      : moment(getThisMonthDateRange()[0]).format("YYYY-MM-DD");
    const endDate = selectedDates?.[1]
      ? moment(selectedDates[1]).format("YYYY-MM-DD")
      : startDate;

    const loggedInUserId = getLoggedInUserId();
    const downlineUserIds = downlineUsers.map((u) => u.user_id).filter(Boolean);
    const fallbackDownlines =
      downlineUserIds.length > 0
        ? downlineUserIds
        : loggedInUserId
          ? [loggedInUserId]
          : [];

    const effectiveUserIds =
      Array.isArray(selectedUserIds) && selectedUserIds.length > 0
        ? selectedUserIds
        : hasAllRegionsPermission
          ? []
          : fallbackDownlines;

    const loadComparison = async () => {
      setCompLoading(true);
      try {
        const res = await getDashboardComparisonData({
          start_date: startDate,
          end_date: endDate,
          region_id: selectedRegionId || null,
          branch_id: selectedBranchId || null,
          user_ids: effectiveUserIds,
          downline_user_ids: fallbackDownlines,
          has_all_regions_permission: hasAllRegionsPermission,
          metric: compMetric,
          granularity: compGranularity,
          compare_by: compCompareBy,
          compare_ids: compCompareIds,
        });
        if (seq !== compRequestSeqRef.current) return;
        const payload = res?.data?.data || {};
        setCompData({
          periods: payload.periods || [],
          series: payload.series || [],
          available_groups: payload.available_groups || [],
        });
      } catch {
        if (seq !== compRequestSeqRef.current) return;
        setCompData({ periods: [], series: [], available_groups: [] });
      } finally {
        if (seq === compRequestSeqRef.current) {
          setCompLoading(false);
        }
      }
    };

    loadComparison();
  }, [
    permissionsLoaded,
    canViewDashboardPage,
    selectedDates,
    selectedRegionId,
    selectedBranchId,
    selectedUserIds,
    hasAllRegionsPermission,
    hasAllRegionsPermission ? 0 : downlineUsers.length,
    compMetric,
    compGranularity,
    compCompareBy,
    compCompareIds,
  ]);

  const handleSelectUser = (e) => {
    const value = e?.target?.value || [];
    selectedUserIdsRef.current = value;
    setSelectedUserIds(value);
    if (
      Array.isArray(value) &&
      value.length === 0 &&
      prevSelectedUserIdsRef.current !== "[]"
    ) {
      prevSelectedUserIdsRef.current = "[]";
      fetchDashboardTelemetry({ userIds: [] }, true);
    }
  };

  const handleSelectUserBlur = () => {
    const value =
      selectedUserIdsRef.current !== undefined
        ? selectedUserIdsRef.current
        : selectedUserIds;
    const serialized = JSON.stringify(value || []);
    if (prevSelectedUserIdsRef.current === serialized) return;
    prevSelectedUserIdsRef.current = serialized;
    fetchDashboardTelemetry({ userIds: value || [] }, true);
  };

  const handleDashboardRefresh = () => {
    const defaultDates = getCurrentandPreviousweekDate();
    const defaultRegion = hasAllRegionsPermission
      ? null
      : getRoleRegionFallback();
    setSelectedDates(defaultDates);
    setSelectedRegionId(defaultRegion);
    setSelectedBranchId(null);
    selectedUserIdsRef.current = [];
    prevSelectedUserIdsRef.current = "[]";
    setSelectedUserIds([]);
    fetchDashboardTelemetry(
      {
        dates: defaultDates,
        regionId: defaultRegion,
        branchId: null,
        userIds: [],
      },
      true,
    );
  };

  const {
    summary,
    preSales,
    preSalesTrend,
    admissions,
    accounts,
    accountsTrend,
    postSales,
    trainerPay,
    server,
    tickets,
  } = dashboardData;

  const bucketCounts = preSales?.bucket_counts || {};
  const totalLeads = bucketCounts.all ?? summary?.all_preSales_counts ?? 0;
  const validLeads = bucketCounts.valid_leads ?? 0;
  const eligibleLeads = bucketCounts.eligible_leads ?? 0;
  const interestedLeads = bucketCounts.interested_leads ?? 0;
  const leadJoinings = bucketCounts.joinings ?? 0;
  const validPct =
    totalLeads > 0 ? ((validLeads / totalLeads) * 100).toFixed(1) : "0.0";

  const admissionTotal =
    admissions?.admission?.total_count ?? summary?.admission_total ?? 0;
  const onlineAdmissions = admissions?.admission?.online_mode ?? 0;
  const classroomAdmissions = admissions?.admission?.classroom_mode ?? 0;
  const leadToAdmissionPct =
    totalLeads > 0 ? ((admissionTotal / totalLeads) * 100).toFixed(1) : "0.0";

  const saleVolume = Number(accounts?.sale_volume ?? 0);
  const saleVolumeCustomerCount = useMemo(() => {
    if (
      accounts?.admission_total !== undefined &&
      accounts?.admission_total !== null
    ) {
      return Number(accounts.admission_total) || 0;
    }
    const regions = accounts?.sale_volume_new?.user_customer_counts || [];
    return regions.reduce(
      (sum, reg) => sum + (Number(reg?.total_customer_count) || 0),
      0,
    );
  }, [accounts]);
  const totalCollection = Number(
    accounts?.total_collection ?? summary?.total_collection ?? 0,
  );
  const pendingPayment = Number(accounts?.pending_payment ?? 0);
  const totalSelectedDays =
    selectedDates?.[0] && selectedDates?.[1]
      ? Math.max(
          1,
          moment(selectedDates[1]).diff(moment(selectedDates[0]), "days") + 1,
        )
      : 1;
  const avgAdmissionsPerDay = (admissionTotal / totalSelectedDays).toFixed(2);
  const avgTotalCollection = totalCollection / totalSelectedDays;
  const avgSaleVolumePerDay = saleVolume / totalSelectedDays;
  const avgCollectionCustomerDenom =
    saleVolumeCustomerCount > 0 ? saleVolumeCustomerCount : admissionTotal;
  const avgCollectionPerCustomer =
    avgCollectionCustomerDenom > 0
      ? totalCollection / avgCollectionCustomerDenom
      : 0;

  const raTotalActions = useMemo(
    () =>
      RA_LIFECYCLE_METRICS.reduce(
        (acc, m) => acc + (Number(postSales?.RA_counts?.[m.key]) || 0),
        0,
      ),
    [postSales],
  );
  const hrAssigned = Number(postSales?.HR_counts?.trainer_assigned || 0);
  const hrReassigned = Number(postSales?.HR_counts?.trainer_reAssigned || 0);
  const hrTotalActions = hrAssigned + hrReassigned;
  const avgPostSalesPerDay = (
    (raTotalActions + hrTotalActions) /
    totalSelectedDays
  ).toFixed(1);

  const ticketRow = tickets?.statusCount?.[0] || {};
  const ticketTotal = Number(
    ticketRow.total_tickets_counts ?? summary?.total_tickets_counts ?? 0,
  );
  const ticketClosed = Number(ticketRow.closed || 0);
  const ticketOverdue = Number(ticketRow.overdue || 0);

  // =========================================================================
  // UNIFIED REGION-WISE & BRANCH-WISE DATASET (Leads, Joinings, Total Collection)
  // =========================================================================
  const { regionRows, branchRows } = useMemo(() => {
    const regMap = new Map();
    const brMap = new Map();

    const ensureRegion = (name) => {
      const clean = String(name || "").trim();
      if (!clean) return null;
      if (!regMap.has(clean)) {
        regMap.set(clean, {
          name: clean,
          leads: 0,
          followups: 0,
          followupsPending: 0,
          totalFollowups: 0,
          admissions: 0,
          totalCollection: 0,
          saleVolume: 0,
        });
      }
      return regMap.get(clean);
    };

    const ensureBranch = (branchId, branchName, regionName) => {
      const cleanName = String(branchName || "").trim();
      if (!cleanName && !branchId) return null;
      const key = String(cleanName || branchId).toLowerCase();
      if (!brMap.has(key)) {
        brMap.set(key, {
          key,
          name: cleanName || `Branch ${branchId}`,
          region: regionName || "-",
          leads: 0,
          followups: 0,
          followupsPending: 0,
          totalFollowups: 0,
          admissions: 0,
          totalCollection: 0,
          saleVolume: 0,
        });
      }
      const item = brMap.get(key);
      if (item.region === "-" && regionName) item.region = regionName;
      return item;
    };

    // Leads from Pre-Sales region/branch hierarchy
    (
      preSales?.source_counts_new?.regionAndbranchWise_leads_counts || []
    ).forEach((reg) => {
      const regName = reg.region_name;
      const rEntry = ensureRegion(regName);
      if (rEntry) rEntry.leads += Number(reg.total || 0);

      (reg.branches || []).forEach((br) => {
        const bEntry = ensureBranch(br.branch_id, br.branch_name, regName);
        if (bEntry) bEntry.leads += Number(br.leads_count || 0);
      });
    });

    // Follow-up Handling from Pre-Sales followup_leads_new
    (preSales?.followup_leads_new?.user_leads_counts || []).forEach((reg) => {
      const regName = reg.region || reg.region_name;
      const rEntry = ensureRegion(regName);
      if (rEntry) {
        rEntry.followups += Number(reg.follow_up_handled || 0);
        rEntry.followupsPending += Number(reg.follow_up_unhandled || 0);
        rEntry.totalFollowups += Number(reg.total_followups || 0);
      }

      (reg.branches || []).forEach((br) => {
        const bEntry = ensureBranch(br.branch_id, br.branch_name, regName);
        if (bEntry) {
          bEntry.followups += Number(br.follow_up_handled || 0);
          bEntry.followupsPending += Number(br.follow_up_unhandled || 0);
          bEntry.totalFollowups += Number(br.total_followups || 0);
        }
      });
    });

    // Joinings / Admissions from Admissions region_branches_usersCounts
    (admissions?.region_branches_usersCounts || []).forEach((reg) => {
      const regName = reg.region || reg.region_name;
      const rEntry = ensureRegion(regName);
      if (rEntry) rEntry.admissions += Number(reg.total_count || 0);

      (reg.branches || []).forEach((br) => {
        const bEntry = ensureBranch(br.branch_id, br.branch_name, regName);
        if (bEntry) bEntry.admissions += Number(br.total_count || 0);
      });
    });

    // Total Collection & Sale Volume from Accounts user_customer_counts
    (accounts?.total_collection_new?.user_customer_counts || []).forEach(
      (reg) => {
        const regName = reg.region || reg.region_name;
        const rEntry = ensureRegion(regName);
        if (rEntry) rEntry.totalCollection += Number(reg.total || 0);

        (reg.branches || []).forEach((br) => {
          const bEntry = ensureBranch(br.branch_id, br.branch_name, regName);
          if (bEntry) bEntry.totalCollection += Number(br.total || 0);
        });
      },
    );

    (accounts?.sale_volume_new?.user_customer_counts || []).forEach((reg) => {
      const regName = reg.region || reg.region_name;
      const rEntry = ensureRegion(regName);
      if (rEntry) rEntry.saleVolume += Number(reg.total || 0);

      (reg.branches || []).forEach((br) => {
        const bEntry = ensureBranch(br.branch_id, br.branch_name, regName);
        if (bEntry) bEntry.saleVolume += Number(br.total || 0);
      });
    });

    const preferredOrder = ["Hub", "Chennai", "Bangalore"];
    const orderedRegions = [...regMap.values()].sort((a, b) => {
      const ia = preferredOrder.indexOf(a.name);
      const ib = preferredOrder.indexOf(b.name);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    const filteredBranches = [...brMap.values()].filter(
      (b) =>
        b.leads > 0 ||
        b.followups > 0 ||
        b.totalFollowups > 0 ||
        b.admissions > 0 ||
        b.totalCollection > 0,
    );

    return { regionRows: orderedRegions, branchRows: filteredBranches };
  }, [preSales, admissions, accounts]);

  // =========================================================================
  // UNIFIED USER-WISE LEADERBOARD & CHART ROWS
  // =========================================================================
  const executiveRows = useMemo(
    () => buildExecutiveRows(preSales, admissions, accounts, filterUsers),
    [preSales, admissions, accounts, filterUsers],
  );

  // =========================================================================
  // PERFORMANCE COMPARISON CHART CONFIG
  // =========================================================================
  const COMPARISON_METRICS = [
    { key: "sale_volume", label: "Sale Volume", isCurrency: true },
    { key: "leads", label: "Leads", isCurrency: false },
    { key: "joinings", label: "Joinings", isCurrency: false },
    { key: "collection", label: "Collection", isCurrency: true },
    { key: "total_collection", label: "Total Collection", isCurrency: true },
  ];

  const COMPARISON_COLORS = [
    "#4f46e5",
    "#0ea5e9",
    "#10b981",
    "#f59e0b",
    "#ec4899",
    "#8b5cf6",
    "#14b8a6",
    "#f43f5e",
    "#6366f1",
    "#84cc16",
  ];

  const comparisonChartConfig = useMemo(() => {
    const metricMeta =
      COMPARISON_METRICS.find((m) => m.key === compMetric) ||
      COMPARISON_METRICS[0];
    const periods = compData?.periods || [];
    const seriesList = compData?.series || [];

    const categories = periods.map((p) => {
      if (compGranularity === "day") {
        return moment(p, "YYYY-MM-DD").format("DD MMM");
      }
      if (compGranularity === "month") {
        return moment(p, "YYYY-MM").format("MMM YYYY");
      }
      return p;
    });

    const totalSum = seriesList.reduce(
      (sum, s) => sum + Number(s.total || 0),
      0,
    );

    const series = seriesList.map((s) => ({
      name: s.name,
      data: s.data || [],
    }));

    const options = {
      chart: {
        type: "line",
        toolbar: { show: false },
        fontFamily: FONT_FAMILY,
        zoom: { enabled: false },
      },
      colors: COMPARISON_COLORS,
      stroke: {
        curve: "smooth",
        width: 2.5,
      },
      markers: {
        size: periods.length <= 20 ? 4 : 0,
        hover: { size: 6 },
      },
      grid: {
        borderColor: "#eef2f7",
        strokeDashArray: 4,
      },
      xaxis: {
        categories,
        labels: {
          style: { colors: "#64748b", fontSize: "11px" },
          rotate: categories.length > 14 ? -30 : 0,
        },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          style: { colors: "#64748b", fontSize: "11px" },
          formatter: (val) =>
            metricMeta.isCurrency
              ? formatINRCompact(val)
              : formatCount(Math.round(val)),
        },
      },
      legend: {
        position: "top",
        horizontalAlign: "left",
        fontSize: "12px",
        fontWeight: 600,
        labels: { colors: "#334155" },
        markers: { width: 10, height: 10, radius: 10 },
      },
      tooltip: {
        shared: true,
        intersect: false,
        y: {
          formatter: (val) =>
            metricMeta.isCurrency
              ? formatINRFull(val || 0)
              : formatCount(val || 0),
        },
      },
      noData: {
        text: "No comparison data available",
        style: { color: "#94a3b8", fontSize: "13px" },
      },
    };

    return {
      empty: periods.length === 0 || series.length === 0,
      metricMeta,
      totalText: metricMeta.isCurrency
        ? `Total: ${formatINRCompact(totalSum)}`
        : `Total: ${formatCount(totalSum)}`,
      series,
      options,
    };
  }, [compData, compMetric, compGranularity]);

  const leaderboardRows = useMemo(() => {
    const term = leaderboardSearch.trim().toLowerCase();
    return executiveRows
      .filter((r) =>
        term
          ? r.user_name.toLowerCase().includes(term) ||
            r.user_id.toLowerCase().includes(term) ||
            r.branch_name.toLowerCase().includes(term) ||
            r.region_name.toLowerCase().includes(term)
          : true,
      )
      .sort(
        (a, b) =>
          b.totalCollection - a.totalCollection ||
          b.admissions - a.admissions ||
          b.leads - a.leads,
      );
  }, [executiveRows, leaderboardSearch]);

  // Dual-Axis Trajectory Chart
  const activeTrendConfig = useMemo(() => {
    const showRevenue =
      trendMode === "revenue" || (!canPreSales && canAccounts);
    if (showRevenue) {
      const rows = trimTrailingZeroDays(accountsTrend, (r) =>
        Number(r?.total_collection_new?.total || 0),
      );
      const categories = rows.map((r) => moment(r.date).format("DD MMM"));
      const collectionVals = rows.map((r) =>
        Math.round(Number(r?.total_collection_new?.total || 0)),
      );
      const avgCollection =
        collectionVals.length > 0
          ? Math.round(
              collectionVals.reduce((s, v) => s + v, 0) / collectionVals.length,
            )
          : 0;
      return {
        empty: rows.length === 0,
        avgSummary:
          rows.length > 0 ? `Avg ${formatINRCompact(avgCollection)}/day` : null,
        series: [
          {
            name: "Total Collection",
            type: "area",
            data: collectionVals,
          },
        ],
        options: {
          chart: {
            type: "area",
            toolbar: { show: false },
            zoom: { enabled: false },
            fontFamily: FONT_FAMILY,
          },
          colors: ["#0ea5e9"],
          dataLabels: { enabled: false },
          stroke: { curve: "smooth", width: 2.8 },
          fill: {
            type: "gradient",
            gradient: { shadeIntensity: 1, opacityFrom: 0.34, opacityTo: 0.04 },
          },
          markers: { size: 3.5, strokeWidth: 0, hover: { size: 5 } },
          xaxis: {
            categories,
            tickAmount: Math.min(8, Math.max(2, categories.length)),
            labels: {
              rotate: 0,
              hideOverlappingLabels: true,
              style: {
                colors: "#64748b",
                fontSize: "11px",
                fontFamily: FONT_FAMILY,
              },
            },
            axisBorder: { show: false },
            axisTicks: { show: false },
          },
          yaxis: {
            labels: {
              style: {
                colors: "#64748b",
                fontSize: "11px",
                fontFamily: FONT_FAMILY,
              },
              formatter: (v) => formatINRCompact(v),
            },
          },
          grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
          legend: {
            position: "top",
            horizontalAlign: "left",
            fontSize: "12px",
            fontFamily: FONT_FAMILY,
          },
          tooltip: {
            shared: true,
            custom: ({ series, dataPointIndex }) => {
              const row = rows[dataPointIndex];
              const dateTitle = row?.date
                ? moment(row.date).format("DD MMM YYYY")
                : categories[dataPointIndex] || "";
              const val = series?.[0]?.[dataPointIndex] ?? 0;
              return buildTooltipCard({
                title: dateTitle,
                rows: [
                  {
                    label: "Total Collection",
                    value: formatINRFull(val),
                    color: "#38bdf8",
                    valueColor: "#38bdf8",
                  },
                ],
              });
            },
          },
        },
      };
    }

    const rows = trimTrailingZeroDays(
      preSalesTrend,
      (r) =>
        Number(r?.bucket_counts?.all || 0) +
        Number(r?.bucket_counts?.joinings || 0),
    );
    const categories = rows.map((r) => moment(r.date).format("DD MMM"));
    const leadVals = rows.map((r) => Number(r?.bucket_counts?.all || 0));
    const joiningVals = rows.map((r) =>
      Number(r?.bucket_counts?.joinings || 0),
    );
    const avgLeads =
      leadVals.length > 0
        ? (leadVals.reduce((s, v) => s + v, 0) / leadVals.length).toFixed(1)
        : "0.0";
    const avgJoinings =
      joiningVals.length > 0
        ? (joiningVals.reduce((s, v) => s + v, 0) / joiningVals.length).toFixed(
            1,
          )
        : "0.0";
    return {
      empty: rows.length === 0,
      avgSummary:
        rows.length > 0
          ? `Avg ${avgLeads} leads/day • ${avgJoinings} joinings/day`
          : null,
      series: [
        {
          name: "All Leads",
          type: "area",
          data: leadVals,
        },
        {
          name: "Joinings",
          type: "line",
          data: joiningVals,
        },
      ],
      options: {
        chart: {
          type: "line",
          toolbar: { show: false },
          zoom: { enabled: false },
          fontFamily: FONT_FAMILY,
        },
        colors: ["#4f46e5", "#10b981"],
        dataLabels: { enabled: false },
        stroke: { curve: "smooth", width: [2.6, 2.8] },
        fill: {
          type: ["gradient", "solid"],
          gradient: { shadeIntensity: 1, opacityFrom: 0.28, opacityTo: 0.02 },
        },
        markers: { size: [0, 3.5], strokeWidth: 0 },
        xaxis: {
          categories,
          tickAmount: Math.min(8, Math.max(2, categories.length)),
          labels: {
            rotate: 0,
            hideOverlappingLabels: true,
            style: {
              colors: "#64748b",
              fontSize: "11px",
              fontFamily: FONT_FAMILY,
            },
          },
          axisBorder: { show: false },
          axisTicks: { show: false },
        },
        yaxis: [
          {
            title: {
              text: "Leads",
              style: {
                color: "#4f46e5",
                fontSize: "11px",
                fontWeight: 600,
                fontFamily: FONT_FAMILY,
              },
            },
            labels: {
              style: {
                colors: "#64748b",
                fontSize: "11px",
                fontFamily: FONT_FAMILY,
              },
              formatter: (v) => formatCount(v),
            },
          },
          {
            opposite: true,
            title: {
              text: "Joinings",
              style: {
                color: "#10b981",
                fontSize: "11px",
                fontWeight: 600,
                fontFamily: FONT_FAMILY,
              },
            },
            labels: {
              style: {
                colors: "#059669",
                fontSize: "11px",
                fontFamily: FONT_FAMILY,
              },
              formatter: (v) => formatCount(v),
            },
          },
        ],
        grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
        legend: {
          position: "top",
          horizontalAlign: "left",
          fontSize: "12px",
          fontFamily: FONT_FAMILY,
        },
        tooltip: {
          shared: true,
          custom: ({ series, dataPointIndex }) => {
            const row = rows[dataPointIndex];
            const dateTitle = row?.date
              ? moment(row.date).format("DD MMM YYYY")
              : categories[dataPointIndex] || "";
            const leadsVal = series?.[0]?.[dataPointIndex] ?? 0;
            const joinVal = series?.[1]?.[dataPointIndex] ?? 0;
            return buildTooltipCard({
              title: dateTitle,
              rows: [
                {
                  label: "All Leads",
                  value: formatCount(leadsVal),
                  color: "#818cf8",
                },
                {
                  label: "Joinings",
                  value: formatCount(joinVal),
                  color: "#34d399",
                  valueColor: "#34d399",
                },
              ],
            });
          },
        },
      },
    };
  }, [trendMode, preSalesTrend, accountsTrend, canPreSales, canAccounts]);

  // Clean Visual Funnel Stages
  const funnelStages = useMemo(() => {
    const base = Math.max(1, Number(totalLeads || 0));
    const list = [
      {
        label: "All Incoming Leads",
        value: Number(totalLeads || 0),
        color: "#4f46e5",
      },
      {
        label: "Valid Leads",
        value: Number(validLeads || 0),
        color: "#0ea5e9",
      },
      {
        label: "Eligible Leads",
        value: Number(eligibleLeads || 0),
        color: "#8b5cf6",
      },
      {
        label: "Interested Leads",
        value: Number(interestedLeads || 0),
        color: "#f59e0b",
      },
      {
        label: "Joinings (Admissions)",
        value: Number(leadJoinings || 0),
        color: "#10b981",
      },
    ];
    return list.map((s) => ({
      ...s,
      pct: totalLeads > 0 ? ((s.value / base) * 100).toFixed(1) : "0.0",
      barWidth:
        s.value > 0 ? Math.max(6, Math.min(100, (s.value / base) * 100)) : 0,
    }));
  }, [totalLeads, validLeads, eligibleLeads, interestedLeads, leadJoinings]);

  // Region-Wise Interactive Bar Chart (Switchable Leads | Joinings | Collection)
  const regionChart = useMemo(() => {
    const theme = METRIC_THEME[regionMetric];
    const isFollowupMode = regionMetric === "followups";
    const items = regionRows.map((r) => ({
      ...r,
      activeVal:
        regionMetric === "totalCollection"
          ? Math.round(r.totalCollection)
          : isFollowupMode
            ? r.totalFollowups
            : r[regionMetric],
    }));

    const regionAvg =
      items.length > 0
        ? items.reduce((s, r) => s + Number(r.activeVal || 0), 0) / items.length
        : 0;

    return {
      empty: items.length === 0,
      avgText: theme.isCurrency
        ? `Region Avg: ${formatINRCompact(regionAvg)}`
        : isFollowupMode
          ? `Region Avg: ${regionAvg.toFixed(1)} (${(regionAvg / totalSelectedDays).toFixed(1)}/day)`
          : `Region Avg: ${regionAvg.toFixed(1)}`,
      items,
      series: isFollowupMode
        ? [
            { name: "Handled", data: items.map((i) => i.followups) },
            { name: "Pending", data: items.map((i) => i.followupsPending) },
          ]
        : [{ name: theme.label, data: items.map((i) => i.activeVal) }],
      options: {
        chart: {
          type: "bar",
          stacked: isFollowupMode,
          toolbar: { show: false },
          fontFamily: FONT_FAMILY,
        },
        plotOptions: {
          bar: {
            columnWidth: "44%",
            distributed: !isFollowupMode,
            borderRadius: 6,
            borderRadiusApplication: "end",
            borderRadiusWhenStacked: "last",
            dataLabels: isFollowupMode
              ? {
                  total: {
                    enabled: true,
                    offsetY: -6,
                    style: {
                      fontSize: "11.5px",
                      fontWeight: 700,
                      color: "#0f172a",
                      fontFamily: FONT_FAMILY,
                    },
                  },
                }
              : { position: "top" },
          },
        },
        colors: isFollowupMode
          ? ["#10b981", "#f43f5e"]
          : items.map((r) => REGION_PALETTE[r.name] || theme.color),
        dataLabels: {
          enabled: !isFollowupMode,
          offsetY: -20,
          style: {
            fontSize: "11.5px",
            fontWeight: 700,
            colors: ["#0f172a"],
            fontFamily: FONT_FAMILY,
          },
          formatter: (val) =>
            theme.isCurrency ? formatINRCompact(val) : formatCount(val),
        },
        xaxis: {
          categories: items.map((r) => r.name),
          labels: {
            style: {
              fontSize: "12.5px",
              fontWeight: 600,
              colors: "#1e293b",
              fontFamily: FONT_FAMILY,
            },
          },
          axisBorder: { show: false },
          axisTicks: { show: false },
        },
        yaxis: {
          labels: {
            style: {
              fontSize: "11px",
              colors: "#64748b",
              fontFamily: FONT_FAMILY,
            },
            formatter: (v) =>
              theme.isCurrency ? formatINRCompact(v) : formatCount(v),
          },
        },
        grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
        legend: {
          show: isFollowupMode,
          position: "top",
          horizontalAlign: "left",
          fontSize: "12px",
          fontFamily: FONT_FAMILY,
        },
        tooltip: {
          custom: ({ dataPointIndex }) => {
            const r = items[dataPointIndex];
            if (!r) return "";
            const conv =
              r.leads > 0 ? ((r.admissions / r.leads) * 100).toFixed(1) : "0.0";
            return buildTooltipCard({
              title: `${r.name} Region`,
              badge: `${conv}% Conv.`,
              rows: [
                {
                  label: "Leads",
                  value: `${formatCount(r.leads)} (${(r.leads / totalSelectedDays).toFixed(1)}/d)`,
                  color: "#818cf8",
                },
                {
                  label: "Follow-ups",
                  value: `Total: ${formatCount(r.totalFollowups)}, H: ${formatCount(r.followups)}<br/>P: ${formatCount(r.followupsPending)}, Hnd Avg: ${(r.followups / totalSelectedDays).toFixed(1)}/d`,
                  color: "#fbbf24",
                  valueColor: "#fbbf24",
                },
                {
                  label: "Joinings",
                  value: `${formatCount(r.admissions)} (${(r.admissions / totalSelectedDays).toFixed(1)}/d)`,
                  color: "#34d399",
                  valueColor: "#34d399",
                },
                {
                  label: "Total Collection",
                  value: `${formatINRFull(r.totalCollection)} (${formatINRCompact(r.totalCollection / totalSelectedDays)}/d)`,
                  color: "#38bdf8",
                  valueColor: "#38bdf8",
                },
              ],
            });
          },
        },
      },
    };
  }, [regionRows, regionMetric, totalSelectedDays]);

  // Branch-Wise Interactive Bar Chart (Switchable Leads | Joinings | Collection)
  const branchChart = useMemo(() => {
    const theme = METRIC_THEME[branchMetric];
    const isFollowupMode = branchMetric === "followups";
    const sorted = [...branchRows]
      .map((b) => ({
        ...b,
        activeVal:
          branchMetric === "totalCollection"
            ? Math.round(b.totalCollection)
            : isFollowupMode
              ? b.totalFollowups
              : b[branchMetric],
      }))
      .sort((a, b) => b.activeVal - a.activeVal)
      .slice(0, 12);

    const branchAvg =
      sorted.length > 0
        ? sorted.reduce((s, b) => s + Number(b.activeVal || 0), 0) /
          sorted.length
        : 0;

    return {
      empty: sorted.length === 0,
      avgText: theme.isCurrency
        ? `Branch Avg: ${formatINRCompact(branchAvg)}`
        : isFollowupMode
          ? `Branch Avg: ${branchAvg.toFixed(1)} (${(branchAvg / totalSelectedDays).toFixed(1)}/day)`
          : `Branch Avg: ${branchAvg.toFixed(1)}`,
      height: Math.max(340, sorted.length * 42),
      series: isFollowupMode
        ? [
            { name: "Handled", data: sorted.map((b) => b.followups) },
            { name: "Pending", data: sorted.map((b) => b.followupsPending) },
          ]
        : [{ name: theme.label, data: sorted.map((b) => b.activeVal) }],
      options: {
        chart: {
          type: "bar",
          stacked: isFollowupMode,
          toolbar: { show: false },
          fontFamily: FONT_FAMILY,
        },
        plotOptions: {
          bar: {
            horizontal: true,
            borderRadius: 6,
            borderRadiusApplication: "end",
            borderRadiusWhenStacked: "last",
            barHeight: "50%",
            dataLabels: isFollowupMode
              ? {
                  total: {
                    enabled: true,
                    offsetX: 6,
                    style: {
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#0f172a",
                      fontFamily: FONT_FAMILY,
                    },
                  },
                }
              : {
                  position: "top",
                },
          },
        },
        colors: isFollowupMode ? ["#10b981", "#f43f5e"] : [theme.color],
        legend: {
          show: isFollowupMode,
          position: "top",
          horizontalAlign: "left",
          fontSize: "12px",
          fontFamily: FONT_FAMILY,
        },
        dataLabels: {
          enabled: !isFollowupMode,
          textAnchor: "start",
          offsetX: 8,
          style: {
            fontSize: "11px",
            fontWeight: 600,
            colors: ["#0f172a"],
            fontFamily: FONT_FAMILY,
          },
          formatter: (val) =>
            theme.isCurrency ? formatINRCompact(val) : formatCount(val),
        },
        xaxis: {
          categories: sorted.map((b) => b.name),
          labels: {
            style: {
              fontSize: "11px",
              colors: "#64748b",
              fontFamily: FONT_FAMILY,
            },
            formatter: (v) =>
              theme.isCurrency ? formatINRCompact(v) : formatCount(v),
          },
          axisBorder: { show: false },
          axisTicks: { show: false },
        },
        yaxis: {
          labels: {
            style: {
              fontSize: "11.5px",
              fontWeight: 600,
              colors: "#334155",
              fontFamily: FONT_FAMILY,
            },
            maxWidth: 145,
          },
        },
        grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
        tooltip: {
          custom: ({ dataPointIndex }) => {
            const b = sorted[dataPointIndex];
            if (!b) return "";
            const conv =
              b.leads > 0 ? ((b.admissions / b.leads) * 100).toFixed(1) : "0.0";
            return buildTooltipCard({
              title: b.name,
              subtitle: `${b.region} Region`,
              badge: `${conv}% Conv.`,
              rows: [
                {
                  label: "Leads",
                  value: `${formatCount(b.leads)} (${(b.leads / totalSelectedDays).toFixed(1)}/d)`,
                  color: "#818cf8",
                },
                {
                  label: "Follow-ups",
                  value: `Total: ${formatCount(b.totalFollowups)}, H: ${formatCount(b.followups)}<br/>P: ${formatCount(b.followupsPending)}, Hnd Avg: ${(b.followups / totalSelectedDays).toFixed(1)}/d`,
                  color: "#fbbf24",
                  valueColor: "#fbbf24",
                },
                {
                  label: "Joinings",
                  value: `${formatCount(b.admissions)} (${(b.admissions / totalSelectedDays).toFixed(1)}/d)`,
                  color: "#34d399",
                  valueColor: "#34d399",
                },
                {
                  label: "Total Collection",
                  value: `${formatINRFull(b.totalCollection)} (${formatINRCompact(b.totalCollection / totalSelectedDays)}/d)`,
                  color: "#38bdf8",
                  valueColor: "#38bdf8",
                },
              ],
            });
          },
        },
      },
    };
  }, [branchRows, branchMetric, totalSelectedDays]);

  // User-Wise Interactive Horizontal Bar Chart (All Ranked Users + Highlighted Selected Positions)
  const userChart = useMemo(() => {
    const theme = METRIC_THEME[userMetric];
    const hasSelected =
      Array.isArray(selectedUserIds) && selectedUserIds.length > 0;
    const selectedSet = new Set((selectedUserIds || []).map(String));
    const sourceRows =
      hasSelected && peerExecutiveRows.length > 0
        ? peerExecutiveRows
        : executiveRows;

    const isFollowupMode = userMetric === "followups";
    const rankedAll = [...sourceRows]
      .map((u) => ({
        ...u,
        activeVal:
          userMetric === "totalCollection"
            ? Math.round(u.totalCollection)
            : isFollowupMode
              ? u.totalFollowups
              : u[userMetric],
      }))
      .sort((a, b) => b.activeVal - a.activeVal)
      .map((u, idx) => ({
        ...u,
        rank: idx + 1,
        isSelected: selectedSet.has(String(u.user_id)),
      }));

    const visibleRows = showAllUsers ? rankedAll : rankedAll.slice(0, 15);
    const hasMore = rankedAll.length > 15;
    const remainingCount = Math.max(0, rankedAll.length - 15);

    const selectedPositions = hasSelected
      ? rankedAll.filter((u) => u.isSelected)
      : [];

    const userAvg =
      rankedAll.length > 0
        ? rankedAll.reduce((s, u) => s + Number(u.activeVal || 0), 0) /
          rankedAll.length
        : 0;

    return {
      empty: rankedAll.length === 0,
      hasMore,
      remainingCount,
      avgText: theme.isCurrency
        ? `Team Avg: ${formatINRCompact(userAvg)} / exec`
        : isFollowupMode
          ? `Team Avg: ${userAvg.toFixed(1)} / exec (${(userAvg / totalSelectedDays).toFixed(1)}/day)`
          : `Team Avg: ${userAvg.toFixed(1)} / exec`,
      totalActiveCount: rankedAll.length,
      selectedPositions,
      hasSelected,
      height: Math.max(340, visibleRows.length * 40),
      series: isFollowupMode
        ? [
            { name: "Handled", data: visibleRows.map((u) => u.followups) },
            {
              name: "Pending",
              data: visibleRows.map((u) => u.followupsPending),
            },
          ]
        : [{ name: theme.label, data: visibleRows.map((u) => u.activeVal) }],
      options: {
        chart: {
          type: "bar",
          stacked: isFollowupMode,
          toolbar: { show: false },
          fontFamily: FONT_FAMILY,
        },
        plotOptions: {
          bar: {
            horizontal: true,
            distributed: !isFollowupMode,
            borderRadius: 6,
            borderRadiusApplication: "end",
            borderRadiusWhenStacked: "last",
            barHeight: "50%",
            dataLabels: isFollowupMode
              ? {
                  total: {
                    enabled: true,
                    offsetX: 6,
                    style: {
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#0f172a",
                      fontFamily: FONT_FAMILY,
                    },
                  },
                }
              : {
                  position: "top",
                },
          },
        },
        colors: isFollowupMode
          ? ["#10b981", "#f43f5e"]
          : hasSelected
            ? visibleRows.map((u) => (u.isSelected ? "#f59e0b" : "#cbd5e1"))
            : visibleRows.map(() => theme.color),
        dataLabels: {
          enabled: !isFollowupMode,
          textAnchor: "start",
          offsetX: 8,
          style: {
            fontSize: "11px",
            fontWeight: 600,
            colors: ["#0f172a"],
            fontFamily: FONT_FAMILY,
          },
          formatter: (val) =>
            theme.isCurrency ? formatINRCompact(val) : formatCount(val),
        },
        xaxis: {
          categories: visibleRows.map((u) => `#${u.rank} ${u.user_name}`),
          labels: {
            style: {
              fontSize: "11px",
              colors: "#64748b",
              fontFamily: FONT_FAMILY,
            },
            formatter: (v) =>
              theme.isCurrency ? formatINRCompact(v) : formatCount(v),
          },
          axisBorder: { show: false },
          axisTicks: { show: false },
        },
        yaxis: {
          labels: {
            style: {
              fontSize: "11.5px",
              fontWeight: 600,
              colors: visibleRows.map((u) =>
                hasSelected && u.isSelected ? "#b45309" : "#334155",
              ),
              fontFamily: FONT_FAMILY,
            },
            maxWidth: 185,
          },
        },
        grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
        legend: {
          show: isFollowupMode,
          position: "top",
          horizontalAlign: "left",
          fontSize: "12px",
          fontFamily: FONT_FAMILY,
        },
        tooltip: {
          custom: ({ dataPointIndex }) => {
            const u = visibleRows[dataPointIndex];
            if (!u) return "";
            return buildTooltipCard({
              title: `#${u.rank} ${u.user_name}`,
              subtitle: `${u.user_id} • ${u.region_name} / ${u.branch_name}`,
              badge: `Rank #${u.rank} of ${rankedAll.length}`,
              rows: [
                {
                  label: "Total Leads",
                  value: `${formatCount(u.leads)} (${(u.leads / totalSelectedDays).toFixed(1)}/d)`,
                  color: "#818cf8",
                },
                {
                  label: "Follow-ups",
                  value: `Total: ${formatCount(u.totalFollowups)}, H: ${formatCount(u.followups)}<br/>P: ${formatCount(u.followupsPending)}, Hnd Avg: ${(u.followups / totalSelectedDays).toFixed(1)}/d`,
                  color: "#fbbf24",
                  valueColor: "#fbbf24",
                },
                {
                  label: "Admissions",
                  value: `${formatCount(u.admissions)} (${(u.admissions / totalSelectedDays).toFixed(1)}/d • ${u.convRate}%)`,
                  color: "#34d399",
                  valueColor: "#34d399",
                },
                {
                  label: "Total Collection",
                  value: `${formatINRFull(u.totalCollection)} (${formatINRCompact(u.totalCollection / totalSelectedDays)}/d)`,
                  color: "#38bdf8",
                  valueColor: "#38bdf8",
                },
                {
                  label: "Sale Volume",
                  value: formatINRFull(u.saleVolume),
                  color: "#a78bfa",
                },
              ],
            });
          },
        },
      },
    };
  }, [
    executiveRows,
    peerExecutiveRows,
    selectedUserIds,
    userMetric,
    showAllUsers,
  ]);

  // Improved Donut Builder for Source & Payments
  const buildDonutConfig = (items, totalLabel, formatter, isCurrency) => {
    const totalSum = items.reduce((a, b) => a + b.value, 0);
    return {
      empty: items.length === 0,
      isCurrency,
      items,
      series: items.map((i) => i.value),
      options: {
        chart: {
          type: "donut",
          fontFamily: FONT_FAMILY,
          dropShadow: {
            enabled: true,
            top: 2,
            left: 0,
            blur: 5,
            opacity: 0.1,
          },
        },
        labels: items.map((i) => i.label),
        colors: items.map((i) => i.color),
        plotOptions: {
          pie: {
            expandOnClick: false,
            donut: {
              size: "67%",
              labels: {
                show: true,
                name: {
                  show: true,
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#64748b",
                  fontFamily: FONT_FAMILY,
                  offsetY: -4,
                },
                value: {
                  show: true,
                  fontSize: "16px",
                  fontWeight: 700,
                  color: "#0f172a",
                  fontFamily: FONT_FAMILY,
                  offsetY: 4,
                  formatter: (v) =>
                    isCurrency ? formatINRCompact(v) : formatCount(v),
                },
                total: {
                  show: true,
                  showAlways: true,
                  label: totalLabel,
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#64748b",
                  fontFamily: FONT_FAMILY,
                  formatter: () =>
                    isCurrency
                      ? formatINRCompact(totalCollection)
                      : formatCount(totalSum),
                },
              },
            },
          },
        },
        states: {
          hover: { filter: { type: "lighten", value: 0.06 } },
          active: { filter: { type: "none" } },
        },
        legend: { show: false },
        dataLabels: { enabled: false },
        stroke: { width: 2.5, colors: ["#ffffff"] },
        tooltip: {
          custom: ({ seriesIndex }) => {
            const item = items[seriesIndex];
            if (!item) return "";
            const share =
              totalSum > 0 ? ((item.value / totalSum) * 100).toFixed(1) : "0.0";
            return buildTooltipCard({
              title: item.label,
              badge: `${share}% share`,
              rows: [
                {
                  label: totalLabel,
                  value: formatter(item.value),
                  color: item.color,
                },
              ],
            });
          },
        },
      },
    };
  };

  const acquisitionDonut = useMemo(() => {
    const items = (
      mixMode === "source"
        ? SOURCE_META.map((s) => ({
            label: s.label,
            value: Number(preSales?.source_counts?.[s.key] || 0),
            color: s.color,
          }))
        : Object.entries(preSales?.domain_origins || {}).map(
            ([name, cnt], idx) => ({
              label: name,
              value: Number(cnt || 0),
              color: [
                "#4f46e5",
                "#0284c7",
                "#10b981",
                "#f59e0b",
                "#ec4899",
                "#8b5cf6",
              ][idx % 6],
            }),
          )
    )
      .filter((i) => i.value > 0)
      .sort((a, b) => b.value - a.value);

    return buildDonutConfig(
      items,
      mixMode === "source" ? "Total Leads" : "By Domain",
      (val) => `${formatCount(val)} leads`,
      false,
    );
  }, [preSales, mixMode, totalCollection]);

  const paymentDonut = useMemo(() => {
    const rawPayments = accounts?.payments || {};
    const items = PAYMENT_MODE_META.map((pm) => ({
      label: pm.label,
      value: Math.round(Number(rawPayments[pm.key] || 0)),
      color: pm.color,
    }))
      .filter((i) => i.value > 0)
      .sort((a, b) => b.value - a.value);

    return buildDonutConfig(
      items,
      "Collected",
      (val) => formatINRFull(val),
      true,
    );
  }, [accounts, totalCollection]);

  // Lead Interest Ranked Meters
  const interestMeters = useMemo(() => {
    const act = preSales?.interested_lead_actions || {};
    const tiers = [
      {
        label: "Super Hot",
        value: Number(act.super_hot || 0),
        color: "#ef4444",
      },
      { label: "Hot", value: Number(act.hot || 0), color: "#f97316" },
      { label: "Warm", value: Number(act.warm || 0), color: "#f59e0b" },
      { label: "Cold", value: Number(act.cold || 0), color: "#0ea5e9" },
      { label: "Dormant", value: Number(act.dormant || 0), color: "#94a3b8" },
      {
        label: "Not Interested",
        value: Number(act.not_interested || 0),
        color: "#64748b",
      },
    ];
    const maxVal = Math.max(1, ...tiers.map((t) => t.value));
    const total = tiers.reduce((s, t) => s + t.value, 0);
    return {
      empty: total === 0,
      items: tiers.map((t) => ({
        ...t,
        widthPct: t.value > 0 ? Math.max(4, (t.value / maxVal) * 100) : 0,
        share: total > 0 ? ((t.value / total) * 100).toFixed(1) : "0.0",
      })),
    };
  }, [preSales]);

  // Top Enrolled Courses (Clean Ranked Progress List)
  const topCoursesList = useMemo(() => {
    const raw =
      courseMode === "corporate"
        ? admissions?.companies_top_10_courses || []
        : admissions?.courseResult || [];
    const sliced = raw.slice(0, 7);
    const maxVal = Math.max(
      1,
      ...sliced.map((c) => Number(c.customer_count || 0)),
    );
    return sliced.map((c, idx) => {
      const count = Number(c.customer_count || 0);
      return {
        rank: idx + 1,
        name: c.course_name || "Unknown Course",
        count,
        widthPct: count > 0 ? Math.max(6, (count / maxVal) * 100) : 0,
      };
    });
  }, [admissions, courseMode]);

  // Post-Sales RA & HR Complete Updation Lifecycle Chart (All 11 RA + 2 HR Actions)
  const postSalesLifecycleChart = useMemo(() => {
    const raCounts = postSales?.RA_counts || {};
    const hrCounts = postSales?.HR_counts || {};
    const items = [
      ...RA_LIFECYCLE_METRICS.map((m) => ({
        ...m,
        value: Number(raCounts[m.key] || 0),
      })),
      ...HR_LIFECYCLE_METRICS.map((m) => ({
        ...m,
        value: Number(hrCounts[m.key] || 0),
      })),
    ];
    const totalSum = items.reduce((s, i) => s + i.value, 0);

    return {
      empty: totalSum === 0,
      series: [{ name: "Updates", data: items.map((i) => i.value) }],
      options: {
        chart: {
          type: "bar",
          toolbar: { show: false },
          fontFamily: FONT_FAMILY,
        },
        plotOptions: {
          bar: {
            horizontal: true,
            distributed: true,
            borderRadius: 6,
            barHeight: "54%",
            dataLabels: { position: "top" },
          },
        },
        colors: items.map((i) => i.color),
        dataLabels: {
          enabled: true,
          textAnchor: "start",
          offsetX: 8,
          style: {
            fontSize: "11px",
            fontWeight: 700,
            colors: ["#0f172a"],
            fontFamily: FONT_FAMILY,
          },
          formatter: (val) => (val > 0 ? formatCount(val) : "0"),
        },
        xaxis: {
          categories: items.map((i) => i.label),
          labels: {
            style: {
              fontSize: "11px",
              colors: "#64748b",
              fontFamily: FONT_FAMILY,
            },
            formatter: (v) => formatCount(v),
          },
          axisBorder: { show: false },
          axisTicks: { show: false },
        },
        yaxis: {
          labels: {
            style: {
              fontSize: "11.5px",
              fontWeight: 600,
              colors: "#334155",
              fontFamily: FONT_FAMILY,
            },
            maxWidth: 150,
          },
        },
        grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
        legend: { show: false },
        tooltip: {
          custom: ({ dataPointIndex }) => {
            const item = items[dataPointIndex];
            if (!item) return "";
            const share =
              totalSum > 0 ? ((item.value / totalSum) * 100).toFixed(1) : "0.0";
            return buildTooltipCard({
              title: item.label,
              subtitle: item.team,
              badge: `${share}% share`,
              rows: [
                {
                  label: "Total Updates",
                  value: formatCount(item.value),
                  color: item.color,
                },
              ],
            });
          },
        },
      },
    };
  }, [postSales]);

  const leaderboardColumns = [
    {
      title: "Rank",
      key: "rank",
      width: 66,
      align: "center",
      render: (_, __, idx) => {
        const absoluteRank =
          (leaderboardPagination.page - 1) * leaderboardPagination.limit +
          idx +
          1;
        return (
          <span
            className={`nd_rank_badge ${
              absoluteRank === 1
                ? "nd_rank_1"
                : absoluteRank === 2
                  ? "nd_rank_2"
                  : absoluteRank === 3
                    ? "nd_rank_3"
                    : "nd_rank_other"
            }`}
          >
            {absoluteRank}
          </span>
        );
      },
    },
    {
      title: "Executive",
      dataIndex: "user_name",
      key: "user_name",
      width: 220,
      render: (val, rec) => (
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <span style={{ fontWeight: 600, color: "#0f172a" }}>{val}</span>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontSize: 11, color: "#64748b" }}>
              {rec.user_id}
            </span>
            <Tag
              color={
                rec.region_name === "Hub"
                  ? "indigo"
                  : rec.region_name === "Chennai"
                    ? "blue"
                    : rec.region_name === "Bangalore"
                      ? "green"
                      : "default"
              }
              style={{
                margin: 0,
                fontSize: 10,
                lineHeight: "16px",
                padding: "0 5px",
              }}
            >
              {rec.region_name}
            </Tag>
            {rec.branch_name && rec.branch_name !== "-" && (
              <span style={{ fontSize: 11, color: "#64748b" }}>
                • {rec.branch_name}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Total Leads",
      dataIndex: "leads",
      key: "leads",
      width: 120,
      align: "right",
      sorter: (a, b) => a.leads - b.leads,
      render: (val) => (
        <div style={{ lineHeight: 1.25 }}>
          <strong>{formatCount(val)}</strong>
          <div style={{ fontSize: 10.5, color: "#64748b" }}>
            {(Number(val || 0) / totalSelectedDays).toFixed(1)}/day
          </div>
        </div>
      ),
    },
    {
      title: "Follow-ups",
      dataIndex: "followups",
      key: "followups",
      width: 150,
      align: "right",
      sorter: (a, b) => a.followups - b.followups,
      render: (val, rec) => {
        const total = Number(rec.totalFollowups || 0);
        const handled = Number(val || 0);
        const handledPct =
          total > 0 ? Math.min(100, (handled / total) * 100) : 0;
        return (
          <div style={{ lineHeight: 1.25 }}>
            <div>
              <strong style={{ color: "#059669" }}>
                {formatCount(handled)}
              </strong>
              <span style={{ fontSize: 11, color: "#64748b" }}>
                {" "}
                / {formatCount(total)}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                height: 4,
                borderRadius: 999,
                overflow: "hidden",
                background: total > 0 ? "#f43f5e" : "#e2e8f0",
                margin: "3px 0",
              }}
            >
              <div
                style={{
                  width: `${handledPct}%`,
                  background: "#10b981",
                }}
              />
            </div>
            <div style={{ fontSize: 10.5, color: "#64748b" }}>
              Pend {formatCount(rec.followupsPending)} •{" "}
              {(handled / totalSelectedDays).toFixed(1)}/day
            </div>
          </div>
        );
      },
    },
    {
      title: "Admissions",
      dataIndex: "admissions",
      key: "admissions",
      width: 120,
      align: "right",
      sorter: (a, b) => a.admissions - b.admissions,
      render: (val) => (
        <div style={{ lineHeight: 1.25 }}>
          <span style={{ fontWeight: 700, color: "#059669" }}>
            {formatCount(val)}
          </span>
          <div style={{ fontSize: 10.5, color: "#64748b" }}>
            {(Number(val || 0) / totalSelectedDays).toFixed(1)}/day
          </div>
        </div>
      ),
    },
    {
      title: "Conversion %",
      dataIndex: "convRate",
      key: "convRate",
      width: 130,
      sorter: (a, b) => a.convRate - b.convRate,
      render: (val) => (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              flex: 1,
              height: 7,
              borderRadius: 999,
              background: "#e2e8f0",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${Math.min(100, val * 2)}%`,
                height: "100%",
                borderRadius: 999,
                background:
                  val >= 15 ? "#10b981" : val >= 7 ? "#4f46e5" : "#f59e0b",
              }}
            />
          </div>
          <span style={{ fontSize: 12, fontWeight: 600, minWidth: 42 }}>
            {val}%
          </span>
        </div>
      ),
    },
    {
      title: "Total Collection",
      dataIndex: "totalCollection",
      key: "totalCollection",
      width: 160,
      align: "right",
      sorter: (a, b) => a.totalCollection - b.totalCollection,
      render: (val) => (
        <Tooltip title={formatINRFull(val)}>
          <div style={{ lineHeight: 1.25 }}>
            <span style={{ fontWeight: 700, color: "#0284c7" }}>
              {formatINRFull(val)}
            </span>
            <div style={{ fontSize: 10.5, color: "#64748b" }}>
              {formatINRCompact(Number(val || 0) / totalSelectedDays)}/day
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: "Sale Volume",
      dataIndex: "saleVolume",
      key: "saleVolume",
      width: 145,
      align: "right",
      sorter: (a, b) => a.saleVolume - b.saleVolume,
      render: (val) => (
        <Tooltip title={formatINRFull(val)}>
          <span style={{ fontWeight: 600, color: "#4f46e5" }}>
            {formatINRFull(val)}
          </span>
        </Tooltip>
      ),
    },
    {
      title: "Collection",
      dataIndex: "collection",
      key: "collection",
      width: 145,
      align: "right",
      sorter: (a, b) => a.collection - b.collection,
      render: (val) => (
        <Tooltip title={formatINRFull(val)}>
          <span style={{ fontWeight: 600, color: "#0f172a" }}>
            {formatINRFull(val)}
          </span>
        </Tooltip>
      ),
    },
  ];

  const periodLabel = useMemo(() => {
    if (!selectedDates?.[0]) return "Current Period";
    const s = moment(selectedDates[0]).format("DD MMM YYYY");
    const e = moment(selectedDates[1] || selectedDates[0]).format(
      "DD MMM YYYY",
    );
    return `${s} – ${e}`;
  }, [selectedDates]);

  const activeTicketStatusBar = useMemo(() => {
    if (!ticketTotal) return [];
    const items = [
      { label: "Closed", count: ticketClosed, color: "#10b981" },
      {
        label: "Assigned",
        count: Number(ticketRow.assigned || 0),
        color: "#3b82f6",
      },
      {
        label: "Awaiting Emp",
        count: Number(ticketRow.awaiting_employee || 0),
        color: "#f59e0b",
      },
      {
        label: "Close Req",
        count: Number(ticketRow.close_request || 0),
        color: "#8b5cf6",
      },
      { label: "Hold", count: Number(ticketRow.hold || 0), color: "#94a3b8" },
      { label: "Overdue", count: ticketOverdue, color: "#ef4444" },
    ];
    return items.filter((i) => i.count > 0);
  }, [ticketRow, ticketTotal, ticketClosed, ticketOverdue]);

  return (
    <div className="nd_page_wrap">
      {/* Clean Command Header & Filters */}
      <div className="nd_header_card">
        <div className="nd_header_top">
          <div className="nd_header_brand">
            <div className="nd_header_icon">
              <HiOutlineSparkles />
            </div>
            <div>
              <h1 className="nd_header_title">
                Business Performance Dashboard
              </h1>
              <div className="nd_header_sub">
                <span>
                  Pre-Sales, Admissions, Accounts &amp; Operations Overview
                </span>
                <span className="nd_period_badge">{periodLabel}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="nd_filter_bar">
          <div className="nd_filter_item">
            <CommonMuiCustomDatePicker
              label="Select Date"
              width="255px"
              value={selectedDates}
              onDateChange={(dates) => {
                setSelectedDates(dates);
                fetchDashboardTelemetry({ dates }, true);
              }}
            />
          </div>

          {(canFilterRegion || hasAllRegionsPermission || isRegionLocked) && (
            <div className="nd_filter_item">
              <CommonSelectField
                label="Region"
                width="175px"
                height="33px"
                disableClearable={isRegionLocked}
                disabled={isRegionLocked}
                value={selectedRegionId ?? ""}
                options={regionOptions.map((r) => ({
                  id: r.id,
                  name: r.region_name || r.name,
                }))}
                onChange={(e) => {
                  const rawVal = e?.target?.value;
                  const nextReg = rawVal ? Number(rawVal) : null;
                  setSelectedRegionId(nextReg);
                  setSelectedBranchId(null);
                  selectedUserIdsRef.current = [];
                  prevSelectedUserIdsRef.current = "[]";
                  setSelectedUserIds([]);
                  fetchDashboardTelemetry(
                    { regionId: nextReg, branchId: null, userIds: [] },
                    true,
                  );
                }}
                labelFontSize={"11px"}
              />
            </div>
          )}

          {(canFilterBranch || hasAllRegionsPermission) && (
            <div className="nd_filter_item">
              <CommonSelectField
                label="Branch"
                width="185px"
                height="33px"
                disableClearable={false}
                disabled={!selectedRegionId}
                value={selectedBranchId ?? ""}
                options={branchOptions.map((b) => ({
                  id: b.id,
                  name: b.name || b.branch_name,
                }))}
                onChange={(e) => {
                  const rawVal = e?.target?.value;
                  const nextBr = rawVal ? Number(rawVal) : null;
                  setSelectedBranchId(nextBr);
                  selectedUserIdsRef.current = [];
                  prevSelectedUserIdsRef.current = "[]";
                  setSelectedUserIds([]);
                  fetchDashboardTelemetry(
                    { branchId: nextBr, userIds: [] },
                    true,
                  );
                }}
                labelFontSize={"11px"}
              />
            </div>
          )}

          {(downlineUsers.length >= 2 || hasAllRegionsPermission) && (
            <div className="nd_filter_item">
              <CommonMultiSelectField
                label="Select User"
                width="210px"
                height="33px"
                labelMarginTop="0px"
                labelFontSize="11px"
                options={filterUsers}
                value={selectedUserIds}
                onChange={handleSelectUser}
                onBlur={handleSelectUserBlur}
              />
            </div>
          )}

          <div className="nd_filter_actions">
            <button
              type="button"
              className="nd_refresh_btn"
              disabled={isRefreshing}
              onClick={handleDashboardRefresh}
            >
              <RedoOutlined spin={isRefreshing} />
              <span>{isRefreshing ? "Syncing..." : "Refresh"}</span>
            </button>

            {permissions.includes("Reports Page") && (
              <button
                type="button"
                className="nd_reports_link_btn"
                onClick={() =>
                  window.open("/reports", "_blank", "noopener,noreferrer")
                }
              >
                <span>Detailed Reports</span>
                <FiArrowUpRight size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {!permissionsLoaded || isLoading ? (
        <DashboardSkeleton />
      ) : !canViewDashboardPage ? (
        <div
          className="nd_panel"
          style={{ minHeight: 320, justifyContent: "center" }}
        >
          <div className="nd_empty_state">
            <FiLock size={34} color="#94a3b8" />
            <strong style={{ color: "#1e293b", fontSize: 15 }}>
              Dashboard Access Restricted
            </strong>
            <span>
              You do not have permission to view the Dashboard module. Contact
              an administrator to enable <strong>Dashboard Page</strong> access.
            </span>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* 1. Key Performance Indicators (5 Core Cards) */}
          {canViewKpis && (
            <div>
              <div className="nd_section_label">
                <span>Key Performance Indicators</span>
                <span className="nd_section_line" />
              </div>
              <div className="nd_kpi_grid_5">
                <div
                  className="nd_kpi_card"
                  style={{
                    "--nd-accent": "#4f46e5",
                    "--nd-accent-soft": "#eef2ff",
                  }}
                >
                  <div className="nd_kpi_top">
                    <div>
                      <div className="nd_kpi_label">Total Leads</div>
                      <div className="nd_kpi_value">
                        {formatCount(totalLeads)}
                      </div>
                    </div>
                    <div className="nd_kpi_icon_box">
                      <FiUsers />
                    </div>
                  </div>
                  <div className="nd_kpi_footer">
                    <span className="nd_kpi_badge">{validPct}% Valid</span>
                    <span>
                      {preSales?.average?.all != null
                        ? `${preSales.average.all}/day`
                        : "Period total"}
                    </span>
                  </div>
                </div>

                <div
                  className="nd_kpi_card"
                  style={{
                    "--nd-accent": "#10b981",
                    "--nd-accent-soft": "#d1fae5",
                  }}
                >
                  <div className="nd_kpi_top">
                    <div>
                      <div className="nd_kpi_label">Admissions</div>
                      <div className="nd_kpi_value">
                        {formatCount(admissionTotal)}
                      </div>
                    </div>
                    <div className="nd_kpi_icon_box">
                      <HiOutlineAcademicCap />
                    </div>
                  </div>
                  <div className="nd_kpi_footer">
                    <span className="nd_kpi_badge">
                      {leadToAdmissionPct}% Conv.
                    </span>
                    <span>
                      On {formatCount(onlineAdmissions)} • Cls{" "}
                      {formatCount(classroomAdmissions)} • {avgAdmissionsPerDay}
                      /day
                    </span>
                  </div>
                </div>

                <div
                  className="nd_kpi_card"
                  style={{
                    "--nd-accent": "#0ea5e9",
                    "--nd-accent-soft": "#e0f2fe",
                  }}
                >
                  <div className="nd_kpi_top">
                    <div>
                      <div className="nd_kpi_label">Total Collection</div>
                      <div className="nd_kpi_value">
                        {formatINRCompact(totalCollection)}
                      </div>
                    </div>
                    <div className="nd_kpi_icon_box">
                      <BiRupee />
                    </div>
                  </div>
                  <div className="nd_kpi_footer">
                    <span className="nd_kpi_badge">
                      Avg {formatINRCompact(avgTotalCollection)}/day
                    </span>
                    {avgCollectionPerCustomer > 0 && (
                      <span>
                        {formatINRCompact(avgCollectionPerCustomer)}/cust
                      </span>
                    )}
                  </div>
                </div>

                <div
                  className="nd_kpi_card"
                  style={{
                    "--nd-accent": "#8b5cf6",
                    "--nd-accent-soft": "#ede9fe",
                  }}
                >
                  <div className="nd_kpi_top">
                    <div>
                      <div className="nd_kpi_label">Sale Volume</div>
                      <div className="nd_kpi_value">
                        {formatINRCompact(saleVolume)}
                      </div>
                    </div>
                    <div className="nd_kpi_icon_box">
                      <FaIndianRupeeSign />
                    </div>
                  </div>
                  <div className="nd_kpi_footer">
                    <span className="nd_kpi_badge">
                      {formatCount(saleVolumeCustomerCount)}{" "}
                      {saleVolumeCustomerCount === 1 ? "Customer" : "Customers"}
                    </span>
                    <span>Avg {formatINRCompact(avgSaleVolumePerDay)}/day</span>
                  </div>
                </div>

                <div
                  className="nd_kpi_card"
                  style={{
                    "--nd-accent": "#ef4444",
                    "--nd-accent-soft": "#fee2e2",
                  }}
                >
                  <div className="nd_kpi_top">
                    <div>
                      <div className="nd_kpi_label">Pending Payment</div>
                      <div className="nd_kpi_value">
                        {formatINRCompact(pendingPayment)}
                      </div>
                    </div>
                    <div className="nd_kpi_icon_box">
                      <FiCreditCard />
                    </div>
                  </div>
                  <div className="nd_kpi_footer">
                    <span className="nd_kpi_badge">
                      {saleVolume > 0
                        ? `${((pendingPayment / saleVolume) * 100).toFixed(1)}% of Sale`
                        : "0.0% of Sale"}
                    </span>
                    <span>
                      Avg {formatINRCompact(pendingPayment / totalSelectedDays)}
                      /day
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. Trends & Lead Temperature */}
          {(canViewTrajectory || canViewTemperature) && (
            <div>
              <div className="nd_section_label">
                <span>Sales Velocity &amp; Lead Temperature</span>
                <span className="nd_section_line" />
              </div>
              <Row gutter={[16, 16]}>
                {canViewTrajectory && (
                  <Col xs={24} lg={canViewTemperature ? 15 : 24}>
                    <ChartPanel
                      icon={<FiTrendingUp />}
                      title="Daily Performance Trajectory"
                      avgBadge={activeTrendConfig.avgSummary}
                      subtitle="Dual-scale daily trend showing volume alongside conversions"
                      extra={
                        <div className="nd_segmented">
                          {canPreSales && (
                            <button
                              type="button"
                              className={`nd_seg_btn ${trendMode === "leads" ? "active" : ""}`}
                              onClick={() => setTrendMode("leads")}
                            >
                              Leads vs Joinings
                            </button>
                          )}
                          {canAccounts && (
                            <button
                              type="button"
                              className={`nd_seg_btn ${trendMode === "revenue" ? "active" : ""}`}
                              onClick={() => setTrendMode("revenue")}
                            >
                              Total Collection
                            </button>
                          )}
                        </div>
                      }
                    >
                      {activeTrendConfig.empty ? (
                        <EmptyChartState text="No trend telemetry for selected period" />
                      ) : (
                        <ReactApexChart
                          type="line"
                          height={310}
                          series={activeTrendConfig.series}
                          options={activeTrendConfig.options}
                        />
                      )}
                    </ChartPanel>
                  </Col>
                )}

                {canViewTemperature && (
                  <Col xs={24} lg={canViewTrajectory ? 9 : 24}>
                    <ChartPanel
                      icon={<HiOutlineFire />}
                      title="Lead Temperature &amp; Screening"
                      subtitle="Follow-up disposition & validation health"
                    >
                      {interestMeters.empty ? (
                        <EmptyChartState />
                      ) : (
                        <>
                          <div className="nd_meter_list">
                            {interestMeters.items.map((tier) => (
                              <div className="nd_meter_row" key={tier.label}>
                                <div className="nd_meter_head">
                                  <span className="nd_meter_label">
                                    <span
                                      className="nd_funnel_dot"
                                      style={{ background: tier.color }}
                                    />
                                    {tier.label}
                                  </span>
                                  <span className="nd_meter_value">
                                    {formatCount(tier.value)}{" "}
                                    <span
                                      style={{
                                        color: "#64748b",
                                        fontWeight: 500,
                                        fontSize: 11,
                                      }}
                                    >
                                      ({tier.share}%)
                                    </span>
                                  </span>
                                </div>
                                <div className="nd_meter_track">
                                  <div
                                    className="nd_meter_fill"
                                    style={{
                                      width: `${tier.widthPct}%`,
                                      background: tier.color,
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="nd_chip_grid_3">
                            <div className="nd_stacked_pill">
                              <span className="nd_stacked_pill_label">
                                <span
                                  className="nd_stat_chip_dot"
                                  style={{ background: "#10b981" }}
                                />
                                Validated
                              </span>
                              <span className="nd_stacked_pill_val">
                                {formatCount(
                                  preSales?.valid_lead_actions?.validated || 0,
                                )}
                              </span>
                            </div>
                            <div className="nd_stacked_pill">
                              <span className="nd_stacked_pill_label">
                                <span
                                  className="nd_stat_chip_dot"
                                  style={{ background: "#f59e0b" }}
                                />
                                Screening
                              </span>
                              <span className="nd_stacked_pill_val">
                                {formatCount(
                                  preSales?.valid_lead_actions
                                    ?.need_screening || 0,
                                )}
                              </span>
                            </div>
                            <div className="nd_stacked_pill">
                              <span className="nd_stacked_pill_label">
                                <span
                                  className="nd_stat_chip_dot"
                                  style={{ background: "#ef4444" }}
                                />
                                Junk
                              </span>
                              <span className="nd_stacked_pill_val">
                                {formatCount(
                                  preSales?.valid_lead_actions?.junk || 0,
                                )}
                              </span>
                            </div>
                          </div>
                        </>
                      )}
                    </ChartPanel>
                  </Col>
                )}
              </Row>
            </div>
          )}

          {/* 3. Performance Comparison Charts */}
          <div>
            <div className="nd_section_label">
              <span>Performance Comparison</span>
              <span className="nd_section_line" />
            </div>
            <ChartPanel
              icon={<FiBarChart2 />}
              title={`Performance Comparison — ${comparisonChartConfig.metricMeta.label}`}
              avgBadge={
                !compLoading && !comparisonChartConfig.empty
                  ? comparisonChartConfig.totalText
                  : null
              }
              subtitle="Compare Sale Volume, Leads, Joinings, Collection & Total Collection across time, regions, branches, and users"
              extra={
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <div className="nd_segmented">
                    {COMPARISON_METRICS.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        className={`nd_seg_btn ${compMetric === m.key ? "active" : ""}`}
                        onClick={() => setCompMetric(m.key)}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="nd_segmented">
                    {[
                      { key: "day", label: "Day" },
                      { key: "month", label: "Month" },
                      { key: "year", label: "Year" },
                    ].map((g) => (
                      <button
                        key={g.key}
                        type="button"
                        className={`nd_seg_btn ${compGranularity === g.key ? "active" : ""}`}
                        onClick={() => setCompGranularity(g.key)}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>

                  <div className="nd_segmented">
                    {[
                      { key: "overall", label: "Overall", allowed: true },
                      {
                        key: "region",
                        label: "Region",
                        allowed:
                          canFilterRegion ||
                          hasAllRegionsPermission ||
                          canViewRegionPerf,
                      },
                      {
                        key: "branch",
                        label: "Branch",
                        allowed: canFilterBranch || canViewBranchPerf,
                      },
                      {
                        key: "user",
                        label: "User",
                        allowed:
                          permissions.includes("User-Wise Filtering") ||
                          canViewUserPerf,
                      },
                    ]
                      .filter((c) => c.allowed)
                      .map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          className={`nd_seg_btn ${compCompareBy === c.key ? "active" : ""}`}
                          onClick={() => {
                            if (compCompareBy !== c.key) {
                              setCompCompareBy(c.key);
                              setCompCompareIds([]);
                            }
                          }}
                        >
                          {c.label}
                        </button>
                      ))}
                  </div>

                  {compCompareBy !== "overall" &&
                    (compData?.available_groups || []).length > 0 && (
                      <Select
                        mode="multiple"
                        allowClear
                        maxTagCount="responsive"
                        placeholder={`Compare ${compCompareBy}s...`}
                        value={compCompareIds}
                        onChange={(vals) => setCompCompareIds(vals || [])}
                        style={{ minWidth: 190, maxWidth: 260 }}
                        size="small"
                        options={(compData.available_groups || []).map((g) => ({
                          value: g.id,
                          label: g.name,
                        }))}
                      />
                    )}
                </div>
              }
            >
              {compLoading ? (
                <div style={{ padding: "18px 8px" }}>
                  <Skeleton active paragraph={{ rows: 6 }} />
                </div>
              ) : comparisonChartConfig.empty ? (
                <EmptyChartState text="No comparison data available for the selected filters" />
              ) : (
                <ReactApexChart
                  type="line"
                  height={335}
                  series={comparisonChartConfig.series}
                  options={comparisonChartConfig.options}
                />
              )}
            </ChartPanel>
          </div>

          {/* 4. Region-Wise, Branch-Wise & User-Wise Analytics Charts */}
          {((selectedUserIds.length === 0 &&
            (canViewRegionPerf || canViewBranchPerf)) ||
            canViewUserPerf) && (
            <div>
              <div className="nd_section_label">
                <span>
                  {selectedUserIds.length > 0 ||
                  (!canViewRegionPerf && !canViewBranchPerf)
                    ? "User-Wise Performance Chart"
                    : "Region-Wise, Branch-Wise & User-Wise Performance Charts"}
                </span>
                <span className="nd_section_line" />
              </div>
              <Row gutter={[16, 16]}>
                {selectedUserIds.length === 0 && canViewRegionPerf && (
                  <Col xs={24} lg={canViewBranchPerf ? 10 : 24}>
                    <ChartPanel
                      icon={<FiGlobe />}
                      title="Region-Wise Performance"
                      avgBadge={regionChart.avgText}
                      subtitle="Hub, Chennai & Bangalore across Leads, Joinings & Total Collection"
                      extra={
                        <MetricSwitch
                          value={regionMetric}
                          onChange={setRegionMetric}
                        />
                      }
                    >
                      {regionChart.empty ? (
                        <EmptyChartState />
                      ) : (
                        <>
                          <ReactApexChart
                            type="bar"
                            height={250}
                            series={regionChart.series}
                            options={regionChart.options}
                          />
                          <div className="nd_region_summary_grid">
                            {regionChart.items.map((r) => {
                              const accent =
                                REGION_PALETTE[r.name] || "#475569";
                              return (
                                <div
                                  className="nd_region_card"
                                  key={r.name}
                                  style={{ "--region-accent": accent }}
                                >
                                  <div className="nd_region_card_header">
                                    <span className="nd_region_dot" />
                                    <span
                                      className="nd_region_name"
                                      style={{ color: accent }}
                                    >
                                      {r.name}
                                    </span>
                                  </div>
                                  <div className="nd_region_rows">
                                    <div className="nd_region_row">
                                      <span className="nd_region_row_label">
                                        Leads
                                      </span>
                                      <span className="nd_region_row_val">
                                        {formatCount(r.leads)}
                                      </span>
                                    </div>
                                    <div className="nd_region_row nd_region_row_fu">
                                      <span className="nd_region_row_label">
                                        Follow-ups
                                      </span>
                                      <div className="nd_region_fu_col">
                                        <span className="nd_region_row_val">
                                          <span>
                                            <span style={{ color: "#d97706" }}>
                                              {formatCount(r.followups)}
                                            </span>
                                            <span
                                              style={{
                                                color: "#94a3b8",
                                                fontWeight: 500,
                                              }}
                                            >
                                              /{formatCount(r.totalFollowups)}
                                            </span>
                                          </span>
                                        </span>
                                        <span
                                          className="nd_region_pend_pill"
                                          title={`Pending Follow-ups: ${formatCount(r.followupsPending)}`}
                                        >
                                          Pend:{" "}
                                          {formatCount(r.followupsPending)}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="nd_region_row">
                                      <span className="nd_region_row_label">
                                        Joinings
                                      </span>
                                      <span
                                        className="nd_region_row_val"
                                        style={{ color: "#059669" }}
                                      >
                                        {formatCount(r.admissions)}
                                      </span>
                                    </div>
                                    <div className="nd_region_row nd_region_row_coll">
                                      <span className="nd_region_row_label">
                                        Total Coll.
                                      </span>
                                      <span
                                        className="nd_region_row_val"
                                        style={{ color: "#0284c7" }}
                                      >
                                        {formatINRCompact(r.totalCollection)}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </ChartPanel>
                  </Col>
                )}

                {selectedUserIds.length === 0 && canViewBranchPerf && (
                  <Col xs={24} lg={canViewRegionPerf ? 14 : 24}>
                    <ChartPanel
                      icon={<FiMapPin />}
                      title="Branch-Wise Performance"
                      avgBadge={branchChart.avgText}
                      subtitle="Top branches ranked by Leads, Joinings & Total Collection"
                      extra={
                        <MetricSwitch
                          value={branchMetric}
                          onChange={setBranchMetric}
                        />
                      }
                    >
                      {branchChart.empty ? (
                        <EmptyChartState />
                      ) : (
                        <ReactApexChart
                          type="bar"
                          height={branchChart.height}
                          series={branchChart.series}
                          options={branchChart.options}
                        />
                      )}
                    </ChartPanel>
                  </Col>
                )}

                {canViewUserPerf && (
                  <Col xs={24}>
                    <ChartPanel
                      icon={<FiUserCheck />}
                      title="User-Wise Performance Chart"
                      subtitle={
                        userChart.hasSelected
                          ? "Showing highlighted rank position of selected user(s) among peers"
                          : "Individual executive performance across Leads, Joinings & Total Collection (hover bar for full breakdown)"
                      }
                      extra={
                        <MetricSwitch
                          value={userMetric}
                          onChange={setUserMetric}
                        />
                      }
                    >
                      {userChart.selectedPositions.length > 0 && (
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 8,
                            marginBottom: 12,
                            padding: "8px 12px",
                            borderRadius: 10,
                            background: "#fffbeb",
                            border: "1px solid #fde68a",
                          }}
                        >
                          {userChart.selectedPositions.map((pos) => (
                            <Tag
                              key={pos.user_id}
                              color="gold"
                              style={{
                                margin: 0,
                                fontWeight: 600,
                                fontSize: 12,
                                padding: "2px 10px",
                                borderRadius: 999,
                                color: "#92400e",
                              }}
                            >
                              Rank #{pos.rank} of {userChart.totalActiveCount} •{" "}
                              {pos.user_name} ({pos.user_id}):{" "}
                              {METRIC_THEME[userMetric].isCurrency
                                ? formatINRCompact(pos.activeVal)
                                : formatCount(pos.activeVal)}{" "}
                              {METRIC_THEME[userMetric].label}
                            </Tag>
                          ))}
                        </div>
                      )}
                      {userChart.empty ? (
                        <EmptyChartState />
                      ) : (
                        <>
                          <ReactApexChart
                            type="bar"
                            height={userChart.height}
                            series={userChart.series}
                            options={userChart.options}
                          />
                          {userChart.hasMore && (
                            <div className="nd_show_more_wrap">
                              <button
                                type="button"
                                className="nd_show_more_btn"
                                onClick={() => setShowAllUsers((prev) => !prev)}
                              >
                                {showAllUsers ? (
                                  <>
                                    Show Less <FiChevronUp />
                                  </>
                                ) : (
                                  <>
                                    Show More ({userChart.remainingCount} more){" "}
                                    <FiChevronDown />
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </ChartPanel>
                  </Col>
                )}
              </Row>
            </div>
          )}

          {/* 4. Channel Mix & Collections */}
          {(canViewAcquisition || canViewCollectionsModes) &&
            (() => {
              const chCount =
                (canViewAcquisition ? 1 : 0) +
                (canViewCollectionsModes ? 1 : 0);
              const xlSpan = chCount === 1 ? 24 : 12;
              return (
                <div>
                  <div className="nd_section_label">
                    <span>Channel Mix &amp; Collections</span>
                    <span className="nd_section_line" />
                  </div>
                  <Row gutter={[16, 16]}>
                    {canViewAcquisition && (
                      <Col xs={24} lg={chCount === 1 ? 24 : 12} xl={xlSpan}>
                        <ChartPanel
                          icon={<FiPieChart />}
                          title="Lead Acquisition Mix"
                          subtitle="Share by source channel or web domain"
                          extra={
                            <div className="nd_segmented">
                              <button
                                type="button"
                                className={`nd_seg_btn ${mixMode === "source" ? "active" : ""}`}
                                onClick={() => setMixMode("source")}
                              >
                                Source
                              </button>
                              <button
                                type="button"
                                className={`nd_seg_btn ${mixMode === "domain" ? "active" : ""}`}
                                onClick={() => setMixMode("domain")}
                              >
                                Domain
                              </button>
                            </div>
                          }
                        >
                          <DonutSplitCard
                            chartConfig={acquisitionDonut}
                            emptyText="No lead source breakdown available"
                          />
                        </ChartPanel>
                      </Col>
                    )}

                    {canViewCollectionsModes && (
                      <Col xs={24} lg={chCount === 1 ? 24 : 12} xl={xlSpan}>
                        <ChartPanel
                          icon={<FiCreditCard />}
                          title="Collections &amp; Payment Modes"
                          subtitle="Payment channels & verification status"
                        >
                          <DonutSplitCard
                            chartConfig={paymentDonut}
                            emptyText="No payment transactions recorded"
                          />
                          <div className="nd_chip_grid_3">
                            <div className="nd_stacked_pill">
                              <span
                                className="nd_stacked_pill_label"
                                style={{ color: "#059669" }}
                              >
                                <span
                                  className="nd_stat_chip_dot"
                                  style={{ background: "#10b981" }}
                                />
                                Verified
                              </span>
                              <span className="nd_stacked_pill_val">
                                {formatINRCompact(accounts?.verified || 0)}
                              </span>
                            </div>
                            <div className="nd_stacked_pill">
                              <span
                                className="nd_stacked_pill_label"
                                style={{ color: "#d97706" }}
                              >
                                <span
                                  className="nd_stat_chip_dot"
                                  style={{ background: "#f59e0b" }}
                                />
                                Verify Req
                              </span>
                              <span className="nd_stacked_pill_val">
                                {formatINRCompact(
                                  accounts?.need_to_verify || 0,
                                )}
                              </span>
                            </div>
                            <div className="nd_stacked_pill">
                              <span
                                className="nd_stacked_pill_label"
                                style={{ color: "#dc2626" }}
                              >
                                <span
                                  className="nd_stat_chip_dot"
                                  style={{ background: "#ef4444" }}
                                />
                                Pending
                              </span>
                              <span className="nd_stacked_pill_val">
                                {formatINRCompact(pendingPayment)}
                              </span>
                            </div>
                          </div>
                        </ChartPanel>
                      </Col>
                    )}
                  </Row>
                </div>
              );
            })()}

          {/* 5. Top Courses, Post-Sales Journey & Operations Health */}
          {(canViewCourses ||
            canViewPostSalesLifecycle ||
            canViewTicketsCard ||
            canViewTrainerPayCard ||
            canViewServerCard) &&
            (() => {
              const opsCount =
                (canViewTicketsCard ? 1 : 0) +
                (canViewTrainerPayCard ? 1 : 0) +
                (canViewServerCard ? 1 : 0);
              const opsMdSpan = opsCount === 1 ? 24 : opsCount === 2 ? 12 : 8;
              return (
                <div>
                  <div className="nd_section_label">
                    <span>Courses, Post-Sales Lifecycle &amp; Operations</span>
                    <span className="nd_section_line" />
                  </div>
                  <Row gutter={[16, 16]}>
                    {canViewCourses && (
                      <Col xs={24} lg={canViewPostSalesLifecycle ? 11 : 24}>
                        <ChartPanel
                          icon={<FiAward />}
                          title="Top Enrolled Courses"
                          subtitle="Most popular programs by student enrollments"
                          extra={
                            <div className="nd_segmented">
                              <button
                                type="button"
                                className={`nd_seg_btn ${courseMode === "overall" ? "active" : ""}`}
                                onClick={() => setCourseMode("overall")}
                              >
                                Filtered
                              </button>
                              <button
                                type="button"
                                className={`nd_seg_btn ${courseMode === "corporate" ? "active" : ""}`}
                                onClick={() => setCourseMode("corporate")}
                              >
                                Overall Top
                              </button>
                            </div>
                          }
                        >
                          {topCoursesList.length === 0 ? (
                            <EmptyChartState />
                          ) : (
                            <div className="nd_meter_list" style={{ gap: 12 }}>
                              {topCoursesList.map((course) => (
                                <div className="nd_meter_row" key={course.name}>
                                  <div className="nd_meter_head">
                                    <span
                                      className="nd_meter_label"
                                      title={course.name}
                                    >
                                      <span
                                        style={{
                                          display: "inline-flex",
                                          alignItems: "center",
                                          justifyContent: "center",
                                          width: 20,
                                          height: 20,
                                          borderRadius: 6,
                                          background:
                                            course.rank <= 3
                                              ? "#eef2ff"
                                              : "#f1f5f9",
                                          color:
                                            course.rank <= 3
                                              ? "#4f46e5"
                                              : "#64748b",
                                          fontSize: 11,
                                          fontWeight: 700,
                                          flexShrink: 0,
                                        }}
                                      >
                                        {course.rank}
                                      </span>
                                      <span
                                        style={{
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          whiteSpace: "nowrap",
                                        }}
                                      >
                                        {course.name}
                                      </span>
                                    </span>
                                    <span className="nd_meter_value">
                                      {formatCount(course.count)} students
                                    </span>
                                  </div>
                                  <div className="nd_meter_track">
                                    <div
                                      className="nd_meter_fill"
                                      style={{
                                        width: `${course.widthPct}%`,
                                        background:
                                          courseMode === "corporate"
                                            ? "linear-gradient(90deg, #0284c7, #38bdf8)"
                                            : "linear-gradient(90deg, #4f46e5, #818cf8)",
                                      }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </ChartPanel>
                      </Col>
                    )}

                    {canViewPostSalesLifecycle && (
                      <Col xs={24} lg={canViewCourses ? 13 : 24}>
                        <ChartPanel
                          icon={<FiActivity />}
                          title="Post-Sales RA &amp; HR Updation Lifecycle"
                          subtitle="All 11 RA milestones and HR trainer allocations"
                          extra={
                            <div
                              style={{
                                display: "flex",
                                gap: 6,
                                flexWrap: "wrap",
                              }}
                            >
                              <Tag
                                color="blue"
                                style={{ margin: 0, fontWeight: 600 }}
                              >
                                RA: {formatCount(raTotalActions)}
                              </Tag>
                              <Tag
                                color="green"
                                style={{ margin: 0, fontWeight: 600 }}
                              >
                                HR: {formatCount(hrTotalActions)}
                              </Tag>
                            </div>
                          }
                        >
                          {postSalesLifecycleChart.empty ? (
                            <EmptyChartState />
                          ) : (
                            <ReactApexChart
                              type="bar"
                              height={450}
                              series={postSalesLifecycleChart.series}
                              options={postSalesLifecycleChart.options}
                            />
                          )}
                        </ChartPanel>
                      </Col>
                    )}

                    {opsCount > 0 && (
                      <Col xs={24}>
                        <Row gutter={[16, 16]}>
                          {canViewTicketsCard && (
                            <Col xs={24} md={opsMdSpan}>
                              <div className="nd_panel" style={{ padding: 16 }}>
                                <div className="nd_ops_head">
                                  <span className="nd_ops_title">
                                    <IoTicketOutline
                                      color="#4f46e5"
                                      size={17}
                                    />{" "}
                                    Support Tickets
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 700,
                                      color: "#4f46e5",
                                    }}
                                  >
                                    {formatCount(ticketTotal)} total
                                  </span>
                                </div>
                                {activeTicketStatusBar.length > 0 && (
                                  <div className="nd_stacked_bar">
                                    {activeTicketStatusBar.map((seg) => (
                                      <Tooltip
                                        key={seg.label}
                                        title={`${seg.label}: ${formatCount(seg.count)}`}
                                      >
                                        <div
                                          className="nd_stacked_seg"
                                          style={{
                                            width: `${(seg.count / Math.max(1, ticketTotal)) * 100}%`,
                                            background: seg.color,
                                          }}
                                        />
                                      </Tooltip>
                                    ))}
                                  </div>
                                )}
                                <div className="nd_ops_metric_row">
                                  <div className="nd_ops_cell">
                                    <div className="nd_ops_cell_label">
                                      Closed
                                    </div>
                                    <div
                                      className="nd_ops_cell_val"
                                      style={{ color: "#059669" }}
                                    >
                                      {formatCount(ticketClosed)}
                                    </div>
                                  </div>
                                  <div className="nd_ops_cell">
                                    <div className="nd_ops_cell_label">
                                      Stu / Trn
                                    </div>
                                    <div className="nd_ops_cell_val">
                                      {formatCount(
                                        ticketRow.student_counts || 0,
                                      )}{" "}
                                      /{" "}
                                      {formatCount(
                                        ticketRow.trainer_counts || 0,
                                      )}
                                    </div>
                                  </div>
                                  <div className="nd_ops_cell">
                                    <div className="nd_ops_cell_label">
                                      Overdue
                                    </div>
                                    <div
                                      className="nd_ops_cell_val"
                                      style={{
                                        color:
                                          ticketOverdue > 0
                                            ? "#dc2626"
                                            : "#0f172a",
                                      }}
                                    >
                                      {formatCount(ticketOverdue)}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </Col>
                          )}

                          {canViewTrainerPayCard && (
                            <Col xs={24} md={opsMdSpan}>
                              <div className="nd_panel" style={{ padding: 16 }}>
                                <div className="nd_ops_head">
                                  <span className="nd_ops_title">
                                    <FaChalkboardTeacher
                                      color="#0ea5e9"
                                      size={16}
                                    />{" "}
                                    Trainer Payouts
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 700,
                                      color: "#0284c7",
                                    }}
                                  >
                                    {trainerPay?.class_mode_percentage ?? 0}%
                                    On-Time
                                  </span>
                                </div>
                                <div className="nd_ops_metric_row">
                                  <div className="nd_ops_cell">
                                    <div className="nd_ops_cell_label">
                                      Paid Amount
                                    </div>
                                    <div
                                      className="nd_ops_cell_val"
                                      style={{ color: "#059669" }}
                                    >
                                      {formatINRCompact(
                                        trainerPay?.by_paid_amount ??
                                          trainerPay?.paid_amount ??
                                          0,
                                      )}
                                    </div>
                                  </div>
                                  <div className="nd_ops_cell">
                                    <div className="nd_ops_cell_label">
                                      Pending Bal.
                                    </div>
                                    <div
                                      className="nd_ops_cell_val"
                                      style={{ color: "#d97706" }}
                                    >
                                      {formatINRCompact(
                                        trainerPay?.balance_amount ?? 0,
                                      )}
                                    </div>
                                  </div>
                                  <div className="nd_ops_cell">
                                    <div className="nd_ops_cell_label">
                                      Trainers Paid
                                    </div>
                                    <div className="nd_ops_cell_val">
                                      {formatCount(
                                        trainerPay?.trainer_paid_count ??
                                          trainerPay?.paid_total_trainer_count ??
                                          0,
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </Col>
                          )}

                          {canViewServerCard && (
                            <Col xs={24} md={opsMdSpan}>
                              <div className="nd_panel" style={{ padding: 16 }}>
                                <div className="nd_ops_head">
                                  <span className="nd_ops_title">
                                    <FiServer color="#8b5cf6" size={16} />{" "}
                                    Server Fulfillment
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 700,
                                      color: "#7c3aed",
                                    }}
                                  >
                                    {formatCount(
                                      server?.all_server_trans_counts ?? 0,
                                    )}{" "}
                                    requests
                                  </span>
                                </div>
                                <div className="nd_ops_metric_row">
                                  <div className="nd_ops_cell">
                                    <div className="nd_ops_cell_label">
                                      Server Value
                                    </div>
                                    <div className="nd_ops_cell_val">
                                      {formatINRCompact(
                                        server?.all_server_trans_amount ?? 0,
                                      )}
                                    </div>
                                  </div>
                                  <div className="nd_ops_cell">
                                    <div className="nd_ops_cell_label">
                                      Purchased
                                    </div>
                                    <div
                                      className="nd_ops_cell_val"
                                      style={{ color: "#0284c7" }}
                                    >
                                      {formatINRCompact(
                                        server?.purchased_server_trans_amount ??
                                          0,
                                      )}
                                    </div>
                                  </div>
                                  <div className="nd_ops_cell">
                                    <div className="nd_ops_cell_label">
                                      Issued
                                    </div>
                                    <div
                                      className="nd_ops_cell_val"
                                      style={{ color: "#059669" }}
                                    >
                                      {formatCount(
                                        server?.issude_server_trans_counts ?? 0,
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </Col>
                          )}
                        </Row>
                      </Col>
                    )}
                  </Row>
                </div>
              );
            })()}

          {/* 6. Top Sales & Admission Executives Leaderboard */}
          {canViewExecutivesTable && (
            <div>
              <div className="nd_section_label">
                <span>Team Performance Leaderboard</span>
                <span className="nd_section_line" />
              </div>
              <ChartPanel
                icon={<FiAward />}
                title="Top Sales &amp; Admission Executives"
                subtitle="Cross-metric ranking with Total Leads, Admissions, Conversion %, Total Collection, Sale Volume &amp; Collection"
                extra={
                  <Input
                    allowClear
                    prefix={<FiSearch color="#94a3b8" />}
                    placeholder="Search executive, ID or branch..."
                    value={leaderboardSearch}
                    onChange={(e) => {
                      setLeaderboardSearch(e.target.value);
                      setLeaderboardPagination((prev) => ({
                        ...prev,
                        page: 1,
                      }));
                    }}
                    style={{ width: 250, borderRadius: 9 }}
                  />
                }
              >
                <div className="nd_table_wrap">
                  <CommonTable
                    scroll={{ x: 1050 }}
                    columns={leaderboardColumns}
                    dataSource={leaderboardRows}
                    dataPerPage={leaderboardPagination.limit}
                    bordered="false"
                    checkBox="false"
                    size="small"
                    rowKey="key"
                    sticky={false}
                    page_number={leaderboardPagination.page}
                    limit={leaderboardPagination.limit}
                    totalPageNumber={leaderboardRows.length}
                    onPaginationChange={({ page, limit }) => {
                      setLeaderboardPagination({ page, limit });
                    }}
                  />
                </div>
              </ChartPanel>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
