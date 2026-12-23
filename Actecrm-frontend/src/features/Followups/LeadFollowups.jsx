import React, { useEffect, useMemo, useRef, useState } from "react";
import "./LeadFollowups.css";
import "../Lead/styles.css";
import {
  Badge,
  Button,
  Checkbox,
  Col,
  Drawer,
  Popover,
  Row,
  Skeleton,
  Tooltip,
  message,
} from "antd";
import { RedoOutlined } from "@ant-design/icons";
import {
  FiAlertCircle,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiFilter,
  FiMinusCircle,
  FiSun,
} from "react-icons/fi";
import { IoFilter } from "react-icons/io5";
import { CiSearch } from "react-icons/ci";
import { IoIosClose } from "react-icons/io";
import { AiOutlineEdit } from "react-icons/ai";
import { FaRegAddressCard, FaRegEye, FaRegSnowflake } from "react-icons/fa";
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
  LEAD_TEMP_OPTIONS,
} from "../Lead/leadTypeVisuals";
import CommonTable from "../Common/CommonTable";
import CommonSelectField from "../Common/CommonSelectField";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import OverflowTooltip from "../Common/OverflowTooltip";
import CandidateNumberWithWhatsApp from "../Common/CandidateNumberWithWhatsApp";

const STATUS_PILLS = [
  { key: "all", label: "All", bucketClass: "all" },
  {
    key: "Sales Ready",
    label: "Sales Ready",
    bucketClass: "sales_ready_leads",
  },
  {
    key: "Highly Interested",
    label: "Highly Interested",
    bucketClass: "highly_interested_leads",
  },
  { key: "Interested", label: "Interested", bucketClass: "interested_leads" },
  { key: "Exploring", label: "Exploring", bucketClass: "exploring_leads" },
  {
    key: "Not Responding",
    label: "Not Responding",
    bucketClass: "not_responding_leads",
  },
];

const STATUS_COLORS = {
  "Sales Ready": "#dc2626",
  "Highly Interested": "#f97316",
  Interested: "#eab308",
  Exploring: "#3b82f6",
  "Not Responding": "#4b5563",
  "Not Interested": "#111827",
};

export default function LeadFollowups() {
  const downlineUsers = useSelector((state) => state.downlineusers || []);
  const childUsers = useSelector((state) => state.childusers || []);
  const regionOptions = useSelector((state) => state.globalregionslist || []);
  const permissions = useSelector((state) => state.userpermissions || []);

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
  const [allDownliners, setAllDownliners] = useState([]);
  const [defaultAllDownliners, setDefaultAllDownliners] = useState([]);
  const prevSelectedUserIdsRef = useRef(JSON.stringify([]));
  const [selectedDates, setSelectedDates] = useState([
    moment().format("YYYY-MM-DD"),
    moment().format("YYYY-MM-DD"),
  ]);
  const [leadStatusId, setLeadStatusId] = useState(null);
  const [actionFilter, setActionFilter] = useState("all");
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
  const [rows, setRows] = useState([]);
  const [totalRows, setTotalRows] = useState(0);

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
    const value = e.target.value || [];
    setSelectedUserIds(value);
  };

  const handleSelectUserBlur = async () => {
    const value = selectedUserIds;
    const stringifiedValue = JSON.stringify(value || []);
    if (prevSelectedUserIdsRef.current === stringifiedValue) {
      return;
    }
    prevSelectedUserIdsRef.current = stringifiedValue;

    try {
      const response = await getAllDownlineUsers(
        Array.isArray(value) && value.length > 0 ? value : loginUser?.user_id,
      );
      const downliners = response?.data?.data || [];
      const downlinersIds = downliners.map((u) => u.user_id);
      setAllDownliners(downlinersIds);
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchFollowups({ downliners: downlinersIds, pageNumber: 1 });
    } catch (error) {
      console.error("all downlines error:", error);
    }
  };

  const fetchFollowups = (overrides = {}) => {
    getFollowupsData(
      overrides.downliners !== undefined ? overrides.downliners : allDownliners,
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
        action_filter: actionFilterParam,
        search: searchParam || "",
        page: pageParam,
        limit: limitParam,
      });

      const payload = res?.data?.data || {};
      setSummary(payload.summary || {});
      setStatusCounts(payload.status_counts || { all: 0 });
      setRows(payload.data || []);
      setTotalRows(payload.pagination?.total || 0);
    } catch (error) {
      console.error("Failed to fetch follow-ups:", error);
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
    setAllDownliners(defaultAllDownliners);
    prevSelectedUserIdsRef.current = JSON.stringify([]);
    setSelectedDates([today, today]);
    setLeadStatusId(null);
    setActionFilter("all");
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
        width: 70,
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
        render: (text, record) => (
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span style={{ fontWeight: 600, color: "#0f172a" }}>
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
        ),
      },
      {
        title: "Lead Temp.",
        key: "lead_status",
        dataIndex: "lead_status",
        width: 110,
        align: "center",
        isChecked: true,
        sorter: (a, b) =>
          (a.lead_status || "").localeCompare(b.lead_status || ""),
        render: (text) => {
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
            "Not Interested": {
              color: "#475569",
              bg: "#f1f5f9",
              icon: <FiMinusCircle size={12} />,
            },
            Dormant: {
              color: "#6b7280",
              bg: "#f3f4f6",
              icon: <FiClock size={12} />,
            },
          };
          const theme = tempConfig[text] || {
            color: "#475569",
            bg: "#f1f5f9",
            icon: null,
          };
          return (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                width: "100%",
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
                  <span>{text}</span>
                </div>
              ) : (
                "-"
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
        title: "Followup Status",
        key: "action_name",
        dataIndex: "action_name",
        fixed: "right",
        width: 120,
        isChecked: true,
        sorter: (a, b) =>
          (a.action_name || "").localeCompare(b.action_name || ""),
        render: (text) => {
          const baseColor = STATUS_COLORS[text] || "#4338ca";
          return text ? (
            <div
              className="leadfollwup_table_status_container"
              style={{
                background: `${baseColor}1A`,
                color: baseColor,
              }}
            >
              {text}
            </div>
          ) : (
            "-"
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

  const visibleTableColumns = useMemo(
    () => columnsWithRenderers.filter((col) => col.isChecked),
    [columnsWithRenderers],
  );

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

  const leadTempSelect = (
    <CommonSelectField
      height="33px"
      label="Lead Temp."
      labelMarginTop="0px"
      labelFontSize="11px"
      options={LEAD_TEMP_OPTIONS}
      value={leadStatusId}
      disableClearable={false}
      onChange={(e) => {
        const val = e.target.value || null;
        setLeadStatusId(val);
        setPagination((prev) => ({ ...prev, page: 1 }));
        fetchFollowups({ leadStatusId: val, pageNumber: 1 });
      }}
    />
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
                    className="fu_dash_card"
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
                    className="fu_dash_card"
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
                    className="fu_dash_card"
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
                    className="fu_dash_card"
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
                      <span className="fu_dash_badge">Before Today</span>
                      <span>Needs Action</span>
                    </div>
                  </div>
                </div>
              );
            })()
          )}

          {/* Filter Row matching Leads.jsx Row/Col split */}
          <Row style={{ marginBottom: "14px" }} align="middle">
            <Col
              xs={24}
              sm={24}
              md={24}
              lg={
                { 3: 22, 2: 20, 1: 18, 0: 12 }[
                  (permissions.includes("Region-Wise Filtering") ? 1 : 0) +
                    (permissions.includes("Branch-Wise Filtering") ? 1 : 0) +
                    (permissions.includes("User-Wise Filtering") ? 1 : 0)
                ]
              }
              xxl={
                { 3: 21, 2: 20, 1: 18, 0: 12 }[
                  (permissions.includes("Region-Wise Filtering") ? 1 : 0) +
                    (permissions.includes("Branch-Wise Filtering") ? 1 : 0) +
                    (permissions.includes("User-Wise Filtering") ? 1 : 0)
                ]
              }
            >
              <Row gutter={12}>
                <Col flex="1 1 0%">
                  <div className="overallduecustomers_filterContainer">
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

                {permissions.includes("Region-Wise Filtering") && (
                  <Col flex="0.9 1 0%">
                    <CommonSelectField
                      height="33px"
                      label="Select Region"
                      labelMarginTop="0px"
                      labelFontSize="11px"
                      options={regionOptions}
                      value={regionId}
                      disableClearable={false}
                      onChange={(e) => {
                        const value = e.target.value;
                        setRegionId(value || null);
                        setBranchId(null);
                        setSelectedUserIds([]);
                        setAllDownliners(defaultAllDownliners);
                        prevSelectedUserIdsRef.current = JSON.stringify([]);
                        setPagination((prev) => ({ ...prev, page: 1 }));
                        if (value) {
                          getUsersData(value, null);
                          getBranchesData(value);
                          if (value != 3) {
                            fetchFollowups({
                              regionId: value,
                              branchId: null,
                              downliners: defaultAllDownliners,
                              pageNumber: 1,
                            });
                          }
                        } else {
                          setBranchOptions([]);
                          setSubUsers(downlineUsers);
                          fetchFollowups({
                            regionId: null,
                            branchId: null,
                            downliners: defaultAllDownliners,
                            pageNumber: 1,
                          });
                        }
                      }}
                    />
                  </Col>
                )}

                {permissions.includes("Branch-Wise Filtering") && (
                  <Col flex="0.9 1 0%">
                    <CommonSelectField
                      height="33px"
                      label="Select Branch"
                      labelMarginTop="0px"
                      labelFontSize="11px"
                      options={branchOptions}
                      value={branchId}
                      disableClearable={false}
                      disabled={regionId == 3 ? true : false}
                      onChange={(e) => {
                        const value = e.target.value;
                        setBranchId(value || null);
                        setSelectedUserIds([]);
                        setAllDownliners(defaultAllDownliners);
                        prevSelectedUserIdsRef.current = JSON.stringify([]);
                        getUsersData(regionId, value);
                        setPagination((prev) => ({ ...prev, page: 1 }));
                        fetchFollowups({
                          branchId: value || null,
                          downliners: defaultAllDownliners,
                          pageNumber: 1,
                        });
                      }}
                    />
                  </Col>
                )}

                {permissions.includes("User-Wise Filtering") && (
                  <Col flex="1.2 1 0%">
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

                <Col flex="0.9 1 0%" className="fu_lead_temp_inline">
                  {leadTempSelect}
                </Col>

                <Col flex="1.5 1 0%">
                  <CommonMuiCustomDatePicker
                    label="Filter by Nxt Followup Date"
                    width="100%"
                    dateFontSize="12.5px"
                    value={selectedDates}
                    onDateChange={(dates) => {
                      setSelectedDates(dates);
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      fetchFollowups({
                        fromDate: dates?.[0] || "",
                        toDate: dates?.[1] || "",
                        pageNumber: 1,
                      });
                    }}
                  />
                </Col>

                <Col flex="none" className="fu_adv_filter_btn_wrap">
                  <Popover
                    placement="bottomLeft"
                    trigger="click"
                    overlayInnerStyle={{
                      padding: 0,
                      borderRadius: "12px",
                      boxShadow:
                        "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
                      border: "1px solid #e2e8f0",
                    }}
                    content={
                      <div
                        style={{
                          width: "320px",
                          display: "flex",
                          flexDirection: "column",
                        }}
                      >
                        <div
                          style={{
                            padding: "10px 20px",
                            borderBottom: "1px solid #f1f5f9",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            backgroundColor: "#f8fafc",
                            borderTopLeftRadius: "12px",
                            borderTopRightRadius: "12px",
                          }}
                        >
                          <span
                            style={{
                              fontWeight: "600",
                              fontSize: "13px",
                              color: "#0f172a",
                            }}
                          >
                            Advanced Filters
                          </span>
                          <Badge
                            count={leadStatusId ? 1 : 0}
                            style={{
                              backgroundColor: "#3b82f6",
                              boxShadow: "0 0 0 2px #f8fafc",
                            }}
                          />
                        </div>
                        <div style={{ padding: "20px" }}>{leadTempSelect}</div>
                      </div>
                    }
                  >
                    <Button
                      icon={<IoFilter size={14} />}
                      className="leads_advancefilter_button"
                      style={{
                        background: "#fff",
                        borderRadius: "6px",
                        height: "35px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        fontWeight: "500",
                        fontSize: "12px",
                        boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                      }}
                    >
                      Filters
                    </Button>
                  </Popover>
                </Col>
              </Row>
            </Col>

            <Col
              xs={24}
              sm={24}
              md={24}
              lg={
                { 3: 2, 2: 4, 1: 6, 0: 12 }[
                  (permissions.includes("Region-Wise Filtering") ? 1 : 0) +
                    (permissions.includes("Branch-Wise Filtering") ? 1 : 0) +
                    (permissions.includes("User-Wise Filtering") ? 1 : 0)
                ]
              }
              xxl={
                { 3: 3, 2: 4, 1: 6, 0: 12 }[
                  (permissions.includes("Region-Wise Filtering") ? 1 : 0) +
                    (permissions.includes("Branch-Wise Filtering") ? 1 : 0) +
                    (permissions.includes("User-Wise Filtering") ? 1 : 0)
                ]
              }
            >
              <div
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
              </div>
            </Col>
          </Row>

          {/* Status Filter Pills matching Leads.jsx Followup Leads */}
          <div className="fu_status_pills_row">
            {STATUS_PILLS.map((pill) => {
              const isActive = actionFilter === pill.key;
              const count = statusCounts[pill.key] ?? 0;

              return (
                <div
                  key={pill.key}
                  className={`leadmanager_bucket ${pill.bucketClass} ${isActive ? "active" : ""}`}
                  onClick={() => {
                    if (actionFilter === pill.key) return;
                    setActionFilter(pill.key);
                    setPagination((prev) => ({ ...prev, page: 1 }));
                    fetchFollowups({ actionFilter: pill.key, pageNumber: 1 });
                  }}
                >
                  {pill.label} {`( ${count} )`}
                </div>
              );
            })}
          </div>

          {/* Follow-ups Table */}
          <CommonTable
            scroll={{ x: 900 }}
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
