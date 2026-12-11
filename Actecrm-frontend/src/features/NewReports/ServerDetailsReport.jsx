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
  FiTrendingUp,
  FiCheckCircle,
  FiMapPin,
} from "react-icons/fi";
import { FaIndianRupeeSign } from "react-icons/fa6";
import {
  HiOutlineServerStack,
  HiOutlineBookOpen,
  HiOutlineSparkles,
} from "react-icons/hi2";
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
  getServerDetailsReportsCounts,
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
  return Number.isFinite(num) ? num : 0;
};

const toSafeCount = (val) => {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num) : 0;
};

const SERVER_MATRIX_METRICS = [
  {
    key: "all_server_trans_amount",
    label: "Valuation Amount",
    color: "#d97706",
    isAmount: true,
  },
  {
    key: "purchased_server_trans_amount",
    label: "Purchased Amount",
    color: "#0284c7",
    isAmount: true,
  },
  {
    key: "issude_server_trans_counts",
    label: "Servers Issued",
    color: "#059669",
    isAmount: false,
  },
];

const formatMetricValue = (val, metricCfg) =>
  metricCfg?.isAmount ? formatINR(val) : formatCount(val);

const sortByMetricDesc = (
  rows,
  metricKey,
  tieBreakerKey = "all_server_trans_counts",
) =>
  [...(rows || [])].sort(
    (a, b) =>
      (b[metricKey] || 0) - (a[metricKey] || 0) ||
      (b[tieBreakerKey] || 0) - (a[tieBreakerKey] || 0),
  );

const EMPTY_MATRIX_CELL = (
  <span style={{ color: "#cbd5e1", fontSize: "12px" }}>–</span>
);

const getRoleBasedRegionConfig = () => {
  try {
    const raw = localStorage.getItem("loginUserDetails");
    if (!raw) return { regionId: null, disabled: false };
    const user = JSON.parse(raw);
    const userId = String(user?.user_id || "").toUpperCase();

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

function ServerDetailsSkeleton() {
  return (
    <div className="presales_skeleton_wrapper">
      <Row gutter={[16, 16]} style={{ marginBottom: 18 }}>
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
                    style={{ width: 120, height: 28, marginTop: 4 }}
                  />
                </div>
                <Skeleton.Avatar
                  active
                  size={38}
                  shape="square"
                  style={{ borderRadius: 10 }}
                />
              </div>
              <Skeleton.Input
                active
                size="small"
                style={{ width: 140, height: 14, marginTop: 12 }}
              />
            </div>
          </Col>
        ))}
      </Row>
      <div className="accounts_details_ledger_card">
        <div style={{ padding: 20 }}>
          <Skeleton active paragraph={{ rows: 7 }} />
        </div>
      </div>
    </div>
  );
}

/**
 * Floating Matrix Cell Tooltip rendered via portal
 */
const MatrixHoverTooltip = forwardRef(function MatrixHoverTooltip(
  { isMonthWise },
  ref,
) {
  const [tip, setTip] = useState(null);

  useImperativeHandle(
    ref,
    () => ({
      show: (payload, anchorEl) => {
        if (!anchorEl) return;
        const rect = anchorEl.getBoundingClientRect();
        const tooltipWidth = 250;
        const tooltipHeight = 165;
        const left = Math.min(
          window.innerWidth - tooltipWidth - 12,
          Math.max(12, rect.left + rect.width / 2 - tooltipWidth / 2),
        );
        const top =
          rect.top > tooltipHeight + 16
            ? rect.top - tooltipHeight - 10
            : Math.min(
                window.innerHeight - tooltipHeight - 12,
                rect.bottom + 10,
              );
        setTip({ ...payload, left, top, width: tooltipWidth });
      },
      hide: () => setTip(null),
    }),
    [],
  );

  useEffect(() => {
    if (!tip) return;
    const close = () => setTip(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [tip]);

  if (!tip) return null;

  return createPortal(
    <div
      className="accounts_matrix_tooltip"
      style={{
        position: "fixed",
        left: tip.left,
        top: tip.top,
        width: tip.width,
        background: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: 12,
        boxShadow:
          "0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06)",
        padding: "12px 14px",
        zIndex: 99999,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontSize: "12.5px",
          fontWeight: 700,
          color: "#0f172a",
          marginBottom: 2,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {tip.entityName}
      </div>
      <div
        style={{
          fontSize: "11px",
          fontWeight: 600,
          color: "#4f46e5",
          marginBottom: 8,
          paddingBottom: 6,
          borderBottom: "1px solid #f1f5f9",
        }}
      >
        {tip.displayDate}
        {tip.weekday ? ` (${tip.weekday})` : ""}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "12px",
          }}
        >
          <span style={{ color: "#64748b" }}>{tip.primaryLabel}:</span>
          <strong style={{ color: "#4f46e5" }}>{tip.primaryDisplay}</strong>
        </div>
        {tip.secondaryLabel && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "12px",
            }}
          >
            <span style={{ color: "#64748b" }}>{tip.secondaryLabel}:</span>
            <strong style={{ color: "#0284c7" }}>{tip.secondaryDisplay}</strong>
          </div>
        )}
        {tip.tertiaryLabel && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "12px",
            }}
          >
            <span style={{ color: "#64748b" }}>{tip.tertiaryLabel}:</span>
            <strong style={{ color: "#059669" }}>{tip.tertiaryDisplay}</strong>
          </div>
        )}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "11.5px",
            marginTop: 4,
            paddingTop: 5,
            borderTop: "1px dashed #e2e8f0",
          }}
        >
          <span style={{ color: "#64748b" }}>
            {isMonthWise ? "Total Months Valuation" : "Range Total"}:
          </span>
          <strong style={{ color: "#0f172a" }}>{tip.rangeTotalDisplay}</strong>
        </div>
      </div>
    </div>,
    document.body,
  );
});

const chunkArray = (arr, size) => {
  const out = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out.length > 0 ? out : [[]];
};

const groupDatesSundayToSaturday = (datesList = [], maxCols = 7) => {
  if (!Array.isArray(datesList) || datesList.length === 0) return [];
  const groups = [];
  let currentGroup = [];

  datesList.forEach((d) => {
    const strictDate = moment(d.date, "YYYY-MM-DD", true);
    if (
      currentGroup.length > 0 &&
      ((strictDate.isValid() && strictDate.day() === 0) ||
        currentGroup.length >= maxCols)
    ) {
      groups.push(currentGroup);
      currentGroup = [];
    }
    currentGroup.push(d);
  });
  if (currentGroup.length > 0) groups.push(currentGroup);
  return groups;
};

export default function ServerDetailsReport({
  onBack,
  onSwitchTab,
  summaryStartAndEndDate,
  initialRegionId = null,
  initialBranchId = null,
}) {
  const reduxRegions = useSelector((state) => state.globalregionslist);
  const regionOptions = useMemo(
    () =>
      (reduxRegions || []).map((r) => ({
        id: r.id || r.region_id,
        name: r.name || r.region_name || r.region,
      })),
    [reduxRegions],
  );

  const roleRegionConfig = useMemo(() => getRoleBasedRegionConfig(), []);

  const [selectedDates, setSelectedDates] = useState(() =>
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

  const [activeSubTab, setActiveSubTab] = useState("daily"); // "daily" | "branches" | "courses"
  const [uiSubTab, setUiSubTab] = useState("daily");
  const [branchViewMode, setBranchViewMode] = useState("grouped"); // "grouped" | "datewise"
  const [uiBranchViewMode, setUiBranchViewMode] = useState("grouped");
  const [courseViewMode, setCourseViewMode] = useState("grouped");
  const [uiCourseViewMode, setUiCourseViewMode] = useState("grouped");
  const [courseSourceFilter, setCourseSourceFilter] =
    useState("course_reports"); // "course_reports" | "company"
  const [matrixMetric, setMatrixMetric] = useState("all_server_trans_amount");
  const [uiMatrixMetric, setUiMatrixMetric] = useState(
    "all_server_trans_amount",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isViewPending, startViewTransition] = useTransition();

  const [dailyPagination, setDailyPagination] = useState({
    page: 1,
    limit: 15,
  });
  const [branchPagination, setBranchPagination] = useState({
    page: 1,
    limit: 15,
  });
  const [coursePagination, setCoursePagination] = useState({
    page: 1,
    limit: 15,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const [rawDateWiseReports, setRawDateWiseReports] = useState([]);
  const [rawOverallReport, setRawOverallReport] = useState(null);

  const pdfTemplateRef = useRef(null);
  const matrixTooltipRef = useRef(null);

  const getBranchesData = useCallback(async (regionId) => {
    if (!regionId) {
      setFilterBranchOptions([]);
      return;
    }
    try {
      const response = await getBranches({ region_id: regionId });
      const raw = response?.data?.result || response?.data?.data || [];
      const formatted = raw.map((b) => ({
        id: b.id || b.branch_id,
        name: b.name || b.branch_name,
      }));
      if (regionId == 1 || regionId == 2) {
        setFilterBranchOptions([
          ...formatted.filter((b) => b.name !== "Online"),
          ...formatted.filter((b) => b.name === "Online"),
        ]);
      } else {
        setFilterBranchOptions(formatted);
      }
    } catch (error) {
      console.error("Branches fetch error:", error);
      setFilterBranchOptions([]);
    }
  }, []);

  const fetchDetailsData = useCallback(
    async (overrides = {}) => {
      setIsLoading(true);
      matrixTooltipRef.current?.hide();

      const nextType =
        overrides.dateType !== undefined ? overrides.dateType : dateType;
      const startD =
        overrides.startDate !== undefined
          ? overrides.startDate
          : selectedDates?.[0];
      const endD =
        overrides.endDate !== undefined
          ? overrides.endDate
          : selectedDates?.[1];
      const regId =
        overrides.regionId !== undefined
          ? overrides.regionId
          : selectedRegionId;
      const brId =
        overrides.branchId !== undefined
          ? overrides.branchId
          : selectedBranchId;

      const sStr = startD ? moment(startD).format("YYYY-MM-DD") : undefined;
      const eStr = endD ? moment(endD).format("YYYY-MM-DD") : undefined;

      if (!sStr || !eStr) {
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      const payload = {
        date_type: nextType === "month" ? "month" : "day",
        start_date: sStr,
        end_date: eStr,
        ...(regId && { region_id: regId }),
        ...(brId && { branch_id: brId }),
      };

      try {
        const response = await getServerDetailsReportsCounts(payload);
        const root =
          response?.data?.data ||
          response?.data?.result ||
          response?.data ||
          {};

        const periodRows =
          nextType === "month"
            ? root?.month_wise_reports || root?.date_wise_reports || []
            : root?.date_wise_reports || root?.month_wise_reports || [];

        setRawDateWiseReports(Array.isArray(periodRows) ? periodRows : []);
        setRawOverallReport(root?.overall_report || null);
        setDailyPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
        setBranchPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
        setCoursePagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
      } catch (error) {
        console.error("getServerDetailsReportsCounts error:", error);
        CommonMessage("error", "Failed to load Server Detailed Report");
        setRawDateWiseReports([]);
        setRawOverallReport(null);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [dateType, selectedDates, selectedRegionId, selectedBranchId],
  );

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    setCourseSourceFilter("course_reports");
    setDailyPagination((prev) => ({ ...prev, page: 1 }));
    setBranchPagination((prev) => ({ ...prev, page: 1 }));
    setCoursePagination((prev) => ({ ...prev, page: 1 }));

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
    setBranchPagination((prev) => ({ ...prev, page: 1 }));
    setCoursePagination((prev) => ({ ...prev, page: 1 }));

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
    matrixTooltipRef.current?.hide();
    setUiSubTab(nextTab);
    startViewTransition(() => setActiveSubTab(nextTab));
  };

  const handleMatrixMetricChange = (nextMetric) => {
    if (nextMetric === uiMatrixMetric && nextMetric === matrixMetric) return;
    matrixTooltipRef.current?.hide();
    setUiMatrixMetric(nextMetric);
    startViewTransition(() => setMatrixMetric(nextMetric));
  };

  const handleBranchViewModeChange = (mode) => {
    matrixTooltipRef.current?.hide();
    setUiBranchViewMode(mode);
    startViewTransition(() => setBranchViewMode(mode));
  };

  const handleCourseViewModeChange = (mode) => {
    matrixTooltipRef.current?.hide();
    setUiCourseViewMode(mode);
    startViewTransition(() => setCourseViewMode(mode));
  };

  // ---------------------------------------------------------------------------
  // Parse API response into normalized ledgers, branch breakdown & course matrices
  // ---------------------------------------------------------------------------
  const parsedData = useMemo(() => {
    const dailySummary = [];
    const branchesMap = {};
    const filteredCoursesMap = {};
    const companyCoursesMap = {};

    const sumTotals = {
      all_server_trans_counts: 0,
      all_customers: 0,
      all_server_trans_amount: 0,
      purchased_server_trans_amount: 0,
      issude_server_trans_counts: 0,
    };

    const activeRegFilter =
      selectedRegionId !== null &&
      selectedRegionId !== undefined &&
      String(selectedRegionId).trim() !== ""
        ? String(selectedRegionId).trim()
        : "";
    const activeBranchFilter =
      selectedBranchId !== null &&
      selectedBranchId !== undefined &&
      String(selectedBranchId).trim() !== ""
        ? String(selectedBranchId).trim()
        : "";

    const accumulateCourses = (rawList = [], targetMap, periodKey) => {
      (Array.isArray(rawList) ? rawList : []).forEach((c) => {
        const cKey = String(c.course_id || c.course_name || "").trim();
        if (!cKey) return;
        if (!targetMap[cKey]) {
          targetMap[cKey] = {
            key: cKey,
            course_id: c.course_id || cKey,
            course_name: c.course_name || "Practice Server Course",
            trans_count: 0,
            raised_amount: 0,
            purchased_amount: 0,
            issued_count: 0,
            all_server_trans_counts: 0,
            all_server_trans_amount: 0,
            purchased_server_trans_amount: 0,
            pending_procurement_amount: 0,
            issude_server_trans_counts: 0,
            dailyMap: {},
          };
        }
        const tCnt = toSafeCount(
          c.serverTrans_counts ??
            c.all_server_trans_counts ??
            c.server_trans_counts,
        );
        const rAmt = toSafeAmount(c.all_server_trans_amount);
        const pAmt = toSafeAmount(c.purchased_server_trans_amount);
        const pendAmt = Math.max(0, rAmt - pAmt);
        const iCnt = toSafeCount(
          c.issude_server_trans_counts ?? c.issued_server_trans_counts,
        );

        targetMap[cKey].trans_count += tCnt;
        targetMap[cKey].raised_amount += rAmt;
        targetMap[cKey].purchased_amount += pAmt;
        targetMap[cKey].issued_count += iCnt;
        targetMap[cKey].all_server_trans_counts += tCnt;
        targetMap[cKey].all_server_trans_amount += rAmt;
        targetMap[cKey].purchased_server_trans_amount += pAmt;
        targetMap[cKey].pending_procurement_amount = Math.max(
          0,
          targetMap[cKey].all_server_trans_amount -
            targetMap[cKey].purchased_server_trans_amount,
        );
        targetMap[cKey].issude_server_trans_counts += iCnt;

        if (!targetMap[cKey].dailyMap[periodKey]) {
          targetMap[cKey].dailyMap[periodKey] = {
            trans_count: 0,
            raised_amount: 0,
            purchased_amount: 0,
            issued_count: 0,
            all_server_trans_counts: 0,
            all_server_trans_amount: 0,
            purchased_server_trans_amount: 0,
            pending_procurement_amount: 0,
            issude_server_trans_counts: 0,
          };
        }
        const cell = targetMap[cKey].dailyMap[periodKey];
        cell.trans_count += tCnt;
        cell.raised_amount += rAmt;
        cell.purchased_amount += pAmt;
        cell.issued_count += iCnt;
        cell.all_server_trans_counts += tCnt;
        cell.all_server_trans_amount += rAmt;
        cell.purchased_server_trans_amount += pAmt;
        cell.pending_procurement_amount += pendAmt;
        cell.issude_server_trans_counts += iCnt;
      });
    };

    (rawDateWiseReports || []).forEach((day, dayIdx) => {
      const periodMeta = getReportPeriodMeta(day, dayIdx);
      const periodKey = periodMeta.key;

      const dayRegions = [];
      (Array.isArray(day?.server_region_reports)
        ? day.server_region_reports
        : []
      ).forEach((reg, rIdx) => {
        if (
          activeRegFilter &&
          String(reg.region_id) !== activeRegFilter &&
          String(reg.region_name || "").toLowerCase() !==
            activeRegFilter.toLowerCase()
        ) {
          return;
        }
        const regName = reg.region_name || reg.region || `Region ${rIdx + 1}`;
        const branchesList = Array.isArray(reg.branches) ? reg.branches : [];
        const matchedBranches = [];

        branchesList.forEach((br, bIdx) => {
          if (
            activeBranchFilter &&
            String(br.branch_id || br.id) !== activeBranchFilter
          ) {
            return;
          }
          const bKey = String(
            br.branch_id || `${regName}-${br.branch_name || bIdx}`,
          );
          const brName = br.branch_name || br.name || `Branch ${bIdx + 1}`;
          const brTrans = toSafeCount(
            br.all_server_trans_counts ??
              br.serverTrans_counts ??
              br.server_trans_counts,
          );
          const brCust = toSafeCount(br.all_customers);
          const brRaised = toSafeAmount(br.all_server_trans_amount);
          const brPurch = toSafeAmount(br.purchased_server_trans_amount);
          const brIssued = toSafeCount(
            br.issude_server_trans_counts ?? br.issued_server_trans_counts,
          );

          matchedBranches.push({
            branch_id: br.branch_id || bKey,
            branch_name: brName,
            region_name: regName,
            all_server_trans_counts: brTrans,
            all_customers: brCust,
            all_server_trans_amount: brRaised,
            purchased_server_trans_amount: brPurch,
            issude_server_trans_counts: brIssued,
          });

          if (!branchesMap[bKey]) {
            branchesMap[bKey] = {
              key: bKey,
              branch_id: br.branch_id || bKey,
              branch_name: brName,
              region_name: regName,
              all_server_trans_counts: 0,
              all_customers: 0,
              all_server_trans_amount: 0,
              purchased_server_trans_amount: 0,
              pending_procurement_amount: 0,
              issude_server_trans_counts: 0,
              dailyMap: {},
              dailyHistory: [],
            };
          }

          branchesMap[bKey].all_server_trans_counts += brTrans;
          branchesMap[bKey].all_customers += brCust;
          branchesMap[bKey].all_server_trans_amount += brRaised;
          branchesMap[bKey].purchased_server_trans_amount += brPurch;
          branchesMap[bKey].pending_procurement_amount = Math.max(
            0,
            branchesMap[bKey].all_server_trans_amount -
              branchesMap[bKey].purchased_server_trans_amount,
          );
          branchesMap[bKey].issude_server_trans_counts += brIssued;

          const nextBrVal =
            (branchesMap[bKey].dailyMap[periodKey]?.all_server_trans_amount ||
              0) + brRaised;
          const nextBrPurch =
            (branchesMap[bKey].dailyMap[periodKey]
              ?.purchased_server_trans_amount || 0) + brPurch;
          branchesMap[bKey].dailyMap[periodKey] = {
            all_server_trans_counts:
              (branchesMap[bKey].dailyMap[periodKey]?.all_server_trans_counts ||
                0) + brTrans,
            all_customers:
              (branchesMap[bKey].dailyMap[periodKey]?.all_customers || 0) +
              brCust,
            all_server_trans_amount: nextBrVal,
            purchased_server_trans_amount: nextBrPurch,
            pending_procurement_amount: Math.max(0, nextBrVal - nextBrPurch),
            issude_server_trans_counts:
              (branchesMap[bKey].dailyMap[periodKey]
                ?.issude_server_trans_counts || 0) + brIssued,
          };

          branchesMap[bKey].dailyHistory.push({
            key: periodKey,
            displayDate: periodMeta.displayDate,
            weekday: periodMeta.weekday,
            all_server_trans_counts: brTrans,
            all_customers: brCust,
            all_server_trans_amount: brRaised,
            purchased_server_trans_amount: brPurch,
            issude_server_trans_counts: brIssued,
          });
        });

        dayRegions.push({
          region_id: reg.region_id || rIdx,
          region_name: regName,
          all_server_trans_counts: toSafeCount(reg.all_server_trans_counts),
          all_customers: toSafeCount(reg.all_customers),
          all_server_trans_amount: toSafeAmount(reg.all_server_trans_amount),
          purchased_server_trans_amount: toSafeAmount(
            reg.purchased_server_trans_amount,
          ),
          issude_server_trans_counts: toSafeCount(
            reg.issude_server_trans_counts ?? reg.issued_server_trans_counts,
          ),
          branches: matchedBranches,
        });
      });

      const dayCourses = Array.isArray(day?.course_reports)
        ? day.course_reports
        : [];
      const dayCompanyCourses = Array.isArray(
        day?.companies_top_10_courses_server,
      )
        ? day.companies_top_10_courses_server
        : [];

      accumulateCourses(dayCourses, filteredCoursesMap, periodKey);
      accumulateCourses(dayCompanyCourses, companyCoursesMap, periodKey);

      const valAmt = toSafeAmount(day?.all_server_trans_amount);
      const purchAmt = toSafeAmount(day?.purchased_server_trans_amount);
      const transCnt = toSafeCount(day?.all_server_trans_counts);
      const issuedCnt = toSafeCount(
        day?.issude_server_trans_counts ?? day?.issued_server_trans_counts,
      );
      const custCnt = toSafeCount(day?.all_customers);

      const row = {
        key: periodKey,
        date: periodMeta.sortKey,
        displayDate: periodMeta.displayDate,
        shortDate: periodMeta.shortDate,
        weekday: periodMeta.weekday,
        all_server_trans_counts: transCnt,
        all_customers: custCnt,
        all_server_trans_amount: valAmt,
        purchased_server_trans_amount: purchAmt,
        pending_procurement_amount: Math.max(0, valAmt - purchAmt),
        issude_server_trans_counts: issuedCnt,
        issuance_rate:
          transCnt > 0 ? Number(((issuedCnt / transCnt) * 100).toFixed(1)) : 0,
        server_region_reports: dayRegions,
        course_reports: dayCourses,
      };

      sumTotals.all_server_trans_counts += transCnt;
      sumTotals.all_customers += custCnt;
      sumTotals.all_server_trans_amount += valAmt;
      sumTotals.purchased_server_trans_amount += purchAmt;
      sumTotals.issude_server_trans_counts += issuedCnt;

      dailySummary.push(row);
    });

    const ov = rawOverallReport || {};
    const hasOverall = Object.keys(ov).length > 0;
    const totalTrans = hasOverall
      ? toSafeCount(ov.all_server_trans_counts)
      : sumTotals.all_server_trans_counts;
    const totalCust = hasOverall
      ? toSafeCount(ov.all_customers)
      : sumTotals.all_customers;
    const totalValuation = hasOverall
      ? toSafeAmount(ov.all_server_trans_amount)
      : sumTotals.all_server_trans_amount;
    const totalPurchased = hasOverall
      ? toSafeAmount(ov.purchased_server_trans_amount)
      : sumTotals.purchased_server_trans_amount;
    const totalIssued = hasOverall
      ? toSafeCount(
          ov.issude_server_trans_counts ?? ov.issued_server_trans_counts,
        )
      : sumTotals.issude_server_trans_counts;

    const allBranches = Object.values(branchesMap).sort(
      (a, b) =>
        b.all_server_trans_amount - a.all_server_trans_amount ||
        b.all_server_trans_counts - a.all_server_trans_counts,
    );

    const sortCourses = (mapObj, limit = null) => {
      const sorted = Object.values(mapObj).sort(
        (a, b) =>
          b.trans_count - a.trans_count ||
          b.raised_amount - a.raised_amount ||
          a.course_name.localeCompare(b.course_name),
      );
      return limit ? sorted.slice(0, limit) : sorted;
    };

    const allFilteredCourses = sortCourses(filteredCoursesMap);
    const allCompanyCourses = sortCourses(companyCoursesMap, 10);

    const daysCount = dailySummary.length;
    const purchaseRate =
      totalValuation > 0
        ? ((totalPurchased / totalValuation) * 100).toFixed(1)
        : "0.0";
    const issuanceRate =
      totalTrans > 0 ? ((totalIssued / totalTrans) * 100).toFixed(1) : "0.0";

    return {
      dailySummary,
      allBranches,
      allFilteredCourses,
      allCompanyCourses,
      totals: {
        daysCount,
        all_server_trans_counts: totalTrans,
        all_customers: totalCust,
        all_server_trans_amount: totalValuation,
        purchased_server_trans_amount: totalPurchased,
        pending_procurement_amount: Math.max(
          0,
          totalValuation - totalPurchased,
        ),
        issude_server_trans_counts: totalIssued,
        pending_issuance_counts: Math.max(0, totalTrans - totalIssued),
        avg_per_trans:
          totalTrans > 0 ? Math.round(totalValuation / totalTrans) : 0,
        daily_avg_trans:
          daysCount > 0 ? (totalTrans / daysCount).toFixed(1) : "0.0",
        daily_avg_valuation:
          daysCount > 0 ? Math.round(totalValuation / daysCount) : 0,
        purchase_rate: purchaseRate,
        issuance_rate: issuanceRate,
      },
    };
  }, [
    rawDateWiseReports,
    rawOverallReport,
    selectedRegionId,
    selectedBranchId,
  ]);

  const activeCourseList = useMemo(
    () =>
      courseSourceFilter === "company"
        ? parsedData.allCompanyCourses
        : parsedData.allFilteredCourses,
    [
      courseSourceFilter,
      parsedData.allCompanyCourses,
      parsedData.allFilteredCourses,
    ],
  );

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
        b.branch_name.toLowerCase().includes(q) ||
        b.region_name.toLowerCase().includes(q),
    );
  }, [parsedData.allBranches, q]);

  const filteredCourses = useMemo(() => {
    if (!q) return activeCourseList;
    return activeCourseList.filter((c) =>
      c.course_name.toLowerCase().includes(q),
    );
  }, [activeCourseList, q]);

  const dailyFooterSums = useMemo(() => {
    const out = {
      all_server_trans_counts: 0,
      all_customers: 0,
      all_server_trans_amount: 0,
      purchased_server_trans_amount: 0,
      pending_procurement_amount: 0,
      issude_server_trans_counts: 0,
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

  const activeMetricConfig = useMemo(
    () =>
      SERVER_MATRIX_METRICS.find((m) => m.key === matrixMetric) ||
      SERVER_MATRIX_METRICS[0],
    [matrixMetric],
  );

  const sortedMatrixBranches = useMemo(
    () => sortByMetricDesc(filteredBranches, activeMetricConfig.key),
    [filteredBranches, activeMetricConfig.key],
  );

  const sortedMatrixCourses = useMemo(
    () => sortByMetricDesc(filteredCourses, activeMetricConfig.key),
    [filteredCourses, activeMetricConfig.key],
  );

  const computeMatrixMetricTotals = (rows, metricKey) => {
    const perDate = {};
    let grandTotal = 0;
    matrixDates.forEach((d) => {
      perDate[d.key] = 0;
    });
    rows.forEach((item) => {
      grandTotal += item[metricKey] || 0;
      matrixDates.forEach((d) => {
        perDate[d.key] += item.dailyMap?.[d.key]?.[metricKey] || 0;
      });
    });
    return { perDate, grandTotal };
  };

  const branchMatrixTotals = useMemo(
    () =>
      computeMatrixMetricTotals(sortedMatrixBranches, activeMetricConfig.key),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sortedMatrixBranches, matrixDates, activeMetricConfig.key],
  );

  const courseMatrixTotals = useMemo(
    () =>
      computeMatrixMetricTotals(sortedMatrixCourses, activeMetricConfig.key),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sortedMatrixCourses, matrixDates, activeMetricConfig.key],
  );

  // ---------------------------------------------------------------------------
  // Columns Definitions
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
        title: "Transactions",
        dataIndex: "all_server_trans_counts",
        key: "all_server_trans_counts",
        align: "right",
        width: 140,
        sorter: (a, b) => a.all_server_trans_counts - b.all_server_trans_counts,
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
        title: "Customers",
        dataIndex: "all_customers",
        key: "all_customers",
        align: "right",
        width: 125,
        sorter: (a, b) => a.all_customers - b.all_customers,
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
        title: "Valuation",
        dataIndex: "all_server_trans_amount",
        key: "all_server_trans_amount",
        align: "right",
        width: 150,
        sorter: (a, b) => a.all_server_trans_amount - b.all_server_trans_amount,
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#d97706" : "#94a3b8",
            }}
          >
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Purchased",
        dataIndex: "purchased_server_trans_amount",
        key: "purchased_server_trans_amount",
        align: "right",
        width: 150,
        sorter: (a, b) =>
          a.purchased_server_trans_amount - b.purchased_server_trans_amount,
        render: (val) => (
          <span
            style={{
              fontWeight: 700,
              color: val > 0 ? "#0284c7" : "#94a3b8",
            }}
          >
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Pending Spend",
        dataIndex: "pending_procurement_amount",
        key: "pending_procurement_amount",
        align: "right",
        width: 155,
        sorter: (a, b) =>
          a.pending_procurement_amount - b.pending_procurement_amount,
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
      {
        title: "Servers Issued",
        dataIndex: "issude_server_trans_counts",
        key: "issude_server_trans_counts",
        align: "right",
        width: 155,
        sorter: (a, b) =>
          a.issude_server_trans_counts - b.issude_server_trans_counts,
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
        title: "Issuance %",
        dataIndex: "issuance_rate",
        key: "issuance_rate",
        align: "right",
        fixed: "right",
        width: 130,
        sorter: (a, b) => a.issuance_rate - b.issuance_rate,
        render: (val) => (
          <span
            style={{
              fontSize: "11px",
              fontWeight: 700,
              color: val > 0 ? "#047857" : "#64748b",
              background: val > 0 ? "#ecfdf5" : "#f1f5f9",
              padding: "2px 9px",
              borderRadius: 999,
              border: val > 0 ? "1px solid #a7f3d0" : "1px solid #e2e8f0",
            }}
          >
            {Number(val || 0).toFixed(1)}%
          </span>
        ),
      },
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
        dataIndex: "branch_name",
        key: "branch_name",
        width: 210,
        render: (val, r) => (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontWeight: 700, color: "#0f172a" }}>{val}</span>
            <Tag color="geekblue" style={{ margin: 0, fontSize: "10.5px" }}>
              {r.region_name}
            </Tag>
          </div>
        ),
      },
      {
        title: "Transactions",
        dataIndex: "all_server_trans_counts",
        key: "all_server_trans_counts",
        align: "right",
        width: 135,
        sorter: (a, b) => a.all_server_trans_counts - b.all_server_trans_counts,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#4f46e5" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Customers",
        dataIndex: "all_customers",
        key: "all_customers",
        align: "right",
        width: 120,
        sorter: (a, b) => a.all_customers - b.all_customers,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0284c7" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Valuation",
        dataIndex: "all_server_trans_amount",
        key: "all_server_trans_amount",
        align: "right",
        width: 150,
        sorter: (a, b) => a.all_server_trans_amount - b.all_server_trans_amount,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#d97706" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Purchased",
        dataIndex: "purchased_server_trans_amount",
        key: "purchased_server_trans_amount",
        align: "right",
        width: 150,
        sorter: (a, b) =>
          a.purchased_server_trans_amount - b.purchased_server_trans_amount,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0284c7" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Servers Issued",
        dataIndex: "issude_server_trans_counts",
        key: "issude_server_trans_counts",
        align: "right",
        width: 145,
        sorter: (a, b) =>
          a.issude_server_trans_counts - b.issude_server_trans_counts,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#059669" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Share %",
        key: "share",
        align: "right",
        width: 105,
        render: (_, record) => {
          const base = parsedData.totals.all_server_trans_amount;
          const pct =
            base > 0
              ? ((record.all_server_trans_amount / base) * 100).toFixed(1)
              : "0.0";
          return (
            <span style={{ fontWeight: 600, color: "#475569" }}>{pct}%</span>
          );
        },
      },
    ],
    [
      branchPagination.page,
      branchPagination.limit,
      parsedData.totals.all_server_trans_amount,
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
        dataIndex: "branch_name",
        key: "branch_name",
        width: 185,
        fixed: "left",
        render: (val, r) => (
          <div>
            <div style={{ fontWeight: 700, color: "#0f172a" }}>{val}</div>
            <div style={{ fontSize: "10px", color: "#64748b" }}>
              {r.region_name}
            </div>
          </div>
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
      key: `br-dt-${d.key}`,
      width: 118,
      align: "right",
      sorter: (a, b) =>
        (a.dailyMap?.[d.key]?.[activeMetricConfig.key] || 0) -
        (b.dailyMap?.[d.key]?.[activeMetricConfig.key] || 0),
      render: (_, record) => {
        const cell = record.dailyMap?.[d.key];
        const val = cell?.[activeMetricConfig.key] || 0;
        const cnt = cell?.all_server_trans_counts || 0;
        const issued = cell?.issude_server_trans_counts || 0;
        if (!val) return EMPTY_MATRIX_CELL;
        return (
          <div
            style={{ cursor: "pointer" }}
            onMouseEnter={(e) =>
              matrixTooltipRef.current?.show(
                {
                  entityName: `${record.branch_name} (${record.region_name})`,
                  displayDate: d.displayDate,
                  weekday: d.weekday,
                  primaryLabel: "Valuation",
                  primaryDisplay: formatINR(cell?.all_server_trans_amount || 0),
                  secondaryLabel: "Purchased",
                  secondaryDisplay: formatINR(
                    cell?.purchased_server_trans_amount || 0,
                  ),
                  tertiaryLabel: "Trans / Issued",
                  tertiaryDisplay: `${formatCount(cnt)} / ${formatCount(issued)}`,
                  rangeTotalDisplay: `${formatMetricValue(record[activeMetricConfig.key] || 0, activeMetricConfig)} (${activeMetricConfig.label})`,
                },
                e.currentTarget,
              )
            }
            onMouseLeave={() => matrixTooltipRef.current?.hide()}
          >
            <div style={{ fontWeight: 700, color: activeMetricConfig.color }}>
              {formatMetricValue(val, activeMetricConfig)}
            </div>
            {activeMetricConfig.isAmount && (cnt > 0 || issued > 0) && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {cnt} trans &bull; {issued} iss
              </div>
            )}
          </div>
        );
      },
    }));

    return [
      ...fixedLeft,
      ...dateCols,
      {
        title: "TOTAL",
        dataIndex: activeMetricConfig.key,
        key: "total",
        width: 132,
        align: "right",
        fixed: "right",
        sorter: (a, b) =>
          (a[activeMetricConfig.key] || 0) - (b[activeMetricConfig.key] || 0),
        render: (val, record) => (
          <div>
            <div style={{ fontWeight: 800, color: activeMetricConfig.color }}>
              {formatMetricValue(val, activeMetricConfig)}
            </div>
            {activeMetricConfig.isAmount &&
              record.all_server_trans_counts > 0 && (
                <div
                  style={{
                    fontSize: "10px",
                    color: "#64748b",
                    fontWeight: 500,
                  }}
                >
                  {formatCount(record.all_server_trans_counts)} trans &bull;{" "}
                  {formatCount(record.issude_server_trans_counts)} iss
                </div>
              )}
          </div>
        ),
      },
    ];
  }, [
    matrixDates,
    branchPagination.page,
    branchPagination.limit,
    activeMetricConfig,
  ]);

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
        title: "Transactions",
        dataIndex: "trans_count",
        key: "trans_count",
        align: "right",
        width: 135,
        sorter: (a, b) => a.trans_count - b.trans_count,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#4f46e5" }}>
            {formatCount(val)}
          </span>
        ),
      },
      {
        title: "Valuation",
        dataIndex: "raised_amount",
        key: "raised_amount",
        align: "right",
        width: 145,
        sorter: (a, b) => a.raised_amount - b.raised_amount,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#d97706" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Purchased",
        dataIndex: "purchased_amount",
        key: "purchased_amount",
        align: "right",
        width: 145,
        sorter: (a, b) => a.purchased_amount - b.purchased_amount,
        render: (val) => (
          <span style={{ fontWeight: 600, color: "#0284c7" }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Servers Issued",
        dataIndex: "issued_count",
        key: "issued_count",
        align: "right",
        width: 145,
        sorter: (a, b) => a.issued_count - b.issued_count,
        render: (val) => (
          <span style={{ fontWeight: 700, color: "#059669" }}>
            {formatCount(val)}
          </span>
        ),
      },
    ],
    [coursePagination.page, coursePagination.limit],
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
        width: 215,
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
      width: 118,
      align: "right",
      sorter: (a, b) =>
        (a.dailyMap?.[d.key]?.[activeMetricConfig.key] || 0) -
        (b.dailyMap?.[d.key]?.[activeMetricConfig.key] || 0),
      render: (_, record) => {
        const cell = record.dailyMap?.[d.key];
        const val = cell?.[activeMetricConfig.key] || 0;
        const cnt = cell?.all_server_trans_counts || 0;
        const issued = cell?.issude_server_trans_counts || 0;
        if (!val) return EMPTY_MATRIX_CELL;
        return (
          <div
            style={{ cursor: "pointer" }}
            onMouseEnter={(e) =>
              matrixTooltipRef.current?.show(
                {
                  entityName: record.course_name,
                  displayDate: d.displayDate,
                  weekday: d.weekday,
                  primaryLabel: "Valuation",
                  primaryDisplay: formatINR(cell?.all_server_trans_amount || 0),
                  secondaryLabel: "Purchased",
                  secondaryDisplay: formatINR(
                    cell?.purchased_server_trans_amount || 0,
                  ),
                  tertiaryLabel: "Trans / Issued",
                  tertiaryDisplay: `${formatCount(cnt)} / ${formatCount(issued)}`,
                  rangeTotalDisplay: `${formatMetricValue(record[activeMetricConfig.key] || 0, activeMetricConfig)} (${activeMetricConfig.label})`,
                },
                e.currentTarget,
              )
            }
            onMouseLeave={() => matrixTooltipRef.current?.hide()}
          >
            <div
              style={{
                fontWeight: 700,
                color: activeMetricConfig.color,
              }}
            >
              {formatMetricValue(val, activeMetricConfig)}
            </div>
            {activeMetricConfig.isAmount && (cnt > 0 || issued > 0) && (
              <div style={{ fontSize: "10px", color: "#64748b" }}>
                {cnt} trans &bull; {issued} iss
              </div>
            )}
          </div>
        );
      },
    }));

    return [
      ...fixedLeft,
      ...dateCols,
      {
        title: "TOTAL",
        dataIndex: activeMetricConfig.key,
        key: "total",
        width: 128,
        align: "right",
        fixed: "right",
        sorter: (a, b) =>
          (a[activeMetricConfig.key] || 0) - (b[activeMetricConfig.key] || 0),
        render: (val, record) => (
          <div>
            <div
              style={{
                fontWeight: 800,
                color: activeMetricConfig.color,
              }}
            >
              {formatMetricValue(val, activeMetricConfig)}
            </div>
            {activeMetricConfig.isAmount && record.trans_count > 0 && (
              <div
                style={{
                  fontSize: "10px",
                  color: "#64748b",
                  fontWeight: 500,
                }}
              >
                {formatCount(record.trans_count)} trans &bull;{" "}
                {formatCount(record.issued_count)} iss
              </div>
            )}
          </div>
        ),
      },
    ];
  }, [
    matrixDates,
    coursePagination.page,
    coursePagination.limit,
    activeMetricConfig,
  ]);

  // ---------------------------------------------------------------------------
  // Exports: Excel & Paginated HD PDF
  // ---------------------------------------------------------------------------
  const handleExportExcel = () => {
    if (isLoading || parsedData.dailySummary.length === 0) {
      CommonMessage("warning", "No server report data available to export");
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
        { Metric: "Report", Value: "Server Lifecycle Detailed Report" },
        { Metric: "Date Range", Value: `${sStr} to ${eStr}` },
        {
          Metric: "Granularity",
          Value: isMonthWise ? "Month-Wise" : "Date-Wise",
        },
        {
          Metric: "Total Server Transactions",
          Value: parsedData.totals.all_server_trans_counts,
        },
        {
          Metric: "Total Customers",
          Value: parsedData.totals.all_customers,
        },
        {
          Metric: "Total Valuation Amount",
          Value: parsedData.totals.all_server_trans_amount,
        },
        {
          Metric: "Purchased Amount",
          Value: parsedData.totals.purchased_server_trans_amount,
        },
        {
          Metric: "Pending Procurement Amount",
          Value: parsedData.totals.pending_procurement_amount,
        },
        {
          Metric: "Servers Issued",
          Value: parsedData.totals.issude_server_trans_counts,
        },
        {
          Metric: "Issuance Rate (%)",
          Value: `${parsedData.totals.issuance_rate}%`,
        },
        {
          Metric: "Procurement Rate (%)",
          Value: `${parsedData.totals.purchase_rate}%`,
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
        Transactions: d.all_server_trans_counts,
        Customers: d.all_customers,
        "Valuation (₹)": d.all_server_trans_amount,
        "Purchased (₹)": d.purchased_server_trans_amount,
        "Pending Spend (₹)": d.pending_procurement_amount,
        "Servers Issued": d.issude_server_trans_counts,
        "Issuance %": `${d.issuance_rate}%`,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(dailyRows),
        isMonthWise ? "Month-Wise Ledger" : "Date-Wise Ledger",
      );

      const branchSummaryRows = parsedData.allBranches.map((b, idx) => ({
        "S.No": idx + 1,
        Branch: b.branch_name,
        Region: b.region_name,
        Transactions: b.all_server_trans_counts,
        Customers: b.all_customers,
        "Valuation (₹)": b.all_server_trans_amount,
        "Purchased (₹)": b.purchased_server_trans_amount,
        "Servers Issued": b.issude_server_trans_counts,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(branchSummaryRows),
        "Branch Summary",
      );

      const buildMatrixExcelRows = (entities, getMetaCols) => {
        const out = [];
        const colLabelForDate = (d) =>
          !isMonthWise && d.date
            ? moment(d.date).format("DD-MMM-YY")
            : d.displayDate;

        if (!entities || entities.length === 0) {
          const emptyRow = {
            "S.No": "",
            ...getMetaCols({}),
            Metric: "",
            Total: 0,
          };
          matrixDates.forEach((d) => {
            emptyRow[colLabelForDate(d)] = 0;
          });
          out.push(emptyRow);
          return out;
        }

        entities.forEach((entity, idx) => {
          SERVER_MATRIX_METRICS.forEach((m) => {
            const rowObj = {
              "S.No": idx + 1,
              ...getMetaCols(entity),
              Metric: m.label,
              Total: entity[m.key] || 0,
            };
            matrixDates.forEach((d) => {
              rowObj[colLabelForDate(d)] =
                entity.dailyMap?.[d.key]?.[m.key] || 0;
            });
            out.push(rowObj);
          });
        });
        return out;
      };

      const branchMatrixRows = buildMatrixExcelRows(
        parsedData.allBranches,
        (b) => ({
          Branch: b.branch_name || "",
          Region: b.region_name || "",
        }),
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(branchMatrixRows),
        isMonthWise ? "Branch Month-Wise" : "Branch Date-Wise",
      );

      const buildCourseSummarySheet = (list) =>
        list.map((c, idx) => ({
          "S.No": idx + 1,
          "Course Name": c.course_name,
          Transactions: c.trans_count,
          "Valuation (₹)": c.raised_amount,
          "Purchased (₹)": c.purchased_amount,
          "Servers Issued": c.issued_count,
        }));

      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          buildCourseSummarySheet(parsedData.allFilteredCourses),
        ),
        "Course Summary",
      );

      const courseMatrixRows = buildMatrixExcelRows(
        parsedData.allFilteredCourses,
        (c) => ({ "Course Name": c.course_name || "" }),
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(courseMatrixRows),
        isMonthWise ? "Course Month-Wise" : "Course Date-Wise",
      );

      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          buildCourseSummarySheet(parsedData.allCompanyCourses),
        ),
        "Company Top 10 Courses",
      );

      const companyCourseMatrixRows = buildMatrixExcelRows(
        parsedData.allCompanyCourses,
        (c) => ({ "Course Name": c.course_name || "" }),
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(companyCourseMatrixRows),
        isMonthWise ? "Company Top 10 Month-Wise" : "Company Top 10 Date-Wise",
      );

      const sFile = selectedDates?.[0]
        ? moment(selectedDates[0]).format("DD-MMM-YYYY")
        : "Start";
      const eFile = selectedDates?.[1]
        ? moment(selectedDates[1]).format("DD-MMM-YYYY")
        : "End";
      XLSX.writeFile(
        wb,
        `Server ${isMonthWise ? "Month-Wise " : ""}Detailed Report ${sFile} to ${eFile}.xlsx`,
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
    const toastKey = "server-details-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Server Detailed PDF...",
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
        filename: `Server Detailed Report ${sStr} to ${eStr}.pdf`,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Server Detailed PDF (${curr}/${total})...`,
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

  // ---------------------------------------------------------------------------
  // Expandable Row Panels
  // ---------------------------------------------------------------------------
  const renderDailyExpanded = (record) => {
    const regionsForDay = record?.server_region_reports || [];
    const coursesForDay = record?.course_reports || [];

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
            Regional &amp; Course Breakdown — {record.displayDate}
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
              Valuation: {formatINR(record.all_server_trans_amount)}
            </Tag>
            <Tag color="cyan" style={{ margin: 0, fontWeight: 600 }}>
              Purchased: {formatINR(record.purchased_server_trans_amount)}
            </Tag>
            <Tag color="green" style={{ margin: 0, fontWeight: 600 }}>
              Issued: {formatCount(record.issude_server_trans_counts)} /{" "}
              {formatCount(record.all_server_trans_counts)} trans
            </Tag>
          </div>
        </div>

        {regionsForDay.length === 0 ? (
          <div
            style={{
              background: "#ffffff",
              borderRadius: 8,
              border: "1px solid #e2e8f0",
              padding: "10px 12px",
              marginBottom: 10,
              fontSize: "11.5px",
              color: "#94a3b8",
            }}
          >
            No regional breakdown recorded.
          </div>
        ) : (
          <Row gutter={[12, 12]} style={{ marginBottom: 10 }}>
            {regionsForDay.map((reg, idx) => {
              const regTrans = Number(reg.all_server_trans_counts) || 0;
              const regVal = Number(reg.all_server_trans_amount) || 0;
              const regIssued =
                Number(
                  reg.issude_server_trans_counts ??
                    reg.issued_server_trans_counts,
                ) || 0;
              return (
                <Col xs={24} sm={12} lg={8} key={reg.region_id || idx}>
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
                        gap: 8,
                      }}
                    >
                      <strong style={{ fontSize: "12.5px", color: "#0f172a" }}>
                        {reg.region_name}
                      </strong>
                      <span
                        style={{
                          fontSize: "11.5px",
                          color: regTrans > 0 ? "#4f46e5" : "#64748b",
                          fontWeight: 700,
                        }}
                      >
                        {formatCount(regTrans)} trans &bull; {formatINR(regVal)}{" "}
                        ({formatCount(regIssued)} issued)
                      </span>
                    </div>

                    {(reg.branches || []).length === 0 ? (
                      <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                        No branch data
                      </div>
                    ) : (
                      (reg.branches || []).map((br, bIdx) => {
                        const bTrans = Number(br.all_server_trans_counts) || 0;
                        const bVal = Number(br.all_server_trans_amount) || 0;
                        const bIssued =
                          Number(
                            br.issude_server_trans_counts ??
                              br.issued_server_trans_counts,
                          ) || 0;
                        return (
                          <div
                            key={br.branch_id || bIdx}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              fontSize: "11.5px",
                              color: "#334155",
                              padding: "2.5px 0",
                              gap: 8,
                            }}
                          >
                            <span style={{ fontWeight: 500 }}>
                              {br.branch_name}
                            </span>
                            <span
                              style={{
                                fontWeight: 600,
                                color: bTrans > 0 ? "#4f46e5" : "#64748b",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {formatCount(bTrans)} trans &bull;{" "}
                              {formatINR(bVal)} ({formatCount(bIssued)} iss.)
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </Col>
              );
            })}
          </Row>
        )}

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
            Course Server Activity ({coursesForDay.length})
          </div>
          {coursesForDay.length === 0 ? (
            <span style={{ fontSize: "11.5px", color: "#94a3b8" }}>
              No course activity recorded for this period.
            </span>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {coursesForDay.map((c, cIdx) => (
                <Tag
                  key={c.course_id || cIdx}
                  color={
                    (Number(c.serverTrans_counts) || 0) > 0
                      ? "geekblue"
                      : "default"
                  }
                  style={{
                    margin: 0,
                    fontSize: "11px",
                    fontWeight: 600,
                    whiteSpace: "normal",
                  }}
                >
                  {c.course_name}: {formatCount(c.serverTrans_counts)} trans (
                  {formatINR(c.all_server_trans_amount)})
                </Tag>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderBranchExpanded = (record) => {
    const history = record?.dailyHistory || [];
    const branchExpandCols = [
      {
        title: isMonthWise ? "Month" : "Date",
        dataIndex: "displayDate",
        key: "displayDate",
        width: 170,
        render: (val, r) => (
          <span style={{ fontWeight: 600, color: "#0f172a" }}>
            {val} {r.weekday ? `(${r.weekday})` : ""}
          </span>
        ),
      },
      {
        title: "Transactions",
        dataIndex: "all_server_trans_counts",
        key: "all_server_trans_counts",
        align: "right",
        render: (val) => formatCount(val),
      },
      {
        title: "Customers",
        dataIndex: "all_customers",
        key: "all_customers",
        align: "right",
        render: (val) => formatCount(val),
      },
      {
        title: "Valuation",
        dataIndex: "all_server_trans_amount",
        key: "all_server_trans_amount",
        align: "right",
        render: (val) => (
          <span style={{ color: "#d97706", fontWeight: 600 }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Purchased",
        dataIndex: "purchased_server_trans_amount",
        key: "purchased_server_trans_amount",
        align: "right",
        render: (val) => (
          <span style={{ color: "#0284c7", fontWeight: 600 }}>
            {formatINR(val)}
          </span>
        ),
      },
      {
        title: "Issued",
        dataIndex: "issude_server_trans_counts",
        key: "issude_server_trans_counts",
        align: "right",
        render: (val) => (
          <span style={{ color: "#059669", fontWeight: 600 }}>
            {formatCount(val)}
          </span>
        ),
      },
    ];

    return (
      <div
        style={{
          background: "#ffffff",
          borderRadius: 8,
          border: "1px solid #e2e8f0",
          padding: 10,
        }}
      >
        <div
          style={{
            fontSize: "12px",
            fontWeight: 700,
            color: "#1e293b",
            marginBottom: 8,
          }}
        >
          {record.branch_name} ({record.region_name}) —{" "}
          {isMonthWise ? "Month-Wise" : "Date-Wise"} History
        </div>
        <CommonTable
          className="accounts_nested_table"
          rowKey="key"
          checkBox="false"
          columns={branchExpandCols}
          dataSource={history}
          pagination={false}
          disableLocalPagination={true}
          sticky={false}
          size="small"
        />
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
          <div className="server_header_icon_box">
            <HiOutlineServerStack size={19} />
          </div>
          <div>
            <h1 className="presales_header_title">
              Server Analytics & Lifecycle
            </h1>
            <p className="presales_header_subtitle">
              {isMonthWise ? "Month-wise" : "Date-wise"} practice server
              transactions, valuation, procurement, and branch/course ledger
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
                disabled={!selectedRegionId || selectedRegionId == 3}
              />
            </Col>
          </Row>
        </Col>
      </Row>

      <Divider className="customer_statusupdate_divider" />

      {/* 4. Main Content */}
      {isLoading ? (
        <ServerDetailsSkeleton />
      ) : (
        <>
          {/* 4 KPI Cards */}
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Server Transactions</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5", marginTop: 2 }}
                    >
                      {formatCount(parsedData.totals.all_server_trans_counts)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#eef2ff", color: "#4f46e5" }}
                  >
                    <HiOutlineServerStack size={20} />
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
                    <FiTrendingUp size={11} /> Avg{" "}
                    {parsedData.totals.daily_avg_trans}/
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
                      Total Valuation Amount
                    </p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#d97706", marginTop: 2 }}
                    >
                      {formatINR(parsedData.totals.all_server_trans_amount)}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#fffbeb", color: "#d97706" }}
                  >
                    <FaIndianRupeeSign size={18} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#fffbeb",
                      color: "#b45309",
                      border: "1px solid #fde68a",
                    }}
                  >
                    Avg {formatINR(parsedData.totals.avg_per_trans)} / trans
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Purchased Amount</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#0284c7", marginTop: 2 }}
                    >
                      {formatINR(
                        parsedData.totals.purchased_server_trans_amount,
                      )}
                    </h3>
                  </div>
                  <div
                    className="presales_stat_icon_wrapper"
                    style={{ background: "#e0f2fe", color: "#0284c7" }}
                  >
                    <FaIndianRupeeSign size={18} />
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
                    {parsedData.totals.purchase_rate}% Procured
                  </span>
                </div>
              </div>
            </Col>

            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Servers Issued</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669", marginTop: 2 }}
                    >
                      {formatCount(
                        parsedData.totals.issude_server_trans_counts,
                      )}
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
                    {parsedData.totals.issuance_rate}% Issued to Learners
                  </span>
                </div>
              </div>
            </Col>
          </Row>

          {/* Compact Single-Row Server Coverage Strip */}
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
                  Server Coverage
                </span>
              </div>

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
                  <FiUsers size={10.5} />
                </span>
                <span style={{ color: "#166534", fontWeight: 600 }}>
                  Customers:
                </span>
                <span style={{ color: "#15803d", fontWeight: 700 }}>
                  {formatCount(parsedData.totals.all_customers)}
                </span>
              </div>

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
                  <HiOutlineSparkles size={10.5} />
                </span>
                <span style={{ color: "#5b21b6", fontWeight: 600 }}>
                  Issued / Pending:
                </span>
                <span style={{ color: "#6d28d9", fontWeight: 700 }}>
                  {formatCount(parsedData.totals.issude_server_trans_counts)} /{" "}
                  {formatCount(parsedData.totals.pending_issuance_counts)}
                </span>
              </div>
            </div>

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
                  gap: 6,
                  padding: "4px 10px 4px 5px",
                  borderRadius: 999,
                  background:
                    "linear-gradient(135deg, #ecfeff 0%, #cffafe 100%)",
                  border: "1px solid #a5f3fc",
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
                  <FaIndianRupeeSign size={9.5} />
                </span>
                <span style={{ color: "#155e75", fontWeight: 600 }}>
                  Pending Procurement:
                </span>
                <span style={{ color: "#0e7490", fontWeight: 800 }}>
                  {formatINR(parsedData.totals.pending_procurement_amount)}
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
                  className={`accounts_details_subtab_btn ${uiSubTab === "branches" ? "active" : ""}`}
                  onClick={() => handleSubTabChange("branches")}
                >
                  <FiMapPin size={14} />
                  <span>Branch Breakdown</span>
                  <span className="accounts_details_count_pill">
                    {filteredBranches.length}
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
              </div>

              <div className="accounts_details_toolbar_right">
                {uiSubTab === "courses" && (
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
                      className={`postsales_toggle_btn ${courseSourceFilter === "course_reports" ? "active" : ""}`}
                      onClick={() => {
                        setCourseSourceFilter("course_reports");
                        setCoursePagination((p) => ({ ...p, page: 1 }));
                      }}
                      style={{
                        padding: "4px 10px",
                        fontSize: "11px",
                        borderRadius: 6,
                        fontWeight:
                          courseSourceFilter === "course_reports" ? 700 : 600,
                        cursor: "pointer",
                      }}
                    >
                      Filtered Courses
                    </button>
                    <button
                      type="button"
                      className={`postsales_toggle_btn ${courseSourceFilter === "company" ? "active" : ""}`}
                      onClick={() => {
                        setCourseSourceFilter("company");
                        setCoursePagination((p) => ({ ...p, page: 1 }));
                      }}
                      style={{
                        padding: "4px 10px",
                        fontSize: "11px",
                        borderRadius: 6,
                        fontWeight:
                          courseSourceFilter === "company" ? 700 : 600,
                        cursor: "pointer",
                      }}
                    >
                      Company Top 10
                    </button>
                  </div>
                )}

                {(uiSubTab === "branches" || uiSubTab === "courses") && (
                  <div
                    className="accounts_details_subtabs"
                    style={{ padding: 3 }}
                  >
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        (uiSubTab === "branches"
                          ? uiBranchViewMode
                          : uiCourseViewMode) === "grouped"
                          ? "active"
                          : ""
                      }`}
                      style={{ padding: "4px 12px", fontSize: "12px" }}
                      onClick={() =>
                        uiSubTab === "branches"
                          ? handleBranchViewModeChange("grouped")
                          : handleCourseViewModeChange("grouped")
                      }
                    >
                      Summary
                    </button>
                    <button
                      type="button"
                      className={`accounts_details_subtab_btn ${
                        (uiSubTab === "branches"
                          ? uiBranchViewMode
                          : uiCourseViewMode) === "datewise"
                          ? "active"
                          : ""
                      }`}
                      style={{ padding: "4px 12px", fontSize: "12px" }}
                      onClick={() =>
                        uiSubTab === "branches"
                          ? handleBranchViewModeChange("datewise")
                          : handleCourseViewModeChange("datewise")
                      }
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
                        : "Search course..."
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

            {/* Matrix Metric Selector (Visible in Branch / Course Date-Wise View) */}
            {((uiSubTab === "branches" && uiBranchViewMode === "datewise") ||
              (uiSubTab === "courses" && uiCourseViewMode === "datewise")) && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                  padding: "10px 16px",
                  borderBottom: "1px solid #f1f5f9",
                  background: "#ffffff",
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
                  {SERVER_MATRIX_METRICS.map((m) => {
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
                  {matrixDates.length} horizontal{" "}
                  {isMonthWise ? "month" : "date"} columns (hover any cell for
                  full breakdown)
                </span>
              </div>
            )}

            {/* Table Stage */}
            <div
              className={`accounts_table_stage ${isViewPending ? "is-pending" : ""}`}
            >
              {activeSubTab === "daily" && (
                <div key="tab-srv-daily" className="accounts_table_fade_in">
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
                              {formatCount(
                                dailyFooterSums.all_server_trans_counts,
                              )}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} align="right">
                            <span style={{ color: "#0284c7" }}>
                              {formatCount(dailyFooterSums.all_customers)}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={4} align="right">
                            <span style={{ color: "#d97706" }}>
                              {formatINR(
                                dailyFooterSums.all_server_trans_amount,
                              )}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={5} align="right">
                            <span style={{ color: "#0284c7" }}>
                              {formatINR(
                                dailyFooterSums.purchased_server_trans_amount,
                              )}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={6} align="right">
                            <span style={{ color: "#dc2626" }}>
                              {formatINR(
                                dailyFooterSums.pending_procurement_amount,
                              )}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={7} align="right">
                            <span style={{ color: "#059669" }}>
                              {formatCount(
                                dailyFooterSums.issude_server_trans_counts,
                              )}
                            </span>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={8} align="right">
                            <span style={{ color: "#047857" }}>
                              {dailyFooterSums.all_server_trans_counts > 0
                                ? `${((dailyFooterSums.issude_server_trans_counts / dailyFooterSums.all_server_trans_counts) * 100).toFixed(1)}%`
                                : "0.0%"}
                            </span>
                          </Table.Summary.Cell>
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
                        expandedRowRender: renderBranchExpanded,
                        expandIcon: ({ expanded, onExpand, record }) =>
                          renderExpandIcon({
                            expanded,
                            onExpand,
                            record,
                            hasChildren: true,
                          }),
                      }}
                      summary={() => {
                        const sums = filteredBranches.reduce(
                          (acc, b) => {
                            acc.trans += b.all_server_trans_counts || 0;
                            acc.cust += b.all_customers || 0;
                            acc.val += b.all_server_trans_amount || 0;
                            acc.purch += b.purchased_server_trans_amount || 0;
                            acc.issued += b.issude_server_trans_counts || 0;
                            return acc;
                          },
                          { trans: 0, cust: 0, val: 0, purch: 0, issued: 0 },
                        );
                        return (
                          <Table.Summary>
                            <Table.Summary.Row>
                              <Table.Summary.Cell index={0} />
                              <Table.Summary.Cell index={1} />
                              <Table.Summary.Cell index={2}>
                                ALL BRANCHES ({filteredBranches.length})
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={3} align="right">
                                <span style={{ color: "#4f46e5" }}>
                                  {formatCount(sums.trans)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={4} align="right">
                                <span style={{ color: "#0284c7" }}>
                                  {formatCount(sums.cust)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={5} align="right">
                                <span style={{ color: "#d97706" }}>
                                  {formatINR(sums.val)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={6} align="right">
                                <span style={{ color: "#0284c7" }}>
                                  {formatINR(sums.purch)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={7} align="right">
                                <span style={{ color: "#059669" }}>
                                  {formatCount(sums.issued)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={8} align="right">
                                {sums.val > 0 ? "100.0%" : "0.0%"}
                              </Table.Summary.Cell>
                            </Table.Summary.Row>
                          </Table.Summary>
                        );
                      }}
                    />
                  </div>
                ) : (
                  <div key="tab-br-matrix" className="accounts_table_fade_in">
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={branchHorizontalColumns}
                      dataSource={sortedMatrixBranches}
                      scroll={{
                        x: branchHorizontalColumns.reduce(
                          (total, col) => total + (col.width || 110),
                          40,
                        ),
                      }}
                      limit={branchPagination.limit}
                      page_number={branchPagination.page}
                      totalPageNumber={sortedMatrixBranches.length}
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
                            <Table.Summary.Cell index={0} />
                            <Table.Summary.Cell index={1}>
                              ALL BRANCHES ({sortedMatrixBranches.length})
                            </Table.Summary.Cell>
                            {matrixDates.map((d, dIdx) => {
                              const colSum =
                                branchMatrixTotals.perDate[d.key] || 0;
                              return (
                                <Table.Summary.Cell
                                  key={d.key}
                                  index={2 + dIdx}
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
                                    {colSum > 0
                                      ? formatMetricValue(
                                          colSum,
                                          activeMetricConfig,
                                        )
                                      : "–"}
                                  </span>
                                </Table.Summary.Cell>
                              );
                            })}
                            <Table.Summary.Cell
                              index={2 + matrixDates.length}
                              align="right"
                            >
                              <span style={{ color: activeMetricConfig.color }}>
                                {formatMetricValue(
                                  branchMatrixTotals.grandTotal,
                                  activeMetricConfig,
                                )}
                              </span>
                            </Table.Summary.Cell>
                          </Table.Summary.Row>
                        </Table.Summary>
                      )}
                    />
                  </div>
                ))}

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
                      summary={() => {
                        const sums = filteredCourses.reduce(
                          (acc, c) => {
                            acc.trans += c.trans_count || 0;
                            acc.val += c.raised_amount || 0;
                            acc.purch += c.purchased_amount || 0;
                            acc.issued += c.issued_count || 0;
                            return acc;
                          },
                          { trans: 0, val: 0, purch: 0, issued: 0 },
                        );
                        return (
                          <Table.Summary>
                            <Table.Summary.Row>
                              <Table.Summary.Cell index={0} />
                              <Table.Summary.Cell index={1}>
                                ALL COURSES ({filteredCourses.length})
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={2} align="right">
                                <span style={{ color: "#4f46e5" }}>
                                  {formatCount(sums.trans)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={3} align="right">
                                <span style={{ color: "#d97706" }}>
                                  {formatINR(sums.val)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={4} align="right">
                                <span style={{ color: "#0284c7" }}>
                                  {formatINR(sums.purch)}
                                </span>
                              </Table.Summary.Cell>
                              <Table.Summary.Cell index={5} align="right">
                                <span style={{ color: "#059669" }}>
                                  {formatCount(sums.issued)}
                                </span>
                              </Table.Summary.Cell>
                            </Table.Summary.Row>
                          </Table.Summary>
                        );
                      }}
                    />
                  </div>
                ) : (
                  <div key="tab-cr-matrix" className="accounts_table_fade_in">
                    <CommonTable
                      className="accounts_details_table"
                      rowKey="key"
                      checkBox="false"
                      floatingScrollOnPageScroll={true}
                      columns={courseHorizontalColumns}
                      dataSource={sortedMatrixCourses}
                      scroll={{
                        x: courseHorizontalColumns.reduce(
                          (total, col) => total + (col.width || 110),
                          40,
                        ),
                      }}
                      limit={coursePagination.limit}
                      page_number={coursePagination.page}
                      totalPageNumber={sortedMatrixCourses.length}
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
                            <Table.Summary.Cell index={0} />
                            <Table.Summary.Cell index={1}>
                              ALL COURSES ({sortedMatrixCourses.length})
                            </Table.Summary.Cell>
                            {matrixDates.map((d, dIdx) => {
                              const colSum =
                                courseMatrixTotals.perDate[d.key] || 0;
                              return (
                                <Table.Summary.Cell
                                  key={d.key}
                                  index={2 + dIdx}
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
                                    {colSum > 0
                                      ? formatMetricValue(
                                          colSum,
                                          activeMetricConfig,
                                        )
                                      : "–"}
                                  </span>
                                </Table.Summary.Cell>
                              );
                            })}
                            <Table.Summary.Cell
                              index={2 + matrixDates.length}
                              align="right"
                            >
                              <span
                                style={{
                                  color: activeMetricConfig.color,
                                }}
                              >
                                {formatMetricValue(
                                  courseMatrixTotals.grandTotal,
                                  activeMetricConfig,
                                )}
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
        </>
      )}

      <MatrixHoverTooltip ref={matrixTooltipRef} isMonthWise={isMonthWise} />

      {/* Dedicated Off-Screen High-Res Multi-Page PDF Container */}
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

            const activeReg =
              selectedRegionId !== null && selectedRegionId !== undefined
                ? String(selectedRegionId).trim()
                : "";
            const activeBr =
              selectedBranchId !== null && selectedBranchId !== undefined
                ? String(selectedBranchId).trim()
                : "";
            const matchedReg = activeReg
              ? regionOptions.find((r) => String(r.id) === activeReg)
              : null;
            const pdfRegionLabel = matchedReg?.name || "All";
            const matchedBr = activeBr
              ? filterBranchOptions.find((b) => String(b.id) === activeBr)
              : null;
            const pdfBranchLabel = matchedBr?.name || "All";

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

            // SECTION 1: Overview KPIs + Date-Wise / Month-Wise Audit Ledger
            const dailyList = parsedData.dailySummary || [];
            const pdfDailySums = dailyList.reduce(
              (acc, d) => {
                acc.trans += d.all_server_trans_counts || 0;
                acc.cust += d.all_customers || 0;
                acc.val += d.all_server_trans_amount || 0;
                acc.purch += d.purchased_server_trans_amount || 0;
                acc.pend += d.pending_procurement_amount || 0;
                acc.issued += d.issude_server_trans_counts || 0;
                return acc;
              },
              { trans: 0, cust: 0, val: 0, purch: 0, pend: 0, issued: 0 },
            );

            const dailyChunks = [];
            const dailyFirstLimit = 30;
            const dailyContLimit = 40;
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
                  key={`pdf-srv-daily-${dIdx}`}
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
                                SERVER LIFECYCLE DETAILED REPORT
                              </h2>
                              <div
                                style={{
                                  fontSize: 10.5,
                                  color: "#64748b",
                                  marginTop: 1,
                                }}
                              >
                                {isMonthWise
                                  ? "Month-Wise Server Audit Ledger"
                                  : "Date-Wise Server Audit Ledger"}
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
                            marginBottom: 12,
                          }}
                        >
                          {[
                            {
                              label: "SERVER TRANSACTIONS",
                              val: formatCount(
                                parsedData.totals.all_server_trans_counts,
                              ),
                              sub: `${formatCount(parsedData.totals.all_customers)} Customers • Avg ${parsedData.totals.daily_avg_trans}/${isMonthWise ? "mo" : "day"}`,
                              color: "#4f46e5",
                              bg: "#f5f3ff",
                            },
                            {
                              label: "TOTAL VALUATION",
                              val: formatINR(
                                parsedData.totals.all_server_trans_amount,
                              ),
                              sub: `Avg ${formatINR(parsedData.totals.avg_per_trans)} / trans`,
                              color: "#d97706",
                              bg: "#fffbeb",
                            },
                            {
                              label: "PURCHASED AMOUNT",
                              val: formatINR(
                                parsedData.totals.purchased_server_trans_amount,
                              ),
                              sub: `${parsedData.totals.purchase_rate}% of Valuation`,
                              color: "#0284c7",
                              bg: "#f0f9ff",
                            },
                            {
                              label: "SERVERS ISSUED",
                              val: formatCount(
                                parsedData.totals.issude_server_trans_counts,
                              ),
                              sub: `${parsedData.totals.issuance_rate}% Issuance Rate`,
                              color: "#059669",
                              bg: "#ecfdf5",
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
                              <div style={{ fontSize: 7.5, color: "#64748b" }}>
                                {k.sub}
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      renderPdfSectionHeader(
                        `${isMonthWise ? "MONTH-WISE" : "DATE-WISE"} SERVER AUDIT LEDGER (${dIdx + 1}/${dailyChunks.length})`,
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
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Trans
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Cust
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Valuation
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Purchased
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Pending
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Issued
                          </th>
                          <th
                            style={{ padding: "5px 4px", textAlign: "right" }}
                          >
                            Issuance %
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
                            <td style={{ padding: "4px", fontWeight: 700 }}>
                              {d.displayDate}
                              {d.weekday ? ` (${d.weekday})` : ""}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#4f46e5",
                                fontWeight: 700,
                              }}
                            >
                              {formatCount(d.all_server_trans_counts)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatCount(d.all_customers)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#d97706",
                                fontWeight: 700,
                              }}
                            >
                              {formatINR(d.all_server_trans_amount)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#0284c7",
                                fontWeight: 600,
                              }}
                            >
                              {formatINR(d.purchased_server_trans_amount)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#dc2626",
                              }}
                            >
                              {formatINR(d.pending_procurement_amount)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#059669",
                                fontWeight: 700,
                              }}
                            >
                              {formatCount(d.issude_server_trans_counts)}
                            </td>
                            <td
                              style={{
                                padding: "4px",
                                textAlign: "right",
                                color: "#475569",
                                fontWeight: 600,
                              }}
                            >
                              {Number(d.issuance_rate || 0).toFixed(1)}%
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
                              style={{ padding: "5px 4px", color: "#1e1b4b" }}
                            >
                              GRAND TOTAL
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(pdfDailySums.trans)}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatCount(pdfDailySums.cust)}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#d97706",
                              }}
                            >
                              {formatINR(pdfDailySums.val)}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatINR(pdfDailySums.purch)}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#dc2626",
                              }}
                            >
                              {formatINR(pdfDailySums.pend)}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(pdfDailySums.issued)}
                            </td>
                            <td
                              style={{
                                padding: "5px 4px",
                                textAlign: "right",
                                color: "#047857",
                              }}
                            >
                              {pdfDailySums.trans > 0
                                ? `${((pdfDailySums.issued / pdfDailySums.trans) * 100).toFixed(1)}%`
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

            // SECTION 2: Branch Breakdown — Summary
            const branchList = parsedData.allBranches || [];
            const branchChunks = chunkArray(branchList, 36);
            branchChunks.forEach((bChunk, bIdx) => {
              const isLastBranch = bIdx === branchChunks.length - 1;
              pdfPages.push(
                <div
                  key={`pdf-srv-branch-${bIdx}`}
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {renderPdfSectionHeader(
                      `BRANCH SERVER BREAKDOWN — SUMMARY${branchChunks.length > 1 ? ` (${bIdx + 1}/${branchChunks.length})` : ""}`,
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
                          <th style={{ padding: "6px", textAlign: "center" }}>
                            #
                          </th>
                          <th style={{ padding: "6px", textAlign: "left" }}>
                            Branch
                          </th>
                          <th style={{ padding: "6px", textAlign: "left" }}>
                            Region
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Trans
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Cust
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Valuation
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Purchased
                          </th>
                          <th style={{ padding: "6px", textAlign: "right" }}>
                            Issued
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {bChunk.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              style={{
                                padding: "14px",
                                textAlign: "center",
                                color: "#94a3b8",
                              }}
                            >
                              No branch server records available
                            </td>
                          </tr>
                        ) : (
                          bChunk.map((b, idx) => (
                            <tr
                              key={b.key || idx}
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
                                {bIdx * 36 + idx + 1}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  fontWeight: 700,
                                }}
                              >
                                {b.branch_name}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  color: "#475569",
                                }}
                              >
                                {b.region_name}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#4f46e5",
                                  fontWeight: 700,
                                }}
                              >
                                {formatCount(b.all_server_trans_counts)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#0284c7",
                                }}
                              >
                                {formatCount(b.all_customers)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#d97706",
                                  fontWeight: 700,
                                }}
                              >
                                {formatINR(b.all_server_trans_amount)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#0284c7",
                                }}
                              >
                                {formatINR(b.purchased_server_trans_amount)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                  color: "#059669",
                                  fontWeight: 700,
                                }}
                              >
                                {formatCount(b.issude_server_trans_counts)}
                              </td>
                            </tr>
                          ))
                        )}
                        {isLastBranch && bChunk.length > 0 && (
                          <tr
                            style={{
                              background: "#f5f3ff",
                              borderTop: "2px solid #4f46e5",
                              fontWeight: 800,
                            }}
                          >
                            <td colSpan={3} style={{ padding: "6px" }}>
                              GRAND TOTAL ({branchList.length} Branches)
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(
                                branchList.reduce(
                                  (s, b) =>
                                    s + (b.all_server_trans_counts || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatCount(
                                branchList.reduce(
                                  (s, b) => s + (b.all_customers || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#d97706",
                              }}
                            >
                              {formatINR(
                                branchList.reduce(
                                  (s, b) =>
                                    s + (b.all_server_trans_amount || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatINR(
                                branchList.reduce(
                                  (s, b) =>
                                    s + (b.purchased_server_trans_amount || 0),
                                  0,
                                ),
                              )}
                            </td>
                            <td
                              style={{
                                padding: "6px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(
                                branchList.reduce(
                                  (s, b) =>
                                    s + (b.issude_server_trans_counts || 0),
                                  0,
                                ),
                              )}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>,
              );
            });

            // Shared height-aware matrix PDF packer (matches AccountsDetailsReport.jsx)
            const dateBlocks = isMonthWise
              ? chunkArray(matrixDates, 7)
              : groupDatesSundayToSaturday(matrixDates, 7);

            const appendPackedMatrixPdfPages = ({
              sectionKey,
              sectionTitle,
              entityLabel,
              getEntityName,
              records,
              maxRowsPerChunk = 34,
            }) => {
              if (!records?.length || !matrixDates?.length) return;
              const MAX_PAGE_BLOCKS_HEIGHT = 965;

              SERVER_MATRIX_METRICS.forEach((metricCfg) => {
                const sortedMetricRecords = sortByMetricDesc(
                  records,
                  metricCfg.key,
                );
                const isValOrPurchMetric = metricCfg.isAmount;
                const effectiveChunkSize = isValOrPurchMetric
                  ? Math.min(maxRowsPerChunk, 28)
                  : maxRowsPerChunk;
                const rowChunks = chunkArray(
                  sortedMetricRecords,
                  effectiveChunkSize,
                );
                const matrixBlocks = [];

                dateBlocks.forEach((dBlock, dBlockIdx) => {
                  const firstLabel =
                    dBlock[0]?.shortDate || dBlock[0]?.displayDate || "";
                  const lastLabel =
                    dBlock[dBlock.length - 1]?.shortDate ||
                    dBlock[dBlock.length - 1]?.displayDate ||
                    firstLabel;
                  const dRangeLabel = `${firstLabel}${dBlock.length > 1 ? ` to ${lastLabel}` : ""}`;

                  rowChunks.forEach((rChunk, rChunkIdx) => {
                    const isLastChunk = rChunkIdx === rowChunks.length - 1;
                    const blockTotalAll = dBlock.reduce(
                      (sum, d) =>
                        sum +
                        sortedMetricRecords.reduce(
                          (s, item) =>
                            s + (item.dailyMap?.[d.key]?.[metricCfg.key] || 0),
                          0,
                        ),
                      0,
                    );

                    const bodyHeight = rChunk.reduce((h, item) => {
                      const hasSubLine =
                        isValOrPurchMetric &&
                        dBlock.some((d) => {
                          const cell = item.dailyMap?.[d.key];
                          return (
                            (cell?.[metricCfg.key] || 0) > 0 &&
                            ((cell?.all_server_trans_counts || 0) > 0 ||
                              (cell?.issude_server_trans_counts || 0) > 0)
                          );
                        });
                      return h + (hasSubLine ? 24 : 18);
                    }, 0);

                    const estHeight = 48 + bodyHeight + (isLastChunk ? 20 : 0);

                    matrixBlocks.push({
                      key: `pdf-srv-${sectionKey}-${metricCfg.key}-${dBlockIdx}-${rChunkIdx}`,
                      startLabel: firstLabel,
                      endLabel: lastLabel,
                      estHeight,
                      element: (
                        <div
                          key={`blk-srv-${sectionKey}-${metricCfg.key}-${dBlockIdx}-${rChunkIdx}`}
                          style={{ marginBottom: 8 }}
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
                              fontSize: 8.2,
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
                                <th
                                  style={{
                                    padding: "3.5px 3px",
                                    textAlign: "center",
                                    width: "26px",
                                  }}
                                >
                                  #
                                </th>
                                <th
                                  style={{
                                    padding: "3.5px 4px",
                                    textAlign: "left",
                                    width: "144px",
                                  }}
                                >
                                  {entityLabel}
                                </th>
                                {dBlock.map((d) => (
                                  <th
                                    key={`th-${sectionKey}-${metricCfg.key}-${d.key}`}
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
                                    padding: "3.5px 4px",
                                    textAlign: "right",
                                    width: "74px",
                                  }}
                                >
                                  Total
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {rChunk.map((item, idx) => {
                                const rowBlockTotal = dBlock.reduce(
                                  (s, d) =>
                                    s +
                                    (item.dailyMap?.[d.key]?.[metricCfg.key] ||
                                      0),
                                  0,
                                );
                                return (
                                  <tr
                                    key={`tr-${sectionKey}-${metricCfg.key}-${item.key || idx}`}
                                    style={{
                                      background:
                                        idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                                      borderBottom: "1px solid #e2e8f0",
                                    }}
                                  >
                                    <td
                                      style={{
                                        padding: "3px 3px",
                                        textAlign: "center",
                                        color: "#64748b",
                                      }}
                                    >
                                      {rChunkIdx * effectiveChunkSize + idx + 1}
                                    </td>
                                    <td
                                      style={{
                                        padding: "3px 4px",
                                        fontWeight: 700,
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {getEntityName(item)}
                                    </td>
                                    {dBlock.map((d) => {
                                      const cell = item.dailyMap?.[d.key];
                                      const val = cell?.[metricCfg.key] || 0;
                                      const cellTrans =
                                        cell?.all_server_trans_counts || 0;
                                      const cellIss =
                                        cell?.issude_server_trans_counts || 0;
                                      return (
                                        <td
                                          key={`td-${sectionKey}-${metricCfg.key}-${item.key}-${d.key}`}
                                          style={{
                                            padding: "3px 3px",
                                            textAlign: "right",
                                            color:
                                              val > 0
                                                ? metricCfg.color
                                                : "#cbd5e1",
                                            fontWeight: val > 0 ? 700 : 400,
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          <div>
                                            {val > 0
                                              ? formatMetricValue(
                                                  val,
                                                  metricCfg,
                                                )
                                              : "–"}
                                          </div>
                                          {isValOrPurchMetric &&
                                            val > 0 &&
                                            (cellTrans > 0 || cellIss > 0) && (
                                              <div
                                                style={{
                                                  fontSize: 6.4,
                                                  fontWeight: 600,
                                                  color: "#64748b",
                                                  lineHeight: 1.1,
                                                }}
                                              >
                                                {cellTrans}t &bull; {cellIss}i
                                              </div>
                                            )}
                                        </td>
                                      );
                                    })}
                                    <td
                                      style={{
                                        padding: "3px 4px",
                                        textAlign: "right",
                                        fontWeight: 800,
                                        color:
                                          rowBlockTotal > 0
                                            ? metricCfg.color
                                            : "#94a3b8",
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {rowBlockTotal > 0
                                        ? formatMetricValue(
                                            rowBlockTotal,
                                            metricCfg,
                                          )
                                        : "–"}
                                    </td>
                                  </tr>
                                );
                              })}
                              {isLastChunk && (
                                <tr
                                  style={{
                                    background: `${metricCfg.color}12`,
                                    borderTop: `2px solid ${metricCfg.color}`,
                                    fontWeight: 800,
                                  }}
                                >
                                  <td
                                    colSpan={2}
                                    style={{ padding: "4px 4px" }}
                                  >
                                    GRAND TOTAL
                                  </td>
                                  {dBlock.map((d) => {
                                    const colSum = sortedMetricRecords.reduce(
                                      (s, item) =>
                                        s +
                                        (item.dailyMap?.[d.key]?.[
                                          metricCfg.key
                                        ] || 0),
                                      0,
                                    );
                                    return (
                                      <td
                                        key={`tot-${sectionKey}-${metricCfg.key}-${d.key}`}
                                        style={{
                                          padding: "4px 3px",
                                          textAlign: "right",
                                          color:
                                            colSum > 0
                                              ? metricCfg.color
                                              : "#94a3b8",
                                          whiteSpace: "nowrap",
                                        }}
                                      >
                                        {colSum > 0
                                          ? formatMetricValue(colSum, metricCfg)
                                          : "–"}
                                      </td>
                                    );
                                  })}
                                  <td
                                    style={{
                                      padding: "4px 4px",
                                      textAlign: "right",
                                      color: metricCfg.color,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {blockTotalAll > 0
                                      ? formatMetricValue(
                                          blockTotalAll,
                                          metricCfg,
                                        )
                                      : "–"}
                                  </td>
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

                matrixBlocks.forEach((blk) => {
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
                      key={`pdf-srv-${sectionKey}-mat-${metricCfg.key}-p-${pageIdx}`}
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

            // SECTION 3: Branch Matrix (Date-Wise / Month-Wise Per Server Metric)
            appendPackedMatrixPdfPages({
              sectionKey: "br",
              sectionTitle: `BRANCH BREAKDOWN — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              entityLabel: "Branch",
              getEntityName: (b) => b.branch_name,
              records: branchList,
              maxRowsPerChunk: 28,
            });

            // SECTION 4: Course Breakdown — Filtered & Company-Wide Top 10
            const renderCourseSummaryTable = (
              list,
              headerBg,
              emptyLabel,
              {
                startRank = 1,
                showGrandTotal = true,
                totalSourceList = list,
              } = {},
            ) => {
              const totTrans = totalSourceList.reduce(
                (s, c) => s + (c.trans_count || 0),
                0,
              );
              const totVal = totalSourceList.reduce(
                (s, c) => s + (c.raised_amount || 0),
                0,
              );
              const totPurch = totalSourceList.reduce(
                (s, c) => s + (c.purchased_amount || 0),
                0,
              );
              const totIssued = totalSourceList.reduce(
                (s, c) => s + (c.issued_count || 0),
                0,
              );

              return (
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 9,
                  }}
                >
                  <thead>
                    <tr style={{ background: headerBg, color: "#ffffff" }}>
                      <th
                        style={{
                          padding: "5.5px",
                          textAlign: "center",
                          width: "36px",
                        }}
                      >
                        #
                      </th>
                      <th style={{ padding: "5.5px", textAlign: "left" }}>
                        Course Name
                      </th>
                      <th style={{ padding: "5.5px", textAlign: "right" }}>
                        Transactions
                      </th>
                      <th style={{ padding: "5.5px", textAlign: "right" }}>
                        Valuation
                      </th>
                      <th style={{ padding: "5.5px", textAlign: "right" }}>
                        Purchased
                      </th>
                      <th style={{ padding: "5.5px", textAlign: "right" }}>
                        Issued
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          style={{
                            padding: "14px",
                            textAlign: "center",
                            color: "#94a3b8",
                          }}
                        >
                          {emptyLabel}
                        </td>
                      </tr>
                    ) : (
                      <>
                        {list.map((c, idx) => (
                          <tr
                            key={c.key || `${startRank}-${idx}`}
                            style={{
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            <td
                              style={{
                                padding: "4.5px 5.5px",
                                textAlign: "center",
                                color: "#64748b",
                              }}
                            >
                              {startRank + idx}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5.5px",
                                fontWeight: 700,
                              }}
                            >
                              {c.course_name}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5.5px",
                                textAlign: "right",
                                color: "#4f46e5",
                                fontWeight: 700,
                              }}
                            >
                              {formatCount(c.trans_count)}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5.5px",
                                textAlign: "right",
                                color: "#d97706",
                                fontWeight: 600,
                              }}
                            >
                              {formatINR(c.raised_amount)}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5.5px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatINR(c.purchased_amount)}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5.5px",
                                textAlign: "right",
                                color: "#059669",
                                fontWeight: 700,
                              }}
                            >
                              {formatCount(c.issued_count)}
                            </td>
                          </tr>
                        ))}
                        {showGrandTotal && (
                          <tr
                            style={{
                              background: "#f5f3ff",
                              borderTop: "2px solid #4f46e5",
                              fontWeight: 800,
                            }}
                          >
                            <td colSpan={2} style={{ padding: "5.5px" }}>
                              GRAND TOTAL ({totalSourceList.length} Courses)
                            </td>
                            <td
                              style={{
                                padding: "5.5px",
                                textAlign: "right",
                                color: "#4f46e5",
                              }}
                            >
                              {formatCount(totTrans)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px",
                                textAlign: "right",
                                color: "#d97706",
                              }}
                            >
                              {formatINR(totVal)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px",
                                textAlign: "right",
                                color: "#0284c7",
                              }}
                            >
                              {formatINR(totPurch)}
                            </td>
                            <td
                              style={{
                                padding: "5.5px",
                                textAlign: "right",
                                color: "#059669",
                              }}
                            >
                              {formatCount(totIssued)}
                            </td>
                          </tr>
                        )}
                      </>
                    )}
                  </tbody>
                </table>
              );
            };

            const filteredCourses = parsedData.allFilteredCourses || [];
            const companyCourses = parsedData.allCompanyCourses || [];
            if (filteredCourses.length <= 14) {
              pdfPages.push(
                <div
                  key="pdf-srv-courses"
                  className="accounts_pdf_page"
                  style={PDF_PAGE_STYLE}
                >
                  <div>
                    {renderPdfSectionHeader(
                      "COURSE SERVER BREAKDOWN — SUMMARY",
                      "Filtered Server Courses & Company-Wide Top 10 Server Courses",
                      "#059669",
                    )}
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: "#065f46",
                        marginBottom: 5,
                      }}
                    >
                      Filtered Courses ({filteredCourses.length})
                    </div>
                    {renderCourseSummaryTable(
                      filteredCourses,
                      "#065f46",
                      "No filtered course records available",
                    )}
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: "#1e1b4b",
                        marginTop: 16,
                        marginBottom: 5,
                      }}
                    >
                      Company-Wide Top 10 Courses ({companyCourses.length})
                    </div>
                    {renderCourseSummaryTable(
                      companyCourses,
                      "#4338ca",
                      "No company-wide course records available",
                    )}
                  </div>
                </div>,
              );
            } else {
              const filteredChunks = [];
              for (let i = 0; i < filteredCourses.length; i += 28) {
                filteredChunks.push({
                  startIndex: i,
                  rows: filteredCourses.slice(i, i + 28),
                });
              }
              const lastChunk = filteredChunks[filteredChunks.length - 1];
              const fitsCompanyOnLast = lastChunk.rows.length <= 14;

              filteredChunks.forEach((chunk, cIdx) => {
                const isLast = cIdx === filteredChunks.length - 1;
                pdfPages.push(
                  <div
                    key={`pdf-srv-courses-filt-${cIdx}`}
                    className="accounts_pdf_page"
                    style={PDF_PAGE_STYLE}
                  >
                    <div>
                      {renderPdfSectionHeader(
                        `COURSE SERVER BREAKDOWN — FILTERED (${cIdx + 1}/${filteredChunks.length})`,
                        `${filteredCourses.length} Filtered Courses Ranked by Server Transactions`,
                        "#059669",
                      )}
                      {renderCourseSummaryTable(
                        chunk.rows,
                        "#065f46",
                        "No filtered course records available",
                        {
                          startRank: chunk.startIndex + 1,
                          showGrandTotal: isLast,
                          totalSourceList: filteredCourses,
                        },
                      )}
                      {isLast && fitsCompanyOnLast && (
                        <>
                          <div
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: "#1e1b4b",
                              marginTop: 16,
                              marginBottom: 5,
                            }}
                          >
                            Company-Wide Top 10 Courses ({companyCourses.length}
                            )
                          </div>
                          {renderCourseSummaryTable(
                            companyCourses,
                            "#4338ca",
                            "No company-wide course records available",
                          )}
                        </>
                      )}
                    </div>
                  </div>,
                );
              });

              if (!fitsCompanyOnLast) {
                pdfPages.push(
                  <div
                    key="pdf-srv-courses-company"
                    className="accounts_pdf_page"
                    style={PDF_PAGE_STYLE}
                  >
                    <div>
                      {renderPdfSectionHeader(
                        "COURSE SERVER BREAKDOWN — COMPANY TOP 10",
                        "Company-Wide Top 10 Server Courses",
                        "#4338ca",
                      )}
                      {renderCourseSummaryTable(
                        companyCourses,
                        "#4338ca",
                        "No company-wide course records available",
                      )}
                    </div>
                  </div>,
                );
              }
            }

            // SECTION 5: Course Matrix (Date-Wise / Month-Wise Per Server Metric)
            appendPackedMatrixPdfPages({
              sectionKey: "cr",
              sectionTitle: `COURSE BREAKDOWN — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
              entityLabel: "Course Name",
              getEntityName: (c) => c.course_name,
              records: filteredCourses,
              maxRowsPerChunk: 34,
            });

            if (companyCourses.length > 0) {
              appendPackedMatrixPdfPages({
                sectionKey: "cr-cmp",
                sectionTitle: `COMPANY TOP 10 COURSES — ${isMonthWise ? "MONTH-WISE" : "DATE-WISE"}`,
                entityLabel: "Course Name",
                getEntityName: (c) => c.course_name,
                records: companyCourses,
                maxRowsPerChunk: 34,
              });
            }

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
                      <span>ACTE CRM Server Detailed Report</span>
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
