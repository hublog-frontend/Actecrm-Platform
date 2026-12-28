import React, { useState, useEffect, useRef } from "react";
import {
  Col,
  Row,
  Drawer,
  Tooltip,
  Flex,
  Radio,
  Button,
  Checkbox,
  Modal,
  Spin,
  Badge,
  Popover,
  Grid,
} from "antd";
import "./styles.css";
import {
  formatToBackendIST,
  getCurrentandPreviousweekDate,
  modeOfTrainingOptions,
  selectValidator,
} from "../Common/Validation";
import { PiShareFatBold } from "react-icons/pi";
import {
  FaRegEye,
  FaRegAddressCard,
  FaRegSnowflake,
  FaWhatsapp,
} from "react-icons/fa";
import CommonSelectField from "../Common/CommonSelectField";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import RegionBranchSummaryCard from "../Common/RegionBranchSummaryCard";
import {
  LoadingOutlined,
  DownloadOutlined,
  RedoOutlined,
} from "@ant-design/icons";
import {
  MdFormatListNumbered,
  MdOutlineDateRange,
  MdOutlineSpeed,
} from "react-icons/md";
import { RxUpdate } from "react-icons/rx";
import CommonTable from "../Common/CommonTable";
import { CiSearch } from "react-icons/ci";
import { IoIosClose } from "react-icons/io";
import {
  FiFilter,
  FiSun,
  FiHelpCircle,
  FiPhoneCall,
  FiUserCheck,
  FiPhoneIncoming,
  FiPower,
  FiPhoneMissed,
  FiPhoneForwarded,
  FiAlertTriangle,
  FiTrash2,
  FiZap,
  FiAward,
  FiCalendar,
  FiMinusCircle,
} from "react-icons/fi";
import { HiOutlineFire } from "react-icons/hi";
import { AiOutlineEdit } from "react-icons/ai";
import ViewLeadDetails from "./ViewLeadDetails";
import FollowUpDrawerForm from "./FollowUpDrawerForm";
import CustomerCelebrationOverlay from "../Common/CustomerCelebrationOverlay";
import CommonDnd from "../Common/CommonDnd";
import { IoFilter } from "react-icons/io5";
import {
  getAllDownlineUsers,
  getLeads,
  getLeadById,
  getLeadsCountByUserIds,
  getTableColumns,
  getUsers,
  updateTableColumns,
  leadReEntry,
  getUsersByRole,
  getLeadSubCategory,
  leadSelfAssign,
  getBranchManagers,
  getBranches,
  getUsersByTheirRole,
} from "../ApiService/action";
import moment from "moment";
import { CommonMessage } from "../Common/CommonMessage";
import CommonSpinner from "../Common/CommonSpinner";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import { useDispatch, useSelector } from "react-redux";
import DownloadTableAsCSV from "../Common/DownloadTableAsCSV";
import { storeLeadFilterValues } from "../Redux/Slice";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import CommonNxtFollowupDatePicker from "../Common/CommonNxtFollowupDatePicker";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import ScrollableTabContainer from "../Common/ScrollableTabContainer";
import MakeAsCustomer from "./MakeAsCustomer";
import CommonInputField from "../Common/CommonInputField";
import OverflowTooltip from "../Common/OverflowTooltip";
import CandidateNumberWithWhatsApp from "../Common/CandidateNumberWithWhatsApp";
import { LEAD_TEMP_OPTIONS } from "./leadTypeVisuals";

export default function Leads({
  refreshLeadFollowUp,
  bucketCounts,
  setBucketCounts,
  onSelectLeadBucket,
  leadTypeOptions,
  allBranchesData,
  setLeadCountLoading,
  refreshToggle,
  setRefreshToggle,
  onEditLead,
  activePage,
  triggerApi,
}) {
  const dispatch = useDispatch();
  const mounted = useRef(false);
  const isTriggerApiInitialMount = useRef(true);
  const makeAsCustomerRef = useRef();
  const regionOptions = useSelector((state) => state.globalregionslist);
  const [leadBucketOptions, setLeadBucketOptions] = useState([]);
  const [interestedLeadActions, setInterestedLeadActions] = useState({});
  const [validLeadActions, setValidLeadActions] = useState({});
  const [eligibleLeadActions, setEligibleLeadActions] = useState({});
  const [followupLeadActions, setFollowupLeadActions] = useState({});
  const [communicationActions, setCommunicationActions] = useState({});
  const [notCommunicationActions, setNotCommunicationActions] = useState({});
  const [leadTempCounts, setLeadTempCounts] = useState({});
  const [leadActionFilter, setLeadActionFilter] = useState("super_hot");
  const [leadBucketName, setLeadBucketName] = useState("All");
  const leadBucketNameRef = useRef(leadBucketName);
  useEffect(() => {
    leadBucketNameRef.current = leadBucketName;
  }, [leadBucketName]);
  const [leadStatusId, setLeadStatusId] = useState(null);
  const [leadData, setLeadData] = useState([]);
  const [avgLeadScore, setAvgLeadScore] = useState(null);
  const [avgSpeedToLeadSeconds, setAvgSpeedToLeadSeconds] = useState(null);

  const filterValuesFromRedux = useSelector((state) => state.leadfiltervalues);
  const [searchValue, setSearchValue] = useState("");
  const [selectedDates, setSelectedDates] = useState([]);
  const [openLeadsDatePreset, setOpenLeadsDatePreset] = useState("last_3_days");
  const [selectedRows, setSelectedRows] = useState([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [isShowEdit, setIsShowEdit] = useState(true);

  const [isOpenFilterDrawer, setIsOpenFilterDrawer] = useState(false);
  const [leadId, setLeadId] = useState(null);
  const [isOpenViewDrawer, setIsOpenViewDrawer] = useState(false);
  const [viewLeadItem, setViewLeadItem] = useState(null);
  const [allLeadsRegionCounts, setAllLeadsRegionCounts] = useState({
    hub_leads: 0,
    chennai_leads: 0,
    bangalore_leads: 0,
    total: 0,
  });
  const screens = Grid.useBreakpoint();
  const isLargeScreen = Boolean(screens.lg);
  const isVeryLargeScreen = Boolean(screens.xxl);
  const [regionAndBranchWiseCounts, setRegionAndBranchWiseCounts] = useState(
    [],
  );
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [isOpenFollowUpDrawer, setIsOpenFollowUpDrawer] = useState(false);
  const [selectedLeadForFollowUp, setSelectedLeadForFollowUp] = useState(null);
  const [followupHistory, setFollowupHistory] = useState([]);
  const [leadHistoryId, setLeadHistoryId] = useState(null);

  const openFollowUpForm = async (record, is_moveto_interested = false) => {
    setSelectedLeadForFollowUp(record);
    try {
      const response = await getLeadById(record.id);
      const leadDetails = response?.data?.data;
      if (
        leadDetails &&
        leadDetails.history &&
        leadDetails.history.length > 0
      ) {
        const merged = [
          ...leadDetails.history.map((item) => ({
            ...item,
            date: item.updated_date || item.created_date,
          })),
        ];
        merged.sort((a, b) => new Date(b.date) - new Date(a.date));
        setFollowupHistory(merged);
        setLeadHistoryId(leadDetails.lead_history_id || null);
      } else {
        setFollowupHistory([]);
        setLeadHistoryId(null);
      }
    } catch (error) {
      console.log("Error fetching followup history", error);
      setFollowupHistory([]);
      setLeadHistoryId(null);
    }
    if (is_moveto_interested) {
      setIsOpenMoveToInterestedDrawer(true);
    } else {
      setIsOpenFollowUpDrawer(true);
    }
  };

  const [downloadButtonLoader, setDownloadButtonLoader] = useState(false);

  //payment usestates
  const [isQualityCommentSection, setIsQualityCommentSection] = useState(false);
  const [isOpenPaymentDrawer, setIsOpenPaymentDrawer] = useState(false);
  const [clickedLeadItem, setClickedLeadItem] = useState(null);
  const [celebrationData, setCelebrationData] = useState(null);
  const [raUsers, setRaUsers] = useState([]);
  //assign lead usestates
  const [addCourseLoading, setAddCourseLoading] = useState(false);
  //assign lead
  const [isOpenAssignModal, setIsOpenAssignModal] = useState(false);
  const [assignId, setAssignId] = useState(null);
  const [assignIdError, setAssignIdError] = useState("");
  const [reEntryNxtFollowUpDate, setReEntryNxtFollowUpDate] = useState(null);
  const [reassignTargetLead, setReassignTargetLead] = useState(null);
  const [reassignRegionId, setReassignRegionId] = useState(null);
  const [reassignRegionError, setReassignRegionError] = useState("");
  const [reassignBranchId, setReassignBranchId] = useState(null);
  const [reassignBranchError, setReassignBranchError] = useState("");
  const [reassignBranchOptions, setReassignBranchOptions] = useState([]);
  const [reassignUserOptions, setReassignUserOptions] = useState([
    { id: "OPEN", name: "Open" },
  ]);
  const [reassignUsersLoading, setReassignUsersLoading] = useState(false);
  const [reassignRegionManager, setReassignRegionManager] = useState({
    id: null,
  });
  const [reassignBranchManager, setReassignBranchManager] = useState({
    id: null,
  });
  //permissions
  const permissions = useSelector((state) => state.userpermissions);
  const childUsers = useSelector((state) => state.childusers);
  const downlineUsers = useSelector((state) => state.downlineusers);
  //lead executive
  const [subUsers, setSubUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState([]);
  const selectedUserIdRef = useRef([]);
  const prevSelectedUserIdRef = useRef("[]");
  const [leadCountByExecutives, setLeadCountByExecutives] = useState([]);
  const [leadExeCountLoading, setLeadExeCountLoading] = useState(false);
  const [executiveCountTooltip, setExecutiveCountTooltip] = useState(false);
  const [allDownliners, setAllDownliners] = useState([]);
  // region and branch
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [branchFilterOptions, setBranchFilterOptions] = useState([]);
  //lead source filter
  const [modeOfTrainingFilterId, setModeOfTrainingFilterId] = useState(null);
  const [leadSourceFilterId, setLeadSourceFilterId] = useState(null);
  const [leadSubSourceOptions, setLeadSubSourceOptions] = useState([]);
  const [leadSubSourceFilterId, setLeadSubSourceFilterId] = useState(null);
  const [selectedOrigin, setSelectedOrigin] = useState("");
  //move to interested
  const [isOpenMoveToInterestedDrawer, setIsOpenMoveToInterestedDrawer] =
    useState(false);
  const [nextFollowUpDate, setNextFollowUpDate] = useState(null);
  const [nextFollowUpDateError, setNextFollowUpDateError] = useState(null);
  //self reassign
  const [isOpenSelfReAssignModal, setIsOpenSelfReAssignModal] = useState(false);
  const [selfReAssignValidationTrigger, setSelfReAssignValidationTrigger] =
    useState(false);
  const [assignedBranchId, setAssignedBranchId] = useState("");
  const [assignedBranchIdError, setAssignedBranchIdError] = useState("");
  const [regionManager, setRegionManager] = useState({
    id: null,
    view_id: null,
    name: "",
  });
  const [branchManager, setBranchManager] = useState({
    id: null,
    view_id: null,
    name: "",
  });
  const [selfReAssignExecutiveOptions, setSelfReAssignExecutiveOptions] =
    useState("");
  const [selfReAssignExecutiveId, setSelfReAssignExecutiveId] = useState("");
  const [selfReAssignExecutiveIdError, setSelfReAssignExecutiveIdError] =
    useState("");
  const [currentLeadExecutive, setCurrentLeadExecutive] = useState("");
  const [selfAssignLoading, setSelfAssignLoading] = useState(false);
  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  //table dnd
  const [loginUserId, setLoginUserId] = useState("");
  const [updateTableId, setUpdateTableId] = useState(null);
  const [checkAll, setCheckAll] = useState(false);
  //re entry lead
  const [isReEntry, setIsReEntry] = useState(false);
  const [sortField, setSortField] = useState(null);
  const [sortOrder, setSortOrder] = useState(null);

  const checkIsAfter45Days = (created_date) => {
    // Convert to JS Date (replace space with T for ISO format)
    const createdDateObj = new Date(created_date.replace(" ", "T"));

    const now = new Date();

    // Add 45 days to created date
    const expiryDate = new Date(createdDateObj);
    expiryDate.setDate(expiryDate.getDate() + 45);

    // Check condition
    const isAfter45Days = now > expiryDate;

    return isAfter45Days;
  };

  const LEAD_TEMP_CONFIG = {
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

  const formatSpeedToLead = (seconds) => {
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

  const getLeadScoreTheme = (score) => {
    if (score >= 61) {
      return { bg: "#dcfce7", color: "#15803d", border: "#86efac" };
    }
    // if (score >= 50) {
    //   return { bg: "#dbeafe", color: "#1d4ed8", border: "#93c5fd" };
    // }
    if (score >= 31) {
      return { bg: "#fef3c7", color: "#b45309", border: "#fcd34d" };
    }
    return { bg: "#fee2e2", color: "#b91c1c", border: "#fca5a5" };
  };

  const renderLeadTempHeader = () => {
    const hasAvg =
      avgLeadScore !== null &&
      avgLeadScore !== undefined &&
      !Number.isNaN(Number(avgLeadScore));
    const avgValue = hasAvg ? Math.round(Number(avgLeadScore)) : 0;
    const avgTheme = getLeadScoreTheme(avgValue);

    return (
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
    );
  };

  const renderLeadTempCell = (text, record) => {
    const theme = LEAD_TEMP_CONFIG[text] || {
      color: "#475569",
      bg: "#f1f5f9",
      icon: null,
    };
    const hasScore =
      record?.lead_score !== null &&
      record?.lead_score !== undefined &&
      record?.lead_score !== "";
    const score = Number(record?.lead_score ?? 0);
    const scoreTheme = getLeadScoreTheme(score);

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
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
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
            {(text === "Dormant" || text === "Not Interested") &&
              leadBucketNameRef.current !== "Open Leads" && (
                <Tooltip placement="top" title="Move to Interested">
                  <RxUpdate
                    color="#333333d3"
                    size={14}
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      openFollowUpForm(record, true);
                    }}
                  />
                </Tooltip>
              )}
          </div>
        ) : (
          "-"
        )}
        {hasScore && (
          <Tooltip title={`Lead Score: ${score} / 100`} placement="top">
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
  };

  const renderCreatedAtCell = (text, record) => {
    const formattedCreated = moment(text).format("DD/MM/YYYY - HH:mm:ss");
    if (!record?.re_assigned_date) {
      return <EllipsisTooltip text={formattedCreated} />;
    }
    const formattedReassigned = moment(record.re_assigned_date).format(
      "DD/MM/YYYY - HH:mm:ss",
    );
    return (
      <div className="lead_reassigned_cell">
        <Tooltip title={`Reassigned on ${formattedReassigned}`} placement="top">
          <span className="lead_reassigned_badge">
            <RedoOutlined style={{ fontSize: "8.5px" }} />
            Reassigned • {moment(record.re_assigned_date).format("DD/MM HH:mm")}
          </span>
        </Tooltip>
        <div className="lead_created_date_text">
          <EllipsisTooltip text={formattedCreated} />
        </div>
      </div>
    );
  };

  const renderCandidateNameCell = (text) => {
    return <EllipsisTooltip text={text} />;
  };

  const nonChangeColumns = [
    {
      title: "Sl. No",
      key: "row_num",
      dataIndex: "row_num",
      width: 60,
    },
    ...(permissions.includes("Show Lead Executive Id")
      ? [
          {
            title: (
              <Tooltip title="Lead Executive" placement="top">
                <div
                  style={{
                    cursor: "pointer",
                    width: "100%",
                    textAlign: "center",
                  }}
                >
                  LE
                </div>
              </Tooltip>
            ),
            key: "lead_assigned_to_name",
            dataIndex: "lead_assigned_to_name",
            width: 80,
            sorter: (a, b) =>
              (a.lead_assigned_to_name || "").localeCompare(
                b.lead_assigned_to_name || "",
              ),
            sortDirections: ["ascend", "descend"],
            render: (text, record) => {
              const lead_executive = `${record.lead_assigned_to_view_user_id} - ${text}`;
              return (
                <div style={{ textAlign: "center", width: "100%" }}>
                  <OverflowTooltip
                    title={lead_executive}
                    children={record.lead_assigned_to_view_user_id}
                  />
                </div>
              );
            },
          },
        ]
      : []),
    ...(leadBucketName === "Followup Leads"
      ? [
          {
            title: "Next Follow Up",
            key: "next_follow_up_date",
            dataIndex: "next_follow_up_date",
            width: 140,
            render: (text, record, index) => {
              return (
                <div
                  className="leadfollowup_tabledateContainer"
                  onClick={() => {
                    if (!permissions.includes("Update Lead Followup")) {
                      CommonMessage("error", "Access Denied");
                      return;
                    }
                    openFollowUpForm(record);
                  }}
                >
                  <p>{text ? moment(text).format("DD/MM/YYYY") : "-"}</p>
                  <div className="leadfollowup_tablecommentContainer">
                    <p>{record?.completed_followup_count || 0}</p>
                  </div>
                </div>
              );
            },
          },
        ]
      : [
          {
            title: "Created At",
            key: "created_date",
            dataIndex: "created_date",
            width: 170,
            render: renderCreatedAtCell,
          },
        ]),
    {
      title: "Candidate Name",
      key: "name",
      dataIndex: "name",
      width: 200,
      render: renderCandidateNameCell,
    },
    {
      title: "Email",
      key: "email",
      dataIndex: "email",
      width: 160,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Mobile",
      key: "phone",
      dataIndex: "phone",
      width: 140,
      render: (text, record) => {
        return (
          <CandidateNumberWithWhatsApp
            text={text}
            phoneCode={record.phone_code}
            whatsapp={record.whatsapp}
            whatsappPhoneCode={record.whatsapp_phone_code}
          />
        );
      },
    },
    {
      title: "Orgin",
      key: "domain_origin",
      dataIndex: "domain_origin",
      width: 140,
      sorter: (a, b) =>
        (a.domain_origin || "").localeCompare(b.domain_origin || ""),
      sortDirections: ["ascend", "descend"],
    },
    {
      title: "Lead Source",
      key: "lead_type",
      dataIndex: "lead_type",
      width: 140,
      sorter: (a, b) => (a.lead_type || "").localeCompare(b.lead_type || ""),
      sortDirections: ["ascend", "descend"],
    },
    {
      title: "Mode Of Training",
      key: "preferred_mode_name",
      dataIndex: "preferred_mode_name",
      width: 140,
      sorter: (a, b) =>
        (a.preferred_mode_name || "").localeCompare(
          b.preferred_mode_name || "",
        ),
      sortDirections: ["ascend", "descend"],
    },
    {
      title: "Primary Course",
      key: "primary_course",
      dataIndex: "primary_course",
      width: 140,
      sorter: (a, b) =>
        (a.primary_course || "").localeCompare(b.primary_course || ""),
      sortDirections: ["ascend", "descend"],
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Course Fees",
      key: "primary_fees",
      dataIndex: "primary_fees",
      width: 100,
      render: (text, record) => {
        return <p>{"₹" + text}</p>;
      },
    },
    ...(leadBucketName === "Followup Leads"
      ? [
          {
            title: "Followup Status",
            key: "lead_action_name",
            dataIndex: "lead_action_name",
            fixed: "right",
            width: 160,
            sorter: (a, b) =>
              (a.lead_action_name || "").localeCompare(
                b.lead_action_name || "",
              ),
            sortDirections: ["ascend", "descend"],
            render: (text) => {
              const statusColors = {
                "Sales Ready": "#dc2626",
                "Highly Interested": "#f97316",
                Interested: "#eab308",
                Exploring: "#3b82f6",
                "Not Responding": "#4b5563",
                "Not Interested": "#111827",
              };
              const baseColor = statusColors[text] || "#4338ca";

              return (
                <>
                  {text ? (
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
                    <p>-</p>
                  )}
                </>
              );
            },
          },
        ]
      : [
          {
            title: "Lead Temp.",
            key: "lead_status",
            dataIndex: "lead_status",
            fixed: "right",
            width: 210,
            align: "center",
            sorter: (a, b) =>
              (a.lead_status || "").localeCompare(b.lead_status || ""),
            sortDirections: ["ascend", "descend"],
            render: (text, record) => renderLeadTempCell(text, record),
          },
        ]),
    {
      title: "Comments",
      key: "comments",
      dataIndex: "comments",
      fixed: "right",
      width: 200,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Action",
      key: "action",
      dataIndex: "action",
      fixed: "right",
      width: 120,
      render: (text, record) => {
        const isAfter45Days = checkIsAfter45Days(record.created_date);
        return (
          <div className="leadmanager_actionbuttonContainer">
            <Tooltip placement="bottom" title="View Lead Details">
              <FaRegEye
                size={14}
                className="leadmanager_action_icon"
                style={{ cursor: "pointer" }}
                onClick={() => {
                  setViewLeadItem(record);
                  setIsOpenViewDrawer(true);
                }}
              />
            </Tooltip>

            {permissions.includes("Edit Lead Button") &&
              isShowEdit &&
              leadBucketNameRef.current !== "Open Leads" &&
              record.is_customer_reg === 0 && (
                <AiOutlineEdit
                  className="leadmanager_action_icon"
                  onClick={() => {
                    if (onEditLead) {
                      onEditLead(record, false);
                    }
                  }}
                />
              )}

            {(leadBucketNameRef.current === "All" ||
              leadBucketNameRef.current === "Interested Leads" ||
              leadBucketNameRef.current === "Followup Leads") &&
              (record.is_customer_reg === 1 ? (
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
                    onClick={() => {
                      if (permissions.includes("Edit Lead Button")) {
                        if (
                          record?.lead_type_id == null ||
                          record?.lead_type_id == "" ||
                          record?.lead_type_id == 0
                        ) {
                          CommonMessage(
                            "error",
                            "Please fill in the Lead Source section in the Add Lead form",
                          );
                          return;
                        }
                        if (
                          record?.primary_course_id == null ||
                          record?.primary_course_id == "" ||
                          record?.primary_course_id == 0
                        ) {
                          CommonMessage(
                            "error",
                            "Please fill in the Course section in the Add Lead form",
                          );
                          return;
                        }
                        if (filterValuesFromRedux.call_getraapi) {
                          getRaUsers();
                        }
                        setIsOpenPaymentDrawer(true);
                        setClickedLeadItem(record);

                        setTimeout(() => {
                          const drawerBody = document.querySelector(
                            "#leadmanager_paymentdetails_drawer .ant-drawer-body",
                          );

                          if (drawerBody) {
                            drawerBody.scrollTo({
                              top: 0,
                              behavior: "smooth",
                            });
                          }
                        }, 300);
                      } else {
                        CommonMessage("error", "Access Denied");
                      }
                    }}
                  />
                </Tooltip>
              ))}

            {(permissions.includes("Assign Lead") ||
              leadBucketNameRef.current === "Open Leads") &&
              [
                "All",
                "Valid Leads",
                "Eligible Leads",
                "Interested Leads",
                "Open Leads",
              ].includes(leadBucketNameRef.current) && (
                <Tooltip placement="bottom" title="Re-Assign">
                  <PiShareFatBold
                    className="leadmanager_action_icon"
                    color="#5b69ca"
                    onClick={() => {
                      if (leadBucketNameRef.current === "Open Leads") {
                        if (!permissions.includes("Pick Open Leads")) {
                          CommonMessage("error", "Access Denied");
                          return;
                        }
                        setIsOpenSelfReAssignModal(true);
                        setLeadId(record.id);
                        setCurrentLeadExecutive(
                          `${record?.lead_assigned_to_view_user_id} - ${record?.lead_assigned_to_name}`,
                        );
                      } else {
                        openReAssignModal(record);
                      }
                    }}
                  />
                </Tooltip>
              )}
          </div>
        );
      },
    },
  ];

  const [columns, setColumns] = useState(
    nonChangeColumns.map((col) => ({
      ...col,
      isChecked:
        col.key === "domain_origin" ||
        col.key === "lead_type" ||
        col.key === "preferred_mode_name"
          ? false
          : true,
    })),
  );

  const [tableColumns, setTableColumns] = useState(
    nonChangeColumns.filter(
      (col) =>
        col.key !== "domain_origin" &&
        col.key !== "lead_type" &&
        col.key !== "preferred_mode_name",
    ),
  );

  useEffect(() => {
    if (columns.length > 0) {
      const allChecked = columns.every((col) => col.isChecked);
      setCheckAll(allChecked);
    }
  }, [columns]);

  const prevTargetPageName = useRef(
    leadBucketName === "Followup Leads" ? "Followup Leads" : "Leads",
  );

  useEffect(() => {
    setTableColumns(
      nonChangeColumns.filter(
        (col) =>
          col.key !== "domain_origin" &&
          col.key !== "lead_type" &&
          col.key !== "preferred_mode_name",
      ),
    );
  }, [permissions, isShowEdit]);

  useEffect(() => {
    if (loginUserId) {
      const currentPage =
        leadBucketName === "Followup Leads" ? "Followup Leads" : "Leads";
      if (currentPage !== prevTargetPageName.current) {
        const updatedColumns = nonChangeColumns.map((col) => ({
          ...col,
          isChecked:
            col.key === "domain_origin" ||
            col.key === "lead_type" ||
            col.key === "preferred_mode_name"
              ? false
              : true,
        }));
        setColumns(updatedColumns);
        setTableColumns(
          nonChangeColumns.filter(
            (col) =>
              col.key !== "domain_origin" &&
              col.key !== "lead_type" &&
              col.key !== "preferred_mode_name",
          ),
        );

        getTableColumnsData(loginUserId, updatedColumns);
        prevTargetPageName.current = currentPage;
      }
    }
  }, [leadBucketName, loginUserId]);

  useEffect(() => {
    if (
      ![
        "all_leads",
        "valid_leads",
        "eligible_leads",
        "interested_leads",
        "followup_leads",
        "joinings",
        "open_leads",
        "leads",
      ].includes(activePage) &&
      activePage !== "add_lead"
    )
      return;

    if (permissions.length >= 1) {
      if (!permissions.includes("Lead Manager Page")) {
        return;
      }

      const DefaultStartDateAndEndDate = getCurrentandPreviousweekDate();
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);

      if (childUsers.length > 0 && !mounted.current) {
        setSubUsers(downlineUsers);
        mounted.current = true;
        // Calculate bucket from activePage instead of relying solely on Redux initial state
        const bucketMapping = {
          all_leads: "all",
          valid_leads: "Valid Leads",
          eligible_leads: "Eligible Leads",
          interested_leads: "Interested Leads",
          followup_leads: "Followup Leads",
          joinings: "Joinings",
          open_leads: "Open Leads",
        };
        const targetBucket =
          bucketMapping[activePage] || filterValuesFromRedux.bucket;

        // ---------------------
        setSelectedDates([
          filterValuesFromRedux.start_date,
          filterValuesFromRedux.end_date,
        ]);
        setSearchValue(filterValuesFromRedux.searchValue);
        setLeadSourceFilterId(filterValuesFromRedux.lead_source);
        setModeOfTrainingFilterId(filterValuesFromRedux.mode_of_training);
        setLeadSubSourceFilterId(filterValuesFromRedux?.lead_sub_source);
        setSelectedOrigin(filterValuesFromRedux?.origin);
        const initialSelectedUsers = Array.isArray(
          filterValuesFromRedux.user_id,
        )
          ? filterValuesFromRedux.user_id
          : [];
        setSelectedUserId(initialSelectedUsers);
        selectedUserIdRef.current = initialSelectedUsers;
        prevSelectedUserIdRef.current = JSON.stringify(initialSelectedUsers);
        setLeadBucketName(targetBucket === "all" ? "All" : targetBucket);
        if (targetBucket === "Open Leads") {
          setOpenLeadsDatePreset("today");
        }

        const initialActionFilter =
          targetBucket === "Followup Leads"
            ? "all"
            : targetBucket === "Interested Leads"
              ? "super_hot"
              : "all";
        setLeadActionFilter(initialActionFilter);

        dispatch(
          storeLeadFilterValues({
            bucket: targetBucket === "all" ? "" : targetBucket,
          }),
        );

        setPagination({
          page: filterValuesFromRedux.pageNumber,
          limit: filterValuesFromRedux.pageLimit,
        });
        // ---------------------
        setLoginUserId(convertAsJson?.user_id);
        getAllDownlineUsersData(
          filterValuesFromRedux.user_id
            ? filterValuesFromRedux.user_id
            : convertAsJson?.user_id,
          targetBucket === "all" ? "" : targetBucket,
          initialActionFilter,
        );
      }
    }
  }, [childUsers, permissions, activePage]);

  const prevActivePage = useRef(activePage);

  useEffect(() => {
    if (!mounted.current) return;

    if (prevActivePage.current !== activePage) {
      prevActivePage.current = activePage;

      if (
        [
          "all_leads",
          "valid_leads",
          "eligible_leads",
          "interested_leads",
          "followup_leads",
          "joinings",
          "open_leads",
        ].includes(activePage)
      ) {
        setLoading(true);
        const bucketMapping = {
          all_leads: "all",
          valid_leads: "Valid Leads",
          eligible_leads: "Eligible Leads",
          interested_leads: "Interested Leads",
          followup_leads: "Followup Leads",
          joinings: "Joinings",
          open_leads: "Open Leads",
        };
        const targetBucket = bucketMapping[activePage];

        setLeadBucketName(targetBucket === "all" ? "All" : targetBucket);
        const openLeadsDefaultDates =
          targetBucket === "Open Leads"
            ? [
                moment().subtract(2, "days").format("YYYY-MM-DD"),
                moment().format("YYYY-MM-DD"),
              ]
            : null;
        if (targetBucket === "Open Leads") {
          setOpenLeadsDatePreset("last_3_days");
          setSelectedDates(openLeadsDefaultDates);
        }
        setLeadActionFilter(
          targetBucket === "Followup Leads"
            ? "all"
            : targetBucket === "Interested Leads"
              ? "super_hot"
              : "all",
        );
        dispatch(
          storeLeadFilterValues({
            bucket: targetBucket == "all" ? "" : targetBucket,
            ...(openLeadsDefaultDates
              ? {
                  start_date: openLeadsDefaultDates[0],
                  end_date: openLeadsDefaultDates[1],
                }
              : {}),
            pageNumber: 1,
            pageLimit: pagination.limit,
          }),
        );
        fetchAllLeadsData({
          bucket: targetBucket === "all" ? "" : targetBucket,
          ...(openLeadsDefaultDates
            ? {
                startDate: openLeadsDefaultDates[0],
                endDate: openLeadsDefaultDates[1],
              }
            : {}),
          pageNumber: 1,
          actionOverride:
            targetBucket === "Followup Leads"
              ? "all"
              : targetBucket === "Interested Leads"
                ? "super_hot"
                : "all",
        });
      }
    }
  }, [activePage, mounted]);

  useEffect(() => {
    if (isTriggerApiInitialMount.current) {
      isTriggerApiInitialMount.current = false;
      return;
    }
    if (mounted.current && triggerApi !== undefined) {
      setLoading(true);
      fetchAllLeadsData({
        bucket: leadBucketName === "All" ? "" : leadBucketName,
        actionOverride: leadActionFilter,
      });
    }
  }, [triggerApi]);

  const getTableColumnsData = async (user_id, latestColumns = null) => {
    try {
      const response = await getTableColumns(user_id);
      console.log("get table columns response", response);

      const data = response?.data?.data || [];
      if (data.length === 0) {
        return updateTableColumnsData(latestColumns || columns);
      }

      const filterPage = data.find(
        (f) =>
          f.page_name ===
          (leadBucketName === "Followup Leads" ? "Interested Leads" : "Leads"),
      );
      if (!filterPage) {
        setUpdateTableId(null);
        return updateTableColumnsData(latestColumns || columns);
      }

      // --- ✅ Helper function to reattach render logic ---
      const attachRenderFunctions = (cols) =>
        cols.map((col) => {
          switch (col.key) {
            case "row_num":
              return {
                ...col,
                width: 60,
              };
            case "lead_assigned_to_name":
              return {
                ...col,
                title: (
                  <Tooltip title="Lead Executive" placement="top">
                    <div
                      style={{
                        cursor: "pointer",
                        width: "100%",
                        textAlign: "center",
                      }}
                    >
                      LE
                    </div>
                  </Tooltip>
                ),
                width: 80,
                sorter: (a, b) =>
                  (a.lead_assigned_to_name || "").localeCompare(
                    b.lead_assigned_to_name || "",
                  ),
                sortDirections: ["ascend", "descend"],
                render: (text, record) => {
                  const lead_executive = `${record.lead_assigned_to_view_user_id} - ${text}`;
                  return (
                    <div style={{ textAlign: "center", width: "100%" }}>
                      <OverflowTooltip
                        title={lead_executive}
                        children={record.lead_assigned_to_view_user_id}
                      />
                    </div>
                  );
                },
              };
            case "name":
              return {
                ...col,
                width: 200,
                render: renderCandidateNameCell,
              };
            case "phone":
              return {
                ...col,
                width: 140,
                render: (text, record) => {
                  return (
                    <CandidateNumberWithWhatsApp
                      text={text}
                      phoneCode={record.phone_code}
                      whatsapp={record.whatsapp}
                      whatsappPhoneCode={record.whatsapp_phone_code}
                    />
                  );
                },
              };
            case "email":
              return {
                ...col,
                width: 200,
                render: (text) => {
                  return <EllipsisTooltip text={text} />;
                },
              };
            case "next_follow_up_date":
            case "created_date":
              return leadBucketName === "Followup Leads"
                ? {
                    ...col,
                    title: "Next Follow Up",
                    key: "next_follow_up_date",
                    dataIndex: "next_follow_up_date",
                    width: 140,
                    render: (text, record, index) => {
                      return (
                        <div
                          className="leadfollowup_tabledateContainer"
                          onClick={() => {
                            if (!permissions.includes("Update Lead Followup")) {
                              CommonMessage("error", "Access Denied");
                              return;
                            }
                            openFollowUpForm(record);
                          }}
                        >
                          <p>
                            {text ? moment(text).format("DD/MM/YYYY") : "-"}
                          </p>
                          <div className="leadfollowup_tablecommentContainer">
                            <p>{record?.completed_followup_count || 0}</p>
                          </div>
                        </div>
                      );
                    },
                  }
                : {
                    ...col,
                    title: "Created At",
                    key: "created_date",
                    dataIndex: "created_date",
                    sorter: (a, b) =>
                      moment(a.created_date).valueOf() -
                      moment(b.created_date).valueOf(),
                    sortDirections: ["ascend", "descend"],
                    defaultSortOrder: "descend", // Optional
                    width: 170,
                    render: renderCreatedAtCell,
                  };
            case "primary_course":
              return {
                ...col,
                sorter: (a, b) =>
                  (a.primary_course || "").localeCompare(
                    b.primary_course || "",
                  ),
                sortDirections: ["ascend", "descend"],
                width: 140,
                render: (text) => {
                  return <EllipsisTooltip text={text} />;
                },
              };
            case "primary_fees":
              return {
                ...col,
                title: "Course Fees",
                width: 100,
                render: (text, record) => {
                  return <p>{"₹" + text}</p>;
                },
              };
            case "domain_origin":
              return {
                ...col,
                title: "Origin",
                sorter: (a, b) =>
                  (a.domain_origin || "").localeCompare(b.domain_origin || ""),
                sortDirections: ["ascend", "descend"],
                width: 150,
                render: (text) => {
                  return (
                    <EllipsisTooltip
                      text={text ? (text == "Direct" ? "-" : text) : "-"}
                    />
                  );
                },
              };
            case "lead_type":
              return {
                ...col,
                sorter: (a, b) =>
                  (a.lead_type || "").localeCompare(b.lead_type || ""),
                sortDirections: ["ascend", "descend"],
              };
            case "preferred_mode_name":
              return {
                ...col,
                sorter: (a, b) =>
                  (a.preferred_mode_name || "").localeCompare(
                    b.preferred_mode_name || "",
                  ),
                sortDirections: ["ascend", "descend"],
              };
            case "lead_status":
            case "lead_action_name":
              return leadBucketName === "Followup Leads"
                ? {
                    ...col,
                    title: "Followup Status",
                    key: "lead_action_name",
                    dataIndex: "lead_action_name",
                    width: 160,
                    sorter: (a, b) =>
                      (a.lead_action_name || "").localeCompare(
                        b.lead_action_name || "",
                      ),
                    sortDirections: ["ascend", "descend"],
                    render: (text) => {
                      const statusColors = {
                        "Sales Ready": "#dc2626",
                        "Highly Interested": "#f97316",
                        Interested: "#eab308",
                        Exploring: "#3b82f6",
                        "Not Responding": "#4b5563",
                        "Not Interested": "#111827",
                      };
                      const baseColor = statusColors[text] || "#4338ca";

                      return (
                        <>
                          {text ? (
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
                            <p>-</p>
                          )}
                        </>
                      );
                    },
                  }
                : {
                    ...col,
                    title: "Lead Temp.",
                    key: "lead_status",
                    dataIndex: "lead_status",
                    width: 210,
                    align: "center",
                    sorter: (a, b) =>
                      (a.lead_status || "").localeCompare(b.lead_status || ""),
                    sortDirections: ["ascend", "descend"],
                    render: (text, record) => renderLeadTempCell(text, record),
                  };
            case "comments":
              return {
                ...col,
                width: 200,
                render: (text) => {
                  return <EllipsisTooltip text={text} />;
                },
              };
            case "action":
              return {
                ...col,
                width: 140,
                render: (text, record) => {
                  const isAfter45Days = checkIsAfter45Days(record.created_date);
                  return (
                    <div className="leadmanager_actionbuttonContainer">
                      <Tooltip placement="bottom" title="View Lead Details">
                        <FaRegEye
                          size={14}
                          className="leadmanager_action_icon"
                          style={{ cursor: "pointer" }}
                          onClick={() => {
                            setViewLeadItem(record);
                            setIsOpenViewDrawer(true);
                          }}
                        />
                      </Tooltip>

                      {permissions.includes("Edit Lead Button") &&
                        isShowEdit &&
                        leadBucketNameRef.current !== "Open Leads" &&
                        record.is_customer_reg === 0 && (
                          <AiOutlineEdit
                            className="leadmanager_action_icon"
                            onClick={() => {
                              if (onEditLead) {
                                onEditLead(record, false);
                              }
                            }}
                          />
                        )}

                      {(leadBucketNameRef.current === "All" ||
                        leadBucketNameRef.current === "Interested Leads" ||
                        leadBucketNameRef.current === "Followup Leads") &&
                        (record.is_customer_reg === 1 ? (
                          <Tooltip
                            placement="bottom"
                            title="Already a Customer"
                          >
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
                              onClick={() => {
                                if (permissions.includes("Edit Lead Button")) {
                                  if (
                                    record?.lead_type_id == null ||
                                    record?.lead_type_id == "" ||
                                    record?.lead_type_id == 0
                                  ) {
                                    CommonMessage(
                                      "error",
                                      "Please fill in the Lead Source section in the Add Lead form",
                                    );
                                    return;
                                  }
                                  if (
                                    record?.primary_course_id == null ||
                                    record?.primary_course_id == "" ||
                                    record?.primary_course_id == 0
                                  ) {
                                    CommonMessage(
                                      "error",
                                      "Please fill in the Course section in the Add Lead form",
                                    );
                                    return;
                                  }
                                  if (filterValuesFromRedux.call_getraapi) {
                                    getRaUsers();
                                  }
                                  setIsOpenPaymentDrawer(true);
                                  setClickedLeadItem(record);

                                  setTimeout(() => {
                                    const drawerBody = document.querySelector(
                                      "#leadmanager_paymentdetails_drawer .ant-drawer-body",
                                    );

                                    if (drawerBody) {
                                      drawerBody.scrollTo({
                                        top: 0,
                                        behavior: "smooth",
                                      });
                                    }
                                  }, 300);
                                } else {
                                  CommonMessage("error", "Access Denied");
                                }
                              }}
                            />
                          </Tooltip>
                        ))}

                      {(permissions.includes("Assign Lead") ||
                        leadBucketNameRef.current === "Open Leads") &&
                        [
                          "All",
                          "Valid Leads",
                          "Eligible Leads",
                          "Interested Leads",
                          "Open Leads",
                        ].includes(leadBucketNameRef.current) && (
                          <Tooltip placement="bottom" title="Re-Assign">
                            <PiShareFatBold
                              className="leadmanager_action_icon"
                              color="#5b69ca"
                              onClick={() => {
                                if (
                                  leadBucketNameRef.current === "Open Leads"
                                ) {
                                  if (
                                    !permissions.includes("Pick Open Leads")
                                  ) {
                                    CommonMessage("error", "Access Denied");
                                    return;
                                  }
                                  setIsOpenSelfReAssignModal(true);
                                  setLeadId(record.id);
                                  setCurrentLeadExecutive(
                                    `${record?.lead_assigned_to_view_user_id} - ${record?.lead_assigned_to_name}`,
                                  );
                                } else {
                                  openReAssignModal(record);
                                }
                              }}
                            />
                          </Tooltip>
                        )}
                    </div>
                  );
                },
              };
            default:
              return col;
          }
        });

      // --- ✅ Process columns ---
      setUpdateTableId(filterPage.id);

      const validColumnKeys = new Set(nonChangeColumns.map((col) => col.key));

      const missingColumns = nonChangeColumns.filter(
        (nc) => !filterPage.column_names.some((fc) => fc.key === nc.key),
      );

      const completeColumns = [
        ...filterPage.column_names.filter((col) =>
          validColumnKeys.has(col.key),
        ),
        ...missingColumns.map((col) => ({
          ...col,
          isChecked:
            col.key === "domain_origin" ||
            col.key === "lead_type" ||
            col.key === "preferred_mode_name"
              ? false
              : true,
        })),
      ];

      const filteredColumns = completeColumns.filter((col) => {
        if (leadBucketName === "Followup Leads") {
          if (col.key === "lead_status") return false;
          if (col.key === "created_date") return false;
        } else {
          if (col.key === "lead_action_name") return false;
          if (col.key === "next_follow_up_date") return false;
        }
        return true;
      });

      const allColumns = attachRenderFunctions(filteredColumns);
      const visibleColumns = attachRenderFunctions(
        filteredColumns.filter((col) => col.isChecked),
      );

      setColumns(allColumns);
      setTableColumns(visibleColumns);

      console.log("Visible columns:", visibleColumns);
    } catch (error) {
      console.error("get table columns error", error);
    }
  };

  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    getTableColumnsData(convertAsJson?.user_id);
  }, [filterValuesFromRedux.call_getraapi]);

  const sanitizeColumnNames = (cols = []) =>
    (Array.isArray(cols) ? cols : []).map((col) => ({
      key: col.key,
      title:
        typeof col.title === "string"
          ? col.title
          : col.key === "lead_assigned_to_name"
            ? "LE"
            : col.dataIndex || col.key,
      dataIndex: col.dataIndex,
      isChecked: col.isChecked !== false,
      ...(col.fixed ? { fixed: col.fixed } : {}),
      ...(col.width ? { width: col.width } : {}),
    }));

  const updateTableColumnsData = async (latestColumns = columns) => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    const payload = {
      user_id: convertAsJson?.user_id,
      page_name:
        leadBucketName === "Followup Leads" ? "Interested Leads" : "Leads",
      column_names: sanitizeColumnNames(latestColumns),
    };
    console.log("updateTableColumnsData", payload);
    try {
      await updateTableColumns(payload);
      const res = await getTableColumns(convertAsJson?.user_id);
      const saved = (res?.data?.data || []).find(
        (f) => f.page_name === payload.page_name,
      );
      if (saved?.id) {
        setUpdateTableId(saved.id);
      }
    } catch (error) {
      console.log("update table columns error", error);
    }
  };

  const getAllDownlineUsersData = async (
    user_id,
    bucketOverride,
    actionOverride,
  ) => {
    try {
      const response = await getAllDownlineUsers(user_id);
      console.log("all downlines response", response);
      const downliners = response?.data?.data || [];
      const downliners_ids = downliners.map((u) => {
        return u.user_id;
      });
      setAllDownliners(downliners_ids);
      const DefaultStartDateAndEndDate = getCurrentandPreviousweekDate();
      const initialDownliners =
        Array.isArray(filterValuesFromRedux.user_id) &&
        filterValuesFromRedux.user_id.length > 0
          ? filterValuesFromRedux.user_id
          : downliners_ids;
      fetchAllLeadsData({
        searchvalue: filterValuesFromRedux.searchValue,
        startDate: filterValuesFromRedux.start_date
          ? filterValuesFromRedux.start_date
          : DefaultStartDateAndEndDate[0],
        endDate: filterValuesFromRedux.end_date
          ? filterValuesFromRedux.end_date
          : DefaultStartDateAndEndDate[1],
        downliners: initialDownliners,
        mode_of_training: filterValuesFromRedux.mode_of_training,
        leadsource: filterValuesFromRedux.lead_source,
        lead_sub_source: filterValuesFromRedux.lead_sub_source,
        leadStatusId: filterValuesFromRedux.lead_status_id,
        origin: filterValuesFromRedux?.origin,
        bucket:
          bucketOverride !== undefined
            ? bucketOverride
            : filterValuesFromRedux.bucket == "all"
              ? ""
              : filterValuesFromRedux.bucket,
        pageNumber: filterValuesFromRedux.pageNumber,
        limit: filterValuesFromRedux.pageLimit,
        actionOverride: actionOverride,
      });
    } catch (error) {
      console.log("all downlines error", error);
    }
  };

  const fetchAllLeadsData = (overrides = {}) => {
    getAllLeadData(
      overrides.searchvalue !== undefined ? overrides.searchvalue : searchValue,
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.downliners !== undefined
        ? overrides.downliners
        : Array.isArray(selectedUserIdRef.current) &&
            selectedUserIdRef.current.length > 0
          ? selectedUserIdRef.current
          : allDownliners,
      overrides.mode_of_training !== undefined
        ? overrides.mode_of_training
        : modeOfTrainingFilterId,
      overrides.leadsource !== undefined
        ? overrides.leadsource
        : leadSourceFilterId,
      overrides.lead_sub_source !== undefined
        ? overrides.lead_sub_source
        : leadSubSourceFilterId,
      overrides.leadStatusId !== undefined
        ? overrides.leadStatusId
        : leadStatusId,
      overrides.origin !== undefined ? overrides.origin : selectedOrigin,
      overrides.bucket !== undefined
        ? overrides.bucket
        : filterValuesFromRedux.bucket,
      overrides.pageNumber !== undefined
        ? overrides.pageNumber
        : pagination?.page || 1,
      overrides.limit !== undefined ? overrides.limit : pagination?.limit || 10,
      overrides.actionOverride !== undefined
        ? overrides.actionOverride
        : undefined,
      overrides.sortFieldParam !== undefined
        ? overrides.sortFieldParam
        : undefined,
      overrides.sortOrderParam !== undefined
        ? overrides.sortOrderParam
        : undefined,
      overrides.regionParam !== undefined ? overrides.regionParam : undefined,
      overrides.branchParam !== undefined ? overrides.branchParam : undefined,
    );
  };

  const getAllLeadData = async (
    searchvalue,
    startDate,
    endDate,
    downliners,
    mode_of_training,
    leadsource,
    lead_sub_source,
    leadStatusId,
    origin,
    bucket,
    pageNumber,
    limit,
    actionOverride,
    sortFieldParam,
    sortOrderParam,
    regionParam,
    branchParam,
  ) => {
    const finalRegion =
      regionParam !== undefined ? regionParam : selectedRegion;
    const finalBranch =
      branchParam !== undefined ? branchParam : selectedBranchId;
    const currentAction =
      actionOverride !== undefined ? actionOverride : leadActionFilter;
    const finalSortField =
      sortFieldParam !== undefined ? sortFieldParam : sortField;
    const finalSortOrder =
      sortOrderParam !== undefined ? sortOrderParam : sortOrder;
    setLoading(true);
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails || "{}");
    const login_user_id = convertAsJson?.user_id || "";
    const payload = {
      ...(searchvalue && { search_filter: searchvalue }),
      start_date: startDate,
      end_date: endDate,
      ...(permissions.length > 0 &&
      !permissions.includes("View Datas Across All Regions")
        ? {
            region: login_user_id.startsWith("CHN")
              ? 1
              : login_user_id.startsWith("BNG")
                ? 2
                : 3,
          }
        : finalRegion && { region: finalRegion }),
      ...(finalBranch && { branch: finalBranch }),
      user_ids: downliners,
      ...(mode_of_training && { preferred_mode: mode_of_training }),
      ...(leadsource && { lead_type: leadsource }),
      ...(lead_sub_source && { sub_source_id: lead_sub_source }),
      ...(leadStatusId && { lead_status_id: leadStatusId }),
      ...(origin && { domain: origin }),
      ...(bucket && { bucket: bucket }),
      ...(bucket === "Followup Leads" &&
        [
          "sales_ready_leads",
          "highly_interested_leads",
          "interested_leads",
          "exploring_leads",
          "not_responding_leads",
          "not_interested_leads",
        ].includes(currentAction) && {
          lead_action: currentAction
            .split("_")
            .filter((word) => word.toLowerCase() !== "leads")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" "),
        }),
      ...(bucket === "Interested Leads" &&
        [
          "super_hot",
          "hot",
          "warm",
          "cold",
          "not_interested",
          "dormant",
          "only_enquiry",
        ].includes(currentAction) && {
          lead_action: currentAction
            .split("_")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" "),
        }),
      ...(bucket === "Valid Leads" &&
        ["validated", "need_screening", "junk"].includes(currentAction) && {
          lead_action:
            currentAction === "validated"
              ? "Validated"
              : currentAction === "need_screening"
                ? "Need Screening"
                : "Junk",
        }),
      ...(bucket === "Eligible Leads" &&
        [
          "communicated",
          "not_communicated",
          "no_response",
          "data correct but no response",
          "data_correct_but_no_response",
        ].includes(currentAction) && {
          lead_action:
            currentAction === "communicated"
              ? "Communicated"
              : currentAction === "not_communicated"
                ? "Not Communicated"
                : "Data Correct But No Response",
        }),
      ...(bucket === "Communication" &&
        ["phone", "whatsapp", "direct"].includes(currentAction) && {
          lead_action:
            currentAction === "phone"
              ? "Phone"
              : currentAction === "whatsapp"
                ? "WhatsApp"
                : "Direct",
        }),
      ...(bucket === "Not Communication" &&
        [
          "ringing",
          "switched_off",
          "busy",
          "call_back",
          "data_incorrect",
        ].includes(currentAction) && {
          lead_action:
            currentAction === "ringing"
              ? "Ringing"
              : currentAction === "switched_off"
                ? "Switched Off"
                : currentAction === "busy"
                  ? "Busy"
                  : currentAction === "call_back"
                    ? "Call Back"
                    : "Data Incorrect",
        }),
      page: pageNumber,
      limit: limit,
      ...(finalSortField && { sort_by: finalSortField }),
      ...(finalSortOrder && {
        sort_order: finalSortOrder === "ascend" ? "asc" : "desc",
      }),
    };
    try {
      const response = await getLeads(payload);
      console.log("leads responsesssss", response);

      const paginations = response?.data?.data?.pagination;
      const apiData = response?.data?.data?.data || [];
      setAvgLeadScore(response?.data?.data?.avg_lead_score ?? null);
      setAvgSpeedToLeadSeconds(
        response?.data?.data?.avg_speed_to_lead_seconds ?? null,
      );
      const bucket_counts = response?.data?.data?.bucket_counts || {};
      setRegionAndBranchWiseCounts(response?.data?.data?.branch_counts || []);
      const interested_actions =
        response?.data?.data?.interested_lead_actions || {};
      const valid_actions = response?.data?.data?.valid_lead_actions || {};
      const eligible_actions =
        response?.data?.data?.eligible_lead_actions || {};
      const followup_actions = response?.data?.data?.followup_actions || {};
      delete followup_actions.not_interested_leads;
      console.log("leads data", apiData);

      setInterestedLeadActions(interested_actions);
      setValidLeadActions(valid_actions);
      setEligibleLeadActions(eligible_actions);
      setFollowupLeadActions(followup_actions);
      setCommunicationActions(
        response?.data?.data?.communication_actions || {},
      );
      setNotCommunicationActions(
        response?.data?.data?.not_communication_actions || {},
      );
      setLeadTempCounts(response?.data?.data?.lead_temp_counts || {});

      if (setBucketCounts) {
        setBucketCounts({
          all: bucket_counts["all"] || 0,
          valid_leads: bucket_counts["valid_leads"] || 0,
          eligible_leads: bucket_counts["eligible_leads"] || 0,
          interested_leads: bucket_counts["interested_leads"] || 0,
          followup_leads: bucket_counts["followup_leads"] || 0,
          joinings: bucket_counts["joinings"] || 0,
          open_leads: bucket_counts["open_leads"] || 0,
          communication: bucket_counts["communication"] || 0,
          not_communication: bucket_counts["not_communication"] || 0,
        });
      }

      setAllLeadsRegionCounts({
        hub_leads: bucket_counts["hub_leads"] || 0,
        chennai_leads: bucket_counts["chennai_leads"] || 0,
        bangalore_leads: bucket_counts["bangalore_leads"] || 0,
        total: bucket_counts["all"] || 0,
      });

      const leadStatusOptionsWithCount = [
        {
          id: "all",
          name: "all",
          count: bucket_counts["all"] || 0,
        },
        {
          id: "valid_leads",
          name: "Valid Leads",
          count: bucket_counts["valid_leads"] || 0,
        },
        {
          id: "eligible_leads",
          name: "Eligible Leads",
          count: bucket_counts["eligible_leads"] || 0,
        },
        {
          id: "interested_leads",
          name: "Interested Leads",
          count: bucket_counts["interested_leads"] || 0,
        },
        {
          id: "followup_leads",
          name: "Followup Leads",
          count: bucket_counts["followup_leads"] || 0,
        },
        {
          id: "joinings",
          name: "Joinings",
          count: bucket_counts["joinings"] || 0,
        },
        {
          id: "open_leads",
          name: "Open Leads",
          count: bucket_counts["open_leads"] || 0,
        },
      ];

      setLeadBucketOptions(leadStatusOptionsWithCount);

      // ✅ Add serial number here
      const updatedData = apiData.map((item, index) => ({
        ...item,
        row_num: (pageNumber - 1) * limit + index + 1,
      }));

      setLeadData(updatedData);
      setPagination({
        ...(bucket === "Communication" &&
          ["phone", "whatsapp", "direct"].includes(currentAction) && {
            lead_action:
              currentAction === "phone"
                ? "Phone"
                : currentAction === "whatsapp"
                  ? "WhatsApp"
                  : "Direct",
          }),
        ...(bucket === "Not Communication" &&
          [
            "ringing",
            "switched_off",
            "busy",
            "call_back",
            "data_incorrect",
          ].includes(currentAction) && {
            lead_action:
              currentAction === "ringing"
                ? "Ringing"
                : currentAction === "switched_off"
                  ? "Switched Off"
                  : currentAction === "busy"
                    ? "Busy"
                    : currentAction === "call_back"
                      ? "Call Back"
                      : "Data Incorrect",
          }),
        page: pageNumber,
        limit: limit,
        total: paginations.total,
        totalPages: paginations.totalPages,
      });

      dispatch(
        storeLeadFilterValues({
          pageNumber: pageNumber,
          pageLimit: limit,
        }),
      );
      setLeadCountLoading(false);
    } catch (error) {
      setLeadData([]);
      setRegionAndBranchWiseCounts([]);
      console.log("get leads error", error);
    } finally {
      setLoading(false);
    }
  };

  const getUsersData = async (regionId, branchId) => {
    const payload = {
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      page: 1,
      limit: 1000,
    };
    try {
      const response = await getUsers(payload);
      setSubUsers(response?.data?.data?.data || []);
    } catch (error) {
      console.log("users fetch error", error);
    }
  };

  const getRaUsers = async () => {
    const payload = {
      role: "RA",
    };
    try {
      const response = await getUsersByRole(payload);
      console.log("get ra users response", response);
      setRaUsers(response?.data?.data?.data || []);
    } catch (error) {
      setRaUsers([]);
      console.log("get ra users error", error);
    } finally {
      dispatch(
        storeLeadFilterValues({
          call_getraapi: false,
        }),
      );
    }
  };

  //onclick functions
  const formReset = () => {
    setIsOpenFilterDrawer(false);
    setIsOpenAssignModal(false);
    //add lead drawer usestaes
    setLeadId(null);
    //payment drawer usestates
    setIsOpenPaymentDrawer(false);
    setClickedLeadItem(null);
  };

  const handleSearch = (e) => {
    setSearchValue(e.target.value);
    setLoading(true);
    dispatch(
      storeLeadFilterValues({
        searchValue: e.target.value,
        pageNumber: 1,
        pageLimit: pagination.limit,
      }),
    );
    setTimeout(() => {
      setPagination({
        page: 1,
      });
      fetchAllLeadsData({
        searchvalue: e.target.value,
        pageNumber: 1,
      });
    }, 300);
  };

  const handleSelectedRow = (row) => {
    console.log("selected rowwww", row);
    setSelectedRows(row);
    const keys = row.map((item) => item.id); // or your unique row key
    setSelectedRowKeys(keys);
    if (row.length >= 1) {
      setIsShowEdit(false);
    } else {
      setIsShowEdit(true);
    }
  };

  const handleAssignLeadCancel = () => {
    setIsOpenAssignModal(false);
    setAddCourseLoading(false);
    setAssignId(null);
    setAssignIdError("");
    setReassignTargetLead(null);
    setReassignRegionError("");
    setReassignBranchError("");
    setReEntryNxtFollowUpDate(null);
  };

  const loadReassignBranchManagers = async (brId) => {
    if (!brId) {
      setReassignRegionManager({ id: null });
      setReassignBranchManager({ id: null });
      return;
    }
    try {
      const res = await getBranchManagers({ branch_id: brId });
      const branch_data = res?.data?.data?.[0];
      if (branch_data) {
        setReassignRegionManager({
          id: branch_data?.regional_manager_id || null,
        });
        if (branch_data?.regional_manager_id?.startsWith("HUB")) {
          setReassignBranchManager({ id: null });
        } else {
          setReassignBranchManager({
            id: branch_data?.branch_manager_id || null,
          });
        }
      }
    } catch (err) {
      console.log("loadReassignBranchManagers error", err);
    }
  };

  const loadReassignUsers = async (regId, brId) => {
    if (!regId || !brId) {
      setReassignUserOptions([{ id: "OPEN", name: "Open" }]);
      return;
    }
    setReassignUsersLoading(true);
    try {
      const response = await getUsersByTheirRole({
        region_id: regId,
        branch_id: brId,
        roles: [2],
      });
      const loginUser = JSON.parse(
        localStorage.getItem("loginUserDetails") || "{}",
      );
      const users = (response?.data?.data || []).filter(
        (u) => u.user_id !== loginUser?.user_id,
      );
      const formatted = users.map((u) => ({
        id: u.user_id,
        name: `${u.view_user_id ? `${u.view_user_id} - ` : ""}${u.user_name}`,
      }));
      setReassignUserOptions([{ id: "OPEN", name: "Open" }, ...formatted]);
    } catch (err) {
      console.log("loadReassignUsers error", err);
      setReassignUserOptions([{ id: "OPEN", name: "Open" }]);
    } finally {
      setReassignUsersLoading(false);
    }
  };

  const loadReassignBranches = async (regId, autoSelectVirtual = true) => {
    if (!regId) {
      setReassignBranchOptions([]);
      return;
    }
    try {
      const res = await getBranches({ region_id: regId });
      const branch_data = res?.data?.result || res?.data?.data || [];
      if (branch_data.length >= 1) {
        if (regId == 1 || regId == 2) {
          const reordered = [
            ...branch_data.filter((item) => item.name !== "Online"),
            ...branch_data.filter((item) => item.name === "Online"),
          ];
          setReassignBranchOptions(reordered);
        } else {
          setReassignBranchOptions(branch_data);
          if (regId == 3 && autoSelectVirtual) {
            const virtualBranchId = branch_data[0]?.id || null;
            setReassignBranchId(virtualBranchId);
            setReassignBranchError("");
            if (virtualBranchId) {
              loadReassignUsers(regId, virtualBranchId);
              loadReassignBranchManagers(virtualBranchId);
            }
          }
        }
      } else {
        setReassignBranchOptions([]);
      }
    } catch (err) {
      console.log("loadReassignBranches error", err);
      setReassignBranchOptions([]);
    }
  };

  const openReAssignModal = async (record = null) => {
    if (!permissions.includes("Assign Lead")) {
      CommonMessage("error", "Access Denied");
      return;
    }
    setReassignTargetLead(record);
    setAssignId("OPEN");
    setAssignIdError("");
    setReassignRegionError("");
    setReassignBranchError("");
    setIsOpenAssignModal(true);

    let defaultReg = record?.lead_assigned_to_id.startsWith("CHN")
      ? 1
      : record?.lead_assigned_to_id.startsWith("BNG")
        ? 2
        : 3 || null;
    let defaultBr = record?.assigned_branch_id || null;

    if (!defaultReg || !defaultBr) {
      try {
        const loginUser = JSON.parse(
          localStorage.getItem("loginUserDetails") || "{}",
        );
        if (loginUser?.view_user_id) {
          const res = await getUsers({ keyword: loginUser.view_user_id });
          const fullUser = res?.data?.data?.data?.[0];
          if (fullUser) {
            defaultReg = defaultReg || fullUser.region_id;
            defaultBr = defaultBr || fullUser.branch_id;
          }
        }
      } catch (err) {
        console.log("openReAssignModal user lookup error", err);
      }
    }

    setReassignRegionId(defaultReg || null);
    setReassignBranchId(defaultBr || null);
    if (defaultReg) {
      await loadReassignBranches(defaultReg, !defaultBr);
    }
    if (defaultReg && defaultBr) {
      loadReassignUsers(defaultReg, defaultBr);
      loadReassignBranchManagers(defaultBr);
    }
  };

  const handleAssignLead = async () => {
    const regErr = selectValidator(reassignRegionId);
    const brErr = selectValidator(reassignBranchId);
    const assignIdValidate = selectValidator(assignId);

    setReassignRegionError(regErr);
    setReassignBranchError(brErr);
    setAssignIdError(assignIdValidate);

    if (regErr || brErr || assignIdValidate) return;

    const leadIds = reassignTargetLead
      ? [reassignTargetLead.id]
      : selectedRows.map((item) => item.id);

    if (leadIds.length === 0) return;

    const today = new Date();
    const isBranchChanged = reassignTargetLead
      ? reassignTargetLead.assigned_branch_id != reassignBranchId
        ? 1
        : 0
      : 1;

    setAddCourseLoading(true);
    const payload = {
      lead_ids: leadIds,
      assign_date: formatToBackendIST(today),
      next_follow_up_date: null,
      next_followup_time: null,
      today_followup_date: null,
      assigned_to: assignId === "OPEN" ? null : assignId,
      updated_by: loginUserId,
      is_branch_changed: isBranchChanged,
      assigned_manager: isBranchChanged ? reassignRegionManager.id : null,
      branch_manager_id: isBranchChanged ? reassignBranchManager.id : null,
      assigned_branch_id: reassignBranchId,
    };

    try {
      await leadReEntry(payload);
      CommonMessage(
        "success",
        leadIds.length > 1
          ? `${leadIds.length} leads re-assigned successfully`
          : "Lead re-assigned successfully",
      );
      setTimeout(() => {
        fetchAllLeadsData();
        handleAssignLeadCancel();
        setIsShowEdit(true);
        setSelectedRowKeys([]);
        setSelectedRows([]);
        if (setRefreshToggle) {
          setRefreshToggle((prev) => !prev);
        }
      }, 300);
    } catch (error) {
      setAddCourseLoading(false);
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    }
  };

  const handlePaginationChange = ({ page, limit, sorter }) => {
    let currentSortField = sortField;
    let currentSortOrder = sortOrder;

    if (sorter && sorter.field) {
      // sorter can be an array in some cases, but typically an object for single column sort
      currentSortField = Array.isArray(sorter) ? sorter[0].field : sorter.field;
      currentSortOrder = Array.isArray(sorter) ? sorter[0].order : sorter.order;
      setSortField(currentSortField);
      setSortOrder(currentSortOrder);
    } else if (sorter && !sorter.order) {
      currentSortField = null;
      currentSortOrder = null;
      setSortField(null);
      setSortOrder(null);
    }

    dispatch(
      storeLeadFilterValues({
        pageNumber: page,
        pageLimit: limit,
      }),
    );
    fetchAllLeadsData({
      pageNumber: page,
      limit: limit,
    });
  };

  const getBranchesData = async (regionid) => {
    const payload = {
      region_id: regionid,
    };
    try {
      const response = await getBranches(payload);
      const branch_data = response?.data?.result || [];

      if (branch_data.length >= 1) {
        if (regionid == 1 || regionid == 2) {
          const reordered = [
            ...branch_data.filter((item) => item.name !== "Online"),
            ...branch_data.filter((item) => item.name === "Online"),
          ];
          setBranchFilterOptions(reordered);
        } else {
          setBranchFilterOptions(branch_data);
          setSelectedBranchId(branch_data[0]?.id);
        }
      } else {
        setBranchFilterOptions([]);
      }
    } catch (error) {
      setBranchFilterOptions([]);
      console.log("response status error", error);
    }
  };

  const handleSelectUser = async (e) => {
    const value = Array.isArray(e.target.value) ? e.target.value : [];
    selectedUserIdRef.current = value;
    setSelectedUserId(value);
  };

  const handleSelectUserBlur = async () => {
    const value = Array.isArray(selectedUserIdRef.current)
      ? selectedUserIdRef.current
      : [];
    const stringifiedValue = JSON.stringify(value);
    if (prevSelectedUserIdRef.current === stringifiedValue) {
      return;
    }
    prevSelectedUserIdRef.current = stringifiedValue;

    setPagination({
      page: 1,
    });
    dispatch(
      storeLeadFilterValues({
        user_id: value,
        pageNumber: 1,
        pageLimit: pagination.limit,
      }),
    );

    fetchAllLeadsData({
      downliners: value.length >= 1 ? value : allDownliners,
      pageNumber: 1,
      branchParam: selectedBranchId,
    });
  };

  const getLeadSubSourceData = async (lead_source_id) => {
    const payload = {
      category_id: lead_source_id,
    };
    try {
      const response = await getLeadSubCategory(payload);
      const sub_source_data = response?.data?.data || [];
      setLeadSubSourceOptions(sub_source_data);
    } catch (error) {
      setLeadSubSourceOptions([]);
      console.log("response status error", error);
    }
  };

  const handleLeadCountByExecutive = async () => {
    setLeadExeCountLoading(true);
    const payload = {
      start_date: selectedDates[0],
      end_date: selectedDates[1],
      user_ids: allDownliners,
      lead_type_id: leadSourceFilterId,
    };
    try {
      const response = await getLeadsCountByUserIds(payload);
      console.log("leads count response", response);
      setLeadCountByExecutives(response?.data?.data || []);
      setTimeout(() => {
        setLeadExeCountLoading(false);
      }, 200);
    } catch (error) {
      setLeadExeCountLoading(false);
      setLeadCountByExecutives([]);
      console.log("error", error);
    }
  };

  const getBranchManagersData = async (branchId) => {
    setSelfAssignLoading(true);
    const payload = {
      branch_id: branchId,
    };
    if (!branchId) {
      setRegionManager({ id: null, view_id: null, name: "" });
      setBranchManager({ id: null, view_id: null, name: "" });
      setSelfAssignLoading(true);
      return;
    }
    try {
      const response = await getBranchManagers(payload);
      console.log("get branch managers response", response);

      const branch_data = response?.data?.data[0];
      console.log("branch_data", branch_data);
      getSaleUsersData(branchId);
      if (branch_data) {
        setRegionManager({
          id: branch_data?.regional_manager_id,
          view_id: branch_data?.regional_manager_view_user_id,
          name: branch_data?.regional_manager_name,
        });

        if (branch_data?.regional_manager_id?.startsWith("HUB")) {
          setBranchManager({ id: null, view_id: null, name: "" });
        } else {
          setBranchManager({
            id: branch_data?.branch_manager_id,
            view_id: branch_data?.branch_manager_view_user_id,
            name: branch_data?.branch_manager_name,
          });
        }
      }
    } catch (error) {
      setSelfAssignLoading(false);
      console.log("get branch managers error", error);
    }
  };

  const getSaleUsersData = async (branchId) => {
    const payload = {
      role: "SALE",
      branch_id: branchId,
    };

    try {
      const response = await getUsersByRole(payload);

      const users = response?.data?.data?.data || [];
      console.log("filtered sale users", users);

      setSelfReAssignExecutiveOptions(users);
    } catch (error) {
      setSelfReAssignExecutiveOptions([]);
      console.log("get sale users error", error);
    } finally {
      setSelfAssignLoading(false);
    }
  };

  const handleSelfReAssign = async () => {
    setSelfReAssignValidationTrigger(true);
    const assignedBranchIdValidate = selectValidator(assignedBranchId);
    const branchManagerIdValidate = regionManager.id?.startsWith("HUB")
      ? ""
      : selectValidator(branchManager.id);
    const regionManagerIdValidate = selectValidator(regionManager.id);
    const selfReAssignExecutiveIdValidate = selectValidator(
      selfReAssignExecutiveId,
    );

    setAssignedBranchIdError(assignedBranchIdValidate);
    setSelfReAssignExecutiveIdError(selfReAssignExecutiveIdValidate);

    if (assignedBranchIdValidate || selfReAssignExecutiveIdValidate) return;

    if (regionManagerIdValidate) {
      CommonMessage("error", "Region Manager Id is required");
      return;
    } else if (branchManagerIdValidate) {
      CommonMessage("error", "Branch Manager Id is required");
      return;
    }

    setButtonLoading(true);

    const payload = {
      lead_id: leadId,
      updated_date: formatToBackendIST(new Date()),
      updated_by: loginUserId,
      assigned_to: selfReAssignExecutiveId,
      next_follow_up_date: formatToBackendIST(new Date()),
      assigned_manager: regionManager.id,
      assigned_branch_id: assignedBranchId,
      branch_manager_id: branchManager.id,
    };

    try {
      await leadSelfAssign(payload);
      CommonMessage("success", "Re-Assigned Successfully");
      openLeadsFormReset();

      fetchAllLeadsData();
    } catch (error) {
      setButtonLoading(false);
      console.log("self reassign error", error);
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    }
  };

  const openLeadsFormReset = () => {
    setSelfReAssignValidationTrigger(false);
    setSelfAssignLoading(false);
    setButtonLoading(false);
    setIsOpenSelfReAssignModal(false);
    setLeadId(null);
    setAssignedBranchId(null);
    setAssignedBranchIdError("");
    setRegionManager({ id: null, view_id: null, name: "" });
    setBranchManager({ id: null, view_id: null, name: "" });
    setSelfReAssignExecutiveOptions([]);
    setSelfReAssignExecutiveId(null);
    setSelfReAssignExecutiveIdError("");
    setCurrentLeadExecutive("");
  };

  const handleDownload = async () => {
    // const isWithIn30days = isWithin30Days(selectedDates[0], selectedDates[1]);
    // console.log("isWithIn30days", isWithIn30days);
    // if (isWithIn30days == false) {
    //   CommonMessage("error", "Please choose a date range within 30 days.");
    //   return;
    // }
    setDownloadButtonLoader(true);
    const payload = {
      user_ids:
        Array.isArray(selectedUserIdRef.current) &&
        selectedUserIdRef.current.length > 0
          ? selectedUserIdRef.current
          : allDownliners,
      start_date: selectedDates[0],
      end_date: selectedDates[1],
      search_filter: searchValue,
      ...(selectedRegion && { region: selectedRegion }),
      ...(selectedBranchId && { branch: selectedBranchId }),
      ...(leadStatusId && { lead_status_id: leadStatusId }),
      ...(modeOfTrainingFilterId && {
        preferred_mode: modeOfTrainingFilterId,
      }),
      ...(leadSourceFilterId && { lead_type: leadSourceFilterId }),
      ...(leadSubSourceFilterId && { sub_source_id: leadSubSourceFilterId }),
      ...(selectedOrigin && { domain: selectedOrigin }),
      ...(leadBucketName &&
        leadBucketName !== "All" && { bucket: leadBucketName }),
      ...(leadActionFilter &&
        leadActionFilter !== "all" && {
          lead_action: leadActionFilter.replace(/_/g, " "),
        }),
    };
    try {
      const response = await getLeads(payload);
      console.log("leads download response", response);
      const data = response?.data?.data?.data || [];
      if (data.length <= 0) {
        CommonMessage("error", "No data found");
        setDownloadButtonLoader(false);
        return;
      }
      const alterColumns = columns.filter(
        (f) => f.title != "Action" && f.title != "Sl. No",
      );
      DownloadTableAsCSV(
        data,
        alterColumns,
        `${moment(selectedDates[0]).format("DD-MM-YYYY")} to ${moment(
          selectedDates[1],
        ).format("DD-MM-YYYY")} Leads.csv`,
      );
      setTimeout(() => {
        setDownloadButtonLoader(false);
      }, 300);
    } catch (error) {
      setDownloadButtonLoader(false);
      console.log("lead download error", error);
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    }
  };

  return (
    <div>
      <Row gutter={[12, 10]} justify="space-between" align="middle">
        <Col
          flex={isLargeScreen ? "1 1 0%" : "0 0 100%"}
          style={{ minWidth: 0 }}
        >
          <Row gutter={[10, 10]} align="middle" wrap={!isLargeScreen}>
            <Col
              flex={
                isLargeScreen
                  ? isVeryLargeScreen
                    ? "0 1 250px"
                    : "0 1 200px"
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
                    searchValue ? (
                      <div
                        className="users_filter_closeIconContainer"
                        onClick={() => {
                          setSearchValue("");
                          setPagination({
                            page: 1,
                          });
                          dispatch(
                            storeLeadFilterValues({
                              searchValue: null,
                              pageNumber: 1,
                              pageLimit: pagination.limit,
                            }),
                          );
                          fetchAllLeadsData({
                            searchvalue: null,
                            pageNumber: 1,
                          });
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
                    padding: searchValue
                      ? "0px 26px 0px 0px"
                      : "0px 8px 0px 0px",
                  }}
                  value={searchValue}
                  onChange={handleSearch}
                />
              </div>
            </Col>
            {permissions.includes("User-Wise Filtering") && (
              <>
                {leadBucketName != "Open Leads" && (
                  <Col
                    flex={
                      isLargeScreen
                        ? isVeryLargeScreen
                          ? "0 1 260px"
                          : "0 1 220px"
                        : "1 1 200px"
                    }
                    style={{ minWidth: "160px" }}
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
                    <div style={{ width: "100%" }}>
                      <div
                        className="overallduecustomers_filterContainer"
                        style={{ marginBottom: "0px" }}
                      >
                        <div
                          className="leads_user_select_container"
                          style={{ flex: 1, minWidth: 0 }}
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
                            value={selectedUserId}
                            borderRightNone={true}
                          />
                        </div>
                        <div
                          onClick={() => {
                            if (executiveCountTooltip) {
                              return;
                            }
                            handleLeadCountByExecutive();
                          }}
                          style={{ marginLeft: "-2px" }}
                        >
                          <Flex
                            justify="center"
                            align="center"
                            style={{ whiteSpace: "nowrap" }}
                          >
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
                                    width: "260px",
                                    display: "flex",
                                    flexDirection: "column",
                                  }}
                                >
                                  <div
                                    style={{
                                      padding: "10px 14px",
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
                                        fontWeight: 600,
                                        fontSize: "12.5px",
                                        color: "#0f172a",
                                      }}
                                    >
                                      Executive Lead Counts
                                    </span>
                                    {!leadExeCountLoading && (
                                      <span
                                        style={{
                                          fontSize: "11px",
                                          fontWeight: 600,
                                          color: "#5b69ca",
                                          backgroundColor: "#eef2ff",
                                          padding: "2px 8px",
                                          borderRadius: "999px",
                                        }}
                                      >
                                        {leadCountByExecutives.length}
                                      </span>
                                    )}
                                  </div>

                                  {leadExeCountLoading ? (
                                    <div
                                      style={{
                                        padding: "24px",
                                        display: "flex",
                                        justifyContent: "center",
                                        alignItems: "center",
                                      }}
                                    >
                                      <Spin size="small" />
                                    </div>
                                  ) : leadCountByExecutives.length === 0 ? (
                                    <div
                                      style={{
                                        padding: "18px 14px",
                                        textAlign: "center",
                                        fontSize: "12px",
                                        color: "#94a3b8",
                                      }}
                                    >
                                      No executive data found
                                    </div>
                                  ) : (
                                    <div
                                      style={{
                                        maxHeight: "220px",
                                        overflowY: "auto",
                                        padding: "6px",
                                      }}
                                    >
                                      {leadCountByExecutives.map(
                                        (item, index) => {
                                          const count = Number(
                                            item.lead_count || 0,
                                          );
                                          return (
                                            <div
                                              key={`${item.user_name}-${index}`}
                                              style={{
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                gap: "8px",
                                                padding: "6px 8px",
                                                borderRadius: "8px",
                                                borderBottom:
                                                  index <
                                                  leadCountByExecutives.length -
                                                    1
                                                    ? "1px solid #f8fafc"
                                                    : "none",
                                              }}
                                            >
                                              <div
                                                style={{
                                                  display: "flex",
                                                  alignItems: "center",
                                                  gap: "8px",
                                                  minWidth: 0,
                                                }}
                                              >
                                                <span
                                                  style={{
                                                    width: "20px",
                                                    height: "20px",
                                                    borderRadius: "6px",
                                                    backgroundColor: "#f1f5f9",
                                                    color: "#64748b",
                                                    fontSize: "10.5px",
                                                    fontWeight: 600,
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    flexShrink: 0,
                                                  }}
                                                >
                                                  {index + 1}
                                                </span>
                                                <span
                                                  style={{
                                                    fontSize: "12px",
                                                    fontWeight: 500,
                                                    color: "#1e293b",
                                                    overflow: "hidden",
                                                    textOverflow: "ellipsis",
                                                    whiteSpace: "nowrap",
                                                  }}
                                                  title={item.user_name}
                                                >
                                                  {item.user_name}
                                                </span>
                                              </div>
                                              <span
                                                style={{
                                                  fontSize: "11px",
                                                  fontWeight: 600,
                                                  padding: "2px 8px",
                                                  borderRadius: "999px",
                                                  backgroundColor:
                                                    count > 0
                                                      ? "#eef2ff"
                                                      : "#f1f5f9",
                                                  color:
                                                    count > 0
                                                      ? "#5b69ca"
                                                      : "#64748b",
                                                  flexShrink: 0,
                                                }}
                                              >
                                                {count}
                                              </span>
                                            </div>
                                          );
                                        },
                                      )}
                                    </div>
                                  )}
                                </div>
                              }
                              onOpenChange={(value) => {
                                setExecutiveCountTooltip(value);
                                if (value === false) {
                                  setLeadCountByExecutives([]);
                                }
                              }}
                            >
                              <Button className="leadsmanager_executivecount_iconcontainer">
                                <MdFormatListNumbered size={14} />
                              </Button>
                            </Popover>
                          </Flex>
                        </div>
                      </div>
                    </div>
                  </Col>
                )}
              </>
            )}

            {leadBucketName === "Open Leads" ? (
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
                      key: "last_3_days",
                      label: "Last 3 Days",
                      getDates: () => [
                        moment().subtract(2, "days").format("YYYY-MM-DD"),
                        moment().format("YYYY-MM-DD"),
                      ],
                    },
                    {
                      key: "last_7_days",
                      label: "Last 7 Days",
                      getDates: () => [
                        moment().subtract(6, "days").format("YYYY-MM-DD"),
                        moment().format("YYYY-MM-DD"),
                      ],
                    },
                    {
                      key: "last_15_days",
                      label: "Last 15 Days",
                      getDates: () => [
                        moment().subtract(14, "days").format("YYYY-MM-DD"),
                        moment().format("YYYY-MM-DD"),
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
                      key: "last_3_months",
                      label: "Last 3 Months",
                      getDates: () => [
                        moment().subtract(90, "days").format("YYYY-MM-DD"),
                        moment().format("YYYY-MM-DD"),
                      ],
                    },
                    {
                      key: "last_6_months",
                      label: "Last 6 Months",
                      getDates: () => [
                        moment().subtract(6, "months").format("YYYY-MM-DD"),
                        moment().format("YYYY-MM-DD"),
                      ],
                    },
                  ].map((preset) => {
                    const active = openLeadsDatePreset === preset.key;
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
                          }}
                          onClick={() => {
                            if (active) return;
                            setOpenLeadsDatePreset(preset.key);
                            setSelectedDates([startDate, endDate]);
                            dispatch(
                              storeLeadFilterValues({
                                start_date: startDate,
                                end_date: endDate,
                                pageNumber: 1,
                                pageLimit: pagination.limit,
                              }),
                            );
                            setPagination((prev) => ({ ...prev, page: 1 }));
                            fetchAllLeadsData({
                              startDate,
                              endDate,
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
            ) : (
              <Col flex={isLargeScreen ? "0 1 270px" : "0 1 250px"}>
                <CommonMuiCustomDatePicker
                  label={
                    leadBucketName === "Followup Leads"
                      ? "Filter by Nxt Followup Date"
                      : "Filter by Created Date"
                  }
                  width="100%"
                  dateFontSize={"12.5px"}
                  value={selectedDates}
                  onDateChange={(dates) => {
                    setSelectedDates(dates);
                    dispatch(
                      storeLeadFilterValues({
                        start_date: dates[0],
                        end_date: dates[1],
                        pageNumber: 1,
                        pageLimit: pagination.limit,
                      }),
                    );
                    setPagination({
                      page: 1,
                    });
                    fetchAllLeadsData({
                      startDate: dates[0],
                      endDate: dates[1],
                      pageNumber: 1,
                    });
                  }}
                />
              </Col>
            )}
            <Col flex="none">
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
                        count={isLargeScreen ? 2 : 3}
                        style={{
                          backgroundColor: "#3b82f6",
                          boxShadow: "0 0 0 2px #f8fafc",
                        }}
                      />
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "20px",
                        maxHeight: "420px",
                        overflowY: "auto",
                        padding: "20px",
                      }}
                    >
                      <div style={{ width: "100%" }}>
                        <CommonSelectField
                          width="100%"
                          height="35px"
                          label="Select Mode Of Training"
                          labelMarginTop="0px"
                          labelFontSize="12px"
                          options={modeOfTrainingOptions}
                          onChange={(e) => {
                            const value = e.target.value;
                            setModeOfTrainingFilterId(value);
                            dispatch(
                              storeLeadFilterValues({
                                mode_of_training: value,
                                pageNumber: 1,
                                pageLimit: pagination.limit,
                              }),
                            );
                            fetchAllLeadsData({
                              mode_of_training: value,
                              pageNumber: 1,
                            });
                          }}
                          value={modeOfTrainingFilterId}
                          disableClearable={false}
                        />{" "}
                      </div>

                      <div style={{ width: "100%" }}>
                        <CommonSelectField
                          width="100%"
                          height="35px"
                          label="Select Lead Source"
                          labelMarginTop="0px"
                          labelFontSize="12px"
                          options={leadTypeOptions}
                          onChange={(e) => {
                            const value = e.target.value;
                            setLeadSourceFilterId(value);
                            setLeadSubSourceFilterId(null);
                            setSelectedOrigin(null);
                            dispatch(
                              storeLeadFilterValues({
                                lead_source: e.target.value,
                                lead_sub_source: null,
                                origin: null,
                                pageNumber: 1,
                                pageLimit: pagination.limit,
                              }),
                            );
                            fetchAllLeadsData({
                              leadsource: e.target.value,
                              lead_sub_source: null,
                              origin: null,
                              pageNumber: 1,
                            });
                            if (value == 2 || value == 3 || value == 6) {
                              setLeadSubSourceOptions([]);
                              setLeadSubSourceFilterId(null);
                            } else if (value) {
                              getLeadSubSourceData(value);
                            }
                          }}
                          value={leadSourceFilterId}
                          disableClearable={false}
                        />{" "}
                      </div>

                      {leadSubSourceFilterId == 3 && (
                        <div style={{ width: "100%" }}>
                          <CommonSelectField
                            width="100%"
                            height="35px"
                            label="Select Origin"
                            labelMarginTop="0px"
                            labelFontSize="12px"
                            options={[
                              {
                                id: "acte.in",
                                name: "acte.in",
                              },
                              {
                                id: "acte.co.in",
                                name: "acte.co.in",
                              },
                              {
                                id: "learnovita.com",
                                name: "learnovita.com",
                              },
                              {
                                id: "acte.courses",
                                name: "placement7.com",
                              },
                              {
                                id: "linkplux.com",
                                name: "linkplux.com",
                              },
                              {
                                id: "careerfast.in",
                                name: "careerfast.in",
                              },
                              {
                                id: "Google Ads",
                                name: "Google Ads",
                              },
                            ]}
                            onChange={(e) => {
                              setSelectedOrigin(e.target.value);
                              dispatch(
                                storeLeadFilterValues({
                                  origin: e.target.value,
                                  pageNumber: 1,
                                  pageLimit: pagination.limit,
                                }),
                              );
                              fetchAllLeadsData({
                                origin: e.target.value,
                                pageNumber: 1,
                              });
                            }}
                            value={selectedOrigin}
                            disableClearable={false}
                          />
                        </div>
                      )}
                      {/* <div style={{ width: "100%" }}>
                        <CommonSelectField
                          width="100%"
                          height="35px"
                          label="Followup Status"
                          labelMarginTop="0px"
                          labelFontSize="12px"
                          options={[
                            { id: 5, name: "Sales Ready", color: "#dc2626" },
                            {
                              id: 1,
                              name: "Highly Interested",
                              color: "#f97316",
                            },
                            { id: 8, name: "Interested", color: "#eab308" },
                            { id: 9, name: "Exploring", color: "#3b82f6" },
                            {
                              id: 10,
                              name: "Not Responding",
                              color: "#4b5563",
                            },
                            { id: 2, name: "Not Interested", color: "#111827" },
                          ]}
                          onChange={() => {}}
                          value={null}
                          disableClearable={false}
                          renderOption={(props, option) => (
                            <li {...props}>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "8px",
                                }}
                              >
                                <span
                                  style={{
                                    width: "10px",
                                    height: "10px",
                                    borderRadius: "50%",
                                    backgroundColor: option.color || "gray",
                                  }}
                                ></span>
                                <span>{option.name}</span>
                              </div>
                            </li>
                          )}
                        />
                      </div> */}
                    </div>
                  </div>
                }
              >
                <Button
                  // type="primary"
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
          flex={isLargeScreen ? "none" : "0 0 100%"}
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              alignItems: "center",
              gap: "12px",
            }}
          >
            {permissions.includes("Download Leads") &&
            selectedRowKeys.length == 0 ? (
              <Tooltip placement="top" title="Download">
                <Button
                  className={
                    downloadButtonLoader
                      ? "customer_loading_download_button"
                      : "customer_download_button"
                  }
                  style={{ padding: "2px 10px" }}
                  onClick={handleDownload}
                  disabled={downloadButtonLoader}
                >
                  {downloadButtonLoader ? (
                    <Spin
                      indicator={<LoadingOutlined spin />}
                      style={{ color: "#333" }}
                      size="small"
                    />
                  ) : (
                    <DownloadOutlined className="download_icon" />
                  )}
                </Button>
              </Tooltip>
            ) : (
              ""
            )}

            {permissions.includes("Assign Lead") && isShowEdit === false && (
              <button
                className="leadmanager_addleadbutton"
                style={{
                  whiteSpace: "nowrap",
                  height: "33px",
                  padding: "0 12px",
                  display: "inline-flex",
                  alignItems: "center",
                  fontSize: "12px",
                  flexShrink: 0,
                }}
                onClick={() => {
                  const findJunks = selectedRows.find(
                    (f) => f.lead_status_id == 4 || f.lead_status_id == 5,
                  );
                  if (findJunks) {
                    CommonMessage("error", "Unable to assign junk leads");
                    return;
                  }
                  openReAssignModal(null);
                }}
              >
                {`Re-Assign (${selectedRows.length})`}
              </button>
            )}

            <FiFilter
              size={20}
              color="#5b69ca"
              style={{ cursor: "pointer", flexShrink: 0 }}
              onClick={() => {
                setIsOpenFilterDrawer(true);
                getTableColumnsData(loginUserId);
              }}
            />
          </div>
        </Col>
      </Row>

      {["All", "Communication", "Not Communication"].includes(
        leadBucketName,
      ) && (
        <div className="leads_stage_card">
          {/* Main Buckets: All, Communication, Not Communication */}
          <div className="leads_stage_tabs_row">
            <div className="leads_stage_tabs_left">
              <button
                type="button"
                className={`adm_filter_pill ${leadBucketName === "All" ? "active" : ""}`}
                style={{ "--pill-color": "#0959d9" }}
                onClick={() => {
                  if (leadBucketName === "All" && leadActionFilter === "all")
                    return;
                  setLeadBucketName("All");
                  setLeadActionFilter("all");
                  dispatch(
                    storeLeadFilterValues({
                      bucket: "",
                      pageNumber: 1,
                      pageLimit: pagination.limit,
                    }),
                  );
                  fetchAllLeadsData({
                    bucket: "",
                    pageNumber: 1,
                    actionOverride: "all",
                  });
                }}
              >
                <span>{`All (${bucketCounts?.all ?? 0})`}</span>
              </button>

              <button
                type="button"
                className={`adm_filter_pill ${leadBucketName === "Communication" ? "active" : ""}`}
                style={{ "--pill-color": "#059669" }}
                onClick={() => {
                  const isAlreadyActive = leadBucketName === "Communication";
                  const nextBucket = isAlreadyActive ? "All" : "Communication";
                  setLeadBucketName(nextBucket);
                  setLeadActionFilter("all");
                  dispatch(
                    storeLeadFilterValues({
                      bucket: nextBucket === "All" ? "" : nextBucket,
                      pageNumber: 1,
                      pageLimit: pagination.limit,
                    }),
                  );
                  fetchAllLeadsData({
                    bucket: nextBucket === "All" ? "" : nextBucket,
                    pageNumber: 1,
                    actionOverride: "all",
                  });
                }}
              >
                <FiPhoneCall size={13} />
                <span>{`Communication (${bucketCounts?.communication ?? 0})`}</span>
              </button>

              <button
                type="button"
                className={`adm_filter_pill ${leadBucketName === "Not Communication" ? "active" : ""}`}
                style={{ "--pill-color": "#ea580c" }}
                onClick={() => {
                  const isAlreadyActive =
                    leadBucketName === "Not Communication";
                  const nextBucket = isAlreadyActive
                    ? "All"
                    : "Not Communication";
                  setLeadBucketName(nextBucket);
                  setLeadActionFilter("all");
                  dispatch(
                    storeLeadFilterValues({
                      bucket: nextBucket === "All" ? "" : nextBucket,
                      pageNumber: 1,
                      pageLimit: pagination.limit,
                    }),
                  );
                  fetchAllLeadsData({
                    bucket: nextBucket === "All" ? "" : nextBucket,
                    pageNumber: 1,
                    actionOverride: "all",
                  });
                }}
              >
                <FiPhoneMissed size={13} />
                <span>{`Not Communication (${bucketCounts?.not_communication ?? 0})`}</span>
              </button>
            </div>

            <div className="adm_summary_right">
              <div className="avg_speed_to_lead_pill">
                <span className="avg_speed_to_lead_icon">
                  <FiZap size={11} />
                </span>
                <span className="avg_speed_to_lead_label">
                  Avg. speed-to-lead
                </span>
                <span className="avg_speed_to_lead_value">
                  {formatSpeedToLead(avgSpeedToLeadSeconds)}
                </span>
              </div>
              {(leadBucketName !== "All" ||
                (leadActionFilter && leadActionFilter !== "all") ||
                Boolean(leadStatusId)) && (
                <button
                  type="button"
                  className="adm_summary_clear_btn"
                  onClick={() => {
                    setLeadBucketName("All");
                    setLeadActionFilter("all");
                    setLeadStatusId(null);
                    dispatch(
                      storeLeadFilterValues({
                        bucket: "",
                        lead_status_id: null,
                        pageNumber: 1,
                        pageLimit: pagination.limit,
                      }),
                    );
                    fetchAllLeadsData({
                      bucket: "",
                      actionOverride: "all",
                      leadStatusId: null,
                      pageNumber: 1,
                    });
                  }}
                >
                  Clear filter
                </button>
              )}
              <span className="adm_summary_hint">Click any pill to filter</span>
            </div>
          </div>

          {/* Sub-Buckets for Communication */}
          {leadBucketName === "Communication" && (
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
                const isActive = leadActionFilter === sub.key;
                return (
                  <button
                    key={sub.key}
                    type="button"
                    className={`adm_filter_pill ${isActive ? "active" : ""}`}
                    style={{ "--pill-color": sub.color }}
                    onClick={() => {
                      const nextAction = isActive ? "all" : sub.key;
                      setLeadActionFilter(nextAction);
                      dispatch(
                        storeLeadFilterValues({
                          pageNumber: 1,
                          pageLimit: pagination.limit,
                        }),
                      );
                      fetchAllLeadsData({
                        bucket: "Communication",
                        pageNumber: 1,
                        actionOverride: nextAction,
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

          {/* Sub-Buckets for Not Communication */}
          {leadBucketName === "Not Communication" && (
            <div className="leads_stage_sub_row">
              {[
                {
                  key: "ringing",
                  label: "RNR/Ringing",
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
                // {
                //   key: "data_incorrect",
                //   label: "Data Incorrect",
                //   icon: <FiAlertTriangle size={13} />,
                //   color: "#dc2626",
                //   count: notCommunicationActions?.data_incorrect ?? 0,
                // },
              ].map((sub) => {
                const isActive = leadActionFilter === sub.key;
                return (
                  <button
                    key={sub.key}
                    type="button"
                    className={`adm_filter_pill ${isActive ? "active" : ""}`}
                    style={{ "--pill-color": sub.color }}
                    onClick={() => {
                      const nextAction = isActive ? "all" : sub.key;
                      setLeadActionFilter(nextAction);
                      dispatch(
                        storeLeadFilterValues({
                          pageNumber: 1,
                          pageLimit: pagination.limit,
                        }),
                      );
                      fetchAllLeadsData({
                        bucket: "Not Communication",
                        pageNumber: 1,
                        actionOverride: nextAction,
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

          {/* Lead Temperature Buckets */}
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
                    dispatch(
                      storeLeadFilterValues({
                        lead_status_id: nextTempId,
                        pageNumber: 1,
                        pageLimit: pagination.limit,
                      }),
                    );
                    fetchAllLeadsData({
                      bucket: leadBucketName === "All" ? "" : leadBucketName,
                      actionOverride: leadActionFilter,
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
      )}

      {[
        "All",
        "Communication",
        "Not Communication",
        "Valid Leads",
        "Eligible Leads",
        "Interested Leads",
        "Joinings",
        "Open Leads",
      ].includes(leadBucketName) && (
        <RegionBranchSummaryCard
          permissions={permissions}
          regionAndBranchWiseCounts={regionAndBranchWiseCounts}
          selectedRegionId={selectedRegion}
          selectedBranchId={selectedBranchId}
          style={{ marginTop: "14px", marginBottom: "8px" }}
          onSelectRegion={(nextRegion) => {
            setSelectedRegion(nextRegion);
            setSelectedBranchId(null);
            setSelectedUserId([]);
            selectedUserIdRef.current = [];
            prevSelectedUserIdRef.current = "[]";
            setPagination({ page: 1, limit: pagination.limit });
            getUsersData(nextRegion, null);
            getBranchesData(nextRegion);
            fetchAllLeadsData({
              downliners: allDownliners,
              pageNumber: 1,
              regionParam: nextRegion,
              branchParam: null,
            });
          }}
          onSelectBranch={(nextBranch) => {
            setSelectedBranchId(nextBranch);
            setSelectedUserId([]);
            selectedUserIdRef.current = [];
            prevSelectedUserIdRef.current = "[]";
            setPagination({ page: 1, limit: pagination.limit });
            getUsersData(selectedRegion, nextBranch);
            fetchAllLeadsData({
              downliners: allDownliners,
              pageNumber: 1,
              branchParam: nextBranch,
            });
          }}
          onClearFilter={() => {
            setSelectedRegion(null);
            setSelectedBranchId(null);
            setSelectedUserId([]);
            selectedUserIdRef.current = [];
            prevSelectedUserIdRef.current = "[]";
            setBranchFilterOptions([]);
            setSubUsers(downlineUsers);
            setPagination({ page: 1, limit: pagination.limit });
            fetchAllLeadsData({
              downliners: allDownliners,
              pageNumber: 1,
              regionParam: null,
              branchParam: null,
            });
          }}
        />
      )}

      {leadBucketName === "Followup Leads" && (
        <div style={{ marginTop: "15px", padding: "0 5px" }}>
          <ScrollableTabContainer>
            {(() => {
              const orderedKeys = [
                "all",
                "sales_ready_leads",
                "highly_interested_leads",
                "interested_leads",
                "exploring_leads",
                "not_responding_leads",
                "not_interested_leads",
              ];

              const sortedKeys = [
                ...new Set(["all", ...Object.keys(followupLeadActions)]),
              ].sort((a, b) => {
                let indexA = orderedKeys.indexOf(a);
                let indexB = orderedKeys.indexOf(b);
                if (indexA === -1) indexA = 999;
                if (indexB === -1) indexB = 999;
                return indexA - indexB;
              });

              return sortedKeys.map((key) => {
                const count =
                  key === "all"
                    ? leadBucketOptions.find((b) => b.id === "followup_leads")
                        ?.count || 0
                    : followupLeadActions[key] || 0;
                const displayName =
                  key === "all"
                    ? "All"
                    : key
                        .split("_")
                        .filter((word) => word.toLowerCase() !== "leads")
                        .map(
                          (word) =>
                            word.charAt(0).toUpperCase() + word.slice(1),
                        )
                        .join(" ");
                const isActive = leadActionFilter === key;
                const actionColorMap = {
                  all: "#dc2626",
                  sales_ready_leads: "#dc2626",
                  highly_interested_leads: "#f97316",
                  interested_leads: "#eab308",
                  exploring_leads: "#3b82f6",
                  not_responding_leads: "#6b7280",
                  not_interested_leads: "#991b1b",
                };
                const baseColor = actionColorMap[key] || "#475569";

                return (
                  <div
                    key={key}
                    onClick={() => {
                      if (leadActionFilter === key) return;
                      setLeadActionFilter(key);
                      dispatch(
                        storeLeadFilterValues({
                          pageNumber: 1,
                          pageLimit: pagination.limit,
                        }),
                      );
                      fetchAllLeadsData({
                        bucket: "Followup Leads",
                        pageNumber: 1,
                        actionOverride: key,
                      });
                    }}
                    className={`leadmanager_bucket ${key} ${isActive ? "active" : ""}`}
                  >
                    {displayName} {`( ${count} )`}
                  </div>
                );
              });
            })()}
          </ScrollableTabContainer>
        </div>
      )}

      <div style={{ marginTop: "20px" }}>
        {(() => {
          const displayedColumns = tableColumns
            .filter((col) => {
              if (leadBucketName === "Joinings") {
                const joiningsColumns = [
                  "row_num",
                  "lead_assigned_to_name",
                  "created_date",
                  "name",
                  "email",
                  "phone",
                  "primary_course",
                  "primary_fees",
                ];
                return joiningsColumns.includes(col.key);
              }

              if (leadBucketName === "Followup Leads") {
                if (col.key === "lead_status") return false;
              } else {
                if (col.key === "lead_action_name") return false;
              }

              return true;
            })
            .map((col) => {
              if (col.key === "lead_status") {
                return {
                  ...col,
                  title: renderLeadTempHeader(),
                };
              }
              if (col.key === "action") {
                return {
                  ...col,
                  render: (text, record) => {
                    const isAfter45Days = checkIsAfter45Days(
                      record.created_date,
                    );
                    return (
                      <div className="leadmanager_actionbuttonContainer">
                        <Tooltip placement="bottom" title="View Lead Details">
                          <FaRegEye
                            size={14}
                            style={{ cursor: "pointer" }}
                            onClick={() => {
                              setViewLeadItem(record);
                              setIsOpenViewDrawer(true);
                            }}
                          />
                        </Tooltip>

                        {permissions.includes("Edit Lead Button") &&
                          isShowEdit &&
                          leadBucketName !== "Open Leads" &&
                          record.is_customer_reg === 0 && (
                            <AiOutlineEdit
                              className="leadmanager_action_icon"
                              onClick={() => {
                                if (onEditLead) {
                                  onEditLead(record, false);
                                }
                              }}
                            />
                          )}

                        {(leadBucketName === "All" ||
                          leadBucketName === "Interested Leads" ||
                          leadBucketName === "Followup Leads") &&
                          (record.is_customer_reg === 1 ? (
                            <Tooltip
                              placement="bottom"
                              title="Already a Customer"
                            >
                              <FaRegAddressCard
                                className="leadmanager_action_icon"
                                color="#2ed573"
                              />
                            </Tooltip>
                          ) : (
                            <Tooltip
                              placement="bottom"
                              title="Make as customer"
                            >
                              <FaRegAddressCard
                                className="leadmanager_action_icon"
                                color="#d32f2f"
                                onClick={() => {
                                  if (
                                    permissions.includes("Edit Lead Button")
                                  ) {
                                    if (
                                      record?.lead_type_id == null ||
                                      record?.lead_type_id == "" ||
                                      record?.lead_type_id == 0
                                    ) {
                                      CommonMessage(
                                        "error",
                                        "Please fill in the Lead Source section in the Add Lead form",
                                      );
                                      return;
                                    }
                                    if (
                                      record?.primary_course_id == null ||
                                      record?.primary_course_id == "" ||
                                      record?.primary_course_id == 0
                                    ) {
                                      CommonMessage(
                                        "error",
                                        "Please fill in the Course section in the Add Lead form",
                                      );
                                      return;
                                    }
                                    if (filterValuesFromRedux.call_getraapi) {
                                      getRaUsers();
                                    }
                                    setIsOpenPaymentDrawer(true);
                                    setClickedLeadItem(record);

                                    setTimeout(() => {
                                      const drawerBody = document.querySelector(
                                        "#leadmanager_paymentdetails_drawer .ant-drawer-body",
                                      );

                                      if (drawerBody) {
                                        drawerBody.scrollTo({
                                          top: 0,
                                          behavior: "smooth",
                                        });
                                      }
                                    }, 300);
                                  } else {
                                    CommonMessage("error", "Access Denied");
                                  }
                                }}
                              />
                            </Tooltip>
                          ))}

                        {(permissions.includes("Assign Lead") ||
                          leadBucketName === "Open Leads") &&
                          [
                            "All",
                            "Valid Leads",
                            "Eligible Leads",
                            "Interested Leads",
                            "Open Leads",
                          ].includes(leadBucketName) && (
                            <Tooltip placement="bottom" title="Re-Assign">
                              <PiShareFatBold
                                className="leadmanager_action_icon"
                                color="#5b69ca"
                                onClick={() => {
                                  if (leadBucketName === "Open Leads") {
                                    if (
                                      !permissions.includes("Pick Open Leads")
                                    ) {
                                      CommonMessage("error", "Access Denied");
                                      return;
                                    }
                                    setIsOpenSelfReAssignModal(true);
                                    setLeadId(record.id);
                                    setCurrentLeadExecutive(
                                      `${record?.lead_assigned_to_view_user_id} - ${record?.lead_assigned_to_name}`,
                                    );
                                  } else {
                                    openReAssignModal(record);
                                  }
                                }}
                              />
                            </Tooltip>
                          )}
                      </div>
                    );
                  },
                };
              }
              return col;
            });

          return (
            <CommonTable
              scroll={{
                x: displayedColumns.reduce(
                  (total, col) => total + (Number(col.width) || 150),
                  0,
                ),
              }}
              columns={displayedColumns}
              dataSource={leadData}
              dataPerPage={10}
              loading={loading}
              checkBox={
                permissions.includes("Assign Lead") &&
                [
                  "All",
                  "Communication",
                  "Not Communication",
                  "Valid Leads",
                  "Eligible Leads",
                  "Interested Leads",
                ].includes(leadBucketName)
                  ? "true"
                  : "false"
              }
              size="small"
              className="questionupload_table"
              selectedDatas={handleSelectedRow}
              selectedRowKeys={selectedRowKeys}
              onPaginationChange={handlePaginationChange}
              limit={pagination.limit}
              page_number={pagination.page}
              totalPageNumber={pagination.total}
            />
          );
        })()}
      </div>

      {/* table filter drawer */}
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
                onChange={(e) => {
                  const checked = e.target.checked;
                  setCheckAll(checked);
                  // Update all checkboxes
                  const updated = columns.map((col) => ({
                    ...col,
                    isChecked: checked,
                  }));
                  setColumns(updated);
                }}
                checked={checkAll}
              />
            </div>
          </div>
        }
        open={isOpenFilterDrawer}
        onClose={formReset}
        width="35%"
        className="leadmanager_tablefilterdrawer"
        style={{ position: "relative", paddingBottom: 50 }}
      >
        <Row>
          <Col span={24}>
            <div className="leadmanager_tablefiler_container">
              <CommonDnd data={columns} setColumns={setColumns} />
            </div>
          </Col>
        </Row>
        <div className="leadmanager_tablefiler_footer">
          <div className="leadmanager_submitlead_buttoncontainer">
            <button
              className="leadmanager_tablefilter_applybutton"
              onClick={async () => {
                const visibleColumns = columns.filter((col) => col.isChecked);
                console.log("visibleColumns", visibleColumns);
                setTableColumns(visibleColumns);
                setIsOpenFilterDrawer(false);

                const payload = {
                  user_id: loginUserId,
                  id: updateTableId,
                  page_name:
                    leadBucketName === "Followup Leads"
                      ? "Interested Leads"
                      : "Leads",
                  column_names: sanitizeColumnNames(columns),
                };
                try {
                  await updateTableColumns(payload);
                  setTimeout(() => {
                    getTableColumnsData(loginUserId);
                  }, 300);
                } catch (error) {
                  console.log("update table columns error", error);
                }
              }}
            >
              Apply
            </button>
          </div>
        </div>
      </Drawer>

      <Drawer
        title={"Make as Customer"}
        open={isOpenPaymentDrawer}
        onClose={formReset}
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
              formReset();
              fetchAllLeadsData();
              refreshLeadFollowUp();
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
                onClick={() => makeAsCustomerRef.current.handlePaymentSubmit()}
              >
                Submit
              </button>
            )}
          </div>
        </div>
      </Drawer>

      {/* assign lead modal */}
      <Modal
        title={
          reassignTargetLead
            ? "Re-Assign Lead"
            : `Bulk Re-Assign (${selectedRows.length} Leads)`
        }
        open={isOpenAssignModal}
        onCancel={handleAssignLeadCancel}
        footer={[
          <Button
            key="cancel"
            onClick={handleAssignLeadCancel}
            className="leads_coursemodal_cancelbutton"
          >
            Cancel
          </Button>,

          addCourseLoading ? (
            <Button
              key="create"
              type="primary"
              className="leads_coursemodal_loading_createbutton"
            >
              <CommonSpinner />
            </Button>
          ) : (
            <Button
              key="create"
              type="primary"
              onClick={handleAssignLead}
              className="leads_coursemodal_createbutton"
            >
              Re-Assign
            </Button>
          ),
        ]}
        width={440}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            marginTop: "18px",
            marginBottom: "10px",
          }}
        >
          <CommonSelectField
            label="Region"
            required={true}
            value={reassignRegionId}
            options={regionOptions}
            error={reassignRegionError}
            height="36px"
            labelFontSize="12px"
            labelMarginTop="0px"
            onChange={(e) => {
              const val = e.target.value;
              setReassignRegionId(val);
              setReassignBranchId(null);
              setAssignId("OPEN");
              setReassignRegionError(selectValidator(val));
              setReassignBranchError("");
              setAssignIdError("");
              setReassignUserOptions([{ id: "OPEN", name: "Open" }]);
              setReassignRegionManager({ id: null });
              setReassignBranchManager({ id: null });
              loadReassignBranches(val);
            }}
          />

          <CommonSelectField
            label="Branch"
            required={true}
            value={reassignBranchId}
            options={reassignBranchOptions}
            error={reassignBranchError}
            height="36px"
            labelFontSize="12px"
            labelMarginTop="0px"
            disabled={!reassignRegionId || reassignRegionId == 3}
            onChange={(e) => {
              const val = e.target.value;
              setReassignBranchId(val);
              setAssignId("OPEN");
              setReassignBranchError(selectValidator(val));
              setAssignIdError("");
              loadReassignUsers(reassignRegionId, val);
              loadReassignBranchManagers(val);
            }}
          />

          <CommonSelectField
            label={
              reassignUsersLoading ? "Assign To (Loading...)" : "Assign To"
            }
            required={true}
            options={reassignUserOptions}
            disabled={!reassignBranchId || reassignUsersLoading}
            height="36px"
            labelFontSize="12px"
            labelMarginTop="0px"
            onChange={(e) => {
              setAssignId(e.target.value);
              setAssignIdError(selectValidator(e.target.value));
            }}
            value={assignId}
            error={assignIdError}
          />
        </div>
      </Modal>

      {/* View Lead Drawer */}
      <Drawer
        title={
          <span
            style={{ fontSize: "16px", fontWeight: "600", color: "#1e293b" }}
          >
            Lead Details
          </span>
        }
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

      <FollowUpDrawerForm
        isOpen={isOpenFollowUpDrawer}
        onClose={() => setIsOpenFollowUpDrawer(false)}
        leadDetails={selectedLeadForFollowUp}
        commentsHistory={followupHistory}
        leadId={selectedLeadForFollowUp?.id}
        leadHistoryId={leadHistoryId}
        onUpdateSuccess={() => {
          setIsOpenFollowUpDrawer(false);
          // if (refreshLeadFollowUp) refreshLeadFollowUp();
          if (refreshToggle !== undefined) setRefreshToggle(!refreshToggle);

          fetchAllLeadsData();
        }}
      />
      {/* move to interested */}
      <FollowUpDrawerForm
        isOpen={isOpenMoveToInterestedDrawer}
        onClose={() => setIsOpenMoveToInterestedDrawer(false)}
        leadDetails={selectedLeadForFollowUp}
        commentsHistory={followupHistory}
        leadId={selectedLeadForFollowUp?.id}
        leadHistoryId={leadHistoryId}
        is_moveto_interested={true}
        onUpdateSuccess={() => {
          setIsOpenMoveToInterestedDrawer(false);
          // if (refreshLeadFollowUp) refreshLeadFollowUp();
          if (refreshToggle !== undefined) setRefreshToggle(!refreshToggle);

          fetchAllLeadsData();
        }}
      />
      {/* Self Re-Assign Confirmation Modal */}
      <Modal
        title="Re-Assign"
        open={isOpenSelfReAssignModal}
        onCancel={openLeadsFormReset}
        footer={false}
        width="30%"
        zIndex={1100}
      >
        {/* <p className="customer_classcompletemodal_heading">Are you sure?</p>

        <p className="customer_classcompletemodal_text">
          You Want To Pick The Lead{" "}
        </p> */}

        <div style={{ marginBottom: "24px", marginTop: "30px" }}>
          <CommonSelectField
            label="Assigned Branch"
            required={false}
            value={assignedBranchId}
            loading={selfAssignLoading}
            onChange={(e) => {
              setAssignedBranchId(e.target.value);
              setSelfReAssignExecutiveId("");
              setSelfReAssignExecutiveIdError("");
              setRegionManager({ id: "", view_id: null, name: "" });
              setBranchManager({ id: "", view_id: null, name: "" });
              getBranchManagersData(e.target.value);
              if (selfReAssignValidationTrigger) {
                setAssignedBranchIdError(selectValidator(e.target.value));
              }
            }}
            options={allBranchesData ? allBranchesData : []}
            error={assignedBranchIdError}
            height={"35px"}
            labelFontSize={"11.5px"}
            errorFontSize={"9px"}
            labelMarginTop={"0px"}
            // disabled={true}
          />
        </div>
        {!regionManager.id?.startsWith("HUB") && (
          <div style={{ marginBottom: "24px" }}>
            <CommonInputField
              label="Branch Manager"
              required={false}
              value={
                branchManager.id
                  ? `${branchManager?.view_id || branchManager.id} - ${branchManager.name}`
                  : ""
              }
              error={""}
              height={"35px"}
              labelFontSize={"11.5px"}
              disabled={true}
            />
          </div>
        )}
        <div style={{ marginBottom: "24px" }}>
          <CommonInputField
            label="Region Manager"
            required={false}
            value={
              regionManager.id
                ? `${regionManager?.view_id || regionManager.id} - ${regionManager.name}`
                : ""
            }
            error={""}
            height={"35px"}
            labelFontSize={"11.5px"}
            disabled={true}
          />
        </div>

        <div style={{ marginBottom: "22px" }}>
          <CommonSelectField
            label="Assigned Executive"
            required={false}
            value={selfReAssignExecutiveId}
            loading={selfAssignLoading}
            onChange={(e) => {
              setSelfReAssignExecutiveId(e.target.value);
              if (setSelfReAssignValidationTrigger) {
                setSelfReAssignExecutiveIdError(
                  selectValidator(e.target.value),
                );
              }
              // getSaleManagers(e.target.value);
            }}
            options={
              selfReAssignExecutiveOptions ? selfReAssignExecutiveOptions : []
            }
            error={selfReAssignExecutiveIdError}
            errorFontSize={"9px"}
            height={"35px"}
            labelFontSize={"11.5px"}
          />
        </div>

        <div style={{ marginBottom: "0px" }}>
          <CommonInputField
            label="Current Lead Executive"
            required={false}
            value={currentLeadExecutive}
            error={""}
            height={"35px"}
            labelFontSize={"11.5px"}
            disabled={true}
          />
        </div>

        <div
          className="customer_classcompletemodal_button_container"
          style={{ display: "flex", justifyContent: "flex-end" }}
        >
          <Button
            className="customer_classcompletemodal_cancelbutton"
            onClick={openLeadsFormReset}
          >
            Cancel
          </Button>
          {buttonLoading ? (
            <Button
              type="primary"
              className="customer_classcompletemodal_loading_okbutton"
            >
              <CommonSpinner />
            </Button>
          ) : (
            <Button
              type="primary"
              className="customer_classcompletemodal_okbutton"
              onClick={handleSelfReAssign}
            >
              Submit
            </Button>
          )}
        </div>
      </Modal>

      <CustomerCelebrationOverlay
        open={Boolean(celebrationData)}
        onClose={() => setCelebrationData(null)}
        customerName={celebrationData?.customerName}
        courseName={celebrationData?.courseName}
        amount={celebrationData?.amount}
      />
    </div>
  );
}
