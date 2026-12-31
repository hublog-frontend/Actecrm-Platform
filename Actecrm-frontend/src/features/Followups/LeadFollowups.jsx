import React, { useEffect, useMemo, useRef, useState } from "react";
import "./LeadFollowups.css";
import "../Lead/styles.css";
import {
  Badge,
  Button,
  Checkbox,
  Col,
  Drawer,
  Grid,
  Popover,
  Row,
  Skeleton,
  Spin,
  Tooltip,
  message,
} from "antd";
import { RedoOutlined } from "@ant-design/icons";
import { MdOutlineSpeed } from "react-icons/md";
import {
  FiAlertCircle,
  FiArrowDown,
  FiArrowUp,
  FiAward,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiFilter,
  FiHelpCircle,
  FiMessageSquare,
  FiMinusCircle,
  FiPhone,
  FiPhoneCall,
  FiPhoneForwarded,
  FiPhoneIncoming,
  FiPhoneMissed,
  FiPower,
  FiSun,
  FiTrash2,
  FiUser,
  FiUserCheck,
} from "react-icons/fi";
import { IoFilter } from "react-icons/io5";
import { CiSearch } from "react-icons/ci";
import { IoIosClose } from "react-icons/io";
import { AiOutlineEdit } from "react-icons/ai";
import {
  FaRegAddressCard,
  FaRegEye,
  FaRegSnowflake,
  FaWhatsapp,
} from "react-icons/fa";
import { HiOutlineAcademicCap, HiOutlineFire } from "react-icons/hi2";
import { useSelector } from "react-redux";
import moment from "moment";
import {
  getAllBranches,
  getAllDownlineUsers,
  getBranches,
  getFollowupsDashboardData,
  getLeadById,
  getLeadFollowupDetails,
  getLeadType,
  getTableColumns,
  getUsers,
  getUsersByRole,
  updateTableColumns,
} from "../ApiService/action";
import { CommonMessage } from "../Common/CommonMessage";
import CommonSpinner from "../Common/CommonSpinner";
import CommonDnd from "../Common/CommonDnd";
import FollowUpDrawerForm from "../Lead/FollowUpDrawerForm";
import ViewLeadDetails from "../Lead/ViewLeadDetails";
import AddNewLead from "../Lead/AddNewLead";
import MakeAsCustomer from "../Lead/MakeAsCustomer";
import CustomerCelebrationOverlay from "../Common/CustomerCelebrationOverlay";
import {
  enrichLeadTypesWithIcons,
  getLeadScoreBand,
  getLeadTempVisual,
  LEAD_TEMP_OPTIONS,
} from "../Lead/leadTypeVisuals";
import CommonTable from "../Common/CommonTable";
import CommonSelectField from "../Common/CommonSelectField";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import RegionBranchSummaryCard from "../Common/RegionBranchSummaryCard";
import OverflowTooltip from "../Common/OverflowTooltip";
import CandidateNumberWithWhatsApp from "../Common/CandidateNumberWithWhatsApp";

const STATUS_PILLS = [
  { key: "all", label: "All", bucketClass: "all" },
  {
    key: "communicated",
    label: "Communicated",
    bucketClass: "communicated_bucket",
  },
  {
    key: "not_communicated",
    label: "Not Communicated",
    bucketClass: "not_communicated_bucket",
  },
];

function FollowupCommHistoryPopover({
  leadId,
  statusLabel,
  commRowClass,
  dotColor,
  isCommunicated,
  isNotCommunicated,
}) {
  const [histories, setHistories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showAll, setShowAll] = useState(false);

  const handleOpenChange = async (open) => {
    if (!open || !leadId) return;
    setShowAll(false);
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await getLeadFollowupDetails({ lead_id: leadId });
      const list = res?.data?.data?.histories || [];
      setHistories(list);
    } catch (err) {
      console.error("Failed to fetch follow-up history:", err);
      setHistories([]);
      setErrorMsg(
        err?.response?.data?.details ||
          err?.response?.data?.message ||
          "Failed to load follow-up history.",
      );
    } finally {
      setLoading(false);
    }
  };

  const visibleHistories = showAll ? histories : histories.slice(0, 3);

  return (
    <Popover
      trigger={["hover", "click"]}
      placement="right"
      overlayClassName="fu_details_popover"
      onOpenChange={handleOpenChange}
      title={
        <div className="fu_popover_title">
          Follow-Up History{" "}
          {histories.length > 0 ? `(${histories.length})` : ""}
        </div>
      }
      content={
        loading ? (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              minWidth: "300px",
              padding: "22px 0",
            }}
          >
            <Spin size="small" />
          </div>
        ) : errorMsg ? (
          <div
            style={{
              minWidth: "260px",
              padding: "12px 6px",
              textAlign: "center",
              fontSize: "12px",
              color: "#dc2626",
            }}
          >
            {errorMsg}
          </div>
        ) : histories.length === 0 ? (
          <div
            style={{
              minWidth: "240px",
              padding: "12px 4px",
              textAlign: "center",
              fontSize: "12px",
              color: "#64748b",
            }}
          >
            No follow-up history found.
          </div>
        ) : (
          <div>
            <div className="fu_popover_history_list">
              {visibleHistories.map((hItem, hIdx) => {
                const prevItem = histories[hIdx + 1];
                const hasScore =
                  hItem.lead_score !== null && hItem.lead_score !== undefined;
                const currScore = hasScore ? Number(hItem.lead_score) : null;
                const prevScore =
                  prevItem?.lead_score !== null &&
                  prevItem?.lead_score !== undefined
                    ? Number(prevItem.lead_score)
                    : null;
                const scoreDiff =
                  currScore !== null && prevScore !== null
                    ? currScore - prevScore
                    : 0;
                const isItemComm = Number(hItem.communication_status) === 1;
                const tempVisual = hItem.lead_status_name
                  ? getLeadTempVisual(
                      hItem.lead_status_id || hItem.lead_status_name,
                    )
                  : null;
                const modeLower = (hItem.contact_mode_name || "").toLowerCase();
                const isWhatsappMode = modeLower.includes("whatsapp");
                const isResponseReceived =
                  (hItem.response_status || "").toLowerCase() === "received";

                return (
                  <div
                    key={hItem.id || hIdx}
                    className={`fu_popover_history_item ${
                      isItemComm
                        ? "fu_popover_history_item--comm"
                        : "fu_popover_history_item--not-comm"
                    }`}
                  >
                    <div className="fu_popover_history_top">
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "10.5px",
                          fontWeight: 600,
                          lineHeight: 1,
                          padding: "3px 8px",
                          borderRadius: "999px",
                          background: isItemComm ? "#ecfdf5" : "#fff7ed",
                          color: isItemComm ? "#047857" : "#c2410c",
                          border: isItemComm
                            ? "1px solid #a7f3d0"
                            : "1px solid #fed7aa",
                        }}
                      >
                        {isItemComm ? (
                          <FiPhoneCall size={10} color="#059669" />
                        ) : (
                          <FiPhoneMissed size={10} color="#ea580c" />
                        )}
                        <span>{hItem.communication_status_name || "-"}</span>
                      </span>

                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        {hItem.lead_status_name && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              fontSize: "10px",
                              fontWeight: 600,
                              lineHeight: 1,
                              color: tempVisual?.color || "#334155",
                              background: tempVisual?.color
                                ? `${tempVisual.color}16`
                                : "#f1f5f9",
                              border: tempVisual?.color
                                ? `1px solid ${tempVisual.color}38`
                                : "1px solid #e2e8f0",
                              padding: "3px 7px",
                              borderRadius: "999px",
                            }}
                          >
                            {tempVisual?.icon}
                            <span>{hItem.lead_status_name}</span>
                          </span>
                        )}
                        {hasScore && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                              fontSize: "10px",
                              fontWeight: 700,
                              lineHeight: 1,
                              padding: "3px 7px",
                              borderRadius: "999px",
                              background:
                                scoreDiff > 0
                                  ? "#ecfdf5"
                                  : scoreDiff < 0
                                    ? "#fef2f2"
                                    : "#f1f5f9",
                              color:
                                scoreDiff > 0
                                  ? "#15803d"
                                  : scoreDiff < 0
                                    ? "#dc2626"
                                    : "#475569",
                              border:
                                scoreDiff > 0
                                  ? "1px solid #bbf7d0"
                                  : scoreDiff < 0
                                    ? "1px solid #fecaca"
                                    : "1px solid #e2e8f0",
                            }}
                          >
                            <MdOutlineSpeed size={11} />
                            {scoreDiff > 0 && <FiArrowUp size={10} />}
                            {scoreDiff < 0 && <FiArrowDown size={10} />}
                            <span>LS {currScore}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {hItem.comments && (
                      <div className="fu_popover_history_comment_wrap">
                        <FiMessageSquare
                          size={12}
                          color="#6366f1"
                          style={{ flexShrink: 0, marginTop: "2px" }}
                        />
                        <div className="fu_popover_history_comment">
                          {hItem.comments}
                        </div>
                      </div>
                    )}

                    {(hItem.contact_mode_name ||
                      hItem.next_follow_up_date ||
                      hItem.response_status) && (
                      <div className="fu_popover_history_chips">
                        {hItem.contact_mode_name && (
                          <span
                            className="fu_popover_history_chip"
                            style={
                              !isItemComm
                                ? {
                                    background: "#fff7ed",
                                    border: "1px solid #fed7aa",
                                    color: "#c2410c",
                                  }
                                : isWhatsappMode
                                  ? {
                                      background: "#f0fdf4",
                                      border: "1px solid #bbf7d0",
                                      color: "#15803d",
                                    }
                                  : {
                                      background: "#eff6ff",
                                      border: "1px solid #bfdbfe",
                                      color: "#1d4ed8",
                                    }
                            }
                          >
                            {!isItemComm ? (
                              <FiPhoneMissed size={10} color="#ea580c" />
                            ) : isWhatsappMode ? (
                              <FaWhatsapp size={11} color="#16a34a" />
                            ) : (
                              <FiPhoneCall size={10} color="#2563eb" />
                            )}
                            <span>
                              {!isItemComm ? "Reason" : "Mode"}:{" "}
                              <b>{hItem.contact_mode_name}</b>
                            </span>
                          </span>
                        )}
                        {hItem.next_follow_up_date && (
                          <span
                            className="fu_popover_history_chip"
                            style={{
                              background: "#eef2ff",
                              border: "1px solid #c7d2fe",
                              color: "#3730a3",
                            }}
                          >
                            <FiCalendar size={10} color="#4f46e5" />
                            <span>
                              Next:{" "}
                              <b>
                                {moment(hItem.next_follow_up_date).format(
                                  "DD MMM YYYY",
                                )}
                              </b>
                            </span>
                          </span>
                        )}
                      </div>
                    )}

                    <div className="fu_popover_history_meta">
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontWeight: 500,
                          color: "#475569",
                        }}
                      >
                        <FiUser size={10} color="#6366f1" />
                        <span>
                          {hItem.updated_by && hItem.updated_by_name
                            ? `${hItem.updated_by} - ${hItem.updated_by_name}`
                            : hItem.updated_by_name || hItem.updated_by || "-"}
                        </span>
                      </span>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <FiClock size={10} color="#64748b" />
                        <span>
                          {hItem.updated_date
                            ? moment(hItem.updated_date).format(
                                "DD MMM YYYY, hh:mm A",
                              )
                            : "-"}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {histories.length > 3 && (
              <div className="fu_popover_showmore_wrap">
                <Button
                  type="link"
                  size="small"
                  style={{ fontSize: "11.5px", fontWeight: 600 }}
                  onClick={() => setShowAll((prev) => !prev)}
                >
                  {showAll
                    ? "Show Less"
                    : `Show More (${histories.length - 3})`}
                </Button>
              </div>
            )}
          </div>
        )
      }
    >
      <div
        role="button"
        tabIndex={0}
        className={`fu_combined_comm_row ${commRowClass}`}
      >
        {isCommunicated ? (
          <FiPhoneCall size={11} color="#059669" />
        ) : isNotCommunicated ? (
          <FiPhoneMissed size={11} color="#ea580c" />
        ) : (
          <span
            className="fu_comm_badge_dot"
            style={{ backgroundColor: dotColor }}
          />
        )}
        <span>{statusLabel}</span>
      </div>
    </Popover>
  );
}

export default function LeadFollowups() {
  const downlineUsers = useSelector((state) => state.downlineusers || []);
  const childUsers = useSelector((state) => state.childusers || []);
  const permissions = useSelector((state) => state.userpermissions || []);
  const screens = Grid.useBreakpoint();
  const isLargeScreen = Boolean(screens.lg);
  const isVeryLargeScreen = Boolean(screens.xxl);

  const loginUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("loginUserDetails") || "{}");
    } catch {
      return {};
    }
  }, []);

  // Filters & Pagination State
  const [searchInput, setSearchInput] = useState("");
  const searchTimeoutRef = useRef(null);
  const [regionId, setRegionId] = useState(null);
  const [branchId, setBranchId] = useState(null);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const selectedUserIdsRef = useRef([]);
  const [allDownliners, setAllDownliners] = useState([]);
  const [defaultAllDownliners, setDefaultAllDownliners] = useState([]);
  const prevSelectedUserIdsRef = useRef(JSON.stringify([]));
  const [selectedDates, setSelectedDates] = useState([
    moment().format("YYYY-MM-DD"),
    moment().format("YYYY-MM-DD"),
  ]);
  const [leadStatusId, setLeadStatusId] = useState(null);
  const [actionFilter, setActionFilter] = useState("all");
  const [subActionFilter, setSubActionFilter] = useState("all");
  const [kpiFilter, setKpiFilter] = useState("unhandled");
  const [pagination, setPagination] = useState({ page: 1, limit: 10 });

  // Dropdown Options (Admissions.jsx pattern)
  const [branchOptions, setBranchOptions] = useState([]);
  const [subUsers, setSubUsers] = useState([]);

  // Data State
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    total_followups: 0,
    overdue_count: 0,
    handled_count: 0,
    unhandled_count: 0,
    avg_handling_time_seconds: null,
  });

  const formatHandlingTime = (seconds) => {
    if (
      seconds === null ||
      seconds === undefined ||
      Number.isNaN(Number(seconds))
    ) {
      return "-";
    }
    const s = Math.max(0, Math.round(Number(seconds)));
    if (s < 60) return `${s}s`;
    if (s < 3600) {
      const m = Math.floor(s / 60);
      const remS = s % 60;
      return `${m}m ${remS}s`;
    }
    if (s < 86400) {
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      return `${h}h ${m}m`;
    }
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    return `${d}d ${h}h`;
  };
  const [statusCounts, setStatusCounts] = useState({ all: 0 });
  const [communicationActions, setCommunicationActions] = useState({});
  const [notCommunicationActions, setNotCommunicationActions] = useState({});
  const [leadTempCounts, setLeadTempCounts] = useState({});
  const [regionAndBranchWiseCounts, setRegionAndBranchWiseCounts] = useState(
    [],
  );
  const [rows, setRows] = useState([]);
  const [totalRows, setTotalRows] = useState(0);
  const [avgLeadScore, setAvgLeadScore] = useState(null);

  // View Details Drawer State (ViewLeadDetails)
  const [isOpenViewDrawer, setIsOpenViewDrawer] = useState(false);
  const [viewLeadItem, setViewLeadItem] = useState(null);

  // Edit Lead State (AddNewLead)
  const [isEditMode, setIsEditMode] = useState(false);
  const [editLeadItem, setEditLeadItem] = useState(null);
  const [leadTypeOptions, setLeadTypeOptions] = useState([]);
  const [allBranchesData, setAllBranchesData] = useState([]);
  const [allUsersList, setAllUsersList] = useState([]);

  // Make As Customer Drawer State (MakeAsCustomer)
  const makeAsCustomerRef = useRef();
  const [isOpenPaymentDrawer, setIsOpenPaymentDrawer] = useState(false);
  const [clickedLeadItem, setClickedLeadItem] = useState(null);
  const [raUsers, setRaUsers] = useState([]);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [celebrationData, setCelebrationData] = useState(null);

  // Update Follow-up Drawer State (using existing FollowUpDrawerForm)
  const [isOpenFollowUpDrawer, setIsOpenFollowUpDrawer] = useState(false);
  const [selectedLeadForFollowUp, setSelectedLeadForFollowUp] = useState(null);
  const [followupHistory, setFollowupHistory] = useState([]);
  const [leadHistoryId, setLeadHistoryId] = useState(null);

  // Manage Table Drawer State
  const [isOpenFilterDrawer, setIsOpenFilterDrawer] = useState(false);
  const [updateTableId, setUpdateTableId] = useState(null);
  const [checkAll, setCheckAll] = useState(true);

  // Fetch initial downliners via /api/getMultiUsers (Admissions.jsx pattern)
  useEffect(() => {
    const initDownliners = async () => {
      if (!loginUser?.user_id) {
        fetchFollowups({ pageNumber: 1 });
        return;
      }
      try {
        const response = await getAllDownlineUsers(loginUser.user_id);
        const downliners = response?.data?.data || [];
        const downlinersIds = downliners.map((u) => u.user_id);
        setAllDownliners(downlinersIds);
        setDefaultAllDownliners(downlinersIds);
        fetchFollowups({ downliners: downlinersIds, pageNumber: 1 });
      } catch (error) {
        console.error("all downlines error:", error);
        fetchFollowups({ pageNumber: 1 });
      }
    };
    initDownliners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginUser?.user_id]);

  // Sync initial subUsers from downlineUsers
  useEffect(() => {
    if (!regionId && !branchId) {
      setSubUsers(downlineUsers);
    }
  }, [downlineUsers, regionId, branchId]);

  const getBranchesData = async (regionid) => {
    try {
      const response = await getBranches({ region_id: regionid });
      const branch_data = response?.data?.result || [];
      if (branch_data.length >= 1) {
        if (regionid == 1 || regionid == 2) {
          const reordered = [
            ...branch_data.filter((item) => item.name !== "Online"),
            ...branch_data.filter((item) => item.name === "Online"),
          ];
          setBranchOptions(reordered);
        } else {
          setBranchOptions(branch_data);
          const virtualId = branch_data[0]?.id || null;
          setBranchId(virtualId);
          if (regionid == 3) {
            fetchFollowups({
              regionId: regionid,
              branchId: virtualId,
              downliners: defaultAllDownliners,
              pageNumber: 1,
            });
          }
        }
      } else {
        setBranchOptions([]);
      }
    } catch (error) {
      setBranchOptions([]);
      console.error("getBranches error:", error);
    }
  };

  const getUsersData = async (regId, brId) => {
    const payload = {
      ...(regId && { region_id: regId }),
      ...(brId && { branch_id: brId }),
      page: 1,
      limit: 1000,
    };
    try {
      const response = await getUsers(payload);
      setSubUsers(response?.data?.data?.data || []);
    } catch (error) {
      setSubUsers([]);
      console.error("getUsers error:", error);
    }
  };

  const handleSelectUser = (e) => {
    const value = Array.isArray(e.target.value) ? e.target.value : [];
    selectedUserIdsRef.current = value;
    setSelectedUserIds(value);
  };

  const handleSelectUserBlur = () => {
    const value = Array.isArray(selectedUserIdsRef.current)
      ? selectedUserIdsRef.current
      : [];
    const stringifiedValue = JSON.stringify(value);
    if (prevSelectedUserIdsRef.current === stringifiedValue) {
      return;
    }
    prevSelectedUserIdsRef.current = stringifiedValue;

    setPagination((prev) => ({ ...prev, page: 1 }));
    fetchFollowups({
      downliners: value.length >= 1 ? value : allDownliners,
      pageNumber: 1,
    });
  };

  const fetchFollowups = (overrides = {}) => {
    getFollowupsData(
      overrides.downliners !== undefined
        ? overrides.downliners
        : Array.isArray(selectedUserIdsRef.current) &&
            selectedUserIdsRef.current.length > 0
          ? selectedUserIdsRef.current
          : allDownliners,
      overrides.regionId !== undefined ? overrides.regionId : regionId,
      overrides.branchId !== undefined ? overrides.branchId : branchId,
      overrides.fromDate !== undefined
        ? overrides.fromDate
        : selectedDates?.[0] || "",
      overrides.toDate !== undefined
        ? overrides.toDate
        : selectedDates?.[1] || "",
      overrides.leadStatusId !== undefined
        ? overrides.leadStatusId
        : leadStatusId,
      overrides.actionFilter !== undefined
        ? overrides.actionFilter
        : actionFilter,
      overrides.subActionFilter !== undefined
        ? overrides.subActionFilter
        : subActionFilter,
      overrides.kpiFilter !== undefined ? overrides.kpiFilter : kpiFilter,
      overrides.search !== undefined ? overrides.search : searchInput.trim(),
      overrides.pageNumber !== undefined
        ? overrides.pageNumber
        : pagination.page,
      overrides.limit !== undefined ? overrides.limit : pagination.limit,
    );
  };

  const getFollowupsData = async (
    downlinersParam,
    regionParam,
    branchParam,
    fromDateParam,
    toDateParam,
    leadStatusParam,
    actionFilterParam,
    subActionFilterParam,
    kpiFilterParam,
    searchParam,
    pageParam,
    limitParam,
  ) => {
    setLoading(true);
    try {
      const res = await getFollowupsDashboardData({
        user_ids: downlinersParam,
        region_id: regionParam || "",
        branch_id: branchParam || "",
        from_date: fromDateParam || "",
        to_date: toDateParam || "",
        lead_status_id: leadStatusParam || "",
        communication_status: actionFilterParam || "all",
        action_filter: subActionFilterParam || "all",
        kpi_filter: kpiFilterParam || "unhandled",
        search: searchParam || "",
        page: pageParam,
        limit: limitParam,
      });

      const payload = res?.data?.data || {};
      setSummary(payload.summary || {});
      setStatusCounts(payload.status_counts || { all: 0 });
      setCommunicationActions(payload.communication_actions || {});
      setNotCommunicationActions(payload.not_communication_actions || {});
      setLeadTempCounts(payload.lead_temp_counts || {});
      setRegionAndBranchWiseCounts(payload.branch_counts || []);
      setRows(payload.data || []);
      setTotalRows(payload.pagination?.total || 0);
      setPagination({
        page: Number(payload.pagination?.page || pageParam || 1),
        limit: Number(payload.pagination?.limit || limitParam || 10),
      });
      setAvgLeadScore(payload.avg_lead_score ?? null);
    } catch (error) {
      console.error("Failed to fetch follow-ups:", error);
      setRegionAndBranchWiseCounts([]);
      message.error("Failed to load follow-ups");
    } finally {
      setLoading(false);
    }
  };

  const getRaUsers = async () => {
    try {
      const response = await getUsersByRole({ role: "RA" });
      setRaUsers(response?.data?.data?.data || []);
    } catch (error) {
      setRaUsers([]);
      console.error("get ra users error:", error);
    }
  };

  const ensureLeadSupportData = async () => {
    if (
      leadTypeOptions.length > 0 &&
      allBranchesData.length > 0 &&
      allUsersList.length > 0
    ) {
      return;
    }
    try {
      const [ltRes, brRes, usRes] = await Promise.all([
        leadTypeOptions.length === 0 ? getLeadType().catch(() => null) : null,
        allBranchesData.length === 0
          ? getAllBranches().catch(() => null)
          : null,
        allUsersList.length === 0
          ? getUsers({ page: 1, limit: 1000 }).catch(() => null)
          : null,
      ]);
      if (ltRes) setLeadTypeOptions(ltRes?.data?.result || []);
      if (brRes) setAllBranchesData(brRes?.data?.result || []);
      if (usRes) setAllUsersList(usRes?.data?.data?.data || []);
    } catch (err) {
      console.error("Failed to load support data:", err);
    }
  };

  const openViewDrawer = async (record) => {
    setViewLeadItem(record);
    setIsOpenViewDrawer(true);
    try {
      const res = await getLeadById(record.id);
      if (res?.data?.data) {
        setViewLeadItem({ ...record, ...res.data.data });
      }
    } catch (err) {
      console.error("Failed to fetch lead details:", err);
    }
  };

  const openEditLead = async (record) => {
    await ensureLeadSupportData();
    let fullRecord = record;
    try {
      const res = await getLeadById(record.id);
      if (res?.data?.data) {
        fullRecord = { ...record, ...res.data.data };
      }
    } catch (err) {
      console.error("Failed to fetch lead for edit:", err);
    }
    setEditLeadItem(fullRecord);
    setIsEditMode(true);
  };

  const openMakeAsCustomer = async (record) => {
    if (permissions.length > 0 && !permissions.includes("Edit Lead Button")) {
      CommonMessage("error", "Access Denied");
      return;
    }
    if (
      record?.lead_type_id == null ||
      record?.lead_type_id === "" ||
      record?.lead_type_id === 0
    ) {
      CommonMessage(
        "error",
        "Please fill in the Lead Source section in the Add Lead form",
      );
      return;
    }
    if (
      record?.primary_course_id == null ||
      record?.primary_course_id === "" ||
      record?.primary_course_id === 0
    ) {
      CommonMessage(
        "error",
        "Please fill in the Course section in the Add Lead form",
      );
      return;
    }

    await ensureLeadSupportData();
    if (raUsers.length === 0) {
      getRaUsers();
    }

    let fullRecord = record;
    try {
      const res = await getLeadById(record.id);
      if (res?.data?.data) {
        fullRecord = { ...record, ...res.data.data };
      }
    } catch (err) {
      console.error("Failed to fetch lead for make as customer:", err);
    }

    setClickedLeadItem(fullRecord);
    setIsOpenPaymentDrawer(true);
    setTimeout(() => {
      const drawerBody = document.querySelector(
        "#leadmanager_paymentdetails_drawer .ant-drawer-body",
      );
      if (drawerBody) {
        drawerBody.scrollTo({ top: 0, behavior: "smooth" });
      }
    }, 100);
  };

  const closeMakeAsCustomerDrawer = () => {
    setIsOpenPaymentDrawer(false);
    setClickedLeadItem(null);
  };

  const openFollowUpForm = async (record) => {
    setSelectedLeadForFollowUp({
      ...record,
      name: record.name || record.candidate_name,
      lead_assigned_to_id: record.lead_assigned_to_id || record.assigned_to,
      lead_assigned_to_name:
        record.lead_assigned_to_name || record.counsellor_name,
    });
    try {
      const response = await getLeadById(record.id);
      const details = response?.data?.data;
      if (details) {
        setSelectedLeadForFollowUp({
          ...record,
          ...details,
          name: details.name || record.candidate_name,
          lead_assigned_to_id:
            details.lead_assigned_to_id ||
            details.assigned_to ||
            record.assigned_to,
          lead_assigned_to_name:
            details.lead_assigned_to_name ||
            details.user_name ||
            record.counsellor_name,
        });
      }
      if (details && details.history && details.history.length > 0) {
        const merged = details.history.map((item) => ({
          ...item,
          date: item.updated_date || item.created_date,
        }));
        merged.sort((a, b) => new Date(b.date) - new Date(a.date));
        setFollowupHistory(merged);
        setLeadHistoryId(
          details.lead_history_id || record.lead_history_id || null,
        );
      } else {
        setFollowupHistory([]);
        setLeadHistoryId(record.lead_history_id || null);
      }
    } catch {
      setFollowupHistory([]);
      setLeadHistoryId(record.lead_history_id || null);
    }
    setIsOpenFollowUpDrawer(true);
  };

  const handleResetFilters = () => {
    const today = moment().format("YYYY-MM-DD");

    setSearchInput("");
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    setRegionId(null);
    setBranchId(null);
    setBranchOptions([]);
    setSubUsers(downlineUsers);
    setSelectedUserIds([]);
    selectedUserIdsRef.current = [];
    prevSelectedUserIdsRef.current = "[]";
    setAllDownliners(defaultAllDownliners);
    prevSelectedUserIdsRef.current = JSON.stringify([]);
    setSelectedDates([today, today]);
    setLeadStatusId(null);
    setActionFilter("all");
    setSubActionFilter("all");
    setKpiFilter("unhandled");
    setPagination({ page: 1, limit: 10 });

    fetchFollowups({
      search: "",
      regionId: null,
      branchId: null,
      downliners: defaultAllDownliners,
      fromDate: today,
      toDate: today,
      leadStatusId: null,
      actionFilter: "all",
      subActionFilter: "all",
      kpiFilter: "unhandled",
      pageNumber: 1,
      limit: 10,
    });
  };

  const baseColumns = useMemo(
    () => [
      {
        title: "Sl. No",
        key: "sl_no",
        dataIndex: "sl_no",
        width: 60,
        isChecked: true,
        render: (_, __, index) =>
          (pagination.page - 1) * pagination.limit + index + 1,
      },
      {
        title: "Sale Executive",
        key: "assigned_to",
        dataIndex: "assigned_to",
        width: 90,
        isChecked: true,
        render: (text, record) => {
          const viewId = record.assigned_to_view_user_id || text || "-";
          const lead_executive = `${viewId} - ${record.counsellor_name || ""}`;
          return (
            <div style={{ textAlign: "center", width: "100%" }}>
              <OverflowTooltip title={lead_executive} children={viewId} />
            </div>
          );
        },
      },
      {
        title: "Next Follow Up",
        key: "next_follow_up_date",
        dataIndex: "next_follow_up_date",
        width: 165,
        isChecked: true,
        render: (text, record) => {
          const commStatus =
            record.communication_status != null
              ? Number(record.communication_status)
              : null;
          const isCommunicated = commStatus === 1;
          const isNotCommunicated = commStatus === 2;

          const commRowClass = isCommunicated
            ? "fu_combined_comm_row--communicated"
            : isNotCommunicated
              ? "fu_combined_comm_row--not-communicated"
              : "fu_combined_comm_row--unknown";
          const dotColor = isCommunicated
            ? "#16a34a"
            : isNotCommunicated
              ? "#ea580c"
              : "#94a3b8";
          const statusLabel = isCommunicated
            ? "Communicated"
            : isNotCommunicated
              ? "Not Communicated"
              : "Unknown";

          const leadId = record.lead_id || record.id;

          return (
            <div className="fu_combined_card">
              <div
                className="fu_combined_date_row"
                onClick={() => openFollowUpForm(record)}
                title="Update Follow-Up"
              >
                <span className="fu_combined_date_left">
                  <FiCalendar size={11} color="#4f46e5" />
                  <span>{text ? moment(text).format("DD/MM/YYYY") : "-"}</span>
                </span>
                <span className="fu_combined_count_badge">
                  {record?.followup_count || 0}
                </span>
              </div>

              <FollowupCommHistoryPopover
                leadId={leadId}
                statusLabel={statusLabel}
                commRowClass={commRowClass}
                dotColor={dotColor}
                isCommunicated={isCommunicated}
                isNotCommunicated={isNotCommunicated}
              />
            </div>
          );
        },
      },
      {
        title: "Candidate",
        key: "candidate_name",
        dataIndex: "candidate_name",
        width: 140,
        isChecked: true,
        render: (text, record) => {
          return (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "2px",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  fontWeight: 600,
                  color: "#0f172a",
                }}
              >
                <OverflowTooltip title={text || "-"}>
                  {text || "-"}
                </OverflowTooltip>
              </span>
              <CandidateNumberWithWhatsApp
                text={record.phone}
                whatsapp={record.whatsapp}
                phoneCode={record.phone_code}
                whatsappPhoneCode={record.whatsapp_phone_code}
              />
            </div>
          );
        },
      },
      {
        title: "Lead Temp.",
        key: "lead_status",
        dataIndex: "lead_status",
        width: 170,
        align: "center",
        isChecked: true,
        render: (text, record) => {
          const tempConfig = {
            "Super Hot": {
              color: "#be123c",
              bg: "#ffe4e6",
              icon: <HiOutlineFire size={13} />,
            },
            Hot: {
              color: "#c2410c",
              bg: "#ffedd5",
              icon: <HiOutlineFire size={13} />,
            },
            Warm: {
              color: "#a16207",
              bg: "#fef3c7",
              icon: <FiSun size={13} />,
            },
            Cold: {
              color: "#1d4ed8",
              bg: "#dbeafe",
              icon: <FaRegSnowflake size={12} />,
            },
            "Only Enquiry": {
              color: "#0284c7",
              bg: "#e0f2fe",
              icon: <FiHelpCircle size={13} />,
            },
            "Not Interested": {
              color: "#991b1b",
              bg: "#991b1b13",
              icon: <FiMinusCircle size={12} />,
            },
            Dormant: {
              color: "#dc2626",
              bg: "#fef2f2",
              icon: <FiTrash2 size={12} />,
            },
            Junk: {
              color: "#dc2626",
              bg: "#fef2f2",
              icon: <FiTrash2 size={12} />,
            },
          };
          const theme = tempConfig[text] || {
            color: "#475569",
            bg: "#f1f5f9",
            icon: null,
          };
          const hasScore =
            record?.lead_score !== null &&
            record?.lead_score !== undefined &&
            record?.lead_score !== "";
          const score = Number(record?.lead_score ?? 0);
          const scoreTheme = getLeadScoreBand(score);
          return (
            <div className="lead_temp_cell_wrap">
              <div className="lead_temp_slot">
                {text ? (
                  <div
                    className="leadfollwup_table_status_container"
                    style={{
                      background: theme.bg,
                      color: theme.color,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                    }}
                  >
                    {theme.icon}
                    <span>{text === "Dormant" ? "Junk" : text}</span>
                  </div>
                ) : (
                  "-"
                )}
              </div>
              {hasScore && (
                <Tooltip
                  title={`Lead Score: ${score} / 100 (${scoreTheme.label})`}
                  placement="top"
                >
                  <span
                    className="lead_score_badge"
                    style={{ "--ls-color": scoreTheme.color }}
                  >
                    <span className="lead_score_icon">
                      <MdOutlineSpeed size={12} />
                    </span>
                    <span className="lead_score_label">LS</span>
                    <span className="lead_score_value">{score}</span>
                  </span>
                </Tooltip>
              )}
            </div>
          );
        },
      },
      {
        title: "Action",
        key: "action",
        dataIndex: "action",
        fixed: "right",
        width: 100,
        isChecked: true,
        render: (_, record) => (
          <div
            className="leadmanager_actionbuttonContainer"
            style={{ justifyContent: "center" }}
          >
            <Tooltip placement="bottom" title="View Lead Details">
              <FaRegEye
                size={14}
                className="leadmanager_action_icon"
                style={{ cursor: "pointer" }}
                onClick={() => openViewDrawer(record)}
              />
            </Tooltip>
            <Tooltip placement="bottom" title="Edit Lead">
              <AiOutlineEdit
                className="leadmanager_action_icon"
                onClick={() => openEditLead(record)}
              />
            </Tooltip>
            {record.is_customer_reg === 1 ? (
              <Tooltip placement="bottom" title="Already a Customer">
                <FaRegAddressCard
                  className="leadmanager_action_icon"
                  color="#2ed573"
                />
              </Tooltip>
            ) : (
              <Tooltip placement="bottom" title="Make as customer">
                <FaRegAddressCard
                  className="leadmanager_action_icon"
                  color="#d32f2f"
                  onClick={() => openMakeAsCustomer(record)}
                />
              </Tooltip>
            )}
          </div>
        ),
      },
    ],
    [pagination.page, pagination.limit],
  );

  const [manageColumns, setManageColumns] = useState(baseColumns);

  // Sync renderers onto manageColumns when pagination changes
  const columnsWithRenderers = useMemo(() => {
    const baseByKey = new Map(baseColumns.map((c) => [c.key, c]));
    return manageColumns
      .map((mc) => {
        const base = baseByKey.get(mc.key);
        return base ? { ...base, isChecked: mc.isChecked } : null;
      })
      .filter(Boolean);
  }, [manageColumns, baseColumns]);

  const visibleTableColumns = useMemo(() => {
    const hasAvg =
      avgLeadScore !== null &&
      avgLeadScore !== undefined &&
      !Number.isNaN(Number(avgLeadScore));
    const avgValue = hasAvg ? Math.round(Number(avgLeadScore)) : 0;
    const avgTheme = getLeadScoreBand(avgValue);

    return columnsWithRenderers
      .filter((col) => col.isChecked && col.key !== "comments")
      .map((col) => {
        if (col.key === "lead_status") {
          return {
            ...col,
            title: (
              <div className="lead_temp_header">
                <span>Lead Temp.</span>
                {hasAvg && (
                  <Tooltip
                    title={`Overall Average Lead Score: ${avgValue} / 100`}
                    placement="top"
                  >
                    <span
                      className="lead_temp_avg_badge"
                      style={{ "--ls-color": avgTheme.color }}
                    >
                      <span className="lead_score_icon">
                        <MdOutlineSpeed size={12} />
                      </span>
                      <span className="lead_score_label">Avg LS</span>
                      <span className="lead_score_value">{avgValue}</span>
                    </span>
                  </Tooltip>
                )}
              </div>
            ),
          };
        }
        return {
          ...col,
          align: "center",
        };
      });
  }, [columnsWithRenderers, avgLeadScore, actionFilter]);

  const baseColumnsRef = useRef(baseColumns);
  baseColumnsRef.current = baseColumns;

  const sanitizeColumnNames = (cols = []) =>
    cols.map((col) => ({
      key: col.key,
      title: typeof col.title === "string" ? col.title : col.key,
      dataIndex: col.dataIndex,
      isChecked: Boolean(col.isChecked),
    }));

  const getTableColumnsData = async (uid) => {
    if (!uid) return;
    const currentBase = baseColumnsRef.current;
    try {
      const response = await getTableColumns(uid);
      const data = response?.data?.data || [];
      const filterPage = data.find((f) => f.page_name === "Followups Page");
      if (!filterPage) {
        setUpdateTableId(null);
        await updateTableColumns({
          user_id: uid,
          id: null,
          page_name: "Followups Page",
          column_names: sanitizeColumnNames(currentBase),
        });
        const refreshRes = await getTableColumns(uid);
        const refreshData = refreshRes?.data?.data || [];
        const createdPage = refreshData.find(
          (f) => f.page_name === "Followups Page",
        );
        if (createdPage) {
          setUpdateTableId(createdPage.id);
        }
        return;
      }
      setUpdateTableId(filterPage.id);
      const saved = Array.isArray(filterPage.column_names)
        ? filterPage.column_names
        : [];
      if (saved.length > 0) {
        const baseByKey = new Map(currentBase.map((c) => [c.key, c]));
        const merged = [];
        const seen = new Set();
        saved.forEach((sc) => {
          const base = baseByKey.get(sc.key);
          if (base && !seen.has(sc.key)) {
            seen.add(sc.key);
            merged.push({ ...base, isChecked: Boolean(sc.isChecked) });
          }
        });
        currentBase.forEach((bc) => {
          if (!seen.has(bc.key)) {
            if (bc.key === "lead_status") {
              const afterIdx = merged.findIndex(
                (m) => m.key === "communication_status",
              );
              if (afterIdx !== -1) {
                merged.splice(afterIdx + 1, 0, bc);
                return;
              }
            }
            merged.push(bc);
          }
        });
        setManageColumns(merged);
        setCheckAll(merged.every((c) => c.isChecked));
      }
    } catch (err) {
      console.error("getTableColumns error:", err);
    }
  };

  useEffect(() => {
    if (loginUser?.user_id) {
      getTableColumnsData(loginUser.user_id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginUser?.user_id]);

  const exportRows = useMemo(
    () =>
      rows.map((r, i) => ({
        "Sl. No": (pagination.page - 1) * pagination.limit + i + 1,
        LE: `${r.assigned_to || ""} - ${r.counsellor_name || ""}`,
        "Next Follow Up": r.next_follow_up_date
          ? moment(r.next_follow_up_date).format("DD/MM/YYYY")
          : "-",
        "Candidate Name": r.candidate_name || "-",
        Email: r.email || "-",
        Mobile: `${r.phone_code || ""} ${r.phone || ""}`.trim(),
        "Followup Status": r.action_name || "-",
        Comments: r.comments || "-",
      })),
    [rows, pagination],
  );

  return (
    <div className="fu_page_wrap">
      {isEditMode ? (
        <AddNewLead
          setActivePage={() => {
            setIsEditMode(false);
            setEditLeadItem(null);
          }}
          leadTypeOptions={leadTypeOptions}
          allBranchesData={allBranchesData}
          subUsers={childUsers}
          updateLeadItem={editLeadItem}
          allUsersList={allUsersList}
          callgetLeadsApi={(dontSwitchTab, isCancel) => {
            if (!isCancel) {
              setEditLeadItem(null);
              fetchFollowups();
            }
            if (!dontSwitchTab) {
              setIsEditMode(false);
            }
          }}
        />
      ) : (
        <>
          {/* Header */}
          <div className="fu_header_row">
            <div>
              <h2 className="fu_title">Lead Follow-up</h2>
              <p className="fu_subtitle">
                Track, manage and convert student enquiries
              </p>
            </div>
            <div className="fu_header_actions">
              <div className="avg_speed_to_lead_pill">
                <span className="avg_speed_to_lead_icon">
                  <FiClock size={11} />
                </span>
                <span className="avg_speed_to_lead_label">
                  Avg. Follow-up Handling Time:
                </span>
                <span className="avg_speed_to_lead_value">
                  {formatHandlingTime(summary?.avg_handling_time_seconds)}
                </span>
              </div>
              <Tooltip placement="top" title="Refresh">
                <Button
                  className="leadmanager_refresh_button"
                  onClick={handleResetFilters}
                >
                  <RedoOutlined className="refresh_icon" />
                </Button>
              </Tooltip>
            </div>
          </div>

          {/* 4 KPI Summary Cards (Dashboard style, date-filtered) */}
          {loading ? (
            <div className="fu_kpi_grid_4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="fu_dash_card"
                  style={{
                    "--fu-accent": "#cbd5e1",
                    "--fu-accent-soft": "#f1f5f9",
                  }}
                >
                  <div className="fu_dash_top">
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                      }}
                    >
                      <Skeleton.Input
                        active
                        size="small"
                        style={{ width: 100, height: 14 }}
                      />
                      <Skeleton.Input
                        active
                        size="small"
                        style={{ width: 70, height: 26 }}
                      />
                    </div>
                    <Skeleton.Avatar active size={38} shape="square" />
                  </div>
                  <div className="fu_dash_footer">
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: 80, height: 16 }}
                    />
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: 50, height: 14 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            (() => {
              const total = Number(summary.total_followups || 0);
              const overdue = Number(summary.overdue_count || 0);
              const handled = Number(summary.handled_count || 0);
              const unhandled = Number(summary.unhandled_count || 0);
              const days =
                selectedDates?.[0] && selectedDates?.[1]
                  ? Math.max(
                      1,
                      moment(selectedDates[1]).diff(
                        moment(selectedDates[0]),
                        "days",
                      ) + 1,
                    )
                  : 1;
              const pct = (n) =>
                total > 0 ? ((n / total) * 100).toFixed(1) : "0.0";

              return (
                <div className="fu_kpi_grid_4">
                  <div
                    className={`fu_dash_card fu_dash_card--clickable ${kpiFilter === "total" ? "active" : ""}`}
                    onClick={() => {
                      if (kpiFilter === "total") return;
                      setKpiFilter("total");
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      fetchFollowups({ kpiFilter: "total", pageNumber: 1 });
                    }}
                    style={{
                      "--fu-accent": "#4f46e5",
                      "--fu-accent-soft": "#eef2ff",
                    }}
                  >
                    <div className="fu_dash_top">
                      <div>
                        <div className="fu_dash_label">Total Followups</div>
                        <div className="fu_dash_value">
                          {total.toLocaleString("en-IN")}
                        </div>
                      </div>
                      <div className="fu_dash_icon_box">
                        <FiCalendar />
                      </div>
                    </div>
                    <div className="fu_dash_footer">
                      <span className="fu_dash_badge">
                        {days} {days === 1 ? "Day" : "Days"}
                      </span>
                      <span>{(total / days).toFixed(1)}/day</span>
                    </div>
                  </div>

                  <div
                    className={`fu_dash_card fu_dash_card--clickable ${kpiFilter === "handled" ? "active" : ""}`}
                    onClick={() => {
                      if (kpiFilter === "handled") return;
                      setKpiFilter("handled");
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      fetchFollowups({ kpiFilter: "handled", pageNumber: 1 });
                    }}
                    style={{
                      "--fu-accent": "#10b981",
                      "--fu-accent-soft": "#d1fae5",
                    }}
                  >
                    <div className="fu_dash_top">
                      <div>
                        <div className="fu_dash_label">Handled</div>
                        <div className="fu_dash_value">
                          {handled.toLocaleString("en-IN")}
                        </div>
                      </div>
                      <div className="fu_dash_icon_box">
                        <FiCheckCircle />
                      </div>
                    </div>
                    <div className="fu_dash_footer">
                      <span className="fu_dash_badge">
                        {pct(handled)}% Handled
                      </span>
                      <span>{(handled / days).toFixed(1)}/day</span>
                    </div>
                  </div>

                  <div
                    className={`fu_dash_card fu_dash_card--clickable ${kpiFilter === "unhandled" ? "active" : ""}`}
                    onClick={() => {
                      if (kpiFilter === "unhandled") return;
                      setKpiFilter("unhandled");
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      fetchFollowups({ kpiFilter: "unhandled", pageNumber: 1 });
                    }}
                    style={{
                      "--fu-accent": "#f59e0b",
                      "--fu-accent-soft": "#fef3c7",
                    }}
                  >
                    <div className="fu_dash_top">
                      <div>
                        <div className="fu_dash_label">Un-Handled</div>
                        <div className="fu_dash_value">
                          {unhandled.toLocaleString("en-IN")}
                        </div>
                      </div>
                      <div className="fu_dash_icon_box">
                        <FiAlertCircle />
                      </div>
                    </div>
                    <div className="fu_dash_footer">
                      <span className="fu_dash_badge">
                        {pct(unhandled)}% Pending
                      </span>
                      <span>{(unhandled / days).toFixed(1)}/day</span>
                    </div>
                  </div>

                  <div
                    className={`fu_dash_card fu_dash_card--clickable ${kpiFilter === "overdue" ? "active" : ""}`}
                    onClick={() => {
                      if (kpiFilter === "overdue") return;
                      setKpiFilter("overdue");
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      fetchFollowups({ kpiFilter: "overdue", pageNumber: 1 });
                    }}
                    style={{
                      "--fu-accent": "#e11d48",
                      "--fu-accent-soft": "#ffe4e6",
                    }}
                  >
                    <div className="fu_dash_top">
                      <div>
                        <div className="fu_dash_label">Overdue</div>
                        <div className="fu_dash_value">
                          {overdue.toLocaleString("en-IN")}
                        </div>
                      </div>
                      <div className="fu_dash_icon_box">
                        <FiClock />
                      </div>
                    </div>
                    <div className="fu_dash_footer">
                      <span className="fu_dash_badge">Last 90 Days</span>
                      <span>Needs Action</span>
                    </div>
                  </div>
                </div>
              );
            })()
          )}

          {/* Filter Row */}
          <Row
            style={{ marginBottom: "14px" }}
            align="middle"
            justify="space-between"
            gutter={[12, 10]}
          >
            <Col
              flex={isLargeScreen ? "1 1 0%" : "0 0 100%"}
              style={{ minWidth: 0 }}
            >
              <Row gutter={[10, 10]} align="middle" wrap={!isLargeScreen}>
                <Col
                  flex={
                    isLargeScreen
                      ? isVeryLargeScreen
                        ? "0 1 240px"
                        : "0 1 190px"
                      : "1 1 180px"
                  }
                  style={{ minWidth: "140px" }}
                >
                  <div
                    className="overallduecustomers_filterContainer"
                    style={{ marginBottom: "0px" }}
                  >
                    <CommonOutlinedInput
                      label="Search..."
                      width="100%"
                      height="33px"
                      labelFontSize="11px"
                      icon={
                        searchInput ? (
                          <div
                            className="users_filter_closeIconContainer"
                            onClick={() => {
                              setSearchInput("");
                              if (searchTimeoutRef.current) {
                                clearTimeout(searchTimeoutRef.current);
                              }
                              setPagination((prev) => ({ ...prev, page: 1 }));
                              fetchFollowups({ search: "", pageNumber: 1 });
                            }}
                          >
                            <IoIosClose size={11} />
                          </div>
                        ) : (
                          <CiSearch size={16} />
                        )
                      }
                      labelMarginTop="0px"
                      style={{
                        borderRadius: "6px",
                        padding: searchInput
                          ? "0px 26px 0px 0px"
                          : "0px 8px 0px 0px",
                      }}
                      value={searchInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSearchInput(val);
                        if (searchTimeoutRef.current) {
                          clearTimeout(searchTimeoutRef.current);
                        }
                        searchTimeoutRef.current = setTimeout(() => {
                          setPagination((prev) => ({ ...prev, page: 1 }));
                          fetchFollowups({
                            search: val.trim(),
                            pageNumber: 1,
                          });
                        }, 450);
                      }}
                    />
                  </div>
                </Col>

                {permissions.includes("User-Wise Filtering") && (
                  <Col
                    flex={
                      isLargeScreen
                        ? isVeryLargeScreen
                          ? "0 1 240px"
                          : "0 1 190px"
                        : "1 1 180px"
                    }
                    style={{ minWidth: "140px" }}
                  >
                    <style>{`
                      .leads_user_select_container .MuiOutlinedInput-root {
                        flex-wrap: nowrap !important;
                      }
                      .leads_user_select_container .MuiAutocomplete-input {
                        min-width: 0px !important;
                        width: 0px !important;
                        padding: 0px !important;
                      }
                    `}</style>
                    <div
                      className="leads_user_select_container"
                      style={{ width: "100%", minWidth: 0 }}
                    >
                      <CommonMultiSelectField
                        height="33px"
                        label="Select User"
                        labelMarginTop="0px"
                        labelFontSize="11px"
                        width="100%"
                        options={subUsers}
                        onChange={handleSelectUser}
                        onBlur={handleSelectUserBlur}
                        value={selectedUserIds}
                      />
                    </div>
                  </Col>
                )}

                <Col flex={isLargeScreen ? "0 1 270px" : "0 1 250px"}>
                  <div
                    style={
                      kpiFilter === "overdue"
                        ? { opacity: 0.6, cursor: "not-allowed" }
                        : undefined
                    }
                    onClickCapture={(e) => {
                      if (kpiFilter === "overdue") {
                        e.stopPropagation();
                        CommonMessage(
                          "warning",
                          "Date filter is disabled for Overdue (shows last 90 days). Select Total, Handled, or Un-Handled to filter by date.",
                        );
                      }
                    }}
                  >
                    <CommonMuiCustomDatePicker
                      width="100%"
                      value={selectedDates}
                      label="Filter by Follow-up Date"
                      onDateChange={(dates) => {
                        setSelectedDates(dates);
                        setPagination((prev) => ({ ...prev, page: 1 }));
                        fetchFollowups({
                          fromDate: dates[0],
                          toDate: dates[1],
                          pageNumber: 1,
                        });
                      }}
                    />
                  </div>
                </Col>
              </Row>
            </Col>

            <Col
              flex={isLargeScreen ? "none" : "0 0 100%"}
              style={{
                display: "flex",
                justifyContent: "flex-end",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <Tooltip placement="top" title="Manage Table">
                <FiFilter
                  size={20}
                  color="#5b69ca"
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setIsOpenFilterDrawer(true);
                    getTableColumnsData(loginUser?.user_id);
                  }}
                />
              </Tooltip>
            </Col>
          </Row>

          <RegionBranchSummaryCard
            permissions={permissions}
            regionAndBranchWiseCounts={regionAndBranchWiseCounts}
            selectedRegionId={regionId}
            selectedBranchId={branchId}
            style={{ marginBottom: "14px" }}
            onSelectRegion={(nextRegion) => {
              setRegionId(nextRegion);
              setBranchId(null);
              setSelectedUserIds([]);
              selectedUserIdsRef.current = [];
              prevSelectedUserIdsRef.current = "[]";
              setAllDownliners(defaultAllDownliners);
              setPagination((prev) => ({ ...prev, page: 1 }));
              getUsersData(nextRegion, null);
              fetchFollowups({
                regionId: nextRegion,
                branchId: null,
                downliners: defaultAllDownliners,
                pageNumber: 1,
              });
            }}
            onSelectBranch={(nextBranch) => {
              setBranchId(nextBranch);
              setSelectedUserIds([]);
              selectedUserIdsRef.current = [];
              prevSelectedUserIdsRef.current = "[]";
              setAllDownliners(defaultAllDownliners);
              setPagination((prev) => ({ ...prev, page: 1 }));
              getUsersData(regionId, nextBranch);
              fetchFollowups({
                branchId: nextBranch,
                downliners: defaultAllDownliners,
                pageNumber: 1,
              });
            }}
            onClearFilter={() => {
              setRegionId(null);
              setBranchId(null);
              setSelectedUserIds([]);
              selectedUserIdsRef.current = [];
              prevSelectedUserIdsRef.current = "[]";
              setAllDownliners(defaultAllDownliners);
              setSubUsers(downlineUsers);
              setPagination((prev) => ({ ...prev, page: 1 }));
              fetchFollowups({
                regionId: null,
                branchId: null,
                downliners: defaultAllDownliners,
                pageNumber: 1,
              });
            }}
          />

          {/* Communication, Not Communication & Lead Temperature Bucket Filters */}
          <div className="leads_stage_card" style={{ marginBottom: "12px" }}>
            <div className="leads_stage_tabs_row">
              <div className="leads_stage_tabs_left">
                <button
                  type="button"
                  className={`adm_filter_pill ${actionFilter === "all" ? "active" : ""}`}
                  style={{ "--pill-color": "#0959d9" }}
                  onClick={() => {
                    if (
                      actionFilter === "all" &&
                      subActionFilter === "all" &&
                      !leadStatusId
                    )
                      return;
                    setActionFilter("all");
                    setSubActionFilter("all");
                    setLeadStatusId(null);
                    setPagination((prev) => ({ ...prev, page: 1 }));
                    fetchFollowups({
                      actionFilter: "all",
                      subActionFilter: "all",
                      leadStatusId: null,
                      pageNumber: 1,
                    });
                  }}
                >
                  <span>{`All (${statusCounts?.all ?? 0})`}</span>
                </button>

                <button
                  type="button"
                  className={`adm_filter_pill ${actionFilter === "communicated" ? "active" : ""}`}
                  style={{ "--pill-color": "#059669" }}
                  onClick={() => {
                    const isAlreadyActive = actionFilter === "communicated";
                    const nextFilter = isAlreadyActive ? "all" : "communicated";
                    setActionFilter(nextFilter);
                    setSubActionFilter("all");
                    if (nextFilter !== "communicated") {
                      setLeadStatusId(null);
                    }
                    setPagination((prev) => ({ ...prev, page: 1 }));
                    fetchFollowups({
                      actionFilter: nextFilter,
                      subActionFilter: "all",
                      ...(nextFilter !== "communicated"
                        ? { leadStatusId: null }
                        : {}),
                      pageNumber: 1,
                    });
                  }}
                >
                  <FiPhoneCall size={13} />
                  <span>{`Communication (${statusCounts?.communicated ?? 0})`}</span>
                </button>

                <button
                  type="button"
                  className={`adm_filter_pill ${actionFilter === "not_communicated" ? "active" : ""}`}
                  style={{ "--pill-color": "#ea580c" }}
                  onClick={() => {
                    const isAlreadyActive = actionFilter === "not_communicated";
                    const nextFilter = isAlreadyActive
                      ? "all"
                      : "not_communicated";
                    setActionFilter(nextFilter);
                    setSubActionFilter("all");
                    if (nextFilter !== "communicated") {
                      setLeadStatusId(null);
                    }
                    setPagination((prev) => ({ ...prev, page: 1 }));
                    fetchFollowups({
                      actionFilter: nextFilter,
                      subActionFilter: "all",
                      ...(nextFilter !== "communicated"
                        ? { leadStatusId: null }
                        : {}),
                      pageNumber: 1,
                    });
                  }}
                >
                  <FiPhoneMissed size={13} />
                  <span>{`Not Communication (${statusCounts?.not_communicated ?? 0})`}</span>
                </button>
              </div>

              <div className="adm_summary_right">
                {(actionFilter !== "all" ||
                  subActionFilter !== "all" ||
                  Boolean(leadStatusId)) && (
                  <button
                    type="button"
                    className="adm_summary_clear_btn"
                    onClick={() => {
                      setActionFilter("all");
                      setSubActionFilter("all");
                      setLeadStatusId(null);
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      fetchFollowups({
                        actionFilter: "all",
                        subActionFilter: "all",
                        leadStatusId: null,
                        pageNumber: 1,
                      });
                    }}
                  >
                    Clear filter
                  </button>
                )}
                <span className="adm_summary_hint">
                  Click any pill to filter
                </span>
              </div>
            </div>

            {actionFilter === "communicated" && (
              <div className="leads_stage_sub_row">
                {[
                  {
                    key: "phone",
                    label: "Phone",
                    icon: <FiPhoneCall size={13} />,
                    color: "#2563eb",
                    count: communicationActions?.phone ?? 0,
                  },
                  {
                    key: "whatsapp",
                    label: "WhatsApp",
                    icon: <FaWhatsapp size={14} />,
                    color: "#16a34a",
                    count: communicationActions?.whatsapp ?? 0,
                  },
                  {
                    key: "direct",
                    label: "Direct",
                    icon: <FiUserCheck size={13} />,
                    color: "#7c3aed",
                    count: communicationActions?.direct ?? 0,
                  },
                ].map((sub) => {
                  const isActive = subActionFilter === sub.key;
                  return (
                    <button
                      key={sub.key}
                      type="button"
                      className={`adm_filter_pill ${isActive ? "active" : ""}`}
                      style={{ "--pill-color": sub.color }}
                      onClick={() => {
                        const nextSub = isActive ? "all" : sub.key;
                        setSubActionFilter(nextSub);
                        setPagination((prev) => ({ ...prev, page: 1 }));
                        fetchFollowups({
                          actionFilter: "communicated",
                          subActionFilter: nextSub,
                          pageNumber: 1,
                        });
                      }}
                    >
                      {sub.icon}
                      <span>{`${sub.label} (${sub.count})`}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {actionFilter === "not_communicated" && (
              <div className="leads_stage_sub_row">
                {[
                  {
                    key: "ringing",
                    label: "Ringing",
                    icon: <FiPhoneIncoming size={13} />,
                    color: "#d97706",
                    count: notCommunicationActions?.ringing ?? 0,
                  },
                  {
                    key: "switched_off",
                    label: "Switched Off",
                    icon: <FiPower size={13} />,
                    color: "#64748b",
                    count: notCommunicationActions?.switched_off ?? 0,
                  },
                  {
                    key: "busy",
                    label: "Busy",
                    icon: <FiPhoneMissed size={13} />,
                    color: "#ea580c",
                    count: notCommunicationActions?.busy ?? 0,
                  },
                  {
                    key: "call_back",
                    label: "Call Back",
                    icon: <FiPhoneForwarded size={13} />,
                    color: "#0284c7",
                    count: notCommunicationActions?.call_back ?? 0,
                  },
                ].map((sub) => {
                  const isActive = subActionFilter === sub.key;
                  return (
                    <button
                      key={sub.key}
                      type="button"
                      className={`adm_filter_pill ${isActive ? "active" : ""}`}
                      style={{ "--pill-color": sub.color }}
                      onClick={() => {
                        const nextSub = isActive ? "all" : sub.key;
                        setSubActionFilter(nextSub);
                        setPagination((prev) => ({ ...prev, page: 1 }));
                        fetchFollowups({
                          actionFilter: "not_communicated",
                          subActionFilter: nextSub,
                          pageNumber: 1,
                        });
                      }}
                    >
                      {sub.icon}
                      <span>{`${sub.label} (${sub.count})`}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="leads_stage_sub_row leads_temp_bucket_row">
              <span className="leads_stage_section_label">Lead Temp:</span>
              {LEAD_TEMP_OPTIONS.filter((opt) => opt.id !== 4).map((opt) => {
                const active = String(leadStatusId) === String(opt.id);
                const count = leadTempCounts?.[opt.id] ?? 0;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`adm_filter_pill ${active ? "active" : ""}`}
                    style={{ "--pill-color": opt.color || "#4f46e5" }}
                    onClick={() => {
                      const nextTempId = active ? null : opt.id;
                      setLeadStatusId(nextTempId);
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      fetchFollowups({
                        leadStatusId: nextTempId,
                        pageNumber: 1,
                      });
                    }}
                  >
                    {opt.icon && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          color: active ? "#ffffff" : opt.color || "#4f46e5",
                        }}
                      >
                        {opt.icon}
                      </span>
                    )}
                    <span>{`${opt.filterLabel || opt.name} (${count})`}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Follow-ups Table */}
          <CommonTable
            scroll={{ x: 600 }}
            rowKey={(record) => record.lead_history_id || record.id}
            columns={visibleTableColumns}
            dataSource={rows}
            dataPerPage={pagination.limit}
            loading={loading}
            checkBox="false"
            size="small"
            className="questionupload_table"
            onPaginationChange={({ page, limit }) => {
              setPagination({ page, limit });
              fetchFollowups({ pageNumber: page, limit });
            }}
            limit={pagination.limit}
            page_number={pagination.page}
            totalPageNumber={totalRows}
          />

          {/* View Lead Details Drawer (existing ViewLeadDetails) */}
          <Drawer
            title="Lead Details"
            width={750}
            onClose={() => {
              setIsOpenViewDrawer(false);
              setViewLeadItem(null);
            }}
            open={isOpenViewDrawer}
            styles={{
              body: {
                padding: 0,
                background: "#f8fafc",
              },
              header: {
                borderBottom: "1px solid #e2e8f0",
              },
            }}
          >
            {viewLeadItem && <ViewLeadDetails leadData={viewLeadItem} />}
          </Drawer>

          {/* Make as Customer Drawer (existing MakeAsCustomer) */}
          <Drawer
            title="Make as Customer"
            open={isOpenPaymentDrawer}
            onClose={closeMakeAsCustomerDrawer}
            width="54%"
            style={{ position: "relative", padding: "0px", paddingBottom: 50 }}
            className="leadmanager_paymentdetails_drawer"
            id="leadmanager_paymentdetails_drawer"
          >
            {clickedLeadItem && (
              <MakeAsCustomer
                ref={makeAsCustomerRef}
                clickedLeadItem={clickedLeadItem}
                raUsers={raUsers}
                allBranchesData={allBranchesData}
                callgetLeadsApi={() => {
                  closeMakeAsCustomerDrawer();
                  fetchFollowups();
                }}
                onCustomerCreated={(data) => setCelebrationData(data)}
                setButtonLoading={setButtonLoading}
              />
            )}
            <div className="leadmanager_tablefiler_footer">
              <div
                className="leadmanager_submitlead_buttoncontainer"
                style={{ gap: "12px" }}
              >
                {buttonLoading ? (
                  <button className="users_adddrawer_loadingcreatebutton">
                    <CommonSpinner />
                  </button>
                ) : (
                  <button
                    className="users_adddrawer_createbutton"
                    onClick={() =>
                      makeAsCustomerRef.current.handlePaymentSubmit()
                    }
                  >
                    Submit
                  </button>
                )}
              </div>
            </div>
          </Drawer>

          {/* Existing Update Follow-up Drawer */}
          <FollowUpDrawerForm
            isOpen={isOpenFollowUpDrawer}
            onClose={() => setIsOpenFollowUpDrawer(false)}
            leadDetails={selectedLeadForFollowUp}
            commentsHistory={followupHistory}
            leadId={selectedLeadForFollowUp?.id}
            leadHistoryId={leadHistoryId}
            onUpdateSuccess={() => {
              setIsOpenFollowUpDrawer(false);
              fetchFollowups();
            }}
          />

          <CustomerCelebrationOverlay
            open={Boolean(celebrationData)}
            onClose={() => setCelebrationData(null)}
            customerName={celebrationData?.customerName}
            courseName={celebrationData?.courseName}
            amount={celebrationData?.amount}
          />

          {/* Manage Table Drawer */}
          <Drawer
            title={
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>Manage Table</span>
                <div className="managetable_checkbox_container">
                  <p style={{ fontWeight: 400, fontSize: "13px" }}>Check All</p>
                  <Checkbox
                    className="settings_pageaccess_checkbox"
                    checked={checkAll}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setCheckAll(checked);
                      setManageColumns((prev) =>
                        prev.map((col) => ({ ...col, isChecked: checked })),
                      );
                    }}
                  />
                </div>
              </div>
            }
            open={isOpenFilterDrawer}
            onClose={() => setIsOpenFilterDrawer(false)}
            width="35%"
            className="leadmanager_tablefilterdrawer"
            style={{ position: "relative", paddingBottom: 50 }}
          >
            <Row>
              <Col span={24}>
                <div className="leadmanager_tablefiler_container">
                  <CommonDnd
                    data={manageColumns}
                    setColumns={setManageColumns}
                  />
                </div>
              </Col>
            </Row>
            <div className="leadmanager_tablefiler_footer">
              <div className="leadmanager_submitlead_buttoncontainer">
                <button
                  className="leadmanager_tablefilter_applybutton"
                  onClick={async () => {
                    setIsOpenFilterDrawer(false);
                    if (loginUser?.user_id) {
                      try {
                        await updateTableColumns({
                          user_id: loginUser.user_id,
                          id: updateTableId,
                          page_name: "Followups Page",
                          column_names: sanitizeColumnNames(manageColumns),
                        });
                        setTimeout(() => {
                          getTableColumnsData(loginUser.user_id);
                        }, 300);
                      } catch (err) {
                        console.error("updateTableColumns error:", err);
                      }
                    }
                  }}
                >
                  Apply
                </button>
              </div>
            </div>
          </Drawer>
        </>
      )}
    </div>
  );
}
