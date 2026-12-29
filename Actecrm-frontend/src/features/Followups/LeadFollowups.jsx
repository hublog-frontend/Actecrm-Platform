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
  Tooltip,
  message,
} from "antd";
import { RedoOutlined } from "@ant-design/icons";
import { MdOutlineSpeed } from "react-icons/md";
import {
  FiAlertCircle,
  FiAlertTriangle,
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
  const [datePreset, setDatePreset] = useState("today");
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
  });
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
    setDatePreset("today");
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
        width: 110,
        isChecked: true,
        render: (text, record) => (
          <div
            className="leadfollowup_tabledateContainer"
            onClick={() => openFollowUpForm(record)}
          >
            <p>{text ? moment(text).format("DD/MM/YYYY") : "-"}</p>
            <div className="leadfollowup_tablecommentContainer">
              <p>{record?.followup_count || 0}</p>
            </div>
          </div>
        ),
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
              style={{ display: "flex", flexDirection: "column", gap: "2px" }}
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
        title: "Comm. Status",
        key: "communication_status",
        dataIndex: "communication_status",
        fixed: "right",
        width: 130,
        isChecked: true,
        render: (_, record) => {
          const commStatus =
            record.communication_status != null
              ? Number(record.communication_status)
              : null;
          const isCommunicated = commStatus === 1;
          const isNotCommunicated = commStatus === 2;

          const badgeClass = isCommunicated
            ? "fu_comm_badge--communicated"
            : isNotCommunicated
              ? "fu_comm_badge--not-communicated"
              : "fu_comm_badge--unknown";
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

          const detailRows = [
            {
              key: "status",
              icon: isCommunicated ? (
                <FiCheckCircle size={12} color="#16a34a" />
              ) : isNotCommunicated ? (
                <FiClock size={12} color="#ea580c" />
              ) : (
                <FiHelpCircle size={12} color="#64748b" />
              ),
              label: "Status",
              value: statusLabel,
            },
            record.contact_mode_name && {
              key: "mode",
              icon: <FiPhone size={12} />,
              label: isNotCommunicated ? "Reason" : "Mode",
              value: record.contact_mode_name,
            },
            isCommunicated &&
              record.lead_status && {
                key: "temp",
                icon: <HiOutlineFire size={12} />,
                label: "Lead Temp",
                value: record.lead_status,
              },
            isCommunicated &&
              record.expected_join_date && {
                key: "joining",
                icon: <FiCalendar size={12} />,
                label: "Expected Joining",
                value: moment(record.expected_join_date).format("DD MMM YYYY"),
              },
            !isCommunicated &&
              !isNotCommunicated &&
              record.response_status && {
                key: "resp",
                icon: <FiCheckCircle size={12} />,
                label: "Response Status",
                value: record.response_status,
              },
            record.next_follow_up_date && {
              key: "next",
              icon: <FiCalendar size={12} />,
              label: "Next Follow-Up",
              value: moment(record.next_follow_up_date).format("DD MMM YYYY"),
            },
            (record.last_followup_comments || record.comments) && {
              key: "remarks",
              icon: <FiMessageSquare size={12} />,
              label: "Remarks",
              value: record.last_followup_comments || record.comments,
            },
            (record.updated_by_name || record.updated_by) && {
              key: "by",
              icon: <FiUser size={12} />,
              label: "Updated By",
              value: record.updated_by_name || record.updated_by,
            },
            record.updated_date && {
              key: "at",
              icon: <FiClock size={12} />,
              label: "Updated At",
              value: moment(record.updated_date).format("DD MMM YYYY, hh:mm A"),
            },
          ].filter(Boolean);

          return (
            <Popover
              trigger={["hover", "click"]}
              placement="left"
              overlayClassName="fu_details_popover"
              title={<div className="fu_popover_title">Follow-Up Details</div>}
              content={
                <div className="fu_popover_content">
                  {detailRows.map((item) => (
                    <div key={item.key} className="fu_popover_row">
                      <span className="fu_popover_label">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`fu_popover_value ${
                          item.key === "status"
                            ? isCommunicated
                              ? "fu_popover_value--communicated"
                              : isNotCommunicated
                                ? "fu_popover_value--not-communicated"
                                : ""
                            : ""
                        }`}
                      >
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              }
            >
              <span
                role="button"
                tabIndex={0}
                className={`fu_comm_badge ${badgeClass}`}
              >
                {isCommunicated ? (
                  <FiPhoneCall size={12} color="#059669" />
                ) : isNotCommunicated ? (
                  <FiPhoneMissed size={12} color="#ea580c" />
                ) : (
                  <span
                    className="fu_comm_badge_dot"
                    style={{ backgroundColor: dotColor }}
                  />
                )}
                <span>{statusLabel}</span>
              </span>
            </Popover>
          );
        },
      },
      {
        title: "Lead Temp.",
        key: "lead_status",
        dataIndex: "lead_status",
        width: 145,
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
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "8px",
                width: "100%",
                flexWrap: "nowrap",
              }}
            >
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
        title: "Comments",
        key: "comments",
        dataIndex: "comments",
        width: 160,
        isChecked: true,
        render: (text) => (
          <OverflowTooltip title={text || "-"}>{text || "-"}</OverflowTooltip>
        ),
      },
      {
        title: "Action",
        key: "action",
        dataIndex: "action",
        fixed: "right",
        width: 100,
        isChecked: true,
        render: (_, record) => (
          <div className="leadmanager_actionbuttonContainer">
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
      .filter((col) => col.isChecked)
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
        return col;
      });
  }, [columnsWithRenderers, avgLeadScore]);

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

                <Col flex="none">
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    {[
                      {
                        key: "today",
                        label: "Today",
                        getDates: () => {
                          const d = moment().format("YYYY-MM-DD");
                          return [d, d];
                        },
                      },
                      {
                        key: "tomorrow",
                        label: "Tomorrow",
                        getDates: () => {
                          const d = moment().add(1, "day").format("YYYY-MM-DD");
                          return [d, d];
                        },
                      },
                      {
                        key: "this_week",
                        label: "This Week",
                        getDates: () => [
                          moment().startOf("isoWeek").format("YYYY-MM-DD"),
                          moment().endOf("isoWeek").format("YYYY-MM-DD"),
                        ],
                      },
                      {
                        key: "next_week",
                        label: "Next Week",
                        getDates: () => [
                          moment()
                            .add(1, "week")
                            .startOf("isoWeek")
                            .format("YYYY-MM-DD"),
                          moment()
                            .add(1, "week")
                            .endOf("isoWeek")
                            .format("YYYY-MM-DD"),
                        ],
                      },
                      {
                        key: "this_month",
                        label: "This Month",
                        getDates: () => {
                          const now = moment();
                          const start =
                            now.date() >= 26
                              ? now.clone().date(26)
                              : now.clone().subtract(1, "month").date(26);
                          const end = start.clone().add(1, "month").date(25);
                          return [
                            start.format("YYYY-MM-DD"),
                            end.format("YYYY-MM-DD"),
                          ];
                        },
                      },
                      {
                        key: "next_month",
                        label: "Next Month",
                        getDates: () => {
                          const now = moment();
                          const thisStart =
                            now.date() >= 26
                              ? now.clone().date(26)
                              : now.clone().subtract(1, "month").date(26);
                          const nextStart = thisStart.clone().add(1, "month");
                          const nextEnd = nextStart
                            .clone()
                            .add(1, "month")
                            .date(25);
                          return [
                            nextStart.format("YYYY-MM-DD"),
                            nextEnd.format("YYYY-MM-DD"),
                          ];
                        },
                      },
                    ].map((preset) => {
                      const isOverdueMode = kpiFilter === "overdue";
                      const active = !isOverdueMode && datePreset === preset.key;
                      const [startDate, endDate] = preset.getDates();
                      return (
                        <Tooltip
                          key={preset.key}
                          color="#ffffff"
                          placement="top"
                          overlayInnerStyle={{
                            color: "#1e293b",
                            border: "1px solid #e2e8f0",
                            borderRadius: "8px",
                            padding: "6px 10px",
                            boxShadow: "0 4px 12px rgba(15, 23, 42, 0.1)",
                          }}
                          title={
                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: "4px",
                                fontSize: "11.5px",
                                color: "#1e293b",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                }}
                              >
                                <FiCalendar size={12} color="#5b69ca" />
                                <span
                                  style={{ color: "#64748b", fontWeight: 500 }}
                                >
                                  Start:
                                </span>
                                <span style={{ fontWeight: 600 }}>
                                  {moment(startDate).format("DD/MM/YYYY")}
                                </span>
                              </div>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                }}
                              >
                                <FiCalendar size={12} color="#0d9488" />
                                <span
                                  style={{ color: "#64748b", fontWeight: 500 }}
                                >
                                  End:
                                </span>
                                <span style={{ fontWeight: 600 }}>
                                  {moment(endDate).format("DD/MM/YYYY")}
                                </span>
                              </div>
                            </div>
                          }
                        >
                          <button
                            type="button"
                            className={`adm_filter_pill ${active ? "active" : ""}`}
                            style={{
                              "--pill-color": "#5b69ca",
                              padding: "5px 11px",
                              fontSize: "11.5px",
                              ...(isOverdueMode
                                ? { opacity: 0.55, cursor: "not-allowed" }
                                : {}),
                            }}
                            onClick={() => {
                              if (isOverdueMode) {
                                CommonMessage(
                                  "warning",
                                  "Date filter is disabled for Overdue (shows last 90 days). Select Total, Handled, or Un-Handled to filter by date.",
                                );
                                return;
                              }
                              if (active) return;
                              setDatePreset(preset.key);
                              setSelectedDates([startDate, endDate]);
                              setPagination((prev) => ({ ...prev, page: 1 }));
                              fetchFollowups({
                                fromDate: startDate,
                                toDate: endDate,
                                pageNumber: 1,
                              });
                            }}
                          >
                            <FiCalendar size={12} />
                            <span>{preset.label}</span>
                          </button>
                        </Tooltip>
                      );
                    })}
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
                    if (actionFilter === "all" && subActionFilter === "all")
                      return;
                    setActionFilter("all");
                    setSubActionFilter("all");
                    setPagination((prev) => ({ ...prev, page: 1 }));
                    fetchFollowups({
                      actionFilter: "all",
                      subActionFilter: "all",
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
                    setPagination((prev) => ({ ...prev, page: 1 }));
                    fetchFollowups({
                      actionFilter: nextFilter,
                      subActionFilter: "all",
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
                    setPagination((prev) => ({ ...prev, page: 1 }));
                    fetchFollowups({
                      actionFilter: nextFilter,
                      subActionFilter: "all",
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
                  {
                    key: "data_incorrect",
                    label: "Data Incorrect",
                    icon: <FiAlertTriangle size={13} />,
                    color: "#dc2626",
                    count: notCommunicationActions?.data_incorrect ?? 0,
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
              {LEAD_TEMP_OPTIONS.map((opt) => {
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
                    <span>{`${opt.name} (${count})`}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Follow-ups Table */}
          <CommonTable
            scroll={{ x: 1200 }}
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
