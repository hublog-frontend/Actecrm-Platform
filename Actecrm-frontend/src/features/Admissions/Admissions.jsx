import React, { useState, useRef, useEffect } from "react";
import {
  Row,
  Col,
  Tooltip,
  Drawer,
  Flex,
  Button,
  Radio,
  Divider,
  Checkbox,
  Progress,
  Skeleton,
} from "antd";
import { CiSearch } from "react-icons/ci";
import { IoIosClose } from "react-icons/io";
import { IoFilter } from "react-icons/io5";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import CommonTable from "../Common/CommonTable";
import "./styles.css";
import "../Customers/styles.css";
import {
  getAllDownlineUsers,
  getCustomerById,
  getAdmissions,
  getTableColumns,
  updateTableColumns,
  getBranches,
  getUsers,
} from "../ApiService/action";
import { getPreviousYearDec26ToCurrentYearDec25 } from "../Common/Validation";
import { FaRegEye } from "react-icons/fa";
import { RedoOutlined } from "@ant-design/icons";
import moment from "moment";
import { CommonMessage } from "../Common/CommonMessage";
import { FiFilter } from "react-icons/fi";
import { GiCheckMark } from "react-icons/gi";
import { FaXmark } from "react-icons/fa6";
import { FaRegCopy } from "react-icons/fa6";
import { PiPhoneCallFill } from "react-icons/pi";
import { LuNotepadText } from "react-icons/lu";
import {
  FaUser,
  FaPhoneAlt,
  FaWhatsapp,
  FaRegEnvelope,
  FaLink,
  FaDesktop,
  FaUserCheck,
  FaChartLine,
  FaHeadset,
  FaRegCommentDots,
  FaCheckDouble,
  FaRegFileAlt,
  FaFileSignature,
  FaStar,
  FaLinkedin,
  FaCertificate,
  FaGraduationCap,
  FaPhoneSlash,
  FaHandshake,
} from "react-icons/fa";
import {
  FiBookOpen,
  FiHome,
  FiMonitor,
  FiTrendingUp,
  FiUsers,
} from "react-icons/fi";
import { FcGoogle } from "react-icons/fc";
import { LuFileClock } from "react-icons/lu";
import { PiSealCheckFill } from "react-icons/pi";
import { TbStack3 } from "react-icons/tb";
import CommonDnd from "../Common/CommonDnd";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import { useSelector } from "react-redux";
import ParticularCustomerDetails from "../Customers/ParticularCustomerDetails";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import DraggableStudentModal from "../Common/DraggableStudentModal";
import CommonSelectField from "../Common/CommonSelectField";
import CustomerHistory from "../Customers/CustomerHistory";
import CommonSpinner from "../Common/CommonSpinner";
import OverflowTooltip from "../Common/OverflowTooltip";

export default function Admissions() {
  const mounted = useRef(false);
  //search userefs start
  const searchTimeoutRef = useRef(null);
  const abortControllerRef = useRef(null);
  //regions
  const regionOptions = useSelector((state) => state.globalregionslist);
  //permissions
  const permissions = useSelector((state) => state.userpermissions);
  const childUsers = useSelector((state) => state.childusers);
  const downlineUsers = useSelector((state) => state.downlineusers);

  //======eye icon loading
  const [customerDetailsLoading, setCustomerDetailsLoading] = useState("");
  const customerDetailsLoadingRef = useRef(customerDetailsLoading);
  //======

  const [isOpenFilterDrawer, setIsOpenFilterDrawer] = useState(false);
  const [selectedDates, setSelectedDates] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [isOpenDetailsDrawer, setIsOpenDetailsDrawer] = useState(false);
  const [customerDetails, setCustomerDetails] = useState(null);
  const [allAdmissionsRegionCounts, setAllAdmissionsRegionCounts] =
    useState(null);
  const [customerId, setCustomerId] = useState(null);
  const [modeStatus, setModeStatus] = useState("");
  const [activeStage, setActiveStage] = useState("General Info");
  const [isOpenCustomerDetailsModal, setIsOpenCustomerDetailsModal] =
    useState(false);
  const [isOpenCustomerHistoryDrawer, setIsOpenCustomerHistoryDrawer] =
    useState(false);
  //feedback usestates
  const [loading, setLoading] = useState(true);
  //filter usestates
  const [subUsers, setSubUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const prevSelectedUserIdRef = useRef("[]");
  const [allDownliners, setAllDownliners] = useState([]);
  const [defaultAllDownliners, setDefaultAllDownliners] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState(null);
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [branchOptions, setBranchOptions] = useState([]);
  const [regionAndBranchWiseCounts, setRegionAndBranchWiseCounts] = useState(
    [],
  );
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

  const renderCellWithBackground = (
    status,
    extraProps = {},
    { showCopy = false, onCopy } = {},
  ) => {
    return {
      children: (
        <div
          className="admissions_column_status_container"
          style={{
            color: status ? "#2e7d32" : "#c62828",
          }}
        >
          {status ? (
            <GiCheckMark size={14} />
          ) : (
            <>
              <FaXmark size={14} />
              {showCopy && (
                <Tooltip
                  placement="top"
                  title="Copy Acknowledgement Link"
                  trigger={["hover", "click"]}
                >
                  <FaRegCopy
                    size={13}
                    color="#33333398"
                    style={{ cursor: "pointer", marginLeft: "6px" }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCopy?.();
                    }}
                  />
                </Tooltip>
              )}
            </>
          )}
        </div>
      ),
      props: {
        ...extraProps,
        style: {
          // backgroundColor: status ? "#e8f5e9" : "#ffebee",
          backgroundColor: "#fff",
          ...(extraProps.style || {}),
        },
      },
    };
  };

  const renderServerAndTicketStatus = (isRequired, status) => {
    if (!isRequired) {
      return <p style={{ textAlign: "center" }}>-</p>;
    }

    const isSuccess = status === "Issued" || status === "Closed";

    return (
      <div
        className="admissions_column_status_container"
        style={{
          color: isSuccess ? "#2e7d32" : "#8b8b8b",
        }}
      >
        <GiCheckMark size={14} />
      </div>
    );
  };

  const renderClassMonitoring = (text, class_percentage) => {
    if (!text) {
      return (
        <div style={{ display: "flex", justifyContent: "center" }}>
          <FaXmark size={14} color="#c62828" style={{ textAlign: "center" }} />
        </div>
      );
    }

    const classPercentage = Number(class_percentage);

    return (
      <div
        className="admissions_column_status_container"
        style={{
          color:
            classPercentage <= 25
              ? "#0984e3"
              : classPercentage <= 50
                ? "#6c5ce7"
                : classPercentage <= 75
                  ? "#e84393"
                  : "#047857",
        }}
      >
        <GiCheckMark size={14} />
      </div>
    );
  };

  const nonChangeColumns = [
    {
      title: "Sl. No",
      key: "row_num",
      dataIndex: "row_num",
      width: 70,
      group: "General Info",
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (text) => {
        return <p style={{ margin: 0, textAlign: "center" }}>{text}</p>;
      },
    },
    {
      title: "Joined Date",
      key: "date_of_joining",
      dataIndex: "date_of_joining",
      width: 100,
      group: "General Info",
      align: "center",
      render: (text) => {
        return (
          <p style={{ margin: 0, textAlign: "center" }}>
            {text ? moment(text).format("DD/MM/YYYY") : "-"}
          </p>
        );
      },
    },
    {
      title: "Candidate Name / ID",
      key: "customer_name",
      dataIndex: "customer_name",
      width: 140,
      group: "General Info",
      render: (text, record) => {
        const isLoading =
          customerDetailsLoadingRef.current == record?.customer_id;

        return (
          <div
            className="customers_candidatename_container"
            style={{ justifyContent: "flex-start" }}
          >
            <EllipsisTooltip text={text} />
            {record.student_id && (
              <span className="customers_studentid_badge">
                {record.student_id}
              </span>
            )}
            {isLoading ? (
              <CommonSpinner color="#333" size={14} />
            ) : (
              <FaRegEye
                size={13}
                className="trainers_action_icons"
                style={{ cursor: "pointer", flexShrink: 0 }}
                onClick={() => {
                  getParticularCustomerDetails(record?.customer_id);
                }}
              />
            )}
          </div>
        );
      },
    },
    {
      title: "Course ",
      key: "course_name",
      dataIndex: "course_name",
      width: 140,
      align: "center",
      group: "General Info",
      render: (text) => {
        return (
          <div style={{ textAlign: "center", width: "100%" }}>
            <EllipsisTooltip text={text} />
          </div>
        );
      },
    },
    {
      title: "Sale Executive",
      key: "sale_executive",
      dataIndex: "sale_executive",
      width: 120,
      align: "center",
      group: "General Info",
      render: (text, record) => {
        const lead_executive = `${record.assigned_to_view_user_id} - ${text}`;
        return (
          <div style={{ textAlign: "center", width: "100%" }}>
            <OverflowTooltip
              title={lead_executive}
              children={record.assigned_to_view_user_id}
            />
          </div>
        );
      },
    },
    {
      title: "RA",
      key: "ra_user_name",
      dataIndex: "ra_user_name",
      width: 90,
      group: "General Info",
      align: "center",
      render: (text, record) => {
        if (text) {
          const ra = `${record.ra_view_user_id} - ${text}`;
          return (
            <div style={{ textAlign: "center", width: "100%" }}>
              <OverflowTooltip title={ra} children={record.ra_view_user_id} />
            </div>
          );
        } else {
          return <p style={{ margin: 0, textAlign: "center" }}>-</p>;
        }
      },
    },
    {
      title: "HR",
      key: "hr_user_name",
      dataIndex: "hr_user_name",
      width: 90,
      align: "center",
      group: "General Info",
      render: (text, record) => {
        if (text) {
          const hr = `${record.hr_view_user_id} - ${text}`;
          return (
            <div style={{ textAlign: "center", width: "100%" }}>
              <OverflowTooltip title={hr} children={record.hr_view_user_id} />
            </div>
          );
        } else {
          return <p style={{ margin: 0, textAlign: "center" }}>-</p>;
        }
      },
    },
    {
      title: (
        <Tooltip title="Welcome Call" placement="top">
          <div className="admissions_table_icons_container">
            <PiPhoneCallFill size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "welcome_call_status",
      dataIndex: "welcome_call_status",
      width: 80,
      group: "Student Onboarding",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Requirement Verification" placement="top">
          <div className="admissions_table_icons_container">
            <LuNotepadText size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "technology_verified",
      dataIndex: "technology_verified",
      width: 80,
      group: "Student Onboarding",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Trainer Assignment Request" placement="top">
          <div className="admissions_table_icons_container">
            <FaUser size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "trainer_assignment_request",
      dataIndex: "trainer_assignment_request",
      width: 80,
      group: "Student Onboarding",
      render: (text, record) => {
        let trainer_assigned = false;
        if (record?.trainer_mapping_id) {
          trainer_assigned = true;
        }
        return renderCellWithBackground(trainer_assigned);
      },
    },
    {
      title: (
        <Tooltip title="Trainer Fixation Call" placement="top">
          <div className="admissions_table_icons_container">
            <FaPhoneAlt size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "trainer_fixation_call",
      dataIndex: "trainer_fixation_call",
      width: 80,
      group: "Student Onboarding",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="WhatsApp Group Creation" placement="top">
          <div className="admissions_table_icons_container">
            <FaWhatsapp size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "whatsapp_group_creation",
      dataIndex: "whatsapp_group_creation",
      width: 80,
      group: "Trainer Coordination",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Welcome Message" placement="top">
          <div className="admissions_table_icons_container">
            <FaRegEnvelope size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "hr_welcome_message",
      dataIndex: "hr_welcome_message",
      width: 80,
      group: "Trainer Coordination",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="ShareTeams Link & Attendance Link" placement="top">
          <div className="admissions_table_icons_container">
            <FaLink size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "shared_attendance_link",
      dataIndex: "shared_attendance_link",
      width: 80,
      group: "Trainer Coordination",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="First class Monitoring" placement="top">
          <div className="admissions_table_icons_container">
            <FaDesktop size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "first_class_monitoring",
      dataIndex: "first_class_monitoring",
      width: 80,
      group: "Trainer Coordination",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Trainer Confirmation" placement="top">
          <div className="admissions_table_icons_container">
            <FaUserCheck size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "trainer_confirmation",
      dataIndex: "trainer_confirmation",
      width: 80,
      group: "Trainer Coordination",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Class Progress Monitoring" placement="top">
          <div className="admissions_table_icons_container">
            <FaChartLine size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "class_progress_monitoring",
      dataIndex: "class_progress_monitoring",
      width: 80,
      group: "Progress Monitoring",
      render: (text, record) =>
        renderClassMonitoring(text ?? false, record.class_percentage),
    },
    {
      title: (
        <Tooltip title="Student Support" placement="top">
          <div className="admissions_table_icons_container">
            <FaHeadset size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "ticket_raised",
      dataIndex: "ticket_raised",
      width: 80,
      group: "Progress Monitoring",
      render: (text, record) =>
        renderServerAndTicketStatus(text, record.ticket_status),
    },
    {
      title: (
        <Tooltip title="Mid Course Feedback" placement="top">
          <div className="admissions_table_icons_container">
            <FaRegCommentDots size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "mid_course_feedback",
      dataIndex: "mid_course_feedback",
      width: 80,
      group: "Progress Monitoring",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="LMS Access" placement="top">
          <div className="admissions_table_icons_container">
            <FiBookOpen size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "lms_access",
      dataIndex: "lms_access",
      width: 80,
      group: "Progress Monitoring",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Server Status" placement="top">
          <div className="admissions_table_icons_container">
            <TbStack3 size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "is_server_required",
      dataIndex: "is_server_required",
      width: 80,
      group: "Progress Monitoring",
      render: (text, record) =>
        renderServerAndTicketStatus(text, record.server_master_status),
    },
    {
      title: (
        <Tooltip title="Placement Handover" placement="top">
          <div className="admissions_table_icons_container">
            <FaHandshake size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "placement_handover",
      dataIndex: "placement_handover",
      width: 80,
      group: "Progress Monitoring",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Class completion Confirmation" placement="top">
          <div className="admissions_table_icons_container">
            <FaCheckDouble size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "class_completion_confirmation",
      dataIndex: "class_completion_confirmation",
      width: 80,
      group: "Course Completion",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Trainer Completion report" placement="top">
          <div className="admissions_table_icons_container">
            <FaRegFileAlt size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "trainer_completion_report",
      dataIndex: "trainer_completion_report",
      width: 80,
      group: "Course Completion",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Student Completion Report" placement="top">
          <div className="admissions_table_icons_container">
            <FaFileSignature size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "student_completion_report",
      dataIndex: "student_completion_report",
      width: 80,
      group: "Course Completion",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Google Review Collection" placement="top">
          <div className="admissions_table_icons_container">
            <FcGoogle size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "google_review_collection",
      dataIndex: "google_review_collection",
      width: 80,
      group: "Review & Certifications",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="LinkedIn Review Collection" placement="top">
          <div className="admissions_table_icons_container">
            <FaLinkedin size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "linkedin_review_collection",
      dataIndex: "linkedin_review_collection",
      width: 80,
      group: "Review & Certifications",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Review Verification" placement="top">
          <div className="admissions_table_icons_container">
            <PiSealCheckFill size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "review_verification_status",
      dataIndex: "review_verification_status",
      width: 80,
      group: "Review & Certifications",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Course Completion Certificate" placement="top">
          <div className="admissions_table_icons_container">
            <FaCertificate size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "course_completion_certificate",
      dataIndex: "course_completion_certificate",
      width: 80,
      group: "Review & Certifications",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Course Completed" placement="top">
          <div className="admissions_table_icons_container">
            <FaGraduationCap size={16} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "is_course_completed",
      dataIndex: "is_course_completed",
      width: 80,
      group: "Review & Certifications",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: (
        <Tooltip title="Course Closure Call" placement="top">
          <div className="admissions_table_icons_container">
            <FaPhoneSlash size={15} style={{ flexShrink: 0 }} />
          </div>
        </Tooltip>
      ),
      key: "course_closure_call",
      dataIndex: "course_closure_call",
      width: 80,
      group: "Review & Certifications",
      render: (text) => renderCellWithBackground(text ?? false),
    },
    {
      title: "View",
      key: "action",
      dataIndex: "action",
      width: 75,
      align: "center",
      fixed: "right",
      group: "Action",
      render: (text, record) => {
        return (
          <Tooltip
            placement="top"
            title="View Customer Full Details"
            trigger={["hover", "click"]}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: "4px",
                cursor: "pointer",
              }}
              onClick={() => {
                setIsOpenDetailsDrawer(true);
                setCustomerId(record?.customer_id);
              }}
            >
              <FaRegEye
                size={15}
                className="trainers_action_icons"
                style={{ flexShrink: 0 }}
              />
            </div>
          </Tooltip>
        );
      },
    },

    {
      title: "History",
      key: "history",
      dataIndex: "history",
      width: 75,
      align: "center",
      fixed: "right",
      group: "Action",
      render: (text, record) => {
        return (
          <Tooltip
            placement="top"
            title="View Customer History"
            trigger={["hover", "click"]}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: "4px",
                cursor: "pointer",
              }}
              onClick={() => {
                setCustomerId(record?.customer_id);
                setIsOpenCustomerHistoryDrawer(true);
              }}
            >
              <LuFileClock
                size={15}
                className="trainers_action_icons"
                style={{ flexShrink: 0 }}
              />
            </div>
          </Tooltip>
        );
      },
    },
  ];

  const [columns, setColumns] = useState(
    nonChangeColumns.map((col) => ({ ...col, isChecked: true })),
  );
  const [tableColumns, setTableColumns] = useState(nonChangeColumns);
  const [customersData, setCustomersData] = useState([]);

  useEffect(() => {
    customerDetailsLoadingRef.current = customerDetailsLoading;
  }, [customerDetailsLoading]);

  useEffect(() => {
    if (columns.length > 0) {
      const allChecked = columns.every((col) => col.isChecked);
      setCheckAll(allChecked);
    }
  }, [columns]);

  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    const userId = convertAsJson?.user_id;

    setLoginUserId(userId);

    if (userId) {
      getTableColumnsData(userId);
    }
  }, [permissions]);

  useEffect(() => {
    if (childUsers.length > 0 && permissions.length > 0 && !mounted.current) {
      mounted.current = true;
      setSubUsers(downlineUsers);
      getAllDownlineUsersData(null);
    }
  }, [childUsers, permissions]);

  useEffect(() => {
    const handler = async (e) => {
      const data = e.detail;
      console.log("Received via event:", data, allDownliners);
      setSearchValue("");
      setSelectedUserId(null);

      // Re-run your existing logic
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);
      try {
        const response = await getAllDownlineUsers(convertAsJson.user_id);
        console.log("all downlines response", response);
        const downliners = response?.data?.data || [];
        const downliners_ids = downliners.map((u) => {
          return u.user_id;
        });
        setAllDownliners(downliners_ids);
      } catch (error) {
        console.log("all downlines error", error);
      }
    };

    window.addEventListener("notificationFilter", handler);
    return () => window.removeEventListener("notificationFilter", handler);
  }, []);

  const getAllDownlineUsersData = async (user_id, isRefresh = false) => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    const PreviousAndCurrentDate = getPreviousYearDec26ToCurrentYearDec25();
    setSelectedDates(PreviousAndCurrentDate);

    try {
      const response = await getAllDownlineUsers(
        user_id ? user_id : convertAsJson.user_id,
      );
      console.log("all downlines response", response);
      const downliners = response?.data?.data || [];
      const downliners_ids = downliners.map((u) => {
        return u.user_id;
      });
      setAllDownliners(downliners_ids);
      setDefaultAllDownliners(downliners_ids);
      fetchAdmissionsData({
        startDate: PreviousAndCurrentDate[0],
        endDate: PreviousAndCurrentDate[1],
        searchvalue: null,
        bucket: null,
        regionId: null,
        branchId: null,
        downliners: downliners_ids,
        pageNumber: 1,
        limit: 10,
      });
    } catch (error) {
      console.log("all downlines error", error);
    }
  };

  const fetchAdmissionsData = (overrides = {}) => {
    getAdmissionsData(
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.searchvalue !== undefined ? overrides.searchvalue : searchValue,
      overrides.bucket !== undefined ? overrides.bucket : modeStatus,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      overrides.downliners !== undefined ? overrides.downliners : allDownliners,
      overrides.pageNumber !== undefined
        ? overrides.pageNumber
        : pagination?.page || 1,
      overrides.limit !== undefined ? overrides.limit : pagination?.limit || 10,
    );
  };

  const getAdmissionsData = async (
    startDate,
    endDate,
    searchvalue,
    bucket,
    regionId,
    branchId,
    downliners,
    pageNumber,
    limit,
  ) => {
    setLoading(true);
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    const login_user_id = convertAsJson.user_id;

    const payload = {
      ...(searchvalue && { search_filter: searchvalue }),
      from_date: startDate,
      to_date: endDate,
      ...(bucket && { bucket: bucket }),
      ...(permissions.length > 0 &&
      !permissions.includes("View Datas Across All Regions")
        ? {
            region_id: login_user_id.startsWith("CHN")
              ? 1
              : login_user_id.startsWith("BNG")
                ? 2
                : 3,
          }
        : regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      user_ids: downliners,
      page: pageNumber,
      limit: limit,
    };

    try {
      const response = await getAdmissions(payload);
      console.log("admissions response", response);
      const customers = response?.data?.data?.customers || [];
      const pagination = response?.data?.data?.pagination;

      setCustomersData(customers);
      setPagination({
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages: pagination.totalPages,
      });
      setAllAdmissionsRegionCounts({
        total_count: response?.data?.data?.total_count || 0,
        chennai_region: response?.data?.data?.chennai_region || 0,
        bangalore_region: response?.data?.data?.bangalore_region || 0,
        hub_region: response?.data?.data?.hub_region || 0,
        online_mode: response?.data?.data?.online_mode || 0,
        classroom_mode: response?.data?.data?.classroom_mode || 0,
      });
      setRegionAndBranchWiseCounts(response?.data?.data?.branch_counts || []);
    } catch (error) {
      setCustomersData([]);
      console.log("get customers error", error);
    } finally {
      setLoading(false);
    }
  };

  const getTableColumnsData = async (user_id) => {
    try {
      const response = await getTableColumns(user_id);
      const data = response?.data?.data || [];
      if (data.length === 0) {
        setUpdateTableId(null);
        const newCols = nonChangeColumns.map((c) => ({
          ...c,
          isChecked: true,
        }));
        setColumns(newCols);
        setTableColumns(nonChangeColumns);
        return updateTableColumnsData(newCols);
      }

      const filterPage = data.find((f) => f.page_name === "Admissions");
      console.log("filterPage", filterPage);
      if (!filterPage) {
        setUpdateTableId(null);
        const newCols = nonChangeColumns.map((c) => ({
          ...c,
          isChecked: true,
        }));
        setColumns(newCols);
        setTableColumns(nonChangeColumns);
        return updateTableColumnsData(newCols);
      }

      setUpdateTableId(filterPage.id);

      const filteredBackendColumns = filterPage.column_names || [];

      const attachRenderFunctions = (cols) =>
        cols.map((col) => {
          const original = nonChangeColumns.find((c) => c.key === col.key);
          if (original) {
            return {
              ...col,
              title: original.title,
              width: original.width,
              align: original.align,
              fixed: original.fixed,
              hidden: original.hidden,
              sorter: original.sorter,
              render: original.render,
              group: original.group,
            };
          }
          return col;
        });

      nonChangeColumns.forEach((c) => {
        if (!filteredBackendColumns.some((b) => b.key === c.key)) {
          filteredBackendColumns.push({ ...c, isChecked: true });
        }
      });

      const allColumns = attachRenderFunctions(filteredBackendColumns);
      const visibleColumns = attachRenderFunctions(
        filteredBackendColumns.filter((col) => col.isChecked),
      );

      setColumns(allColumns);
      setTableColumns(visibleColumns);
    } catch (error) {
      console.log("get table columns error", error);
    }
  };

  // const updateTableColumnsData = async () => {
  //   const getLoginUserDetails = localStorage.getItem("loginUserDetails");
  //   const convertAsJson = JSON.parse(getLoginUserDetails);

  //   const payload = {
  //     user_id: convertAsJson?.user_id,
  //     page_name: "Admissions",
  //     column_names: columns,
  //   };
  //   console.log("updateTableColumnsData", payload);
  //   try {
  //     await updateTableColumns(payload);
  //   } catch (error) {
  //     console.log("update table columns error", error);
  //   }
  // };

  const updateTableColumnsData = async () => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    const serializableColumns = columns.map((col) => ({
      key: col.key,
      dataIndex: col.dataIndex,
      width: col.width,
      group: col.group,
      fixed: col.fixed,
      isChecked: col.isChecked,
    }));

    const payload = {
      user_id: convertAsJson?.user_id,
      page_name: "Admissions",
      column_names: serializableColumns,
    };

    console.log("updateTableColumnsData", payload);

    try {
      await updateTableColumns(payload);
    } catch (error) {
      console.log("update table columns error", error);
    }
  };

  //get particular customer full details
  const getParticularCustomerDetails = async (customer_Id) => {
    setCustomerDetailsLoading(customer_Id);

    try {
      const response = await getCustomerById(customer_Id);
      console.log("particular customer response", response);
      const customer_details = response?.data?.data;
      setCustomerDetails(customer_details);
      setIsOpenCustomerDetailsModal(true);
      setCustomerDetailsLoading("");
    } catch (error) {
      console.log("getcustomer by id error", error);
      setCustomerDetails(null);
      setCustomerDetailsLoading("");
    }
  };

  const handlePaginationChange = ({ page, limit }) => {
    fetchAdmissionsData({
      pageNumber: page,
      limit: limit,
    });
  };

  const handleSearch = (e) => {
    const input = e.target.value;
    setSearchValue(input);
    setLoading(true);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (!input) {
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchAdmissionsData({
        searchvalue: null,
        pageNumber: 1,
      });
      return;
    }

    searchTimeoutRef.current = setTimeout(() => {
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchAdmissionsData({
        searchvalue: e.target.value,
        pageNumber: 1,
      });
    }, 400);
  };

  const handleSelectUser = async (e) => {
    const value = e.target.value;
    setSelectedUserId(value);
  };

  const handleSelectUserBlur = async () => {
    const value = selectedUserId;

    // if (!value || value.length <= 0) return;

    const stringifiedValue = JSON.stringify(value || []);
    if (prevSelectedUserIdRef.current === stringifiedValue) {
      return;
    }
    prevSelectedUserIdRef.current = stringifiedValue;

    try {
      const response = await getAllDownlineUsers(
        Array.isArray(value) && value.length > 0 ? value : loginUserId,
      );
      console.log("all downlines response", response);
      const downliners = response?.data?.data || [];
      const downliners_ids = downliners.map((u) => {
        return u.user_id;
      });
      setAllDownliners(downliners_ids);
      setPagination({
        page: 1,
      });
      fetchAdmissionsData({
        downliners: downliners_ids,
        pageNumber: 1,
      });
    } catch (error) {
      console.log("all downlines error", error);
    }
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
          setBranchOptions(reordered);
        } else {
          setBranchOptions(branch_data);
          setSelectedBranchId(branch_data[0]?.id);
        }
      } else {
        setBranchOptions([]);
      }
    } catch (error) {
      setBranchOptions([]);
      console.log("response status error", error);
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
      console.log("users response", response);
      setSubUsers(response?.data?.data?.data || []);
    } catch (error) {
      setSubUsers([]);
      console.log("get all users error", error);
    }
  };

  const formReset = () => {
    setIsOpenDetailsDrawer(false);
    setIsOpenFilterDrawer(false);
    setCustomerDetails(null);
  };

  const handleRefresh = () => {
    setSearchValue("");
    setSelectedUserId([]);
    prevSelectedUserIdRef.current = "[]";
    setModeStatus("");
    setSelectedRegionId(null);
    setBranchOptions([]);
    setSelectedBranchId(null);
    setSubUsers(downlineUsers);
    const PreviousAndCurrentDate = getPreviousYearDec26ToCurrentYearDec25();
    setSelectedDates(PreviousAndCurrentDate);
    setPagination({
      page: 1,
    });
    getAllDownlineUsersData(null, true);
  };

  return (
    <div>
      {/* Admissions Overview Header */}
      <div className="adm_overview_header">
        <div>
          <h2 className="adm_overview_title">Admissions overview</h2>
          <p className="adm_overview_subtitle">
            Track each student from enrollment to certification.
          </p>
        </div>
      </div>

      {/* 4 Overview KPI Cards */}
      {loading ? (
        <div className="adm_kpi_grid_4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="adm_dash_card"
              style={{
                "--adm-accent": "#e2e8f0",
                "--adm-accent-soft": "#f1f5f9",
              }}
            >
              <div className="adm_dash_top">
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
                    style={{ width: 95, height: 14 }}
                  />
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 70, height: 24 }}
                  />
                </div>
                <Skeleton.Button
                  active
                  style={{ width: 34, height: 34, borderRadius: 10 }}
                />
              </div>
              <div className="adm_dash_footer">
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 80, height: 18, borderRadius: 999 }}
                />
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 72, height: 13 }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        (() => {
          const onlineCount = Number(
            allAdmissionsRegionCounts?.online_mode ?? 0,
          );
          const classroomCount = Number(
            allAdmissionsRegionCounts?.classroom_mode ?? 0,
          );
          const totalAdmissionsCount =
            Number(allAdmissionsRegionCounts?.total_count ?? 0) ||
            onlineCount + classroomCount;

          return (
            <div className="adm_kpi_grid_4">
              <div
                className={`adm_dash_card clickable ${modeStatus === "" ? "active" : ""}`}
                style={{
                  "--adm-accent": "#4f46e5",
                  "--adm-accent-soft": "#eef2ff",
                }}
                onClick={() => {
                  if (modeStatus === "") return;
                  setModeStatus("");
                  setPagination({ page: 1 });
                  fetchAdmissionsData({ bucket: "", pageNumber: 1 });
                }}
              >
                <div className="adm_dash_top">
                  <div>
                    <div className="adm_dash_label">Total admissions</div>
                    <div className="adm_dash_value">
                      {totalAdmissionsCount.toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div className="adm_dash_icon_box">
                    <FiUsers />
                  </div>
                </div>
                <div className="adm_dash_footer">
                  <span className="adm_dash_badge">All Modes</span>
                  <span>In current results</span>
                </div>
              </div>

              <div
                className={`adm_dash_card clickable ${modeStatus === "Online" ? "active" : ""}`}
                style={{
                  "--adm-accent": "#2563eb",
                  "--adm-accent-soft": "#eff6ff",
                }}
                onClick={() => {
                  if (modeStatus === "Online") return;
                  setModeStatus("Online");
                  setPagination({ page: 1 });
                  fetchAdmissionsData({ bucket: "Online", pageNumber: 1 });
                }}
              >
                <div className="adm_dash_top">
                  <div>
                    <div className="adm_dash_label">Online</div>
                    <div className="adm_dash_value">
                      {onlineCount.toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div className="adm_dash_icon_box">
                    <FiMonitor />
                  </div>
                </div>
                <div className="adm_dash_footer">
                  <span className="adm_dash_badge">Online Training</span>
                  <span>Click to filter</span>
                </div>
              </div>

              <div
                className={`adm_dash_card clickable ${modeStatus === "Classroom" ? "active" : ""}`}
                style={{
                  "--adm-accent": "#059669",
                  "--adm-accent-soft": "#d1fae5",
                }}
                onClick={() => {
                  if (modeStatus === "Classroom") return;
                  setModeStatus("Classroom");
                  setPagination({ page: 1 });
                  fetchAdmissionsData({ bucket: "Classroom", pageNumber: 1 });
                }}
              >
                <div className="adm_dash_top">
                  <div>
                    <div className="adm_dash_label">Classroom</div>
                    <div className="adm_dash_value">
                      {classroomCount.toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div className="adm_dash_icon_box">
                    <FiHome />
                  </div>
                </div>
                <div className="adm_dash_footer">
                  <span className="adm_dash_badge">Classroom Training</span>
                  <span>Click to filter</span>
                </div>
              </div>

              <div
                className="adm_dash_card"
                style={{
                  "--adm-accent": "#7c3aed",
                  "--adm-accent-soft": "#f3e8ff",
                }}
              >
                <div className="adm_dash_top">
                  <div>
                    <div className="adm_dash_label">Overall progress</div>
                    <div className="adm_dash_value">65%</div>
                  </div>
                  <div className="adm_dash_icon_box">
                    <FiTrendingUp />
                  </div>
                </div>
                <div className="adm_dash_footer">
                  <div style={{ flex: 1, minWidth: "70px" }}>
                    <Progress
                      percent={65}
                      showInfo={false}
                      strokeWidth={6}
                      strokeColor={{ "0%": "#8a9bf8", "100%": "#5b69ca" }}
                      trailColor="#f1f5f9"
                    />
                  </div>
                  <span style={{ whiteSpace: "nowrap" }}>Checkpoints</span>
                </div>
              </div>
            </div>
          );
        })()
      )}

      <Row align="middle">
        <Col
          xs={24}
          sm={24}
          md={24}
          lg={permissions.includes("User-Wise Filtering") ? 16 : 12}
          xxl={permissions.includes("User-Wise Filtering") ? 16 : 12}
        >
          <Row gutter={12} align="middle" wrap={false}>
            <Col flex="1 1 0%">
              <div
                className="overallduecustomers_filterContainer"
                style={{ marginBottom: "0px" }}
              >
                {/* Search Input */}
                <CommonOutlinedInput
                  label={"Search..."}
                  width="100%"
                  height="32px"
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
                          fetchAdmissionsData({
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
                  onChange={handleSearch}
                  value={searchValue}
                  style={{
                    padding: searchValue
                      ? "0px 26px 0px 0px"
                      : "0px 8px 0px 0px",
                  }}
                />
              </div>
            </Col>

            {permissions.includes("User-Wise Filtering") && (
              <Col flex="1 1 0%">
                <CommonMultiSelectField
                  height="33px"
                  label="Select User"
                  labelMarginTop="0px"
                  labelFontSize="11px"
                  options={subUsers}
                  onChange={handleSelectUser}
                  onBlur={handleSelectUserBlur}
                  value={selectedUserId}
                />
              </Col>
            )}

            <Col flex="1.3 1 0%">
              <CommonMuiCustomDatePicker
                label={"Filter by Joining Date"}
                width="100%"
                dateFontSize="12.5px"
                value={selectedDates}
                onDateChange={(dates) => {
                  setSelectedDates(dates);
                  setPagination({
                    page: 1,
                  });
                  fetchAdmissionsData({
                    startDate: dates[0],
                    endDate: dates[1],
                    pageNumber: 1,
                  });
                }}
              />
            </Col>
          </Row>
        </Col>
        <Col
          xs={24}
          sm={24}
          md={24}
          lg={permissions.includes("User-Wise Filtering") ? 8 : 12}
          xxl={permissions.includes("User-Wise Filtering") ? 8 : 12}
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <FiFilter
            size={20}
            color="#5b69ca"
            style={{ cursor: "pointer" }}
            onClick={() => {
              setIsOpenFilterDrawer(true);
              getTableColumnsData(loginUserId);
            }}
          />

          {/* {permissions.includes("Download Customers Data") && (
            <Tooltip placement="top" title="Download">
              <Button
                className="reports_download_button"
                // onClick={() => {
                //   const isWithIn30days = isWithin30Days(
                //     selectedDates[0],
                //     selectedDates[1],
                //   );
                //   console.log("isWithIn30days", isWithIn30days);
                //   const googleReview = {
                //     title: "Google Review",
                //     key: "google_review",
                //     dataIndex: "google_review",
                //   };

                //   const linkedinReview = {
                //     title: "Linkedin Review",
                //     key: "linkedin_review",
                //     dataIndex: "linkedin_review",
                //   };

                //   const alterColumns = columns
                //     // Remove Action and Review Status columns
                //     .filter(
                //       (f) =>
                //         f.title !== "Action" && f.title !== "Review Status",
                //     )
                //     // Insert Google Review & Linkedin Review after TR Number
                //     .flatMap((col) => {
                //       if (col.title === "TR Number") {
                //         return [col, googleReview, linkedinReview];
                //       }

                //       return [col];
                //     });
                //   console.log("alterColumns", alterColumns);
                //   DownloadTableAsCSV(
                //     customersData,
                //     alterColumns,
                //     `${moment(selectedDates[0]).format(
                //       "DD-MM-YYYY",
                //     )} to ${moment(selectedDates[1]).format("DD-MM-YYYY")} ${
                //       status == "" ? "All" : status
                //     } Customers.csv`,
                //   );
                // }}
              >
                <DownloadOutlined size={10} className="download_icon" />
              </Button>
            </Tooltip>
          )} */}

          <Tooltip placement="top" title="Refresh">
            <Button
              className="leadmanager_refresh_button"
              onClick={handleRefresh}
            >
              <RedoOutlined className="refresh_icon" />
            </Button>
          </Tooltip>
        </Col>
      </Row>

      {(permissions.includes("Region-Wise Filtering") ||
        permissions.includes("Branch-Wise Filtering")) && (
        <div className="adm_region_branch_card">
          {(permissions.includes("Region-Wise Filtering") ||
            permissions.includes("Show Region Summary")) && (
            <div className="adm_summary_row">
              <div className="adm_summary_left">
                <span className="adm_summary_label">REGION SUMMARY</span>
                {[...regionAndBranchWiseCounts]
                  .sort((a, b) => {
                    const order = { 3: 1, 1: 2, 2: 3 };
                    return order[a.region_id] - order[b.region_id];
                  })
                  .map((reg) => {
                    const isActive = selectedRegionId === reg.region_id;
                    const color =
                      reg.region_id == 3
                        ? "#16a34a"
                        : reg.region_id == 1
                          ? "#2563eb"
                          : reg.region_id == 2
                            ? "#b45309"
                            : "#4f46e5";
                    return (
                      <button
                        key={reg.region_id}
                        type="button"
                        className={`adm_filter_pill ${isActive ? "active" : ""}`}
                        style={{ "--pill-color": color }}
                        onClick={() => {
                          if (!permissions.includes("Region-Wise Filtering")) {
                            return;
                          }
                          const nextRegion = isActive ? null : reg.region_id;
                          setSelectedRegionId(nextRegion);
                          setSelectedBranchId(null);
                          setSelectedUserId([]);
                          setPagination({ page: 1 });
                          if (nextRegion) {
                            getUsersData(nextRegion, null);
                          } else {
                            setSubUsers(downlineUsers);
                          }
                          fetchAdmissionsData({
                            regionId: nextRegion,
                            branchId: null,
                            downliners: defaultAllDownliners,
                            pageNumber: 1,
                          });
                        }}
                      >
                        <span className="adm_filter_pill_dot" />
                        <span>{reg.region_name}</span>
                        <span className="adm_filter_pill_count">
                          {reg.total_count ?? 0}
                        </span>
                      </button>
                    );
                  })}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                {(selectedRegionId || selectedBranchId) && (
                  <button
                    type="button"
                    className="adm_summary_clear_btn"
                    onClick={() => {
                      setSelectedRegionId(null);
                      setSelectedBranchId(null);
                      setSelectedUserId([]);
                      setSubUsers(downlineUsers);
                      setPagination({ page: 1 });
                      fetchAdmissionsData({
                        regionId: null,
                        branchId: null,
                        downliners: defaultAllDownliners,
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
          )}

          {permissions.includes("Branch-Wise Filtering") &&
            regionAndBranchWiseCounts.length > 0 && (
              <div className="adm_summary_row">
                <div className="adm_summary_left">
                  <span className="adm_summary_label">BRANCHES</span>
                  {regionAndBranchWiseCounts.map((reg) =>
                    (reg.branches || []).map((br) => {
                      const isActive = selectedBranchId === br.branch_id;
                      return (
                        <button
                          key={br.branch_id}
                          type="button"
                          className={`adm_filter_pill ${isActive ? "active" : ""}`}
                          style={{ "--pill-color": "#4f46e5" }}
                          onClick={() => {
                            const nextBranch = isActive ? null : br.branch_id;
                            setSelectedBranchId(nextBranch);
                            setSelectedUserId([]);
                            setPagination({ page: 1 });
                            getUsersData(selectedRegionId, nextBranch);
                            fetchAdmissionsData({
                              branchId: nextBranch,
                              downliners: defaultAllDownliners,
                              pageNumber: 1,
                            });
                          }}
                        >
                          <span>{br.branch_name}</span>
                          <span className="adm_filter_pill_count">
                            ({br.count ?? 0})
                          </span>
                        </button>
                      );
                    }),
                  )}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Student records card with 6 Stage Buckets */}
      <div className="adm_records_card">
        <div className="adm_records_header">
          <div className="adm_records_title_row">
            <h3 className="adm_records_title">Student records</h3>
            <span className="adm_records_count_pill">
              {pagination.total ?? customersData.length ?? 0}
            </span>
          </div>
          <p className="adm_records_subtitle">
            Choose a stage to see its checkpoints. View or open history from any
            stage.
          </p>
        </div>

        <div className="adm_stage_tabs_row">
          {[
            {
              label: "General Info",
              activeClass: "addlead_tab_activebutton",
              inactiveClass: "addlead_tab_inactivebutton",
            },
            {
              label: "Student Onboarding",
              activeClass: "customers_active_student_onboarding_container",
              inactiveClass: "customers_student_onboarding_container",
            },
            {
              label: "Trainer Coordination",
              activeClass: "customers_active_trainer_coordination_container",
              inactiveClass: "customers_trainer_coordination_container",
            },
            {
              label: "Progress Monitoring",
              activeClass: "customers_active_progress_monitoring_container",
              inactiveClass: "customers_progress_monitoring_container",
            },
            {
              label: "Course Completion",
              activeClass: "customers_active_course_completion_container",
              inactiveClass: "customers_course_completion_container",
            },
            {
              label: "Review & Certifications",
              activeClass: "customers_active_review_and_cert_container",
              inactiveClass: "customers_review_and_cert_container",
            },
          ].map((stage) => (
            <div
              key={stage.label}
              className={
                activeStage === stage.label
                  ? stage.activeClass
                  : stage.inactiveClass
              }
              onClick={() => setActiveStage(stage.label)}
            >
              <p style={{ margin: 0 }}>{stage.label}</p>
            </div>
          ))}
        </div>

        {(() => {
          let currentTableColumns = [...tableColumns];

          if (modeStatus === "Online") {
            const placementIndex = currentTableColumns.findIndex(
              (col) => col.key === "placement_handover",
            );
            if (placementIndex !== -1) {
              const placementCol = {
                ...currentTableColumns[placementIndex],
                group: "Review & Certifications",
              };
              currentTableColumns.splice(placementIndex, 1);

              let insertIndex = currentTableColumns.length;
              for (let i = currentTableColumns.length - 1; i >= 0; i--) {
                if (
                  currentTableColumns[i].group === "Review & Certifications"
                ) {
                  insertIndex = i + 1;
                  break;
                }
              }
              currentTableColumns.splice(insertIndex, 0, placementCol);
            }
          }

          const defaultIdentityKeys = new Set([
            "customer_name",
            "sale_executive",
            "ra_user_name",
            "hr_user_name",
          ]);

          const stageFilteredColumns =
            activeStage === "General Info"
              ? currentTableColumns.filter(
                  (col) =>
                    col.group === "General Info" || col.group === "Action",
                )
              : currentTableColumns.filter(
                  (col) =>
                    defaultIdentityKeys.has(col.key) ||
                    col.group === activeStage ||
                    col.group === "Action",
                );

          return (
            <CommonTable
              key={`${activeStage}-${stageFilteredColumns.map((col) => col.key).join("-")}`}
              // scroll={{ x: "max-content" }}
              scroll={{
                x:
                  activeStage === "General Info" ||
                  activeStage === "Student Onboarding" ||
                  activeStage === "Course Completion"
                    ? 900
                    : 1400,
              }}
              columns={stageFilteredColumns}
              dataSource={customersData}
              dataPerPage={10}
              loading={loading}
              checkBox="false"
              size="small"
              className="questionupload_table admissions_table"
              onPaginationChange={handlePaginationChange}
              limit={pagination.limit}
              page_number={pagination.page}
              totalPageNumber={pagination.total}
            />
          );
        })()}
      </div>

      <Drawer
        title="Customer Details"
        open={isOpenDetailsDrawer}
        onClose={() => {
          setIsOpenDetailsDrawer(false);
          setCustomerId(null);
        }}
        width="50%"
        style={{ position: "relative" }}
      >
        {isOpenDetailsDrawer ? (
          <ParticularCustomerDetails customerId={customerId} />
        ) : (
          ""
        )}
      </Drawer>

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
                  page_name: "Admissions",
                  column_names: columns,
                };
                fetchAdmissionsData({});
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

      <DraggableStudentModal
        open={isOpenCustomerDetailsModal}
        onClose={() => setIsOpenCustomerDetailsModal(false)}
        customerDetails={customerDetails}
      />

      {/* customer history drawer */}
      <CustomerHistory
        customerId={customerId}
        isOpen={isOpenCustomerHistoryDrawer}
        onClose={() => {
          setIsOpenCustomerHistoryDrawer(false);
          setCustomerId(null);
        }}
      />
    </div>
  );
}
